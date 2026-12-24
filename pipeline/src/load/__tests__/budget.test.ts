import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { type DuckDBConnection, DuckDBInstance } from "@duckdb/node-api";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { type BudgetLineRow } from "../../match/budget-lines";
import { readBudgetLines } from "../budget";

const TITLE = "Rehabilitation of Sample Road, Barangay Uno";

/** The columns of one budget row, in the order of the table. */
const COLUMNS = {
  department: "18",
  prexc_level: "7",
  prexc_fpap_id: "310100100001000",
  operunit: "180010300001",
  dsc: TITLE,
  amt: 1500,
  year: 2025,
};

type Line = { [Column in keyof typeof COLUMNS]: string | number | null };

/** The result of the one row in `COLUMNS`. */
const RESULT: BudgetLineRow = {
  year: 2025,
  title: TITLE,
  line: "310100100001000|180010300001",
  amount: 1_500_000,
};

/** One budget row, with the given columns replaced. */
function line(changes: Partial<Line> = {}): Line {
  return { ...COLUMNS, ...changes };
}

function literal(value: string | number | null): string {
  if (value === null) return "NULL";
  if (typeof value === "number") return String(value);
  return `'${value.replace(/'/g, "''")}'`;
}

let dir = "";
let instance: DuckDBInstance;
let connection: DuckDBConnection;

beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), "pmt-"));
  instance = await DuckDBInstance.create(":memory:");
  connection = await instance.connect();
  await connection.run(`
    CREATE TABLE rows (
      department VARCHAR, prexc_level VARCHAR, prexc_fpap_id VARCHAR,
      operunit VARCHAR, dsc VARCHAR, amt DOUBLE, year BIGINT
    )`);
});

afterEach(() => {
  connection.closeSync();
  instance.closeSync();
  rmSync(dir, { recursive: true, force: true });
});

/** Writes the rows to a Parquet file and reads the budget lines of department 18. */
async function readLines(lines: Array<Line>): Promise<Array<BudgetLineRow>> {
  for (const item of lines) {
    const values = Object.values(item).map(literal).join(", ");
    await connection.run(`INSERT INTO rows VALUES (${values})`);
  }
  const file = join(dir, "budget.parquet");
  await connection.run(`COPY rows TO '${file}' (FORMAT parquet)`);
  return readBudgetLines(connection, file, "18");
}

describe("readBudgetLines", () => {
  it("reads a line with its title, its line id and its amount in pesos", async () => {
    expect(await readLines([line()])).toEqual([RESULT]);
  });

  // The budget files of 2020 and 2021 state no level.
  it("counts a row that states no level as a line", async () => {
    expect(await readLines([line({ prexc_level: null })])).toEqual([RESULT]);
  });

  it.each<{ name: string; changes: Partial<Line> }>([
    { name: "of another department", changes: { department: "19" } },
    { name: "of level 4", changes: { prexc_level: "4" } },
    { name: "with no title", changes: { dsc: null } },
    { name: "with the title nan", changes: { dsc: "nan" } },
    { name: "with no year", changes: { year: null } },
  ])("gives no result for a row $name", async ({ changes }) => {
    expect(await readLines([line(changes), line()])).toEqual([RESULT]);
  });

  it("adds up the amounts of the rows of one line", async () => {
    expect(await readLines([line(), line({ amt: 500 })])).toEqual([
      { ...RESULT, amount: 2_000_000 },
    ]);
  });

  it("trims the title before it groups the rows", async () => {
    const lines = [
      line({ dsc: `  ${TITLE}  ` }),
      line({ amt: 500, dsc: TITLE }),
    ];

    expect(await readLines(lines)).toEqual([{ ...RESULT, amount: 2_000_000 }]);
  });

  it.each<{ column: string; changes: Partial<Line>; id: string }>([
    {
      column: "operunit",
      changes: { operunit: null },
      id: "310100100001000|",
    },
    {
      column: "prexc_fpap_id",
      changes: { prexc_fpap_id: null },
      id: "|180010300001",
    },
  ])(
    "reads a null $column as an empty text in the line id",
    async ({ changes, id }) => {
      expect(await readLines([line(changes)])).toEqual([
        { ...RESULT, line: id },
      ]);
    },
  );

  it("gives one result for each year, title and line, sorted in that order", async () => {
    const alpha = "Alpha sample road works section";
    const beta = "Beta sample road works section";
    const results = await readLines([
      line({ year: 2025, dsc: beta, operunit: "1" }),
      line({ year: 2025, dsc: alpha, operunit: "2" }),
      line({ year: 2025, dsc: alpha, operunit: "1" }),
      line({ year: 2024, dsc: beta, operunit: "1" }),
    ]);

    expect(
      results.map((result) => [result.year, result.title, result.line]),
    ).toEqual([
      [2024, beta, "310100100001000|1"],
      [2025, alpha, "310100100001000|1"],
      [2025, alpha, "310100100001000|2"],
      [2025, beta, "310100100001000|1"],
    ]);
  });

  it("gives no result for an empty file", async () => {
    expect(await readLines([])).toEqual([]);
  });
});
