import { type DuckDBConnection } from "@duckdb/node-api";
import { type DpwhRow } from "../projects/dpwh";
import { numberOf, readRows, textOf } from "./duck";

const PROJECTS_SQL = `
  SELECT
    contractId,
    description,
    category,
    status,
    CAST(budget AS DOUBLE) AS budget,
    CAST(progress AS DOUBLE) AS progress,
    contractor,
    province,
    region,
    strftime(startDate, '%Y-%m-%d') AS startDate,
    strftime(completionDate, '%Y-%m-%d') AS completionDate,
    strftime(expiryDate, '%Y-%m-%d') AS expiryDate,
    infraYear,
    programName,
    sourceOfFunds,
    CAST(len(bidders) AS INTEGER) AS bidders
  FROM read_parquet($path)
  WHERE contractId IS NOT NULL
  ORDER BY contractId
`;

/** Reads the contracts of the DPWH dataset, by contract id in ascending order. A contract id is read once. */
export async function readDpwhRows(
  connection: DuckDBConnection,
  path: string,
): Promise<Array<DpwhRow>> {
  const rows = await readRows(connection, PROJECTS_SQL, { path });
  const result: Array<DpwhRow> = [];
  let previous: string | null = null;
  for (let i = 0, len = rows.length; i < len; i++) {
    const row = rows[i];
    if (row == null) continue;
    const contractId = textOf(row.contractId);
    // The rows are sorted, so a repeated id follows its first row.
    if (contractId == null || contractId === previous) continue;
    previous = contractId;
    result.push({
      contractId,
      description: textOf(row.description),
      category: textOf(row.category),
      status: textOf(row.status),
      budget: numberOf(row.budget),
      progress: numberOf(row.progress),
      contractor: textOf(row.contractor),
      province: textOf(row.province),
      region: textOf(row.region),
      startDate: textOf(row.startDate),
      completionDate: textOf(row.completionDate),
      expiryDate: textOf(row.expiryDate),
      infraYear: textOf(row.infraYear),
      programName: textOf(row.programName),
      sourceOfFunds: textOf(row.sourceOfFunds),
      bidders: numberOf(row.bidders),
    });
  }
  return result;
}
