import { type DuckDBConnection, DuckDBInstance } from "@duckdb/node-api";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { type Award } from "../../model/records";
import { appendAward, createTables, readYearTotals } from "../store";

let instance: DuckDBInstance;
let connection: DuckDBConnection;

beforeEach(async () => {
  instance = await DuckDBInstance.create(":memory:");
  connection = await instance.connect();
  await createTables(connection);
});

afterEach(() => {
  connection.closeSync();
  instance.closeSync();
});

let references = 0;

/** One award of one office in one year. */
function award(
  year: number | null,
  amount: number | null = 100,
  officeKey = "k1",
): Award {
  references++;
  return {
    ref: `A-${references}`,
    officeKey,
    officeName: `EXAMPLE OFFICE ${officeKey}`,
    title: null,
    contractorKey: null,
    contractorName: null,
    amount,
    approvedBudget: null,
    awardDate: null,
    year,
    publishedDate: null,
    closingDate: null,
    mode: null,
    lineItems: 1,
  };
}

async function readTotals(items: Array<Award>) {
  const appender = await connection.createAppender("awards");
  for (const item of items) appendAward(appender, item);
  appender.closeSync();
  return readYearTotals(connection);
}

describe("the totals of the years", () => {
  it("add the awards of every office, one entry for each year in ascending order", async () => {
    const totals = await readTotals([
      award(2024, 300, "k1"),
      award(2022, 50, "k2"),
      award(2024, 200, "k2"),
      award(2023, 10, "k1"),
    ]);
    expect(totals).toEqual([
      [2022, 50, 1],
      [2023, 10, 1],
      [2024, 500, 2],
    ]);
  });

  it("count an award with no amount and add nothing for it", async () => {
    const totals = await readTotals([award(2024, 250.5), award(2024, null)]);
    expect(totals).toEqual([[2024, 250.5, 2]]);
  });

  it("give a total of zero for a year with only unknown amounts", async () => {
    const totals = await readTotals([award(2024, null), award(2024, null)]);
    expect(totals).toEqual([[2024, 0, 2]]);
  });

  it("leave out an award with no year", async () => {
    const totals = await readTotals([award(null, 900), award(2024, 100)]);
    expect(totals).toEqual([[2024, 100, 1]]);
  });

  it("add amounts with cents as exact decimals", async () => {
    const totals = await readTotals([award(2024, 0.1), award(2024, 0.2)]);
    expect(totals).toEqual([[2024, 0.3, 2]]);
  });

  it.each([
    { label: "a table with no award", items: [] as Array<Award> },
    { label: "awards with no year only", items: [award(null)] },
  ])("are empty for $label", async ({ items }) => {
    expect(await readTotals(items)).toEqual([]);
  });
});
