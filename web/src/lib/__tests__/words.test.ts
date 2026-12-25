import { afterEach, describe, expect, it, vi } from "vitest";
import { awardsNote, countOf, formatDay, paidWords } from "../words";

describe("formatDay", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it.each([
    { iso: "2026-12-24", expected: "December 24, 2026" },
    { iso: "2026-01-05", expected: "January 5, 2026" },
  ])("writes $iso as $expected", ({ iso, expected }) => {
    expect(formatDay(iso)).toBe(expected);
  });

  // A stored case file can hold any text in place of a day.
  it.each(["", "not a day"])(
    "returns %j, which is no day, unchanged",
    (text) => {
      expect(formatDay(text)).toBe(text);
    },
  );

  // The zones farthest ahead of and behind UTC, where a day read as an instant moves to its neighbour.
  it.each(["Pacific/Kiritimati", "Pacific/Pago_Pago"])(
    "writes the same day when the computer is in %s",
    async (zone) => {
      vi.stubEnv("TZ", zone);
      // A formatter that the module builds once keeps the zone of its load, so the module loads again.
      vi.resetModules();
      const words = await import("../words");

      expect(words.formatDay("2026-12-24")).toBe("December 24, 2026");
      expect(words.formatDay("2026-01-05")).toBe("January 5, 2026");
    },
  );
});

describe("paidWords", () => {
  it.each([
    { share: null, expected: "paid out: unknown" },
    { share: 0.53, expected: "53% paid out" },
    { share: 1.25, expected: "125% paid out" },
    // A share of 0 is known.
    { share: 0, expected: "0% paid out" },
  ])("writes $expected for a share of $share", ({ share, expected }) => {
    expect(paidWords(share)).toBe(expected);
  });
});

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
