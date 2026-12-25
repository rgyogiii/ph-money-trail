/**
 * The answer sentences of the screens. Each one is a fixed template filled from a record, so a reader can check
 * every word against the record. No model writes a sentence.
 */
import {
  type PlaceRecord,
  type ProjectOffice,
} from "@ph-money-trail/pipeline/model/files";
import {
  formatCount,
  formatPercent,
  formatPesos,
} from "@ph-money-trail/pipeline/model/format";
import { isAgencyRecord } from "@ph-money-trail/pipeline/model/ids";
import {
  AWARD_YEARS,
  type AwardSummary,
  type ContractorProjects,
  type ContractorRecord,
  type OfficeRecord,
  type OfficeYear,
  type ProjectRecord,
} from "@ph-money-trail/pipeline/model/records";
import { awardsNote, countOf, ended } from "./words";

function yearOf(office: OfficeRecord, year: number): OfficeYear | null {
  for (let i = 0, len = office.years.length; i < len; i++) {
    const entry = office.years[i];
    if (entry?.year === year) return entry;
  }
  return null;
}

function moneySentence(
  name: string,
  year: number,
  assigned: number | null,
  paid: number | null,
): string {
  if (assigned != null && paid != null) {
    const start = `In ${year}, ${name} was assigned ${formatPesos(assigned)} and paid out ${formatPesos(paid)}`;
    // A share of nothing has no meaning, so the sentence states the two amounts only.
    if (assigned <= 0) return `${start}.`;
    return `${start}, ${formatPercent(paid / assigned)} of it.`;
  }
  if (assigned != null) {
    return `In ${year}, ${name} was assigned ${formatPesos(assigned)}, and the amount it paid out is unknown.`;
  }
  if (paid != null) {
    return `In ${year}, ${name} paid out ${formatPesos(paid)}, and the amount it was assigned is unknown.`;
  }
  return `The amounts that ${name} was assigned and paid out in ${year} are unknown.`;
}

/**
 * Says who received the awards of a summary. The build withholds a name that reads like a person's, so the count
 * of contractors covers the named ones only, and the awards with no name to show are counted beside them.
 * @example
 * awardRecipients({ ...summary, count: 40, contractors: 6, unnamed: 15 })
 * // → "25 to 6 named contractors and 15 with no contractor name that the page can show"
 */
export function awardRecipients(awards: AwardSummary): string {
  const hidden = "with no contractor name that the page can show";
  if (awards.unnamed === 0) {
    return `to ${countOf(awards.contractors, "contractor")}`;
  }
  if (awards.contractors === 0) return hidden;
  const named = formatCount(awards.count - awards.unnamed);
  return `${named} to ${countOf(awards.contractors, "named contractor")} and ${formatCount(awards.unnamed)} ${hidden}`;
}

/** Whether the awards of a record add up those of several offices: a budget agency has no awards of its own. */
export function addsUpOffices(office: OfficeRecord): boolean {
  return isAgencyRecord(office.id) && office.memberCount > 1;
}

/**
 * Answers "Where did this office's money go?" in two sentences: what it was assigned and paid out, then its awards.
 * @example
 * officeAnswer(office, 2024)[0]
 * // → "In 2024, Department of Example Affairs was assigned ₱12.4 billion and paid out ₱10.1 billion, 81% of it."
 */
export function officeAnswer(
  office: OfficeRecord,
  year: number,
): [string, string] {
  const entry = yearOf(office, year);
  const assigned = entry?.audit?.assigned ?? entry?.budgetLaw ?? null;
  const paid = entry?.audit?.paid ?? null;
  const first = moneySentence(office.name, year, assigned, paid);

  const awards = entry?.awards ?? null;
  if (awards == null || awards.count === 0) {
    // The budget runs one year past the award data, so that year says nothing about the office.
    if (year > AWARD_YEARS.last) {
      return [
        first,
        `The PhilGEPS award data ends in ${AWARD_YEARS.last}, so its awards for ${year} are unknown.`,
      ];
    }
    return [first, `PhilGEPS holds no award from it for ${year}.`];
  }
  const posted = `posted ${awardsNote(awards.total, awards.count)} on PhilGEPS, ${awardRecipients(awards)}.`;
  // The awards of a budget agency are the awards of the PhilGEPS offices that belong to it.
  if (addsUpOffices(office)) {
    const members = formatCount(office.memberCount);
    return [first, `The ${members} offices that belong to it ${posted}`];
  }
  return [first, `It ${posted}`];
}

/** States what DPWH lists for a contractor. `owner` is its name, or "it" after a sentence that names it. */
export function projectsSentence(
  projects: ContractorProjects,
  owner: string,
): string {
  let costs = "with no known contract cost";
  if (projects.total > 0) {
    costs = `with contract costs of ${formatPesos(projects.total)}`;
  }
  return ended(
    `DPWH lists ${countOf(projects.count, "project")} ${costs} under a name that matches ${owner}`,
  );
}

