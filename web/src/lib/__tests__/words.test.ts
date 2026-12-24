import { describe, expect, it } from "vitest";
import { countOf } from "../words";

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
