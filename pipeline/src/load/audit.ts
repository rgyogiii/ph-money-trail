import { type DuckDBConnection } from "@duckdb/node-api";
import { type AuditRow } from "../links/audit";
import { numberOf, readRows, textOf } from "./duck";

const AUDIT_SQL = `
  SELECT
    CAST(fiscal_year AS INTEGER) AS year,
    raw_dept_name,
    raw_name,
    row_level,
    CAST(appropriations_total_php AS DOUBLE) AS assigned,
    CAST(allotments_total_php AS DOUBLE) AS released,
    CAST(obligations_total_php AS DOUBLE) AS committed,
    CAST(disbursements_total_php AS DOUBLE) AS paid,
    TRY_CAST(source_page AS INTEGER) AS page
  FROM read_parquet($path)
  ORDER BY fiscal_year, id
`;

/** Reads the rows of the audit dataset: the four amounts of each agency for each year, in pesos. */
export async function readAuditRows(
  connection: DuckDBConnection,
  path: string,
): Promise<Array<AuditRow>> {
  const rows = await readRows(connection, AUDIT_SQL, { path });
  const result: Array<AuditRow> = [];
  for (let i = 0, len = rows.length; i < len; i++) {
    const row = rows[i];
    if (row == null) continue;
    const year = numberOf(row.year);
    const name = textOf(row.raw_name);
    if (year == null || name == null) continue;
    result.push({
      year,
      departmentName: textOf(row.raw_dept_name) ?? "",
      name,
      level: textOf(row.row_level) ?? "",
      assigned: numberOf(row.assigned),
      released: numberOf(row.released),
      committed: numberOf(row.committed),
      paid: numberOf(row.paid),
      page: numberOf(row.page),
    });
  }
  return result;
}
