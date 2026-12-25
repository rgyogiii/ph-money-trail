import {
  type OverviewAgency,
  type OverviewFile,
  type OverviewGroup,
  type OverviewYear,
} from "../model/files";
import { compareText } from "../model/order";
import {
  BUDGET_YEARS,
  type BudgetAgencyRef,
  type OfficeRecord,
  type OfficeYear,
} from "../model/records";

/**
 * The names that the budget data gives to its funds, each with the name that a page shows.
 * The data files these funds under the codes of Congress and of agrarian reform, whose own budgets are far smaller.
 */
const FUND_NAMES: ReadonlyMap<string, string> = new Map([
  ["New General Appropriations", "Special purpose funds"],
  ["Automatic Appropriations", "Automatic appropriations"],
]);

function isBudgetYear(year: number): boolean {
  return year >= BUDGET_YEARS.first && year <= BUDGET_YEARS.last;
}

function byId(left: { id: string }, right: { id: string }): number {
  return compareText(left.id, right.id);
}

/** The group of an agency: its department, or the funds under the code of that department. */
function groupOf(agency: BudgetAgencyRef): OverviewGroup {
  const fundName = FUND_NAMES.get(agency.departmentName);
  if (fundName != null) {
    return { id: `${agency.departmentId}-funds`, name: fundName, isFund: true };
  }
  return {
    id: agency.departmentId,
    name: agency.departmentName,
    isFund: false,
  };
}

function yearsOf(years: ReadonlyArray<OfficeYear>): Array<OverviewYear> {
  const rows: Array<OverviewYear> = [];
  for (let i = 0, len = years.length; i < len; i++) {
    const item = years[i];
    if (item == null || !isBudgetYear(item.year)) continue;
    const { year, budgetLaw, audit, awards } = item;
    if (budgetLaw == null && audit == null && awards == null) continue;
    rows.push([
      year,
      budgetLaw,
      audit?.assigned ?? null,
      audit?.paid ?? null,
      awards?.total ?? 0,
      awards?.count ?? 0,
    ]);
  }
  return rows.sort((left, right) => left[0] - right[0]);
}

/**
 * Makes the overview of the whole budget from the records of the budget agencies, the awards of each year and what is
 * typical for the offices of each size.
 */
export function overviewOf(
  records: ReadonlyArray<OfficeRecord>,
  awards: OverviewFile["awards"],
  topShares: OverviewFile["topShares"],
): OverviewFile {
  const groups = new Map<string, OverviewGroup>();
  const agencies: Array<OverviewAgency> = [];
  for (let i = 0, len = records.length; i < len; i++) {
    const record = records[i];
    if (record?.agency == null) continue;
    const years = yearsOf(record.years);
    if (years.length === 0) continue;
    const group = groupOf(record.agency);
    groups.set(group.id, group);
    agencies.push({
      id: record.id,
      name: record.name,
      groupId: group.id,
      years,
    });
  }
  return {
    groups: [...groups.values()].sort(byId),
    agencies: agencies.sort(byId),
    awards: awards
      .filter(([year]) => isBudgetYear(year))
      .sort((left, right) => left[0] - right[0]),
    topShares,
  };
}
