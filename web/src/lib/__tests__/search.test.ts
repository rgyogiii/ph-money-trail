import {
  type ContractorSearchRow,
  type OfficeSearchRow,
} from "@ph-money-trail/pipeline/model/files";
import { describe, expect, it } from "vitest";
import { findRows, MIN_QUERY, pickShard } from "../search";

const AFFAIRS: OfficeSearchRow = [
  "o-1",
  "Department of Example Affairs",
  "national-agency",
  10,
  1,
];
const DISTRICT: OfficeSearchRow = [
  "o-2",
  "Example District Office",
  "unclassified",
  20,
  2,
];
const WATER: OfficeSearchRow = [
  "o-3",
  "Luntian Water District",
  "government-corporation",
  30,
  3,
];
const OFFICES: Array<OfficeSearchRow> = [AFFAIRS, DISTRICT, WATER];

const STOP = ["TRADING", "CONSTRUCTION", "AND"];

describe("findRows", () => {
  it.each([
    { query: "exam", expected: [AFFAIRS, DISTRICT] },
    { query: "district exam", expected: [DISTRICT] },
    { query: "DISTRICT", expected: [DISTRICT, WATER] },
    { query: "xample", expected: [] },
    { query: "exam water", expected: [] },
    { query: "zzz", expected: [] },
  ])("finds the rows for '$query' in input order", ({ query, expected }) => {
    expect(findRows(OFFICES, query, 10)).toEqual({
      rows: expected,
      total: expected.length,
    });
  });

  it("ignores punctuation in the name and in the query", () => {
    const row: ContractorSearchRow = [
      "c-1",
      "Malaya Trading & Supply, Inc. (Main-Branch)",
      10,
      1,
    ];
    expect(findRows([row], "branch, supply!", 10)).toEqual({
      rows: [row],
      total: 1,
    });
  });

  it("counts every match when the limit cuts the rows", () => {
    expect(findRows(OFFICES, "district", 1)).toEqual({
      rows: [DISTRICT],
      total: 2,
    });
  });

  it.each(["", "x", "e", "  e  "])(
    "finds nothing for the short query '%s'",
    (query: string) => {
      expect(findRows(OFFICES, query, 10)).toEqual({ rows: [], total: 0 });
    },
  );

  it("searches from two characters", () => {
    expect(MIN_QUERY).toBe(2);
    expect(findRows(OFFICES, "ex", 10)).toEqual({
      rows: [AFFAIRS, DISTRICT],
      total: 2,
    });
  });
});

describe("pickShard", () => {
  it.each([
    { query: "luntian trading", expected: "l" },
    { query: "Trading Luntian", expected: "l" },
    { query: "trad", expected: "t" },
    { query: "3M supply", expected: "3" },
    { query: "and const", expected: "a" },
    { query: "trad malaya", expected: "m" },
    { query: "tradings luntian", expected: "t" },
    { query: '"Malaya"', expected: "m" },
    { query: "ab", expected: "a" },
  ])("picks shard $expected for '$query'", ({ query, expected }) => {
    expect(pickShard(query, STOP)).toBe(expected);
  });

  it.each(["", "a", " a ", "   ", "!!"])(
    "picks no shard for '%s'",
    (query: string) => {
      expect(pickShard(query, STOP)).toBeNull();
    },
  );
});
