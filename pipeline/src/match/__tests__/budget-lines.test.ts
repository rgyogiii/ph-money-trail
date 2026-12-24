import { describe, expect, it } from "vitest";
import { type ProjectBudgetLine } from "../../model/records";
import {
  type BudgetLineRow,
  indexBudgetLines,
  linkBudgetLine,
  titleKey,
} from "../budget-lines";

const ROAD = "Rehabilitation of Sample Road, Barangay Uno";
const LONG = "Sample Bridge Along National Road - Phase Two Works Section";
const SHORT = "Phase Two Works Section";
const SAME_TITLE = "Same title as a budget line of 2025";
const END_OF_TITLE =
  "The end of the project's title is the title of a budget line of 2025";

function budgetRow(changes: Partial<BudgetLineRow> = {}): BudgetLineRow {
  return {
    year: 2025,
    title: ROAD,
    line: "L1",
    amount: 5_000_000,
    ...changes,
  };
}

/** Indexes the rows and links one project description to them. */
function link(
  description: string,
  rows: ReadonlyArray<BudgetLineRow>,
  year: number | null = 2025,
): ProjectBudgetLine | null {
  return linkBudgetLine(description, year, indexBudgetLines(rows));
}

describe("titleKey", () => {
  it.each([
    {
      text: "Lamo Br. (B01256LZ) along Dm Jct-Malasin Rd",
      key: "LAMO BR B01256LZ ALONG DM JCT MALASIN RD",
    },
    { text: "  Road -- Section 2  ", key: "ROAD SECTION 2" },
    { text: "", key: "" },
  ])("reads $text as the key $key", ({ text, key }) => {
    expect(titleKey(text)).toBe(key);
  });
});

describe("linkBudgetLine", () => {
  it("links a project that has the title of a budget line with score 1", () => {
    expect(
      link("REHABILITATION OF SAMPLE ROAD, BARANGAY UNO", [budgetRow()]),
    ).toEqual({
      title: ROAD,
      year: 2025,
      amount: 5_000_000,
      link: { method: SAME_TITLE, score: 1 },
    });
  });

  it("links a project whose title ends with the title of a budget line with score 0.9", () => {
    expect(
      link(`OO1: SAMPLE PROGRAM - ROADS - ${ROAD}`, [budgetRow()]),
    ).toEqual({
      title: ROAD,
      year: 2025,
      amount: 5_000_000,
      link: { method: END_OF_TITLE, score: 0.9 },
    });
  });

  it.each([
    { name: "the budget line is of another year", year: 2024 },
    { name: "the project has no year", year: null },
  ])("gives no link when $name", ({ year }) => {
    expect(link(ROAD, [budgetRow()], year)).toBeNull();
  });

  it("counts the lines and the amount of one title for each year alone", () => {
    const rows = [
      budgetRow({ year: 2024, line: "L2", amount: 1_000_000 }),
      budgetRow(),
    ];

    expect(link(ROAD, rows)).toEqual({
      title: ROAD,
      year: 2025,
      amount: 5_000_000,
      link: { method: SAME_TITLE, score: 1 },
    });
    expect(link(ROAD, rows, 2024)).toEqual({
      title: ROAD,
      year: 2024,
      amount: 1_000_000,
      link: { method: "Same title as a budget line of 2024", score: 1 },
    });
  });

  it.each([
    { first: ROAD, second: "REHABILITATION OF SAMPLE ROAD BARANGAY UNO" },
    { first: "REHABILITATION OF SAMPLE ROAD BARANGAY UNO", second: ROAD },
  ])(
    "adds up the rows of one line and takes the first title, $first",
    ({ first, second }) => {
      const rows = [
        budgetRow({ title: first }),
        budgetRow({ title: second, amount: 2_500_000 }),
      ];

      expect(link(ROAD, rows)).toEqual({
        title: first,
        year: 2025,
        amount: 7_500_000,
        link: { method: SAME_TITLE, score: 1 },
      });
    },
  );

  it.each([
    { name: "the same title", other: ROAD },
    {
      name: "titles with the same key",
      other: "REHABILITATION OF SAMPLE ROAD BARANGAY UNO",
    },
  ])("gives no link when two lines carry $name", ({ other }) => {
    const rows = [budgetRow(), budgetRow({ title: other, line: "L2" })];

    expect(link(ROAD, rows)).toBeNull();
  });

  it.each([
    { description: LONG, method: SAME_TITLE, score: 1 },
    { description: `PROGRAM - ${LONG}`, method: END_OF_TITLE, score: 0.9 },
  ])(
    "takes the longest matching part of $description",
    ({ description, method, score }) => {
      const rows = [
        budgetRow({ title: LONG }),
        budgetRow({ title: SHORT, line: "L9", amount: 1_000_000 }),
      ];

      expect(link(description, rows)).toEqual({
        title: LONG,
        year: 2025,
        amount: 5_000_000,
        link: { method, score },
      });
    },
  );

  it("does not go on to a shorter part when two lines carry the longest one", () => {
    const rows = [
      budgetRow({ title: LONG, line: "L1" }),
      budgetRow({ title: LONG, line: "L2" }),
      budgetRow({ title: SHORT, line: "L9" }),
    ];

    expect(link(`PROGRAM - ${LONG}`, rows)).toBeNull();
  });

  it.each([
    {
      name: "a part of 10 characters",
      title: "Road Works",
      description: "PROGRAM - Road Works",
    },
    {
      name: "a key of 19 characters",
      title: "Sample Road Works A",
      description: "Sample Road Works A",
    },
    {
      name: "a key of 19 characters in a longer text",
      title: "(Sample) (Road) (Works) (A)",
      description: "(Sample) (Road) (Works) (A)",
    },
  ])("never matches $name", ({ title, description }) => {
    expect(link(description, [budgetRow({ title })])).toBeNull();
  });

  it("matches a key of 20 characters", () => {
    const title = "Sample Road Works AB";

    expect(link(title, [budgetRow({ title })])).toEqual({
      title,
      year: 2025,
      amount: 5_000_000,
      link: { method: SAME_TITLE, score: 1 },
    });
  });

  it("ignores punctuation and case", () => {
    const title = "Const. of Flood-Control Structure (Phase I), Sample River";

    expect(
      link("CONST OF FLOOD CONTROL STRUCTURE PHASE I SAMPLE RIVER", [
        budgetRow({ title }),
      ]),
    ).toEqual({
      title,
      year: 2025,
      amount: 5_000_000,
      link: { method: SAME_TITLE, score: 1 },
    });
  });

  it.each([
    {
      name: "the budget title stands before the end of the project's title",
      description: `${ROAD} - PACKAGE 2`,
    },
    {
      name: "a hyphen with no spaces stands before the budget title",
      description: `PROGRAM-${ROAD}`,
    },
    { name: "the description is empty", description: "" },
  ])("gives no link when $name", ({ description }) => {
    expect(link(description, [budgetRow()])).toBeNull();
  });

  it("gives no link from an empty index", () => {
    expect(link(ROAD, [])).toBeNull();
  });
});
