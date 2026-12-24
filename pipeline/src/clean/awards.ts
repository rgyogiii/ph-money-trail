import { contractorGroupKey, nameKey } from "../match/normalize";
import { type CleaningCount } from "../model/files";
import { AWARD_YEARS, type Award } from "../model/records";
import { decodeEntities } from "./text";

/** One award as the loader reads it from the PhilGEPS file, before any cleaning rule. */
export interface RawAward {
  /** The award reference. */
  ref: string;
  /** The office's name. */
  officeName: string | null;
  /** The title of the award, or of its notice. */
  title: string | null;
  /** The contractor's name. */
  contractorName: string | null;
  /** The contract amount. */
  amount: number | null;
  /** The approved budget of the contract. */
  approvedBudget: number | null;
  /** The award date as `YYYY-MM-DD`. */
  awardDate: string | null;
  /** The day the bid notice was published, as `YYYY-MM-DD`. */
  publishedDate: string | null;
  /** The closing date of the bid notice, as `YYYY-MM-DD`. */
  closingDate: string | null;
  /** The procurement mode. */
  mode: string | null;
  /** The status of the award notice, for example "Posted" or "Cancelled". */
  status: string | null;
  /** How many rows of one export carry the award. */
  lineItems: number;
  /** How many export files carry the award. */
  sourceFiles: number;
}

/** The cleaning rules, in the order `cleanAward` applies them, each with the sentence the sources page shows. */
export const CLEANING_RULES = {
  "line-items-collapsed":
    "An award with several line items repeats its amount on each line. The build counts the award once.",
  "republished-counted-once":
    "Some quarters were exported more than once. The build counts an award that is in several exports once.",
  "entities-decoded":
    'A name or a title with an HTML entity such as "&amp;" is written with the plain character.',
  "cancelled-removed": "A cancelled award is removed.",
  "not-approved-removed": "An award that still waits for approval is removed.",
  "no-office-removed": "An award with no office name is removed.",
  "amount-missing": "An award with no contract amount keeps an unknown amount.",
  "amount-not-positive":
    "A contract amount of zero or less is treated as unknown.",
  "budget-not-positive":
    "An approved budget of zero or less is treated as unknown.",
  "award-date-out-of-range":
    "An award date that is missing, before 2000 or after 2025 is treated as unknown.",
  "no-contractor":
    "An award with no contractor name keeps an unknown contractor.",
  "closing-before-notice":
    "A closing date before the notice date is treated as unknown.",
} as const satisfies Record<string, string>;

/** The id of one cleaning rule. */
export type CleaningRuleId = keyof typeof CLEANING_RULES;

/** What the cleaning rules made of one raw award. */
export interface CleanResult {
  /** The cleaned award, or `null` when a rule removed it. */
  award: Award | null;
  /** The rules that fired, in the order they ran. */
  applied: Array<CleaningRuleId>;
}

/** Counts how many awards each cleaning rule changed. */
export interface CleaningReport {
  /** Counts one award for each rule that fired on it. */
  add(applied: ReadonlyArray<CleaningRuleId>): void;
  /** The count of every rule, in the order of `CLEANING_RULES`. */
  counts(): Array<CleaningCount>;
}

function trimmed(text: string | null): string | null {
  if (text == null) return null;
  const value = text.trim();
  return value === "" ? null : value;
}

/** The office name, the title and the contractor name of a raw award, with their HTML entities decoded. */
interface DecodedTexts {
  officeName: string | null;
  title: string | null;
  contractorName: string | null;
  /** Whether the decoding changed one of the three. */
  changed: boolean;
}

function decodeTexts(raw: RawAward): DecodedTexts {
  const texts = [raw.officeName, raw.title, raw.contractorName];
  let changed = false;
  for (let i = 0, len = texts.length; i < len; i++) {
    const text = texts[i];
    if (text == null) continue;
    const decoded = decodeEntities(text);
    if (decoded !== text) changed = true;
    texts[i] = decoded;
  }
  return {
    officeName: texts[0] ?? null,
    title: texts[1] ?? null,
    contractorName: texts[2] ?? null,
    changed,
  };
}

/** The rule that removes an award because of the status of its notice, or `null`. */
function statusRemoval(status: string | null): CleaningRuleId | null {
  const value = status == null ? "" : status.trim().toLowerCase();
  if (value === "cancelled") return "cancelled-removed";
  if (value === "for approval") return "not-approved-removed";
  return null;
}

