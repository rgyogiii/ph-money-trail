/** The trail of one office in one year: five steps, each a fact with its source or an unknown with its reason. */
import {
  type Fact,
  type Known,
  type SourceId,
  type UnknownReason,
  unknown,
} from "@ph-money-trail/pipeline/model/evidence";
import { formatPesos } from "@ph-money-trail/pipeline/model/format";
import { isAgencyRecord } from "@ph-money-trail/pipeline/model/ids";
import {
  type AuditAmounts,
  AWARD_YEARS,
  BUDGET_YEARS,
  type OfficeRecord,
  type OfficeYear,
} from "@ph-money-trail/pipeline/model/records";
import { awardRecipients, notInSum } from "./sentences";
import { countOf } from "./words";

/** The id of one step of the trail. */
export type TrailStepId = "assigned" | "released" | "spent" | "who" | "built";

/** The five steps in their order, each with its title and the question it answers. */
export const TRAIL_STEPS: ReadonlyArray<{
  id: TrailStepId;
  title: string;
  question: string;
}> = [
  {
    id: "assigned",
    title: "Assigned",
    question: "How much money did the budget assign to it?",
  },
  {
    id: "released",
    title: "Released",
    question: "How much of it was released to the office?",
  },
  {
    id: "spent",
    title: "Spent",
    question: "How much did the office pay out?",
  },
  {
    id: "who",
    title: "Who got it",
    question: "Who received contracts from it?",
  },
  {
    id: "built",
    title: "What it built",
    question: "What did the money build?",
  },
];

/** One step of the trail for one office and year. */
export interface TrailStep {
  /** The step. */
  id: TrailStepId;
  /** The title of the step. */
  title: string;
  /** The question the step answers. */
  question: string;
  /** The amount of the step: a fact with its source, or an unknown with its reason. */
  amount: Known<number>;
  /** One more sentence about the amount, from a fixed template. */
  note: string | null;
}

/** What a step is before it gets its title and question. */
interface StepValue {
  amount: Known<number>;
  note: string | null;
}

/** The reason an office has no amount from the budget or from the audit report. */
function missingReason(
  { office, year, entry }: Trail,
  step: "assigned" | "other",
): UnknownReason {
  // The report has the office's row, and the cell of this amount is empty.
  if (entry?.audit != null) return "auditCell";
  if (office.agency == null) {
    const local = office.kind === "local-government";
    if (local || office.kind === "barangay") return "budgetNotNational";
    return "budgetNoMatch";
  }
  // An office of PhilGEPS that belongs to an agency has no budget line of its own.
  if (!isAgencyRecord(office.id)) return "budgetOfParent";
  const outside = year < BUDGET_YEARS.first || year > BUDGET_YEARS.last;
  if (step === "assigned" && outside) return "budgetYear";
  return "auditAmounts";
}

/** The budget agency of the central office of DPWH. */
const PUBLIC_WORKS_AGENCY = "18-001";

/** The reason an office has no DPWH project in a year. */
function missingProjects(office: OfficeRecord): UnknownReason {
  if (office.hasProjects) return "projectsYear";
  const isDpwhOffice =
    !isAgencyRecord(office.id) && office.agency?.id === PUBLIC_WORKS_AGENCY;
  return isDpwhOffice ? "projectsByOffice" : "projects";
}

function auditLocator(audit: AuditAmounts): string {
  if (audit.page == null) return `Row "${audit.printedName}" of the report`;
  return `Page ${audit.page} of the report, row "${audit.printedName}"`;
}

/**
 * Picks the year an office page opens with: the newest year with amounts of the audit report, so the first
 * sentences can say what the office was assigned and paid out. Without such a year it is the newest year with awards,
 * then the newest year of the record.
 */
export function defaultYear(office: OfficeRecord): number | null {
  let withAwards: number | null = null;
  // The years of a record are newest first.
  for (let i = 0, len = office.years.length; i < len; i++) {
    const entry = office.years[i];
    if (entry == null) continue;
    if (entry.audit != null) return entry.year;
    if (withAwards == null && entry.awards != null) withAwards = entry.year;
  }
  return withAwards ?? office.years[0]?.year ?? null;
}

/** What every step reads: the office, the year, and the record's entry for the year. */
interface Trail {
  office: OfficeRecord;
  year: number;
  /** The year of the record, or `null` when the record has no such year. */
  entry: OfficeYear | null;
  /** The subject that the facts and unknowns of the trail carry. */
  subject: string;
  /** The day the build downloaded each source, by source id. */
  retrieved: Readonly<Record<string, string>>;
}

/** What a fact of the trail has besides its step and value. */
interface FactOrigin {
  source: SourceId;
  kind: Fact<number>["kind"];
  locator: string | null;
  method: string | null;
}

function fact(
  trail: Trail,
  field: TrailStepId,
  value: number,
  origin: FactOrigin,
): Fact<number> {
  const date = trail.retrieved[origin.source] ?? "";
  return { subject: trail.subject, field, value, date, ...origin };
}

