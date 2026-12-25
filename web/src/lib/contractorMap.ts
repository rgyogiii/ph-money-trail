/** What the map of a contractor's page can show in the details panel: one part of its record at a time. */
import {
  type Fact,
  type Known,
  type Unknown,
  type UnknownReason,
  unknown,
} from "@ph-money-trail/pipeline/model/evidence";
import {
  formatCount,
  formatPercent,
} from "@ph-money-trail/pipeline/model/format";
import {
  type ContractorProjects,
  type ContractorRecord,
  type Link,
} from "@ph-money-trail/pipeline/model/records";
import {
  contractorAnswer,
  notInSum,
  partnersSentence,
  projectsSentence,
  receivedSentence,
  yearsText,
} from "./sentences";
import { countOf } from "./words";

/** The parts of the record that every contractor has. */
export type ContractorStepId = "awards" | "projects" | "owners";

/** What the visitor picked on the map. */
export type ContractorSelection =
  | { kind: "step"; id: ContractorStepId }
  | { kind: "year"; year: number }
  | { kind: "office"; id: string };

/** One part of a contractor's record, as the panel shows it and as a case file keeps it. */
export interface ContractorPart {
  /** A stable key, for example `year:2024`. */
  key: string;
  /** The small line above the title. */
  about: string;
  title: string;
  /** The question that a step answers. A year and an office have none. */
  question: string | null;
  /** What the amount is, for the note of an unknown. */
  label: string;
  /** The amount, or `null` when DPWH lists no project under the name alone. */
  amount: Known<number> | null;
  /** The counts behind the amount, from a fixed template. */
  note: string | null;
  /** How the build linked the DPWH projects to the contractor. */
  link: Link | null;
  /** The sentence that a case file keeps when the amount is known, or `null` for a part that never has one. */
  fact: string | null;
  /** The question that a case file asks when the amount is unknown. */
  asked: string;
}

/** The three steps in the order of the map. */
export const CONTRACTOR_STEPS = [
  "awards",
  "projects",
  "owners",
] as const satisfies ReadonlyArray<ContractorStepId>;

/** How many offices the map lists. The tab with the offices has more of them. */
export const MAP_OFFICES = 10;

/** The key of what the visitor picked. It equals the `key` of its part. */
export function selectionKey(selection: ContractorSelection): string {
  if (selection.kind === "step") return selection.id;
  if (selection.kind === "year") return `year:${selection.year}`;
  return `office:${selection.id}`;
}

/** What each part needs from the contractor's page. */
interface Source {
  contractor: ContractorRecord;
  /** The day the build downloaded each source. */
  retrieved: Readonly<Record<string, string>>;
}

function sumOf(
  { contractor, retrieved }: Source,
  field: string,
  value: number,
  source: "philgeps" | "dpwh",
  method: string,
): Fact<number> {
  return {
    subject: `contractor:${contractor.id}`,
    field,
    value,
    source,
    date: retrieved[source] ?? "",
    kind: "derived",
    locator: null,
    method,
  };
}

function missing(
  contractor: ContractorRecord,
  field: string,
  reason: UnknownReason,
): Unknown {
  return unknown(`contractor:${contractor.id}`, field, reason);
}

/** A sum of awards. The build adds 0 for an award with no amount, so a sum of 0 means that no award has one. */
function awardSum(
  source: Source,
  field: string,
  total: number,
  method: string,
): Known<number> {
  if (total <= 0) return missing(source.contractor, field, "awardAmount");
  return sumOf(source, field, total, "philgeps", method);
}

/** Adds the share of the contractor's total to a note, when both amounts are known. */
function withShare(
  note: string,
  total: number,
  contractor: ContractorRecord,
): string {
  if (total <= 0 || contractor.total <= 0) return note;
  const share = formatPercent(total / contractor.total);
  return `${note} That is ${share} of the value of all its awards.`;
}

function awardsPart(source: Source): ContractorPart {
  const { contractor } = source;
  const { name, count, officeCount, total, unknownAmount } = contractor;
  const [fact] = contractorAnswer(contractor);
  // The record lists the years newest first.
  const last = contractor.years[0]?.year ?? null;
  const first = contractor.years[contractor.years.length - 1]?.year ?? null;
  let note = `${countOf(count, "award")} from ${countOf(officeCount, "office")}`;
  const when = yearsText(first, last);
  if (when != null) note += `, ${when}`;
  note += ".";
  if (total > 0) note += notInSum(unknownAmount);
  return {
    key: "awards",
    about: "PhilGEPS",
    title: "Received",
    question: "How much did it receive in awards?",
    label: "the value of its awards",
    amount: awardSum(
      source,
      "awards",
      total,
      "Sum of the contract amounts of its awards with a known amount",
    ),
    note,
    link: null,
    fact,
    asked: `How much did ${name} receive in awards?`,
  };
}