/** Turns an amount of zero or less into an unknown, and adds `rule` to `applied` when it does. */
function dropNotPositive(
  value: number | null,
  rule: CleaningRuleId,
  applied: Array<CleaningRuleId>,
): number | null {
  if (value != null && value <= 0) {
    applied.push(rule);
    return null;
  }
  return value;
}

/** The award date and its year. A date that is missing or outside `AWARD_YEARS` is unknown. */
function awardDateInRange(
  date: string | null,
  applied: Array<CleaningRuleId>,
): { awardDate: string | null; year: number | null } {
  let year: number | null = null;
  if (date != null) year = Number(date.slice(0, 4));
  if (
    year == null ||
    Number.isNaN(year) ||
    year < AWARD_YEARS.first ||
    year > AWARD_YEARS.last
  ) {
    applied.push("award-date-out-of-range");
    return { awardDate: null, year: null };
  }
  return { awardDate: date, year };
}

/** The closing date of the notice. A closing date before the notice date is unknown. */
function closingAfterNotice(
  raw: RawAward,
  applied: Array<CleaningRuleId>,
): string | null {
  // Dates as `YYYY-MM-DD` sort the same way as text and as days.
  if (
    raw.closingDate != null &&
    raw.publishedDate != null &&
    raw.closingDate < raw.publishedDate
  ) {
    applied.push("closing-before-notice");
    return null;
  }
  return raw.closingDate;
}

/**
 * Applies the cleaning rules to one award. A rule never guesses a value: it removes the award, it turns a value
 * that cannot be right into an unknown, or it writes an HTML entity as its plain character.
 * @example
 * cleanAward({ ...raw, amount: -5 }) // → { award: { ..., amount: null }, applied: ["amount-not-positive"] }
 */
export function cleanAward(raw: RawAward): CleanResult {
  const applied: Array<CleaningRuleId> = [];
  if (raw.lineItems > 1) applied.push("line-items-collapsed");
  if (raw.sourceFiles > 1) applied.push("republished-counted-once");
  // Decode before any other rule reads a name: "&nbsp;" alone is an empty name.
  const texts = decodeTexts(raw);
  if (texts.changed) applied.push("entities-decoded");

  const removal = statusRemoval(raw.status);
  if (removal != null) {
    applied.push(removal);
    return { award: null, applied };
  }
  const officeName = trimmed(texts.officeName);
  if (officeName == null) {
    applied.push("no-office-removed");
    return { award: null, applied };
  }

  if (raw.amount == null) applied.push("amount-missing");
  const amount = dropNotPositive(raw.amount, "amount-not-positive", applied);
  const approvedBudget = dropNotPositive(
    raw.approvedBudget,
    "budget-not-positive",
    applied,
  );
  const { awardDate, year } = awardDateInRange(raw.awardDate, applied);

  const contractorName = trimmed(texts.contractorName);
  let contractorKey: string | null = null;
  if (contractorName != null) {
    const key = contractorGroupKey(contractorName);
    if (key !== "") contractorKey = key;
  }
  if (contractorName == null) applied.push("no-contractor");

  const closingDate = closingAfterNotice(raw, applied);

  return {
    award: {
      ref: raw.ref,
      officeKey: nameKey(officeName),
      officeName,
      title: trimmed(texts.title),
      contractorKey,
      contractorName,
      amount,
      approvedBudget,
      awardDate,
      year,
      publishedDate: raw.publishedDate,
      closingDate,
      mode: trimmed(raw.mode),
      lineItems: raw.lineItems,
    },
    applied,
  };
}

/** Starts a report with a count of zero for every rule. */
export function createCleaningReport(): CleaningReport {
  const totals = new Map<CleaningRuleId, number>();
  return {
    add(applied) {
      for (let i = 0, len = applied.length; i < len; i++) {
        const rule = applied[i];
        if (rule != null) totals.set(rule, (totals.get(rule) ?? 0) + 1);
      }
    },
    counts() {
      const rows: Array<CleaningCount> = [];
      for (const rule in CLEANING_RULES) {
        const id = rule as CleaningRuleId;
        rows.push({
          rule: id,
          description: CLEANING_RULES[id],
          awards: totals.get(id) ?? 0,
        });
      }
      return rows;
    },
  };
}
