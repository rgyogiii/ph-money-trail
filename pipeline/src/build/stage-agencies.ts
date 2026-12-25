import { lowSpending, type YearAmounts } from "../flags/budget";
import { type AuditMatch } from "../links/audit";
import { type BudgetAgency, isCentralOffice } from "../match/offices";
import { type NoAwardsRow } from "../model/files";
import { agencyRecordId, bucketOf } from "../model/ids";
import {
  type AuditAmounts,
  type AwardSummary,
  BUDGET_YEARS,
  type Link,
  type OfficeKind,
  type OfficeRecord,
  type OfficeRef,
  type OfficeYear,
  type ProjectYear,
} from "../model/records";
import { addCoverage, BUCKETS, type BuildContext } from "./context";
import { streamAwardGroups } from "./store";
import { summarizeAwards } from "./summary";
import { mergeYears } from "./years";

/** How many of its offices the record of a budget agency lists. */
const MEMBER_LIMIT = 200;

/** The department codes of the budget whose agencies are not national agencies. */
const DEPARTMENT_KINDS: Readonly<Record<string, OfficeKind>> = {
  "08": "state-university",
  "35": "government-corporation",
};

/** The department code of public works, whose central office carries the DPWH projects. */
export const PUBLIC_WORKS_DEPARTMENT = "18";

/** The name a page shows for a budget agency. The central office of a department carries the department's name. */
export function agencyName(agency: BudgetAgency): string {
  if (isCentralOffice(agency)) return agency.departmentName;
  return agency.name;
}

/** What the awards of the offices of one agency add up to. */
interface AgencyAwards {
  /** The summary of each year. */
  years: Map<number, AwardSummary>;
  /** The count of awards with no year. */
  undated: number;
  /** The sum over all years. */
  total: number;
  /** The count over all years. */
  count: number;
}

/** Adds up the awards of the offices of each agency, one agency and year at a time. */
async function readAgencyAwards(
  context: BuildContext,
  contractorId: (key: string) => string,
): Promise<Map<string, AgencyAwards>> {
  const result = new Map<string, AgencyAwards>();
  const groups = streamAwardGroups(context.connection, "agencyYear");
  for await (const group of groups) {
    const separator = group.key.indexOf("|");
    const agencyId = group.key.slice(0, separator);
    const yearText = group.key.slice(separator + 1);
    let entry = result.get(agencyId);
    if (entry == null) {
      entry = { years: new Map(), undated: 0, total: 0, count: 0 };
      result.set(agencyId, entry);
    }
    const summary = summarizeAwards(group.awards, contractorId);
    entry.total += summary.total;
    entry.count += summary.count;
    if (yearText === "") entry.undated += summary.count;
    else entry.years.set(Number(yearText), summary);
  }
  return result;
}

/** Groups the matched audit rows by agency and year. The newest year's link stands for the agency. */
function groupAudit(
  matches: ReadonlyArray<AuditMatch>,
): Map<
  string,
  { years: Map<number, AuditAmounts>; link: Link; newest: number }
> {
  const result = new Map<
    string,
    { years: Map<number, AuditAmounts>; link: Link; newest: number }
  >();
  for (let i = 0, len = matches.length; i < len; i++) {
    const match = matches[i];
    if (match == null) continue;
    let entry = result.get(match.agencyId);
    if (entry == null) {
      entry = { years: new Map(), link: match.link, newest: match.row.year };
      result.set(match.agencyId, entry);
    }
    if (match.row.year >= entry.newest) {
      entry.newest = match.row.year;
      entry.link = match.link;
    }
    entry.years.set(match.row.year, {
      assigned: match.row.assigned,
      released: match.row.released,
      committed: match.row.committed,
      paid: match.row.paid,
      page: match.row.page,
      printedName: match.row.name,
    });
  }
  return result;
}

/** Lists the PhilGEPS offices of each agency, largest first. */
function groupMembers(context: BuildContext): Map<string, Array<OfficeRef>> {
  const members = new Map<string, Array<OfficeRef>>();
  for (const info of context.offices.values()) {
    if (info.agency == null) continue;
    const ref = {
      id: info.id,
      name: info.name,
      total: info.total,
      count: info.count,
    };
    const list = members.get(info.agency.id);
    if (list == null) members.set(info.agency.id, [ref]);
    else list.push(ref);
  }
  for (const list of members.values()) {
    list.sort((left, right) => right.total - left.total);
  }
  return members;
}

/** The agency and year that the start screen may show as its example. */
interface ExampleCandidate {
  officeId: string;
  year: number;
  total: number;
}