/** Says how many of the projects DPWH marks as on-going. */
export function ongoingText({ count, ongoing }: ContractorProjects): string {
  if (count === 1) {
    return ongoing === 0
      ? "DPWH does not mark it as on-going."
      : "DPWH marks it as on-going.";
  }
  const marked = ongoing === 0 ? "none" : formatCount(ongoing);
  return `DPWH marks ${marked} of them as on-going.`;
}

function projectsPart(source: Source): ContractorPart {
  const { contractor } = source;
  const { name, projects, jointProjects } = contractor;
  const part = {
    key: "projects",
    about: "DPWH",
    title: "DPWH projects",
    question: "Which projects does DPWH list under its name?",
    label: "the contract costs of its DPWH projects",
    asked: `What did the DPWH projects of ${name} cost?`,
  };
  if (projects == null) {
    const [, none] = contractorAnswer(contractor);
    return { ...part, amount: null, note: none, link: null, fact: null };
  }
  let amount: Known<number> = missing(contractor, "projects", "projectCosts");
  if (projects.total > 0) {
    amount = sumOf(
      source,
      "projects",
      projects.total,
      "dpwh",
      "Sum of the contract costs of the projects",
    );
  }
  return {
    ...part,
    amount,
    note: `${countOf(projects.count, "project")} under a name that matches it. ${ongoingText(projects)}${partnersSentence(jointProjects)}`,
    link: projects.link,
    fact: projectsSentence(projects, name),
  };
}

function ownersPart({ contractor }: Source): ContractorPart {
  return {
    key: "owners",
    about: "Not in the records",
    title: "Owners",
    question: "Who owns this company?",
    label: "the owners of this company",
    amount: missing(contractor, "owners", "owners"),
    note: null,
    link: null,
    fact: null,
    asked: `Who owns ${contractor.name}?`,
  };
}

function yearPart(source: Source, year: number): ContractorPart | null {
  const { contractor } = source;
  const entry = contractor.years.find((item) => item.year === year);
  if (entry == null) return null;
  const { count, total } = entry;
  return {
    key: `year:${year}`,
    about: "Year",
    title: String(year),
    question: null,
    label: `the value of its awards of ${year}`,
    amount: awardSum(
      source,
      `awards:${year}`,
      total,
      `Sum of the contract amounts of its awards of ${year} with a known amount`,
    ),
    note: withShare(`${countOf(count, "award")}.`, total, contractor),
    link: null,
    fact: receivedSentence(contractor.name, entry, null, year, year),
    asked: `How much did ${contractor.name} receive in awards in ${year}?`,
  };
}

function officePart(source: Source, id: string): ContractorPart | null {
  const { contractor } = source;
  const office = contractor.offices.find((item) => item.id === id);
  if (office == null) return null;
  const { count, total, firstYear, lastYear } = office;
  let note = countOf(count, "award");
  const when = yearsText(firstYear, lastYear);
  if (when != null) note += `, ${when}`;
  return {
    key: `office:${id}`,
    about: "Office",
    title: office.name,
    question: null,
    label: "the value of its awards from this office",
    amount: awardSum(
      source,
      `awards:${id}`,
      total,
      "Sum of the contract amounts of its awards from this office with a known amount",
    ),
    note: withShare(`${note}.`, total, contractor),
    link: null,
    fact: receivedSentence(
      contractor.name,
      office,
      office.name,
      firstYear,
      lastYear,
    ),
    asked: `How much did ${contractor.name} receive in awards from ${office.name}?`,
  };
}

/**
 * Describes the part of the record that the visitor picked. A value that no source states is an unknown with its
 * reason, never a zero. The result is `null` when the record has no such year or office.
 */
export function partOf(
  contractor: ContractorRecord,
  selection: ContractorSelection,
  retrieved: Readonly<Record<string, string>>,
): ContractorPart | null {
  const source: Source = { contractor, retrieved };
  if (selection.kind === "year") return yearPart(source, selection.year);
  if (selection.kind === "office") return officePart(source, selection.id);
  if (selection.id === "awards") return awardsPart(source);
  if (selection.id === "projects") return projectsPart(source);
  return ownersPart(source);
}
