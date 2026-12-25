import { describe, expect, it } from "vitest";
import {
  type Award,
  type AwardRow,
  type ContractorShare,
} from "../../model/records";
import { byAmount, summarizeAwards, TOP_COUNT, toAwardRow } from "../summary";

const contractorId = (key: string): string => `c-${key}`;

/** An invented award, with the given fields replaced. */
function award(changes: Partial<Award> = {}): Award {
  return {
    ref: "A-1",
    officeKey: "BUREAU OF SAMPLE SERVICES",
    officeName: "Bureau of Sample Services",
    title: "Supply of paper",
    contractorKey: "MABINI",
    contractorName: "Mabini Hardware Trading",
    amount: 100,
    approvedBudget: 120,
    awardDate: "2024-03-15",
    year: 2024,
    publishedDate: "2024-02-01",
    closingDate: "2024-02-21",
    mode: "Public Bidding",
    lineItems: 1,
    ...changes,
  };
}

/** Awards `R-01`, `R-02` and so on, each with its own contractor. Award `R-n` has the amount n. */
function numberedAwards(count: number): Array<Award> {
  return Array.from({ length: count }, (_, index) => {
    const number = String(index + 1).padStart(2, "0");
    return award({
      ref: `R-${number}`,
      contractorKey: `K${number}`,
      contractorName: `Sample Trader ${number}`,
      amount: index + 1,
    });
  });
}

describe("toAwardRow", () => {
  it("writes the award as a tuple with the contractor id", () => {
    expect(toAwardRow(award(), contractorId)).toEqual([
      "A-1",
      "Supply of paper",
      "c-MABINI",
      "Mabini Hardware Trading",
      100,
      120,
      "2024-03-15",
      "2024-02-01",
      "2024-02-21",
      "Public Bidding",
    ]);
  });

  it("gives a null contractor id when the award has no contractor key", () => {
    const row = toAwardRow(award({ contractorKey: null }), contractorId);
    expect(row[2]).toBeNull();
    expect(row[3]).toBe("Mabini Hardware Trading");
  });
});

describe("byAmount", () => {
  it.each([
    {
      name: "the larger amount first, whatever the refs",
      first: { ref: "A-2", amount: 50 },
      second: { ref: "A-1", amount: 10 },
    },
    {
      name: "a known amount before an unknown one",
      first: { ref: "A-2", amount: 50 },
      second: { ref: "A-1", amount: null },
    },
    {
      name: "an amount of 0 before an unknown one",
      first: { ref: "A-2", amount: 0 },
      second: { ref: "A-1", amount: null },
    },
    {
      name: "equal amounts by ref",
      first: { ref: "A-10", amount: 10 },
      second: { ref: "A-2", amount: 10 },
    },
    {
      name: "two unknown amounts by ref",
      first: { ref: "A-1", amount: null },
      second: { ref: "A-2", amount: null },
    },
  ])("puts $name", ({ first, second }) => {
    expect(Math.sign(byAmount(award(first), award(second)))).toBe(-1);
    expect(Math.sign(byAmount(award(second), award(first)))).toBe(1);
  });

  it.each([100, 0, null])(
    "gives 0 for two awards with one ref and the amount %s",
    (amount) => {
      expect(byAmount(award({ amount }), award({ amount }))).toBe(0);
    },
  );
});

