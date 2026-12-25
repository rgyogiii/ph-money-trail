import { type DuckDBConnection } from "@duckdb/node-api";
import { type BudgetLineRow } from "../match/budget-lines";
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

/** The names of one agency and of its department over the years, oldest first. A set keeps the order of its entries. */
interface AgencyNames {
  id: string;
  departmentId: string;
  /** The name of the newest year that states one. */
  name: string;
  names: Set<string>;
  departmentName: string;
  departmentNames: Set<string>;
}

/** Gives each agency its newest name and its earlier ones. An agency with no name is left out, with its amounts. */
function namedAgencies(
  entries: Iterable<AgencyNames>,
  amounts: Map<string, Map<number, number>>,
): Array<BudgetAgency> {
  const agencies: Array<BudgetAgency> = [];
  for (const entry of entries) {
    const { id, name, departmentId, departmentName } = entry;
    if (name === "" || departmentName === "") {
      amounts.delete(id);
      continue;
    }
    // An agency can take an earlier name again, so the current name can also stand among the earlier ones.
    entry.names.delete(name);
    entry.departmentNames.delete(departmentName);
    agencies.push({
      id,
      name,
      departmentId,
      departmentName,
      formerNames: [...entry.names],
      formerDepartmentNames: [...entry.departmentNames],
    });
  }
  return agencies;
}

/** Reads the budget dataset. An agency takes the name of its newest year, and an agency with no name is left out. */
export async function readBudget(
  connection: DuckDBConnection,
  path: string,
): Promise<BudgetData> {
  const rows = await readRows(connection, BUDGET_SQL, { path });
  const entries = new Map<string, AgencyNames>();
  const amounts = new Map<string, Map<number, number>>();
  for (let i = 0, len = rows.length; i < len; i++) {
    const row = rows[i];
    if (row == null) continue;
    const department = textOf(row.department);
    const agency = textOf(row.agency);
    const year = numberOf(row.year);
    if (department == null || agency == null || year == null) continue;
    const id = `${department}-${agency}`;

    let entry = entries.get(id);
    if (entry == null) {
      entry = {
        id,
        departmentId: department,
        name: "",
        names: new Set(),
        departmentName: "",
        departmentNames: new Set(),
      };
      entries.set(id, entry);
    }
    // The rows come oldest year first, so a later name replaces an earlier one.
    const agencyName = textOf(row.agency_name);
    if (agencyName != null) {
      entry.name = agencyName.trim();
      entry.names.add(entry.name);
    }
    const departmentName = textOf(row.department_name);
    if (departmentName != null) {
      entry.departmentName = departmentName.trim();
      entry.departmentNames.add(entry.departmentName);
    }

    const thousands = numberOf(row.thousands);
    if (thousands == null) continue;
    let years = amounts.get(id);
    if (years == null) {
      years = new Map<number, number>();
      amounts.set(id, years);
    }
    years.set(year, Math.round(thousands * THOUSAND));
  }
  return { agencies: namedAgencies(entries.values(), amounts), amounts };
}

/**
 * One row for each year, title and line of a department. A line is a programme code with its operating unit.
 * The files of 2020 and 2021 state no level, so a row with no level counts as a line.
 * A sum of 0 is a heading and not a line: the dataset repeats the title of a line above it, without an amount.
 */
const LINES_SQL = `
  SELECT
    CAST(year AS INTEGER) AS year,
    trim(dsc) AS title,
    coalesce(prexc_fpap_id, '') || '|' || coalesce(operunit, '') AS line,
    CAST(sum(amt) AS DOUBLE) AS thousands
  FROM read_parquet($path)
  WHERE department = $department
    AND (prexc_level = '7' OR prexc_level IS NULL)
    AND dsc IS NOT NULL AND dsc <> 'nan'
    AND year IS NOT NULL
  GROUP BY 1, 2, 3
  HAVING sum(amt) <> 0
  ORDER BY 1, 2, 3
`;

/** Reads the budget lines of one department, by year, title and line in ascending order, with amounts in pesos. */
export async function readBudgetLines(
  connection: DuckDBConnection,
  path: string,
  department: string,
): Promise<Array<BudgetLineRow>> {
  const rows = await readRows(connection, LINES_SQL, { path, department });
  const result: Array<BudgetLineRow> = [];
  for (let i = 0, len = rows.length; i < len; i++) {
    const row = rows[i];
    if (row == null) continue;
    const year = numberOf(row.year);
    const title = textOf(row.title);
    const line = textOf(row.line);
    if (year == null || title == null || line == null) continue;
    const amount = Math.round((numberOf(row.thousands) ?? 0) * THOUSAND);
    result.push({ year, title, line, amount });
  }
  return result;
}
