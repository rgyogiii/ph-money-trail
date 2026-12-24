import { type DuckDBConnection } from "@duckdb/node-api";
import { type RawAward } from "../clean/awards";

/**
 * One row of the file is a line item, and one quarter can be in several export files.
 * The inner query counts the line items of each export file. The outer query keeps one row for each award.
 * `max()` picks a value where the rows of one award differ; in the 2025 file no award has two amounts or two offices.
 */
const AWARDS_SQL = `
  WITH per_file AS (
    SELECT
      award_reference_no AS ref,
      _source_file_id AS source_file,
      count(*) AS line_items,
      max(procuring_entity_name) AS office_name,
      max(award_title) AS award_title,
      max(notice_title) AS notice_title,
      max(awardee_organization_name) AS contractor_name,
      max(contract_amount) AS amount,
      max(approved_budget) AS approved_budget,
      max(award_date) AS award_date,
      max(bid_published_date) AS published_date,
      max(closing_date) AS closing_date,
      max(procurement_mode) AS procurement_mode,
      max(award_notice_status) AS notice_status
    FROM read_parquet($path)
    WHERE award_reference_no IS NOT NULL
    GROUP BY award_reference_no, _source_file_id
  )
  SELECT
    ref,
    max(office_name) AS office_name,
    coalesce(max(award_title), max(notice_title)) AS title,
    max(contractor_name) AS contractor_name,
    CAST(max(amount) AS DOUBLE) AS amount,
    CAST(max(approved_budget) AS DOUBLE) AS approved_budget,
    strftime(max(award_date), '%Y-%m-%d') AS award_date,
    strftime(max(published_date), '%Y-%m-%d') AS published_date,
    strftime(max(closing_date), '%Y-%m-%d') AS closing_date,
    max(procurement_mode) AS procurement_mode,
    max(notice_status) AS notice_status,
    CAST(max(line_items) AS INTEGER) AS line_items,
    CAST(count(*) AS INTEGER) AS source_files
  FROM per_file
  GROUP BY ref
  ORDER BY ref
`;

function textOf(value: unknown): string | null {
  if (typeof value === "string") return value;
  return null;
}

function numberOf(value: unknown): number | null {
  if (typeof value === "number") return value;
  return null;
}

/**
 * Reads the PhilGEPS file and yields one raw award for each award reference, by reference in ascending order.
 * The result is streamed, so the 4.9 million awards never sit in memory together.
 */
export async function* readRawAwards(
  connection: DuckDBConnection,
  path: string,
): AsyncGenerator<RawAward> {
  const result = await connection.stream(AWARDS_SQL, { path });
  for await (const rows of result.yieldRowObjectJson()) {
    for (let i = 0, len = rows.length; i < len; i++) {
      const row = rows[i];
      if (row == null) continue;
      const ref = textOf(row.ref);
      if (ref == null) continue;
      yield {
        ref,
        officeName: textOf(row.office_name),
        title: textOf(row.title),
        contractorName: textOf(row.contractor_name),
        amount: numberOf(row.amount),
        approvedBudget: numberOf(row.approved_budget),
        awardDate: textOf(row.award_date),
        publishedDate: textOf(row.published_date),
        closingDate: textOf(row.closing_date),
        mode: textOf(row.procurement_mode),
        status: textOf(row.notice_status),
        lineItems: numberOf(row.line_items) ?? 1,
        sourceFiles: numberOf(row.source_files) ?? 1,
      };
    }
  }
}