/** A fact that the audit report prints: it carries the page and the row of the report. */
function fromAudit(
  trail: Trail,
  field: TrailStepId,
  audit: AuditAmounts,
  value: number,
): Fact<number> {
  return fact(trail, field, value, {
    source: "coa",
    kind: "published",
    locator: auditLocator(audit),
    method: null,
  });
}

/** A fact that the build summed from the rows of a source. */
function derived(
  trail: Trail,
  field: TrailStepId,
  value: number,
  source: SourceId,
  method: string,
): Fact<number> {
  return fact(trail, field, value, {
    source,
    kind: "derived",
    locator: null,
    method,
  });
}

function missing(
  trail: Trail,
  field: TrailStepId,
  reason: UnknownReason,
): StepValue {
  return { amount: unknown(trail.subject, field, reason), note: null };
}

function assigned(trail: Trail): StepValue {
  const audit = trail.entry?.audit ?? null;
  const budgetLaw = trail.entry?.budgetLaw ?? null;
  // The audit report's figure comes first: it includes the changes after the budget law.
  if (audit?.assigned != null) {
    let note: string | null = null;
    if (budgetLaw != null) {
      note = `The budget law of ${trail.year} gives it ${formatPesos(budgetLaw)}.`;
    }
    const amount = fromAudit(trail, "assigned", audit, audit.assigned);
    return { amount, note };
  }
  if (budgetLaw != null) {
    const method = "Sum of the agency's lines in the budget law";
    const amount = derived(trail, "assigned", budgetLaw, "gaa", method);
    return { amount, note: null };
  }
  return missing(trail, "assigned", missingReason(trail, "assigned"));
}

function released(trail: Trail): StepValue {
  const audit = trail.entry?.audit ?? null;
  if (audit?.released != null) {
    const amount = fromAudit(trail, "released", audit, audit.released);
    return { amount, note: null };
  }
  return missing(trail, "released", missingReason(trail, "other"));
}

function spent(trail: Trail): StepValue {
  const audit = trail.entry?.audit ?? null;
  if (audit?.paid == null) {
    return missing(trail, "spent", missingReason(trail, "other"));
  }
  let note: string | null = null;
  if (audit.committed != null) {
    note = `It committed ${formatPesos(audit.committed)}, which is the value of the contracts and orders it signed.`;
  }
  return { amount: fromAudit(trail, "spent", audit, audit.paid), note };
}

function who(trail: Trail): StepValue {
  const awards = trail.entry?.awards ?? null;
  if (awards == null || awards.count <= 0) {
    const covered = trail.year <= AWARD_YEARS.last;
    return missing(trail, "who", covered ? "noAwards" : "awardsYear");
  }
  // A colon stands before the two counts of a year with named contractors and awards with no name to show.
  let count = countOf(awards.count, "award");
  if (awards.unnamed > 0 && awards.contractors > 0) count += ":";
  const note = `${count} ${awardRecipients(awards)}.`;
  // The build adds 0 for an award with no amount, so a sum of 0 is unknown.
  if (awards.total <= 0) {
    return { ...missing(trail, "who", "awardAmount"), note };
  }
  const method =
    "Sum of the contract amounts of the awards with a known amount";
  const amount = derived(trail, "who", awards.total, "philgeps", method);
  return { amount, note: note + notInSum(awards.unknownAmount) };
}

function built(trail: Trail): StepValue {
  const { office, year } = trail;
  for (let i = 0, len = office.projectYears.length; i < len; i++) {
    const projects = office.projectYears[i];
    if (projects?.year !== year) continue;
    const note = `${countOf(projects.count, "project")}.`;
    // A project that is still in procurement has no cost, and the build adds 0 for it.
    if (projects.total <= 0) {
      return { ...missing(trail, "built", "projectCosts"), note };
    }
    const method =
      "Sum of the contract costs of the DPWH projects of the year's programme";
    const amount = derived(trail, "built", projects.total, "dpwh", method);
    return { amount, note };
  }
  return missing(trail, "built", missingProjects(office));
}

/**
 * Builds the five steps of an office's trail for one year.
 * A step with no value in the record becomes an unknown with a fixed reason, never a zero.
 */
export function trailOf(
  office: OfficeRecord,
  year: number,
  retrieved: Readonly<Record<string, string>>,
): Array<TrailStep> {
  let entry: OfficeYear | null = null;
  for (let i = 0, len = office.years.length; i < len; i++) {
    const candidate = office.years[i];
    if (candidate?.year === year) entry = candidate;
  }
  const subject = `office:${office.id}:${year}`;
  const trail: Trail = { office, year, entry, subject, retrieved };
  const values: Readonly<Record<TrailStepId, StepValue>> = {
    assigned: assigned(trail),
    released: released(trail),
    spent: spent(trail),
    who: who(trail),
    built: built(trail),
  };
  const steps: Array<TrailStep> = [];
  for (let i = 0, len = TRAIL_STEPS.length; i < len; i++) {
    const step = TRAIL_STEPS[i];
    if (step != null) steps.push({ ...step, ...values[step.id] });
  }
  return steps;
}