describe("summarizeAwards", () => {
  it("returns zeros and empty lists for no awards", () => {
    expect(summarizeAwards([], contractorId)).toEqual({
      total: 0,
      count: 0,
      contractors: 0,
      unnamed: 0,
      unknownAmount: 0,
      top: [],
      largest: [],
    });
  });

  it("counts the awards with no contractor key, also in the count and the total", () => {
    const summary = summarizeAwards(
      [
        award({ ref: "A-1", amount: 100 }),
        award({ ref: "A-2", amount: 50 }),
        award({ ref: "A-3", amount: 25, contractorKey: "RIZAL" }),
        award({
          ref: "A-4",
          amount: 400,
          contractorKey: null,
          contractorName: null,
        }),
        award({
          ref: "A-5",
          amount: null,
          contractorKey: null,
          contractorName: null,
        }),
      ],
      contractorId,
    );
    expect(summary.count).toBe(5);
    expect(summary.unnamed).toBe(2);
    expect(summary.total).toBe(575);
    expect(summary.contractors).toBe(2);
    expect(
      summary.top.map((share: ContractorShare) => share.id).sort(),
    ).toEqual(["c-MABINI", "c-RIZAL"]);
  });

  it("counts no unnamed award when each award has a contractor key", () => {
    const summary = summarizeAwards(numberedAwards(3), contractorId);
    expect(summary.unnamed).toBe(0);
  });

  it("counts awards, contractors and unknown amounts, and sums the known amounts", () => {
    const summary = summarizeAwards(
      [
        award({ ref: "A-1", amount: 100 }),
        award({ ref: "A-2", amount: 50 }),
        award({ ref: "A-3", amount: null }),
        award({ ref: "A-4", amount: 25, contractorKey: "RIZAL" }),
        award({
          ref: "A-5",
          amount: 5,
          contractorKey: null,
          contractorName: null,
        }),
      ],
      contractorId,
    );
    expect(summary.count).toBe(5);
    expect(summary.total).toBe(180);
    expect(summary.unknownAmount).toBe(1);
    expect(summary.contractors).toBe(2);
  });

  it("sorts the top contractors by sum, then by name", () => {
    const summary = summarizeAwards(
      [
        award({
          ref: "A-1",
          contractorKey: "Z",
          contractorName: "Zeta Sample Trading",
          amount: 50,
        }),
        award({
          ref: "A-2",
          contractorKey: "B",
          contractorName: "Beta Sample Trading",
          amount: 50,
        }),
        award({
          ref: "A-3",
          contractorKey: "M",
          contractorName: "Mu Sample Trading",
          amount: 40,
        }),
        award({
          ref: "A-4",
          contractorKey: "M",
          contractorName: "Mu Sample Trading",
          amount: 30,
        }),
      ],
      contractorId,
    );
    expect(summary.top).toEqual([
      { id: "c-M", name: "Mu Sample Trading", total: 70, count: 2 },
      { id: "c-B", name: "Beta Sample Trading", total: 50, count: 1 },
      { id: "c-Z", name: "Zeta Sample Trading", total: 50, count: 1 },
    ]);
  });

  it("names a contractor after its award with the largest known amount", () => {
    const summary = summarizeAwards(
      [
        award({ ref: "A-1", contractorName: "Mabini Hardware", amount: null }),
        award({ ref: "A-2", contractorName: "MABINI HARDWARE CO", amount: 10 }),
        award({
          ref: "A-3",
          contractorName: "Mabini Hardware Co.",
          amount: 90,
        }),
      ],
      contractorId,
    );
    expect(summary.top).toEqual([
      { id: "c-MABINI", name: "Mabini Hardware Co.", total: 100, count: 3 },
    ]);
  });

  it("names a contractor after its first award when no amount is known", () => {
    const summary = summarizeAwards(
      [
        award({ ref: "A-1", contractorName: "Mabini Hardware", amount: null }),
        award({ ref: "A-2", contractorName: "MABINI HARDWARE", amount: null }),
      ],
      contractorId,
    );
    expect(summary.top).toEqual([
      { id: "c-MABINI", name: "Mabini Hardware", total: 0, count: 2 },
    ]);
  });

  it("puts an award with no contractor key in no top entry", () => {
    const summary = summarizeAwards(
      [award({ contractorKey: null })],
      contractorId,
    );
    expect(summary.top).toEqual([]);
    expect(summary.largest).toHaveLength(1);
  });

  it("sorts the largest awards by amount, then by reference", () => {
    const summary = summarizeAwards(
      [
        award({ ref: "A-3", amount: 10 }),
        award({ ref: "A-2", amount: 50 }),
        award({ ref: "A-1", amount: 10 }),
        award({ ref: "A-4", amount: null }),
      ],
      contractorId,
    );
    expect(summary.largest.map((row: AwardRow) => row[0])).toEqual([
      "A-2",
      "A-1",
      "A-3",
    ]);
  });

  it("writes each of the largest awards as an award row", () => {
    const only = award();
    const summary = summarizeAwards([only], contractorId);
    expect(summary.largest).toEqual([toAwardRow(only, contractorId)]);
  });

  it("keeps the ten largest contractors and awards", () => {
    const summary = summarizeAwards(numberedAwards(12), contractorId);
    const expected = [12, 11, 10, 9, 8, 7, 6, 5, 4, 3];
    expect(TOP_COUNT).toBe(10);
    expect(summary.top.map((share: ContractorShare) => share.total)).toEqual(
      expected,
    );
    expect(summary.largest.map((row: AwardRow) => row[4])).toEqual(expected);
    expect(summary.contractors).toBe(12);
    expect(summary.count).toBe(12);
  });
});
