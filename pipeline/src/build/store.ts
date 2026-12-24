import { type DuckDBAppender, type DuckDBConnection } from "@duckdb/node-api";
import { numberOf, type Row, streamRows, textOf } from "../load/duck";
import { type Award } from "../model/records";

/**
 * The cleaned awards live in a DuckDB table on disk while the build runs.
 * The build needs them three times in three orders (by office, by agency, by contractor), and 4.9 million awards do
 * not fit in memory as objects.
 */
const CREATE_SQL = `
  CREATE TABLE awards (
    ref VARCHAR,
    office_key VARCHAR,
    office_name VARCHAR,
    title VARCHAR,
    contractor_key VARCHAR,
    contractor_name VARCHAR,
    amount DOUBLE,
    approved_budget DOUBLE,
    award_date VARCHAR,
    year INTEGER,
    published_date VARCHAR,
    closing_date VARCHAR,
    mode VARCHAR,
    line_items INTEGER
  );
  CREATE TABLE office_agency (office_key VARCHAR, agency_id VARCHAR);
`;

/** Makes the empty tables. */
export async function createTables(connection: DuckDBConnection) {
  await connection.run(CREATE_SQL);
}

function appendText(appender: DuckDBAppender, value: string | null) {
  if (value == null) appender.appendNull();
  else appender.appendVarchar(value);
}

function appendNumber(appender: DuckDBAppender, value: number | null) {
  if (value == null) appender.appendNull();
  else appender.appendDouble(value);
}

/** Adds one award to the table. The order of the calls is the order of the columns. */
export function appendAward(appender: DuckDBAppender, award: Award) {
  appender.appendVarchar(award.ref);
  appender.appendVarchar(award.officeKey);
  appender.appendVarchar(award.officeName);
  appendText(appender, award.title);
  appendText(appender, award.contractorKey);
  appendText(appender, award.contractorName);
  appendNumber(appender, award.amount);
  appendNumber(appender, award.approvedBudget);
  appendText(appender, award.awardDate);
  if (award.year == null) appender.appendNull();
  else appender.appendInteger(award.year);
  appendText(appender, award.publishedDate);
  appendText(appender, award.closingDate);
  appendText(appender, award.mode);
  appender.appendInteger(award.lineItems);
  appender.endRow();
}

/** Stores which budget agency each matched office belongs to, for the pass that adds up the awards of an agency. */
export async function storeOfficeAgencies(
  connection: DuckDBConnection,
  pairs: Iterable<readonly [officeKey: string, agencyId: string]>,
) {
  const appender = await connection.createAppender("office_agency");
  for (const [officeKey, agencyId] of pairs) {
    appender.appendVarchar(officeKey);
    appender.appendVarchar(agencyId);
    appender.endRow();
  }
  appender.closeSync();
}

function toAward(row: Row): Award | null {
  const ref = textOf(row.ref);
  const officeKey = textOf(row.office_key);
  const officeName = textOf(row.office_name);
  if (ref == null || officeKey == null || officeName == null) return null;
  return {
    ref,
    officeKey,
    officeName,
    title: textOf(row.title),
    contractorKey: textOf(row.contractor_key),
    contractorName: textOf(row.contractor_name),
    amount: numberOf(row.amount),
    approvedBudget: numberOf(row.approved_budget),
    awardDate: textOf(row.award_date),
    year: numberOf(row.year),
    publishedDate: textOf(row.published_date),
    closingDate: textOf(row.closing_date),
    mode: textOf(row.mode),
    lineItems: numberOf(row.line_items) ?? 1,
  };
}

/** The three orders in which the build reads the awards. Each query names its group in `group_key`. */
const GROUP_SQL = {
  office: `
    SELECT *, office_key AS group_key FROM awards
    ORDER BY office_key, ref`,
  // One group is one agency and one year, because all awards of a large department do not fit in memory.
  agencyYear: `
    SELECT a.*, m.agency_id || '|' || coalesce(CAST(a.year AS VARCHAR), '') AS group_key
    FROM awards a JOIN office_agency m ON m.office_key = a.office_key
    ORDER BY m.agency_id, a.year, a.ref`,
  contractor: `
    SELECT *, contractor_key AS group_key FROM awards
    WHERE contractor_key IS NOT NULL
    ORDER BY contractor_key, ref`,
} as const satisfies Record<string, string>;

/** The name of one order of `GROUP_SQL`. */
export type AwardGrouping = keyof typeof GROUP_SQL;

