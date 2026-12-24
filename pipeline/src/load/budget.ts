import { type DuckDBConnection } from "@duckdb/node-api";
import { type BudgetAgency } from "../match/offices";
import { numberOf, readRows, textOf } from "./duck";

/** The agencies of the budget dataset with the amount of the budget law for each year. */
export interface BudgetData {
  /** The agencies, by id in ascending order. */
  agencies: Array<BudgetAgency>;
  /** The amount of the budget law in pesos, by agency id and then by year. */
  amounts: Map<string, Map<number, number>>;
}

/** The dataset holds thousand pesos. Its card says pesos; `docs/decisions.md` records the check. */
const THOUSAND = 1000;

/**
 * One row for each agency and year. The dataset writes a missing name as the text `nan`.
 * A code that is not two digits (department) or three digits (agency) is a damaged row and is left out.
 */
const BUDGET_SQL = `
  SELECT
    department,
    agency,
    CAST(year AS INTEGER) AS year,
    CAST(sum(amt) AS DOUBLE) AS thousands,
    max(uacs_agy_dsc) FILTER (WHERE uacs_agy_dsc <> 'nan') AS agency_name,
    max(uacs_dpt_dsc) FILTER (WHERE uacs_dpt_dsc <> 'nan') AS department_name
  FROM read_parquet($path)
  WHERE regexp_full_match(department, '[0-9]{2}') AND regexp_full_match(agency, '[0-9]{3}')
  GROUP BY department, agency, year
  ORDER BY department, agency, year
`;

/** Reads the budget dataset. An agency takes the name of its newest year, and an agency with no name is left out. */
export async function readBudget(
  connection: DuckDBConnection,
  path: string,
): Promise<BudgetData> {
  const rows = await readRows(connection, BUDGET_SQL, { path });
  const names = new Map<string, BudgetAgency>();
  const amounts = new Map<string, Map<number, number>>();
  for (let i = 0, len = rows.length; i < len; i++) {
    const row = rows[i];
    if (row == null) continue;
    const department = textOf(row.department);
    const agency = textOf(row.agency);
    const year = numberOf(row.year);
    if (department == null || agency == null || year == null) continue;
    const id = `${department}-${agency}`;

    let entry = names.get(id);
    if (entry == null) {
      entry = { id, name: "", departmentId: department, departmentName: "" };
      names.set(id, entry);
    }
    // The rows come oldest year first, so a later name replaces an earlier one.
    const agencyName = textOf(row.agency_name);
    if (agencyName != null) entry.name = agencyName.trim();
    const departmentName = textOf(row.department_name);
    if (departmentName != null) entry.departmentName = departmentName.trim();

    const thousands = numberOf(row.thousands);
    if (thousands == null) continue;
    let years = amounts.get(id);
    if (years == null) {
      years = new Map<number, number>();
      amounts.set(id, years);
    }
    years.set(year, Math.round(thousands * THOUSAND));
  }

  const agencies: Array<BudgetAgency> = [];
  for (const agency of names.values()) {
    if (agency.name === "" || agency.departmentName === "") {
      amounts.delete(agency.id);
      continue;
    }
    agencies.push(agency);
  }
  return { agencies, amounts };
}
