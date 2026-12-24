import { describe, expect, it } from "vitest";
import { awardsNote, countOf } from "../words";

describe("awardsNote", () => {
  it.each([
    {
      total: 3_200_000_000,
      count: 1204,
      expected: "1,204 awards worth ₱3.2 billion",
    },
    { total: 0, count: 3, expected: "3 awards with no known amount" },
    { total: 0, count: 1, expected: "1 award with no known amount" },
  ])("writes $expected for a sum of $total", ({ total, count, expected }) => {
    expect(awardsNote(total, count)).toBe(expected);
  });
});

describe("countOf", () => {
  it.each([
    { count: 1, noun: "award", expected: "1 award" },
    { count: 0, noun: "award", expected: "0 awards" },
    { count: 1204, noun: "award", expected: "1,204 awards" },
  ])(
    "writes $expected with the default plural",
    ({ count, noun, expected }) => {
      expect(countOf(count, noun)).toBe(expected);
    },
  );

  it.each([
    { count: 2, expected: "2 agencies" },
    { count: 1, expected: "1 agency" },
  ])("writes $expected with a given plural", ({ count, expected }) => {
    expect(countOf(count, "agency", "agencies")).toBe(expected);
  });
});
