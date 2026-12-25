/** The budget at a glance: what each department and each agency gets in one year, from the overview file. */
import {
  type OverviewAgency,
  type OverviewFile,
  type OverviewGroup,
  type OverviewYear,
} from "@ph-money-trail/pipeline/model/files";
import { compareText } from "@ph-money-trail/pipeline/model/order";
import { hrefOf } from "./route";

/** One box of the budget map, or one row of a list of departments or agencies. */
export interface BudgetPart {
  id: string;
  name: string;
  /** The page that the box opens. */
  href: string;
  /** The amount of the budget law in pesos, or `null` when no part of it is known. */
  budget: number | null;
  /** The paid amount as a share of the assigned amount, or `null`. */
  spent: number | null;
  /** The assigned amount minus the paid amount in pesos. It is `null` when `spent` is. */
  unpaid: number | null;
  /** Whether it is money of a fund and not of an office. */
  isFund: boolean;
}

/** Finds the row of a year. An agency has at most seven years. */
function rowOf(agency: OverviewAgency, year: number): OverviewYear | null {
  return agency.years.find((row) => row[0] === year) ?? null;
}

/** How much of a budget may belong to agencies with no audit amounts before the paid share reads as unknown. */
const MAX_UNAUDITED = 0.1;

/**
 * Adds up the years of one or more agencies. Paid counts only where the assigned amount is known too.
 * Without the limit on the unaudited budget, one small agency could speak for a whole department.
 */
function amountsOf(
  rows: ReadonlyArray<OverviewYear>,
): Pick<BudgetPart, "budget" | "spent" | "unpaid"> {
  let budget: number | null = null;
  let unaudited = 0;
  let assignedSum = 0;
  let paidSum = 0;
  for (let i = 0, len = rows.length; i < len; i++) {
    const row = rows[i];
    if (row == null) continue;
    const [, budgetLaw, assigned, paid] = row;
    if (budgetLaw != null) budget = (budget ?? 0) + budgetLaw;
    if (assigned == null || paid == null) {
      unaudited += budgetLaw ?? 0;
      continue;
    }
    assignedSum += assigned;
    paidSum += paid;
  }
  const isCovered = unaudited <= (budget ?? 0) * MAX_UNAUDITED;
  if (!isCovered || assignedSum <= 0) {
    return { budget, spent: null, unpaid: null };
  }
  return {
    budget,
    spent: paidSum / assignedSum,
    unpaid: assignedSum - paidSum,
  };
}

/** Orders parts: largest budget first, unknown budgets last, then by id. */
function byBudget(left: BudgetPart, right: BudgetPart): number {
  const difference = (right.budget ?? -1) - (left.budget ?? -1);
  if (difference !== 0) return difference;
  return compareText(left.id, right.id);
}

/** Collects the agencies of each group, by the group's id. */
function agenciesByGroup(
  file: OverviewFile,
): Map<string, Array<OverviewAgency>> {
  const result = new Map<string, Array<OverviewAgency>>();
  for (let i = 0, len = file.agencies.length; i < len; i++) {
    const agency = file.agencies[i];
    if (agency == null) continue;
    const list = result.get(agency.groupId);
    if (list == null) result.set(agency.groupId, [agency]);
    else list.push(agency);
  }
  return result;
}

/** The only office of a department, or `null`. A page for a department with one office would show one box. */
export function onlyOffice(
  group: OverviewGroup,
  agencies: ReadonlyArray<OverviewAgency>,
): OverviewAgency | null {
  if (group.isFund || agencies.length !== 1) return null;
  return agencies[0] ?? null;
}

/** The years for which some agency has a budget law, newest first. */
export function overviewYears(file: OverviewFile): Array<number> {
  const years = new Set<number>();
  for (const agency of file.agencies) {
    for (const [year, budgetLaw] of agency.years) {
      if (budgetLaw != null) years.add(year);
    }
  }
  return [...years].sort((left, right) => right - left);
}

/** The year that a budget page opens with: the year of the real example, or else the newest year with a budget. */
export function startYear(
  file: OverviewFile,
  exampleYear: number | null,
): number | null {
  const years = overviewYears(file);
  if (exampleYear != null && years.includes(exampleYear)) return exampleYear;
  return years[0] ?? null;
}

/** The departments and groups of funds with data for a year, largest budget first. */
export function groupParts(
  file: OverviewFile,
  year: number,
): Array<BudgetPart> {
  const agencies = agenciesByGroup(file);
  const parts: Array<BudgetPart> = [];
  for (const group of file.groups) {
    const members = agencies.get(group.id) ?? [];
    const rows: Array<OverviewYear> = [];
    for (const agency of members) {
      const row = rowOf(agency, year);
      if (row != null) rows.push(row);
    }
    if (rows.length === 0) continue;
    const { id, name, isFund } = group;
    const office = onlyOffice(group, members);
    const href =
      office == null
        ? hrefOf({ view: "department", id, year })
        : hrefOf({ view: "office", id: office.id, year });
    parts.push({ id, name, href, isFund, ...amountsOf(rows) });
  }
  return parts.sort(byBudget);
}

/** The agencies of one group with data for a year, largest budget first. */
export function agencyParts(
  file: OverviewFile,
  groupId: string,
  year: number,
): Array<BudgetPart> {
  const isFund = file.groups.find((item) => item.id === groupId)?.isFund;
  const parts: Array<BudgetPart> = [];
  for (const agency of file.agencies) {
    if (agency.groupId !== groupId) continue;
    const row = rowOf(agency, year);
    if (row == null) continue;
    const { id, name } = agency;
    parts.push({
      id,
      name,
      href: hrefOf({ view: "office", id, year }),
      isFund: isFund === true,
      ...amountsOf([row]),
    });
  }
  return parts.sort(byBudget);
}

/** The count of the parts with a budget above 0. A budget law can list an agency and give it nothing. */
export function receivingCount(parts: ReadonlyArray<BudgetPart>): number {
  return parts.filter((part) => (part.budget ?? 0) > 0).length;
}

/** The sum of the known budgets, or `null` when none is known. */
export function totalBudget(parts: ReadonlyArray<BudgetPart>): number | null {
  let total: number | null = null;
  for (const { budget } of parts) {
    if (budget != null) total = (total ?? 0) + budget;
  }
  return total;
}
