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

/** The acronym in brackets at the end of a department's name in the budget. */
const TRAILING_BRACKETS = /\s*\([^()]*\)\s*$/;

/**
 * Matches the rows of the audit report to the budget agencies by name.
 * The report numbers its agencies itself and carries no budget code, so the name is the only shared field.
 */
export function matchAuditRows(
  agencies: ReadonlyArray<BudgetAgency>,
  rows: ReadonlyArray<AuditRow>,
): { matched: Array<AuditMatch>; unmatched: Array<AuditRow> } {
  const inDepartment = new Map<string, string>();
  const byName = new Map<string, Array<string>>();
  for (let i = 0, len = agencies.length; i < len; i++) {
    const agency = agencies[i];
    if (agency == null) continue;
    const department = looseKey(
      agency.departmentName.replace(TRAILING_BRACKETS, ""),
    );
    const name = looseKey(agency.name);
    const key = `${department}|${name}`;
    if (!inDepartment.has(key)) inDepartment.set(key, agency.id);
    const ids = byName.get(name);
    if (ids == null) byName.set(name, [agency.id]);
    else ids.push(agency.id);
  }
  // Every department has an "Office of the Secretary", so the name alone says nothing.
  const secretary = looseKey("Office of the Secretary");

  const matched: Array<AuditMatch> = [];
  const unmatched: Array<AuditRow> = [];
  const taken = new Set<string>();
  for (let i = 0, len = rows.length; i < len; i++) {
    const row = rows[i];
    if (row == null || row.level !== "agency") continue;
    const name = looseKey(row.name);
    let agencyId = inDepartment.get(`${looseKey(row.departmentName)}|${name}`);
    let link = SAME_DEPARTMENT;
    if (agencyId == null && name !== secretary) {
      const ids = byName.get(name);
      if (ids != null && ids.length === 1) {
        agencyId = ids[0];
        link = OTHER_DEPARTMENT;
      }
    }
    if (agencyId == null) {
      unmatched.push(row);
      continue;
    }
    // One agency has one row for a year. A second row with the same name is another unit of the report.
    const slot = `${row.year}|${agencyId}`;
    if (taken.has(slot)) {
      unmatched.push(row);
      continue;
    }
    taken.add(slot);
    matched.push({ agencyId, link, row });
  }
  return { matched, unmatched };
}
