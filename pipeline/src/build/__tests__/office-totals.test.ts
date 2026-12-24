import { type DuckDBConnection, DuckDBInstance } from "@duckdb/node-api";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { type Award } from "../../model/records";
import { appendAward, createTables, readOfficeTotals } from "../store";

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

/** `count` awards of one office key and one spelling of its name. */
function awards(
  count: number,
  officeKey: string,
  officeName: string,
  amount: number | null = 100,
): Array<Award> {
  return Array.from({ length: count }, () => {
    references++;
    return {
      ref: `A-${references}`,
      officeKey,
      officeName,
      title: null,
      contractorKey: null,
      contractorName: null,
      amount,
      approvedBudget: null,
      awardDate: null,
      year: null,
      publishedDate: null,
      closingDate: null,
      mode: null,
      lineItems: 1,
    };
  });
}

async function readTotals(items: Array<Award>) {
  const appender = await connection.createAppender("awards");
  for (const item of items) appendAward(appender, item);
  appender.closeSync();
  return readOfficeTotals(connection);
}

describe("the name of an office key", () => {
  const main = "EXAMPLE OFFICE - MAIN";
  const plain = "EXAMPLE OFFICE";

  it.each([
    { order: "the longer name first", first: main, second: plain },
    { order: "the shorter name first", first: plain, second: main },
  ])(
    "goes to the first name in text order on a tie, with $order",
    async ({ first, second }) => {
      const totals = await readTotals([
        ...awards(2, "k1", first),
        ...awards(2, "k1", second),
      ]);
      expect(totals).toEqual([
        { key: "k1", name: plain, count: 4, total: 400 },
      ]);
    },
  );

  it("is the most frequent name", async () => {
    const totals = await readTotals([
      ...awards(1, "k2", "SAMPLE BUREAU REGION 1"),
      ...awards(3, "k2", "SAMPLE BUREAU"),
    ]);
    expect(totals).toEqual([
      { key: "k2", name: "SAMPLE BUREAU", count: 4, total: 400 },
    ]);
  });
});

describe("the totals of the offices", () => {
  it("add only the known amounts and count every award", async () => {
    const totals = await readTotals([
      ...awards(1, "k1", "EXAMPLE OFFICE", 250.5),
      ...awards(2, "k1", "EXAMPLE OFFICE", null),
      ...awards(2, "k2", "SAMPLE BUREAU", null),
    ]);
    expect(totals).toEqual([
      { key: "k1", name: "EXAMPLE OFFICE", count: 3, total: 250.5 },
      { key: "k2", name: "SAMPLE BUREAU", count: 2, total: 0 },
    ]);
  });

  /** One award of the same office for each amount, in the order of the list. */
  function withAmounts(amounts: ReadonlyArray<number>): Array<Award> {
    return amounts.flatMap((amount) =>
      awards(1, "k1", "EXAMPLE OFFICE", amount),
    );
  }

  it("add two amounts as exact decimals", async () => {
    const totals = await readTotals(withAmounts([0.1, 0.2]));
    expect(totals).toHaveLength(1);
    expect(totals[0]?.total).toBe(0.3);
  });

  it.each([
    { order: "the smallest amount first", amounts: [0.1, 0.2, 0.3] },
    { order: "the largest amount first", amounts: [0.3, 0.2, 0.1] },
  ])("give the same total with $order", async ({ amounts }) => {
    const totals = await readTotals(withAmounts(amounts));
    expect(totals).toHaveLength(1);
    expect(totals[0]?.total).toBe(0.6);
  });

  it("keep the centavos of large amounts", async () => {
    const totals = await readTotals(withAmounts([1000000.25, 2500000.5]));
    expect(totals).toHaveLength(1);
    expect(totals[0]?.total).toBe(3500000.75);
  });

  it("come with the largest total first, then by key", async () => {
    const totals = await readTotals([
      ...awards(1, "k3", "OFFICE THREE", 100),
      ...awards(1, "k2", "OFFICE TWO", 100),
      ...awards(1, "k4", "OFFICE FOUR", 500),
    ]);
    expect(totals.map((office) => office.key)).toEqual(["k4", "k2", "k3"]);
  });

  it("are empty for a table with no award", async () => {
    expect(await readTotals([])).toEqual([]);
  });
});
