import { describe, expect, it } from "vitest";
import { type AwardSummary, type ContractorShare } from "../records";
import { TOP_CONTRACTORS, topFiveShare } from "../top-contractors";

const MILLION = 1_000_000;

/** Awards with these contractor totals, in millions, largest first. */
function awards(
  total: number,
  contractors: number,
  totals: ReadonlyArray<number>,
): AwardSummary {
  const top: Array<ContractorShare> = totals.map((value, i) => ({
    id: `c-${i}`,
    name: `Sample Supply ${i}`,
    total: value * MILLION,
    count: 1,
  }));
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

const SIX = [30, 20, 10, 10, 5, 5];

/** Awards of which `unnamed` out of `count` have no contractor name. */
function withUnnamed(unnamed: number, count: number): AwardSummary {
  return { ...awards(100 * MILLION, 6, SIX), count, unnamed };
}

describe("topFiveShare", () => {
  it("counts five contractors", () => {
    expect(TOP_CONTRACTORS).toBe(5);
  });

  it("is the share of the total that the first five contractors hold", () => {
    expect(topFiveShare(awards(100 * MILLION, 6, SIX))).toBeCloseTo(0.75, 10);
  });

  it("counts only the first five of a longer list", () => {
    const list = [20, 10, 10, 5, 5, 5, 5, 5, 5, 5];

    expect(topFiveShare(awards(100 * MILLION, 40, list))).toBeCloseTo(0.5, 10);
  });

  it.each([
    { label: "no awards", summary: null },
    {
      label: "4 contractors",
      summary: awards(100 * MILLION, 4, SIX.slice(0, 4)),
    },
    {
      label: "5 contractors",
      summary: awards(100 * MILLION, 5, SIX.slice(0, 5)),
    },
    {
      label: "a total just below 10 million",
      summary: awards(10 * MILLION - 1, 6, [2, 2, 1, 1, 1, 1]),
    },
  ])("is unknown for $label", ({ summary }) => {
    expect(topFiveShare(summary)).toBeNull();
  });

  it("is known for a total of exactly 10 million", () => {
    const summary = awards(10 * MILLION, 6, [2, 2, 1, 1, 1, 1]);

    expect(topFiveShare(summary)).toBeCloseTo(0.7, 10);
  });

  it.each([
    { unnamed: 0, count: 50 },
    { unnamed: 1, count: 50 },
    { unnamed: 1, count: 20 },
    { unnamed: 5, count: 100 },
  ])(
    "is known when $unnamed of $count awards name no contractor",
    ({ unnamed, count }) => {
      expect(topFiveShare(withUnnamed(unnamed, count))).toBeCloseTo(0.75, 10);
    },
  );

  it.each([
    { unnamed: 6, count: 100 },
    { unnamed: 3, count: 50 },
    { unnamed: 1001, count: 20_000 },
    { unnamed: 50, count: 50 },
  ])(
    "is unknown when $unnamed of $count awards name no contractor",
    ({ unnamed, count }) => {
      expect(topFiveShare(withUnnamed(unnamed, count))).toBeNull();
    },
  );
});
