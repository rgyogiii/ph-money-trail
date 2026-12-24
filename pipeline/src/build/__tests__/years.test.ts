import { describe, expect, it } from "vitest";
import { type AuditAmounts, type AwardSummary } from "../../model/records";
import { mergeYears } from "../years";

const audit: AuditAmounts = {
  assigned: 100,
  released: 90,
  committed: 80,
  paid: 70,
  page: 12,
  printedName: "Bureau of Sample Services",
};
const awards: AwardSummary = {
  total: 500,
  count: 2,
  contractors: 1,
  unnamed: 0,
  unknownAmount: 0,
  top: [{ id: "c-1", name: "Luntian Builders", total: 500, count: 2 }],
  largest: [],
};

describe("mergeYears", () => {
  it("returns no years for three empty maps", () => {
    expect(mergeYears(new Map(), new Map(), new Map())).toEqual([]);
  });

  it("returns each year of any map once, newest first, with null for a missing part", () => {
    const years = mergeYears(
      new Map([
        [2022, 1000],
        [2024, 3000],
      ]),
      new Map([
        [2023, audit],
        [2024, audit],
      ]),
      new Map([
        [2021, awards],
        [2024, awards],
      ]),
    );
    expect(years).toEqual([
      { year: 2024, budgetLaw: 3000, audit, awards },
      { year: 2023, budgetLaw: null, audit, awards: null },
      { year: 2022, budgetLaw: 1000, audit: null, awards: null },
      { year: 2021, budgetLaw: null, audit: null, awards },
    ]);
  });

  it("keeps a budget law amount of zero", () => {
    expect(mergeYears(new Map([[2025, 0]]), new Map(), new Map())).toEqual([
      { year: 2025, budgetLaw: 0, audit: null, awards: null },
    ]);
  });
});
