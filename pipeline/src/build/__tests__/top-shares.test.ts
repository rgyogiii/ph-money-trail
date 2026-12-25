import { describe, expect, it } from "vitest";
import { type AwardSummary, type ContractorShare } from "../../model/records";
import { createTopShares } from "../top-shares";

const MILLION = 1_000_000;

/**
 * The awards of one office in one year. The first five contractors of `top` hold `share` of the total together, and
 * the others are smaller.
 */
function summary(total: number, share = 0.5, contractors = 6): AwardSummary {
  const each = (total * share) / 5;
  const top: Array<ContractorShare> = [];
  for (let i = 0; i < Math.min(contractors, 10); i++) {
    const amount = i < 5 ? each : Math.min(each, total * (1 - share)) / 5;
    top.push({
      id: `c-${i}`,
      name: `Sample Supply ${i}`,
      total: amount,
      count: 1,
    });
  }
  return {
    total,
    count: 50,
    contractors,
    unnamed: 0,
    unknownAmount: 0,
    top,
    largest: [],
  };
}

type Shares = ReturnType<typeof createTopShares>;

/** Adds `offices` offices that each have these awards. */
function addOffices(
  shares: Shares,
  offices: number,
  years: ReadonlyArray<[number, AwardSummary]>,
) {
  for (let i = 0; i < offices; i++) shares.add(new Map(years));
}

/** The rows of `offices` offices that each have these awards in 2024. */
function rowsOf(offices: number, awards: AwardSummary) {
  const shares = createTopShares();
  addOffices(shares, offices, [[2024, awards]]);
  return shares.rows();
}

describe("the shares of the five largest contractors", () => {
  it("has no row with no office", () => {
    expect(createTopShares().rows()).toEqual([]);
  });

  it.each([
    { offices: 29, rows: 0 },
    { offices: 30, rows: 1 },
    { offices: 31, rows: 1 },
  ])("has $rows rows for $offices offices", ({ offices, rows }) => {
    expect(rowsOf(offices, summary(50 * MILLION))).toHaveLength(rows);
  });

  it("describes the offices of a year and a size", () => {
    expect(rowsOf(30, summary(100 * MILLION, 0.5))).toEqual([
      {
        year: 2024,
        from: 100 * MILLION,
        typical: 0.5,
        count: 30,
        groups: [0, 0, 0, 0, 0, 30, 0, 0, 0, 0],
      },
    ]);
  });

  it("takes the median of the shares of the offices", () => {
    const shares = createTopShares();
    addOffices(shares, 15, [[2024, summary(100 * MILLION, 0.2)]]);
    addOffices(shares, 15, [[2024, summary(100 * MILLION, 0.6)]]);
    const [row] = shares.rows();

    expect(row?.typical).toBeCloseTo(0.4, 10);
    expect(row?.count).toBe(30);
    expect(row?.groups).toEqual([0, 0, 15, 0, 0, 0, 15, 0, 0, 0]);
  });

  it("counts only the first five contractors of the list", () => {
    const [row] = rowsOf(30, summary(100 * MILLION, 0.5, 9));

    expect(row?.typical).toBeCloseTo(0.5, 10);
  });

  it.each([
    { total: 10 * MILLION, from: 10 * MILLION },
    { total: 100 * MILLION - 1, from: 10 * MILLION },
    { total: 100 * MILLION, from: 100 * MILLION },
    { total: 1000 * MILLION - 1, from: 100 * MILLION },
    { total: 1000 * MILLION, from: 1000 * MILLION },
    { total: 50_000 * MILLION, from: 1000 * MILLION },
  ])("files a total of $total in the size from $from", ({ total, from }) => {
    expect(rowsOf(30, summary(total)).map((row) => row.from)).toEqual([from]);
  });

  it("does not count a total below 10 million", () => {
    expect(rowsOf(30, summary(10 * MILLION - 1))).toEqual([]);
  });

  it.each([
    { contractors: 5, rows: 0 },
    { contractors: 6, rows: 1 },
  ])(
    "has $rows rows for offices with $contractors named contractors",
    ({ contractors, rows }) => {
      expect(rowsOf(30, summary(50 * MILLION, 0.5, contractors))).toHaveLength(
        rows,
      );
    },
  );

  it.each([
    { label: "5 contractors", awards: summary(50 * MILLION, 0.5, 5) },
    { label: "a small total", awards: summary(9 * MILLION) },
    {
      label: "more than 5% unnamed awards",
      awards: { ...summary(50 * MILLION), count: 100, unnamed: 6 },
    },
  ])("leaves an office with $label out of the 30", ({ awards }) => {
    const shares = createTopShares();
    addOffices(shares, 29, [[2024, summary(50 * MILLION)]]);
    addOffices(shares, 1, [[2024, awards]]);

    expect(shares.rows()).toEqual([]);
  });

  it("counts offices with exactly 5% unnamed awards", () => {
    const awards = { ...summary(50 * MILLION), count: 100, unnamed: 5 };

    expect(rowsOf(30, awards)).toHaveLength(1);
  });

  it("files each year of an office by its total of that year", () => {
    const shares = createTopShares();
    addOffices(shares, 30, [
      [2024, summary(500 * MILLION)],
      [2023, summary(50 * MILLION)],
    ]);

    expect(shares.rows().map((row) => [row.year, row.from])).toEqual([
      [2023, 10 * MILLION],
      [2024, 100 * MILLION],
    ]);
  });

  it("orders the rows by year, then by size", () => {
    const shares = createTopShares();
    for (const year of [2024, 2022]) {
      for (const total of [2000 * MILLION, 20 * MILLION, 200 * MILLION]) {
        addOffices(shares, 30, [[year, summary(total)]]);
      }
    }

    expect(shares.rows().map((row) => [row.year, row.from])).toEqual([
      [2022, 10 * MILLION],
      [2022, 100 * MILLION],
      [2022, 1000 * MILLION],
      [2024, 10 * MILLION],
      [2024, 100 * MILLION],
      [2024, 1000 * MILLION],
    ]);
  });
});
