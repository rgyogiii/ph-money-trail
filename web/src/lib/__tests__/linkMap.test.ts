import {
  type AuditAmounts,
  type AwardSummary,
  type OfficeRecord,
  type OfficeYear,
} from "@ph-money-trail/pipeline/model/records";
import { describe, expect, it } from "vitest";
import { graphYear, lineWidth, MAX_LINKS, rowMiddle } from "../linkMap";

const AUDIT: AuditAmounts = {
  assigned: 100,
  released: 90,
  committed: 80,
  paid: 70,
  page: 1,
  printedName: "Department of Example Affairs",
};

function awards(named: boolean): AwardSummary {
  return {
    total: 1_000_000,
    count: 2,
    contractors: named ? 1 : 0,
    unnamed: named ? 0 : 2,
    unknownAmount: 0,
    top: named
      ? [
          {
            id: "c-0000000001",
            name: "Luntian Builders",
            total: 1_000_000,
            count: 2,
          },
        ]
      : [],
    largest: [],
  };
}

function entry(year: number, parts: Partial<OfficeYear> = {}): OfficeYear {
  return { year, budgetLaw: null, audit: null, awards: null, ...parts };
}

function office(years: Array<OfficeYear>): OfficeRecord {
  return {
    id: "a-00-001",
    name: "Department of Example Affairs",
    kind: "national-agency",
    kindLink: { method: "Sample method", score: 1 },
    agency: null,
    agencyLink: null,
    auditLink: null,
    members: [],
    memberCount: 1,
    place: null,
    hasProjects: false,
    projectYears: [],
    years,
    undatedAwards: 0,
    flags: [],
    flagCount: 0,
  };
}

describe("the count of the linked records", () => {
  it("is 12 at most", () => {
    expect(MAX_LINKS).toBe(12);
  });
});

describe("the thickness of a line", () => {
  it.each([
    { label: "the largest sum", total: 100, largest: 100, width: 14 },
    { label: "half of the largest sum", total: 50, largest: 100, width: 8 },
    {
      label: "a quarter of the largest sum",
      total: 25,
      largest: 100,
      width: 5,
    },
    { label: "a share near 0", total: 1, largest: 1_000_000, width: 2.000012 },
  ])("is $width pixels for $label", ({ total, largest, width }) => {
    expect(lineWidth(total, largest)).toBeCloseTo(width, 6);
  });

  it.each([
    { total: 0, largest: 100 },
    { total: 0, largest: 0 },
    { total: -5, largest: 100 },
  ])(
    "has no value for a sum of $total with a largest sum of $largest",
    ({ total, largest }) => {
      expect(lineWidth(total, largest)).toBeNull();
    },
  );
});

describe("the middle of a row", () => {
  it.each([
    { index: 0, count: 1, middle: 50 },
    { index: 0, count: 4, middle: 12.5 },
    { index: 1, count: 4, middle: 37.5 },
    { index: 3, count: 4, middle: 87.5 },
  ])(
    "is at $middle percent for row $index of $count",
    ({ index, count, middle }) => {
      expect(rowMiddle(index, count)).toBeCloseTo(middle, 6);
    },
  );
});

describe("the year that a graph opens with", () => {
  it.each([
    {
      label: "the newest year, when it names a contractor",
      years: [
        entry(2025, { awards: awards(true) }),
        entry(2024, { audit: AUDIT, awards: awards(true) }),
      ],
      year: 2025,
    },
    {
      label: "an older year, when the newest has audit amounts and no award",
      years: [
        entry(2025, { audit: AUDIT }),
        entry(2024, { awards: awards(true) }),
      ],
      year: 2024,
    },
    {
      label: "an older year, when the newest awards name no contractor",
      years: [
        entry(2024, { audit: AUDIT, awards: awards(false) }),
        entry(2023, { awards: awards(true) }),
      ],
      year: 2023,
    },
    {
      label: "the newest year with audit amounts, when no year names one",
      years: [
        entry(2025, { awards: awards(false) }),
        entry(2024, { audit: AUDIT }),
      ],
      year: 2024,
    },
    {
      label: "the newest year with awards, when no year has more",
      years: [entry(2025), entry(2024, { awards: awards(false) })],
      year: 2024,
    },
  ])("is $label", ({ years, year }) => {
    expect(graphYear(office(years))).toBe(year);
  });

  it("is no year for an office with no year", () => {
    expect(graphYear(office([]))).toBeNull();
  });
});
