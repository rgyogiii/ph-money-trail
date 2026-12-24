import { type DuckDBConnection, type DuckDBValue } from "@duckdb/node-api";

/** One row of a query, with its values as JSON. A query casts its numbers, because a BIGINT arrives as text. */
export type Row = Record<string, unknown>;

/** The named values of a prepared query. Every value from outside the code goes through here, never into the SQL text. */
export type QueryValues = Record<string, DuckDBValue>;

/** Reads a column as text, or `null` when it holds none. */
export function textOf(value: unknown): string | null {
  if (typeof value === "string") return value;
  return null;
}

/** Reads a column as a number, or `null` when it holds none. */
export function numberOf(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  return null;
}

/** Runs a query and returns all of its rows. Use it for small results only. */
export async function readRows(
  connection: DuckDBConnection,
  sql: string,
  values?: QueryValues,
): Promise<Array<Row>> {
  const reader = await connection.runAndReadAll(sql, values);
  return reader.getRowObjectsJson();
}

/** Runs a query and yields its rows one by one, so a large result never sits in memory. */
export async function* streamRows(
  connection: DuckDBConnection,
  sql: string,
  values?: QueryValues,
): AsyncGenerator<Row> {
  const result = await connection.stream(sql, values);
  for await (const rows of result.yieldRowObjectJson()) {
    for (let i = 0, len = rows.length; i < len; i++) {
      const row = rows[i];
      if (row != null) yield row;
    }
  }
}
