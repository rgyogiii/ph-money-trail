import {
  type OverviewAgency,
  type OverviewFile,
  type OverviewYear,
  type SizeSpread,
} from "@ph-money-trail/pipeline/model/files";
import { describe, expect, it } from "vitest";
import { agencySpread, sizeSpread, sizeWords } from "../officeCompare";

const MILLION = 1_000_000;

function agency(
  id: string,
  assigned: number | null,
  paid: number | null,
  groupId = "07",
  year = 2024,
): OverviewAgency {
  const row: OverviewYear = [year, null, assigned, paid, 0, 0];
  return { id, name: `Example Agency ${id}`, groupId, years: [row] };
}

/** `count` agencies that paid out 5%, 15%, 25% and so on, with the ids `a-0`, `a-1` and so on. */
function agencies(count: number): Array<OverviewAgency> {
  return Array.from({ length: count }, (_, i) =>
    agency(`a-${i}`, 100, 5 + i * 10),
  );
}

function fileOf(
  rows: Array<OverviewAgency>,
  topShares: Array<SizeSpread> = [],
): OverviewFile {
  return {
    groups: [
      { id: "07", name: "Department of Example Affairs", isFund: false },
      { id: "01-funds", name: "Special purpose funds", isFund: true },
    ],
    agencies: rows,
    awards: [],
    topShares,
  };
}

describe("agencySpread", () => {
  it("describes the shares of the agencies and counts the larger ones", () => {
    expect(agencySpread(fileOf(agencies(10)), 2024, "a-3")).toEqual({
      spread: {
        typical: 0.5,
        count: 10,
        groups: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
      },
      larger: 6,
    });
  });

  it.each([
    { label: "the smallest share", id: "a-0", larger: 9 },
    { label: "the largest share", id: "a-9", larger: 0 },
  ])("counts $larger larger shares for $label", ({ id, larger }) => {
    expect(agencySpread(fileOf(agencies(10)), 2024, id)?.larger).toBe(larger);
  });

  it("does not count an agency with the same share as larger", () => {
    const rows = [...agencies(10), agency("a-twin", 200, 70)];

    expect(agencySpread(fileOf(rows), 2024, "a-3")?.larger).toBe(6);
  });

  it.each([
    { count: 9, shown: false },
    { count: 10, shown: true },
    { count: 11, shown: true },
  ])("has a result for $count agencies: $shown", ({ count, shown }) => {
    const result = agencySpread(fileOf(agencies(count)), 2024, "a-0");

    expect(result != null).toBe(shown);
    if (shown) expect(result?.spread.count).toBe(count);
  });

  it.each([
    { label: "a fund", left: agency("a-left", 100, 90, "01-funds") },
    { label: "an unknown assigned amount", left: agency("a-left", null, 90) },
    { label: "an unknown paid amount", left: agency("a-left", 100, null) },
    { label: "an assigned amount of 0", left: agency("a-left", 0, 0) },
    { label: "another year", left: agency("a-left", 100, 90, "07", 2023) },
  ])("leaves out an agency with $label", ({ left }) => {
    expect(
      agencySpread(fileOf([...agencies(9), left]), 2024, "a-0"),
    ).toBeNull();
    const file = fileOf([...agencies(10), left]);
    expect(agencySpread(file, 2024, "a-0")?.spread.count).toBe(10);
    expect(agencySpread(file, 2024, "a-left")).toBeNull();
  });

  it("gives nothing for an office that is not among the agencies", () => {
    expect(agencySpread(fileOf(agencies(10)), 2024, "o-none")).toBeNull();
  });
});

function sizeRow(year: number, from: number): SizeSpread {
  return {
    year,
    from,
    typical: 0.5,
    count: 30,
    groups: [0, 0, 0, 0, 0, 30, 0, 0, 0, 0],
  };
}

const SMALL = sizeRow(2024, 10 * MILLION);
const MIDDLE = sizeRow(2024, 100 * MILLION);
const LARGE = sizeRow(2024, 1000 * MILLION);
const OLDER = sizeRow(2023, 10 * MILLION);
const SIZES = fileOf([], [OLDER, SMALL, MIDDLE, LARGE]);

describe("sizeSpread", () => {
  it.each([
    { total: 10 * MILLION, row: SMALL },
    { total: 100 * MILLION - 1, row: SMALL },
    { total: 100 * MILLION, row: MIDDLE },
    { total: 1000 * MILLION - 1, row: MIDDLE },
    { total: 1000 * MILLION, row: LARGE },
    { total: 50_000 * MILLION, row: LARGE },
  ])("gives the row of the size of a total of $total", ({ total, row }) => {
    expect(sizeSpread(SIZES, 2024, total)).toEqual(row);
  });

  it("reads the row of the year", () => {
    expect(sizeSpread(SIZES, 2023, 50 * MILLION)).toEqual(OLDER);
  });

  it.each([
    { label: "a total below 10 million", year: 2024, total: 10 * MILLION - 1 },
    { label: "a year with no row", year: 2022, total: 50 * MILLION },
    {
      label: "a size with no row in the year",
      year: 2023,
      total: 500 * MILLION,
    },
  ])("gives nothing for $label", ({ year, total }) => {
    expect(sizeSpread(SIZES, year, total)).toBeNull();
  });
});

describe("sizeWords", () => {
  it.each([
    { from: 10 * MILLION, words: "₱10 million to ₱100 million" },
    { from: 100 * MILLION, words: "₱100 million to ₱1 billion" },
    { from: 1000 * MILLION, words: "₱1 billion or more" },
  ])("writes the size from $from as $words", ({ from, words }) => {
    expect(sizeWords(from)).toBe(words);
  });
});
