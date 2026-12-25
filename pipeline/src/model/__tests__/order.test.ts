import { describe, expect, it } from "vitest";
import { compareText } from "../order";

describe("compareText", () => {
  it.each([
    { left: "a", right: "a", expected: 0 },
    { left: "", right: "", expected: 0 },
    { left: "", right: "a", expected: -1 },
    { left: "a", right: "", expected: 1 },
    { left: "ab", right: "abc", expected: -1 },
    { left: "Z", right: "a", expected: -1 },
    { left: "a", right: "Z", expected: 1 },
    { left: "a10", right: "a2", expected: -1 },
    { left: "a2", right: "a10", expected: 1 },
    // A locale order puts the accented letter before "z".
    { left: "z", right: "\u00e9", expected: -1 },
    // A surrogate pair starts with 0xD83D, which is below 0xFFFF. An order by code points gives the reverse.
    { left: "\u{1F600}", right: "\uffff", expected: -1 },
  ])(
    "gives $expected for '$left' and '$right'",
    ({ left, right, expected }) => {
      expect(compareText(left, right)).toBe(expected);
    },
  );
});