/**
 * Writes the years of some awards, or `null` when no award has a year.
 * @example
 * yearsText(2019, 2024) // → "from 2019 to 2024"
 * yearsText(2024, 2024) // → "in 2024"
 */
export function yearsText(
  first: number | null,
  last: number | null,
): string | null {
  if (first == null || last == null) return null;
  return first === last ? `in ${first}` : `from ${first} to ${last}`;
}

/** Says how many awards have no amount, to follow a sentence about a sum. The text is empty for 0 awards. */
export function notInSum(unknownAmount: number): string {
  if (unknownAmount <= 0) return "";
  if (unknownAmount === 1) {
    return " 1 award has no amount and is not in the sum.";
  }
  return ` ${countOf(unknownAmount, "award")} have no amount and are not in the sum.`;
}

/** States what a contractor received. `from` names the office or the count of offices, or is `null` for neither. */
export function receivedSentence(
  contractorName: string,
  sum: { count: number; total: number },
  from: string | null,
  firstYear: number | null,
  lastYear: number | null,
): string {
  let text = `${contractorName} received ${awardsNote(sum.total, sum.count)}`;
  if (from != null) text += ` from ${from}`;
  const when = yearsText(firstYear, lastYear);
  if (when == null) return ended(text);
  // A comma keeps "from 5 offices" and "from 2019 to 2024" apart.
  return `${text}${firstYear === lastYear ? "" : ","} ${when}.`;
}

/** Answers "Who is this contractor to the government?" in two sentences: its awards, then its DPWH projects. */
export function contractorAnswer(
  contractor: ContractorRecord,
): [string, string] {
  let firstYear: number | null = null;
  let lastYear: number | null = null;
  for (let i = 0, len = contractor.years.length; i < len; i++) {
    const year = contractor.years[i]?.year;
    if (year == null) continue;
    if (firstYear == null || year < firstYear) firstYear = year;
    if (lastYear == null || year > lastYear) lastYear = year;
  }
  const first = receivedSentence(
    contractor.name,
    contractor,
    countOf(contractor.officeCount, "office"),
    firstYear,
    lastYear,
  );

  const { projects, jointProjects } = contractor;
  if (projects != null) {
    return [
      first,
      projectsSentence(projects, "it") + partnersSentence(jointProjects),
    ];
  }
  let none = "The DPWH project data lists no project under this name.";
  if (jointProjects != null) {
    none = `The DPWH project data lists no project under this name alone, and ${countOf(jointProjects.count, "project")} with partners.`;
  }
  return [first, none];
}

/** Counts the projects with partners, to follow a sentence about a contractor's own projects. It is empty for none. */
export function partnersSentence(joint: ContractorProjects | null): string {
  if (joint == null) return "";
  return ` It has ${countOf(joint.count, "more project")} with partners.`;
}

/** Answers "What do the records say about this project?" in two sentences: cost and contractor, then status. */
export function projectAnswer(project: ProjectRecord): [string, string] {
  const { budget, contractorName, status, progress } = project;
  let first =
    "The contract cost and the contractor of this DPWH project are unknown.";
  if (budget != null && contractorName != null) {
    first = ended(
      `This DPWH project has a contract cost of ${formatPesos(budget)}, and its contractor is ${contractorName}`,
    );
  } else if (budget != null) {
    first = `This DPWH project has a contract cost of ${formatPesos(budget)}, and DPWH names no contractor for it.`;
  } else if (contractorName != null) {
    first = ended(
      `The contract cost of this DPWH project is unknown, and its contractor is ${contractorName}`,
    );
  }

  let second = "DPWH states no status and no progress for it.";
  if (status != null && progress != null) {
    second = `DPWH marks it as ${status}, with progress at ${progress}%.`;
  } else if (status != null) {
    second = `DPWH marks it as ${status} and states no progress.`;
  } else if (progress != null) {
    second = `DPWH states no status for it, and its progress is ${progress}%.`;
  }
  return [first, second];
}

/** Answers "Which offices in this place posted awards?" in one sentence. */
export function placeAnswer(place: PlaceRecord): string {
  return `${countOf(place.offices, "office")} in ${place.province} posted awards worth ${formatPesos(place.total)} on PhilGEPS.`;
}

/** Answers "Which agencies have a budget and no award?" in two sentences. The second says what the list does not show. */
export function noAwardsAnswer(count: number): [string, string] {
  const verb = count === 1 ? "has" : "have";
  return [
    `${countOf(count, "agency", "agencies")} of the national budget ${verb} no award on PhilGEPS that the build could match.`,
    "A missing award does not show that an agency bought nothing: PhilGEPS does not hold every award, and a name can fail to match.",
  ];
}

