import { looseKey } from "../match/normalize";
import { type BudgetAgency } from "../match/offices";
import { type Link } from "../model/records";

/** One row of the audit commission's annual financial report. */
export interface AuditRow {
  /** The year of the report. */
  year: number;
  /** The department as the report prints it. */
  departmentName: string;
  /** The agency as the report prints it. */
  name: string;
  /** The level of the row: `agency`, `department` or `grand_total`. */
  level: string;
  /** The appropriations in pesos. */
  assigned: number | null;
  /** The allotments in pesos. */
  released: number | null;
  /** The obligations in pesos. */
  committed: number | null;
  /** The disbursements in pesos. */
  paid: number | null;
  /** The page of the report that holds the row. */
  page: number | null;
}

/** An audit row with the budget agency it belongs to. */
export interface AuditMatch {
  /** The budget agency's id. */
  agencyId: string;
  /** How the build matched the row. */
  link: Link;
  /** The audit row. */
  row: AuditRow;
}

/** The link of a row whose department and name both match. */
const SAME_DEPARTMENT: Link = {
  method: "Same name in the same department of the audit report",
  score: 1,
};

/** The link of a row whose name matches one agency of another department. */
const OTHER_DEPARTMENT: Link = {
  method: "Same name, in another department of the audit report",
  score: 0.9,
};

/** The link of a row that matches only with a name that the agency or its department had in an earlier budget. */
const EARLIER_NAME: Link = {
  method: "Same name as an earlier name in the budget",
  score: 0.95,
};

/** The acronym in brackets at the end of a name in the budget. The report prints most names without it. */
const TRAILING_BRACKETS = /\s*\([^()]*\)\s*$/;

/** Every department has an "Office of the Secretary", so the name alone says nothing. */
const SECRETARY = looseKey("Office of the Secretary");

/** The amounts of the budget law, by agency id and then by year. */
type BudgetAmounts = ReadonlyMap<string, ReadonlyMap<number, number>>;

/** The ids of the budget agencies by the names that a row can carry. */
interface AuditIndex {
  /** By department and name of the newest budget. */
  current: Map<string, Array<string>>;
  /** By department and name, when one of the two is of an earlier budget. */
  former: Map<string, Array<string>>;
  /** By the name of the newest budget alone. */
  byName: Map<string, Array<string>>;
}

function withoutBrackets(name: string): string {
  return looseKey(name.replace(TRAILING_BRACKETS, ""));
}

/** The keys of an agency's name: whole, and without the acronym at the end. */
function nameKeysOf(name: string): ReadonlySet<string> {
  return new Set([looseKey(name), withoutBrackets(name)]);
}

function addId(map: Map<string, Array<string>>, key: string, id: string) {
  const ids = map.get(key);
  if (ids == null) map.set(key, [id]);
  else if (!ids.includes(id)) ids.push(id);
}

function indexAgencies(agencies: ReadonlyArray<BudgetAgency>): AuditIndex {
  const index: AuditIndex = {
    current: new Map(),
    former: new Map(),
    byName: new Map(),
  };
  for (let i = 0, len = agencies.length; i < len; i++) {
    const agency = agencies[i];
    if (agency == null) continue;
    const { id, name, departmentName } = agency;
    for (const key of nameKeysOf(name)) addId(index.byName, key, id);
    const names = [name, ...agency.formerNames];
    const departments = [departmentName, ...agency.formerDepartmentNames];
    for (const department of departments) {
      for (const agencyName of names) {
        const isCurrent = department === departmentName && agencyName === name;
        const map = isCurrent ? index.current : index.former;
        for (const key of nameKeysOf(agencyName)) {
          addId(map, `${withoutBrackets(department)}|${key}`, id);
        }
      }
    }
  }
  return index;
}

/** Finds the agency of a row: by its current names, then by an earlier name, then by its name in any department. */
function matchRow(
  index: AuditIndex,
  row: AuditRow,
  amounts: BudgetAmounts,
): AuditMatch | null {
  const name = looseKey(row.name);
  const key = `${looseKey(row.departmentName)}|${name}`;
  const current = index.current.get(key);
  if (current != null) {
    // Two codes of one department can share a name when the budget moves an agency to a new code. The code with the
    // money of the year is the agency of the row.
    const funded = current.find(
      (id) => (amounts.get(id)?.get(row.year) ?? 0) > 0,
    );
    const agencyId = funded ?? current[0];
    if (agencyId != null) return { agencyId, link: SAME_DEPARTMENT, row };
  }
  const [former, ...moreFormer] = index.former.get(key) ?? [];
  if (former != null && moreFormer.length === 0) {
    return { agencyId: former, link: EARLIER_NAME, row };
  }
  if (name === SECRETARY) return null;
  const [other, ...moreOthers] = index.byName.get(name) ?? [];
  if (other == null || moreOthers.length > 0) return null;
  return { agencyId: other, link: OTHER_DEPARTMENT, row };
}

/** The year of an agency that a row fills. */
function slotOf({ agencyId, row }: AuditMatch): string {
  return `${row.year}|${agencyId}`;
}

/**
 * Matches the rows of the audit report to the budget agencies by name.
 * The report numbers its agencies itself and carries no budget code, so the name is the only shared field.
 * The first row of a year wins, but a row with an earlier name never wins over a row with a current name.
 */
export function matchAuditRows(
  agencies: ReadonlyArray<BudgetAgency>,
  rows: ReadonlyArray<AuditRow>,
  amounts: BudgetAmounts = new Map(),
): { matched: Array<AuditMatch>; unmatched: Array<AuditRow> } {
  const index = indexAgencies(agencies);
  const found: Array<{ row: AuditRow; match: AuditMatch | null }> = [];
  const current = new Set<string>();
  for (let i = 0, len = rows.length; i < len; i++) {
    const row = rows[i];
    if (row == null || row.level !== "agency") continue;
    const match = matchRow(index, row, amounts);
    found.push({ row, match });
    if (match != null && match.link !== EARLIER_NAME)
      current.add(slotOf(match));
  }

  const matched: Array<AuditMatch> = [];
  const unmatched: Array<AuditRow> = [];
  const taken = new Set<string>();
  for (let i = 0, len = found.length; i < len; i++) {
    const entry = found[i];
    if (entry == null) continue;
    const { row, match } = entry;
    // One agency has one row for a year. A second row that leads to it is another unit of the report.
    if (match == null || taken.has(slotOf(match))) {
      unmatched.push(row);
      continue;
    }
    // The report can list a unit under a name that the whole agency had before, above the row of the agency.
    if (match.link === EARLIER_NAME && current.has(slotOf(match))) {
      unmatched.push(row);
      continue;
    }
    taken.add(slotOf(match));
    matched.push(match);
  }
  return { matched, unmatched };
}
