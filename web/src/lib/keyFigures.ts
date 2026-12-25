/** The figures at the top of a record page. Each one comes from the record, and a missing value reads as unknown. */
import {
  formatCount,
  formatPercent,
  formatPesos,
} from "@ph-money-trail/pipeline/model/format";
import {
  AWARD_YEARS,
  type ContractorRecord,
  type OfficeRecord,
  type OfficeYear,
  type ProjectRecord,
} from "@ph-money-trail/pipeline/model/records";
import { countOf } from "./words";

/** One key figure: its label, the figure, and a line that says what it covers. */
export interface KeyFigure {
  label: string;
  value: string;
  /** The line under the figure, or `null`. */
  note: string | null;
  /** The link beside the label. It opens another page, or a tab of the same page. */
  link?: { title: string; href: string } | { title: string; tab: string };
}

/** The words of the link beside the count of patterns. */
export const SEE_PATTERNS = "See patterns";

const UNKNOWN = "? Unknown";

/** Writes an amount in pesos, or the words for an unknown one. */
export function pesosOrUnknown(amount: number | null): string {
  return amount == null ? UNKNOWN : formatPesos(amount);
}

/** Writes a sum of awards. The build adds 0 for an award with no amount, so a sum of 0 is unknown. */
export function sumOrUnknown(total: number): string {
  return total > 0 ? formatPesos(total) : UNKNOWN;
}

/** The figure for the paid part of an assigned amount. */
export function paidShareFigure(
  share: number | null,
  note: string | null,
): KeyFigure {
  return {
    label: "Paid out of its assigned money",
    value: share == null ? UNKNOWN : formatPercent(share),
    note,
  };
}

/** The figure for how many agencies a department has, or how many funds a group of funds has. */
export function partCountFigure(
  /** The count of all of them, and of those with a budget above 0. */
  count: { all: number; receiving: number },
  isFund: boolean,
): KeyFigure {
  const { all, receiving } = count;
  let note: string | null = null;
  if (receiving > 0 && receiving < all) {
    note = `${formatCount(receiving)} with a budget`;
  }
  return {
    label: isFund ? "Funds" : "Agencies",
    value: formatCount(all),
    note,
  };
}

function patternsFigure(count: number, note: string | null): KeyFigure {
  return { label: "Patterns to look at", value: formatCount(count), note };
}

/** The figure for the patterns of a record whose page has a tab for them. A record with no pattern has no such tab. */
function tabbedPatternsFigure({
  flags,
  flagCount,
}: Pick<OfficeRecord, "flags" | "flagCount">): KeyFigure {
  const figure = patternsFigure(flagCount, "in every year");
  if (flags.length === 0) return figure;
  return { ...figure, link: { title: SEE_PATTERNS, tab: "patterns" } };
}

function paidFigure(entry: OfficeYear): KeyFigure {
  // The same two amounts as in the answer sentence, so the figure and the sentence agree.
  const assigned = entry.audit?.assigned ?? entry.budgetLaw;
  const paid = entry.audit?.paid ?? null;
  if (assigned != null && paid != null) {
    if (assigned <= 0) return paidShareFigure(null, null);
    return paidShareFigure(
      paid / assigned,
      `${formatPesos(paid)} of ${formatPesos(assigned)}`,
    );
  }
  let note: string | null = null;
  if (assigned != null) note = `assigned ${formatPesos(assigned)}`;
  if (paid != null) note = `paid out ${formatPesos(paid)}`;
  return paidShareFigure(null, note);
}

function awardFigures({ awards, year }: OfficeYear): Array<KeyFigure> {
  const posted = "Awards posted on PhilGEPS";
  const named = "Named contractors";
  if (awards == null || awards.count === 0) {
    let value = "None found";
    let ends: string | null = null;
    // The budget runs one year past the award data, so that year says nothing about the office.
    if (year > AWARD_YEARS.last) {
      value = UNKNOWN;
      ends = `the award data ends in ${AWARD_YEARS.last}`;
    }
    return [
      { label: posted, value, note: ends },
      { label: named, value, note: null },
    ];
  }
  const { total, count, contractors, unnamed } = awards;
  let note: string | null = null;
  if (unnamed > 0) {
    note = `${countOf(unnamed, "award")} ${unnamed === 1 ? "shows" : "show"} no name`;
  }
  return [
    {
      label: posted,
      value: sumOrUnknown(total),
      note: countOf(count, "award"),
    },
    { label: named, value: formatCount(contractors), note },
  ];
}

/** The key figures of an office for one year of its record. */
export function officeFigures(
  office: OfficeRecord,
  entry: OfficeYear,
): Array<KeyFigure> {
  return [
    paidFigure(entry),
    ...awardFigures(entry),
    tabbedPatternsFigure(office),
  ];
}

function contractorProjectsFigure({
  projects,
  jointProjects,
}: ContractorRecord): KeyFigure {
  const label = "DPWH projects";
  if (projects != null) {
    let note = "contract costs unknown";
    if (projects.total > 0) {
      note = `${formatPesos(projects.total)} in contract costs`;
    }
    return { label, value: formatCount(projects.count), note };
  }
  if (jointProjects != null) {
    const value = formatCount(jointProjects.count);
    return { label, value, note: "with partners only" };
  }
  return { label, value: "None listed", note: null };
}

/** The key figures of a contractor across every office. */
export function contractorFigures(
  contractor: ContractorRecord,
): Array<KeyFigure> {
  const { total, count, officeCount } = contractor;
  // The offices of a record are largest first.
  const largest = contractor.offices[0];
  let officeNote: string | null = null;
  if (total > 0 && largest != null) {
    officeNote = `the largest gave ${formatPercent(largest.total / total)} of the value`;
  }
  return [
    {
      label: "Awards received",
      value: sumOrUnknown(total),
      note: countOf(count, "award"),
    },
    {
      label: "Offices that gave them",
      value: formatCount(officeCount),
      note: officeNote,
    },
    contractorProjectsFigure(contractor),
    tabbedPatternsFigure(contractor),
  ];
}

/** The key figures of a DPWH project. */
export function projectFigures(
  project: ProjectRecord,
  /** The count of the patterns that the page shows. */
  patterns: number,
): Array<KeyFigure> {
  const { budget, progress, status } = project;
  return [
    { label: "Contract cost", value: pesosOrUnknown(budget), note: null },
    {
      label: "Progress",
      value: progress == null ? UNKNOWN : `${progress}%`,
      note: status ?? "no status stated",
    },
    {
      label: "Paid for it",
      value: UNKNOWN,
      note: "the DPWH data does not state it",
    },
    patternsFigure(patterns, null),
  ];
}