/** Answers "Which DPWH office built what?" in one sentence. */
export function projectOfficesAnswer(
  offices: ReadonlyArray<ProjectOffice>,
): string {
  let projects = 0;
  for (let i = 0, len = offices.length; i < len; i++) {
    projects += offices[i]?.count ?? 0;
  }
  return `The DPWH project data lists ${countOf(projects, "project")} under ${countOf(offices.length, "implementing office")}.`;
}

/** Answers "What did this DPWH office build?" in one sentence. */
export function projectOfficeAnswer(office: ProjectOffice): string {
  return `DPWH lists ${countOf(office.count, "project")} with contract costs of ${formatPesos(office.total)} under ${office.name}.`;
}

/** Answers "Where does the national budget go?" in one sentence. */
export function budgetAnswer(
  year: number,
  total: number | null,
  parts: number,
): string {
  if (total == null) return unknownBudget(year);
  const receivers = countOf(
    parts,
    "department or group of funds",
    "departments and groups of funds",
  );
  return `The budget law of ${year} gives ${formatPesos(total)} to ${receivers}.`;
}

/** Answers "Where does its budget go?" for a department, or for a group of funds. */
export function departmentAnswer(
  year: number,
  total: number | null,
  /** The count of all its agencies or funds, and of those with a budget above 0. */
  count: { all: number; receiving: number },
  isFund: boolean,
): Array<string> {
  let sentence = unknownBudget(year);
  if (total != null) {
    const { all, receiving } = count;
    const everyone = isFund
      ? countOf(all, "fund")
      : countOf(all, "agency", "agencies");
    let receivers = `its ${everyone}`;
    if (receiving > 0 && receiving < all) {
      receivers = `${formatCount(receiving)} of its ${everyone}`;
    }
    sentence = `The budget law of ${year} gives ${formatPesos(total)} to ${receivers}.`;
  }
  if (!isFund) return [sentence];
  return [
    sentence,
    "These are funds and not offices: the budget law files them under the code of another department.",
  ];
}

function unknownBudget(year: number): string {
  return `The amount of the budget law for ${year} is unknown.`;
}

/** Says what the graph of an office or a contractor shows, in one sentence. */
export function graphAnswer(
  name: string,
  kind: "office" | "contractor",
  shown: number,
  year: number | null,
): string {
  if (kind === "contractor") {
    if (shown === 0) return `The records link ${name} to no other record.`;
    const gave = shown === 1 ? "awards" : "the largest sums";
    return `The graph shows the ${countOf(shown, "office")} that gave ${name} ${gave}.`;
  }
  if (shown === 0) {
    if (year == null) return `The records link ${name} to no other record.`;
    // The graph covers one year, so another year can still have contractors.
    return `The records link ${name} to no contractor in ${year}.`;
  }
  const received = shown === 1 ? "awards" : "the largest sums";
  const when = year == null ? "" : ` in ${year}`;
  return ended(
    `The graph shows the ${countOf(shown, "contractor")} that received ${received} from ${name}${when}`,
  );
}

/** Says how many case files the device holds, in one sentence. */
export function casesAnswer(count: number): string {
  if (count === 0) return "This browser holds no case file yet.";
  const verb = count === 1 ? "is" : "are";
  return `${countOf(count, "case file")} ${verb} stored in this browser, and nowhere else.`;
}

/** Says what one case file holds, in one sentence. */
export function caseAnswer(
  facts: number,
  questions: number,
  additions: number,
): string {
  return `This case file holds ${countOf(facts, "fact")} from the records, ${countOf(questions, "open question")} and ${countOf(additions, "addition")} of yours.`;
}

/** Answers "Which patterns did the rules find?" in one sentence. */
export function flagsAnswer(total: number, shown: number): string {
  if (total === 0) return "The rules found no pattern for this choice.";
  const found = `The rules found ${countOf(total, "pattern")}`;
  if (shown < total) {
    return `${found}, and the list shows the ${formatCount(shown)} strongest.`;
  }
  return `${found}.`;
}

/**
 * The first sentence of a rule's page when a year is picked and the file holds only the strongest patterns.
 * The count is of the patterns that the file holds, so the sentence says so.
 * @example
 * flagsOfYearAnswer(312, 2000, 5459, "2024")
 * // → "The list holds the 2,000 strongest of 5,459 patterns, and 312 of them are of 2024."
 */
export function flagsOfYearAnswer(
  count: number,
  held: number,
  total: number,
  year: string,
): string {
  const list = `The list holds the ${formatCount(held)} strongest of ${countOf(total, "pattern")}`;
  if (count === 0) return `${list}, and none of them is of ${year}.`;
  if (count === 1) return `${list}, and 1 of them is of ${year}.`;
  return `${list}, and ${formatCount(count)} of them are of ${year}.`;
}