/** Reads the awards in one order and yields them group by group. Only one group is in memory at a time. */
export async function* streamAwardGroups(
  connection: DuckDBConnection,
  grouping: AwardGrouping,
): AsyncGenerator<{ key: string; awards: Array<Award> }> {
  let key: string | null = null;
  let awards: Array<Award> = [];
  for await (const row of streamRows(connection, GROUP_SQL[grouping])) {
    const award = toAward(row);
    const groupKey = textOf(row.group_key);
    if (award == null || groupKey == null) continue;
    if (key != null && groupKey !== key) {
      yield { key, awards };
      awards = [];
    }
    key = groupKey;
    awards.push(award);
  }
  if (key != null) yield { key, awards };
}

/** One office name of the awards table with its totals. */
export interface OfficeTotals {
  /** The office key. */
  key: string;
  /** The most frequent spelling of the name. */
  name: string;
  /** The count of awards. */
  count: number;
  /** The sum of the known contract amounts. */
  total: number;
}

/** Reads every office of the awards table, largest sum first. */
export async function readOfficeTotals(
  connection: DuckDBConnection,
): Promise<Array<OfficeTotals>> {
  const result: Array<OfficeTotals> = [];
  // The name is the most frequent spelling. A tie goes to the spelling that sorts first, so every build picks the same one.
  const sql = `
    WITH names AS (
      SELECT office_key, office_name
      FROM awards
      WHERE office_name IS NOT NULL
      GROUP BY office_key, office_name
      QUALIFY row_number() OVER (PARTITION BY office_key ORDER BY count(*) DESC, office_name) = 1
    ),
    totals AS (
      -- A sum of doubles depends on the order of the rows, which differs between runs. A sum of decimals does not.
      SELECT office_key, CAST(count(*) AS INTEGER) AS award_count,
        CAST(coalesce(sum(CAST(amount AS DECIMAL(38, 4))), 0) AS DOUBLE) AS total
      FROM awards GROUP BY office_key
    )
    SELECT totals.office_key, names.office_name, totals.award_count, totals.total
    FROM totals LEFT JOIN names ON names.office_key = totals.office_key
    ORDER BY totals.total DESC, totals.office_key`;
  for await (const row of streamRows(connection, sql)) {
    const key = textOf(row.office_key);
    if (key == null) continue;
    result.push({
      key,
      name: textOf(row.office_name) ?? key,
      count: numberOf(row.award_count) ?? 0,
      total: numberOf(row.total) ?? 0,
    });
  }
  return result;
}

/** Reads the sum of the known amounts and the count of the awards of each year, over every office, oldest first. */
export async function readYearTotals(
  connection: DuckDBConnection,
): Promise<Array<[year: number, total: number, count: number]>> {
  const result: Array<[year: number, total: number, count: number]> = [];
  // The sum is over decimals for the same reason as in `readOfficeTotals`.
  const sql = `
    SELECT year, CAST(count(*) AS INTEGER) AS award_count,
      CAST(coalesce(sum(CAST(amount AS DECIMAL(38, 4))), 0) AS DOUBLE) AS total
    FROM awards WHERE year IS NOT NULL GROUP BY year ORDER BY year`;
  for await (const row of streamRows(connection, sql)) {
    const year = numberOf(row.year);
    if (year == null) continue;
    result.push([
      year,
      numberOf(row.total) ?? 0,
      numberOf(row.award_count) ?? 0,
    ]);
  }
  return result;
}

/** Reads every spelling of every contractor with the count of awards under it. */
export async function readSpellings(
  connection: DuckDBConnection,
): Promise<Map<string, Array<{ name: string; count: number }>>> {
  const result = new Map<string, Array<{ name: string; count: number }>>();
  const sql = `
    SELECT contractor_key, contractor_name, CAST(count(*) AS INTEGER) AS award_count
    FROM awards WHERE contractor_key IS NOT NULL AND contractor_name IS NOT NULL
    GROUP BY contractor_key, contractor_name
    ORDER BY contractor_key, award_count DESC, contractor_name`;
  for await (const row of streamRows(connection, sql)) {
    const key = textOf(row.contractor_key);
    const name = textOf(row.contractor_name);
    if (key == null || name == null) continue;
    const spelling = { name, count: numberOf(row.award_count) ?? 0 };
    const list = result.get(key);
    if (list == null) result.set(key, [spelling]);
    else list.push(spelling);
  }
  return result;
}