/** Returns the year with the largest awards and all four amounts known, among `current` and the years of one agency. */
function pickExample(
  officeId: string,
  years: ReadonlyArray<OfficeYear>,
  current: ExampleCandidate | null,
): ExampleCandidate | null {
  let best = current;
  for (let i = 0, len = years.length; i < len; i++) {
    const year = years[i];
    if (year?.audit == null) continue;
    const total = year.awards?.total ?? 0;
    if (total > (best?.total ?? 0) && year.audit.paid != null) {
      best = { officeId, year: year.year, total };
    }
  }
  return best;
}

/** The released and paid amounts of the years that have an audit row. */
function auditedAmounts(years: ReadonlyArray<OfficeYear>): Array<YearAmounts> {
  const amounts: Array<YearAmounts> = [];
  for (let i = 0, len = years.length; i < len; i++) {
    const year = years[i];
    if (year?.audit == null) continue;
    amounts.push({
      year: year.year,
      released: year.audit.released,
      paid: year.audit.paid,
    });
  }
  return amounts;
}

/** What the records of the budget agencies are made from. */
interface AgencySources {
  awards: ReadonlyMap<string, AgencyAwards>;
  audit: ReturnType<typeof groupAudit>;
  members: ReadonlyMap<string, Array<OfficeRef>>;
  projectYears: ReadonlyArray<ProjectYear>;
}

/** Makes the record of one budget agency. It also runs the low-spending rule and adds its flags to the flag book. */
function agencyRecord(
  context: BuildContext,
  agency: BudgetAgency,
  sources: AgencySources,
): OfficeRecord {
  const id = agencyRecordId(agency.id);
  const name = agencyName(agency);
  const audit = sources.audit.get(agency.id) ?? null;
  const awards = sources.awards.get(agency.id) ?? null;
  const years = mergeYears(
    context.budget.amounts.get(agency.id) ?? new Map<number, number>(),
    audit?.years ?? new Map<number, AuditAmounts>(),
    awards?.years ?? new Map<number, AwardSummary>(),
  );

  context.book.add(lowSpending({ id, name }, auditedAmounts(years)), id);
  const found = context.book.forAgency(id);

  const list = sources.members.get(agency.id) ?? [];
  const implementsProjects =
    agency.departmentId === PUBLIC_WORKS_DEPARTMENT && isCentralOffice(agency);
  return {
    id,
    name,
    kind: DEPARTMENT_KINDS[agency.departmentId] ?? "national-agency",
    kindLink: {
      method: `The budget law lists it under "${agency.departmentName}"`,
      score: 1,
    },
    agency,
    agencyLink: { method: "The code of the budget law", score: 1 },
    auditLink: audit?.link ?? null,
    members: list.slice(0, MEMBER_LIMIT),
    memberCount: list.length,
    place: null,
    hasProjects: implementsProjects,
    projectYears: implementsProjects ? [...sources.projectYears] : [],
    years,
    undatedAwards: awards?.undated ?? 0,
    flags: found.flags,
    flagCount: found.count,
  };
}

/**
 * Writes the record of each budget agency: the budget law, the audit amounts, and the awards of its offices.
 * It returns the records, the agencies with no award, and the example for the start screen.
 */
export async function writeAgencies(
  context: BuildContext,
  auditMatches: ReadonlyArray<AuditMatch>,
  projectYears: ReadonlyArray<ProjectYear>,
  contractorId: (key: string) => string,
): Promise<{
  records: Array<OfficeRecord>;
  noAwards: Array<NoAwardsRow>;
  example: { officeId: string; year: number } | null;
}> {
  const sources: AgencySources = {
    awards: await readAgencyAwards(context, contractorId),
    audit: groupAudit(auditMatches),
    members: groupMembers(context),
    projectYears,
  };
  const records: Array<OfficeRecord> = [];
  const noAwards: Array<NoAwardsRow> = [];
  let best: ExampleCandidate | null = null;

  const agencies = context.budget.agencies;
  for (let i = 0, len = agencies.length; i < len; i++) {
    const agency = agencies[i];
    if (agency == null) continue;
    const record = agencyRecord(context, agency, sources);
    records.push(record);
    const { id, name } = record;
    best = pickExample(id, record.years, best);
    context.writer.add(
      `offices/${bucketOf(id, BUCKETS.offices)}.json`,
      id,
      record,
    );
    addCoverage(context, record);
    const awards = sources.awards.get(agency.id) ?? null;
    const total = awards?.total ?? 0;
    const count = awards?.count ?? 0;
    context.officeSearch.push([id, name, record.kind, total, count]);
    if (count === 0) {
      const budgetLaw = context.budget.amounts.get(agency.id);
      noAwards.push({
        id,
        name,
        departmentName: agency.departmentName,
        budgetLaw: budgetLaw?.get(BUDGET_YEARS.last) ?? null,
        matched: record.memberCount > 0,
      });
    }
  }
  let example: { officeId: string; year: number } | null = null;
  if (best != null) example = { officeId: best.officeId, year: best.year };
  return { records, noAwards, example };
}
