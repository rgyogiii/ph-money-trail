import { type OfficeYear } from "@ph-money-trail/pipeline/model/records";
import { describe, expect, it } from "vitest";
import { moneyTrend } from "../moneyTrend";

const MILLION = 1_000_000;
const BILLION = 1_000_000_000;

/** A year with these audit amounts. */
function year(
  value: number,
  assigned: number | null,
  paid: number | null,
): OfficeYear {
  return {
    year: value,
    budgetLaw: null,
    audit: {
      assigned,
      released: null,
      committed: null,
      paid,
      page: null,
      printedName: "Office of the Example Secretary",
    },
    awards: null,
  };
}

/** A year with a budget law and no audit row. */
function lawOnly(value: number): OfficeYear {
  return { year: value, budgetLaw: 900, audit: null, awards: null };
}

describe("moneyTrend", () => {
  it.each([
    { label: "no year", years: [] },
    { label: "one known year", years: [year(2024, 100, 50)] },
    {
      label: "one known year and years with one amount or none",
      years: [
        year(2025, 100, null),
        year(2024, 100, 50),
        year(2023, null, 50),
        lawOnly(2022),
      ],
    },
  ])("gives nothing for $label", ({ years }) => {
    expect(moneyTrend(years)).toBeNull();
  });

  it("lists two known years, oldest first", () => {
    const years = [year(2024, 200, 150), year(2023, 100, 90)];

    expect(moneyTrend(years)?.rows).toEqual([
      { year: 2023, assigned: 100, paid: 90 },
      { year: 2024, assigned: 200, paid: 150 },
    ]);
  });

  it("has every calendar year from the first known one to the last", () => {
    const years = [
      lawOnly(2027),
      year(2026, 700, null),
      year(2025, 300, 250),
      year(2024, 200, null),
      lawOnly(2022),
      year(2021, null, 40),
      year(2020, 100, 90),
      year(2019, null, 30),
    ];

    expect(moneyTrend(years)?.rows).toEqual([
      { year: 2020, assigned: 100, paid: 90 },
      { year: 2021, assigned: null, paid: 40 },
      { year: 2022, assigned: null, paid: null },
      { year: 2023, assigned: null, paid: null },
      { year: 2024, assigned: 200, paid: null },
      { year: 2025, assigned: 300, paid: 250 },
    ]);
  });

  it("compares the years with both amounts, not a year with one", () => {
    const years = [
      year(2025, 900 * MILLION, null),
      year(2024, 30 * MILLION, 10 * MILLION),
      year(2022, 10 * MILLION, 5 * MILLION),
      year(2021, null, 800 * MILLION),
    ];

    expect(moneyTrend(years)?.title).toBe(
      "Unpaid money rose from ₱5 million in 2022 to ₱20 million in 2024",
    );
  });

  it.each([
    {
      label: "rose",
      first: year(2020, 1000 * BILLION, 745.9 * BILLION),
      last: year(2025, 2000 * BILLION, 1109.5 * BILLION),
      title:
        "Unpaid money rose from ₱254.1 billion in 2020 to ₱890.5 billion in 2025",
    },
    {
      label: "fell",
      first: year(2020, 2000 * BILLION, 1109.5 * BILLION),
      last: year(2025, 1000 * BILLION, 745.9 * BILLION),
      title:
        "Unpaid money fell from ₱890.5 billion in 2020 to ₱254.1 billion in 2025",
    },
    {
      label: "stayed the same",
      first: year(2020, 10 * MILLION, 5 * MILLION),
      last: year(2025, 20 * MILLION, 15 * MILLION),
      title: "Unpaid money was ₱5 million in both 2020 and 2025",
    },
    {
      label: "reads the same when written",
      first: year(2020, 10 * MILLION, 5 * MILLION),
      last: year(2025, 20_040_000, 15 * MILLION),
      title: "Unpaid money was ₱5 million in both 2020 and 2025",
    },
    {
      label: "starts with more paid than assigned",
      first: year(2020, 10 * MILLION, 15 * MILLION),
      last: year(2025, 20 * MILLION, 15 * MILLION),
      title: "Unpaid money rose from ₱0 in 2020 to ₱5 million in 2025",
    },
    {
      label: "ends with more paid than assigned",
      first: year(2020, 20 * MILLION, 15 * MILLION),
      last: year(2025, 10 * MILLION, 15 * MILLION),
      title: "Unpaid money fell from ₱5 million in 2020 to ₱0 in 2025",
    },
  ])(
    "says in the title that the unpaid money $label",
    ({ first, last, title }) => {
      expect(moneyTrend([last, first])?.title).toBe(title);
    },
  );

  it("compares the first and the last known year, not the years between", () => {
    const years = [
      year(2024, 30 * MILLION, 10 * MILLION),
      year(2023, 900 * MILLION, 0),
      year(2022, 10 * MILLION, 5 * MILLION),
    ];

    expect(moneyTrend(years)?.title).toBe(
      "Unpaid money rose from ₱5 million in 2022 to ₱20 million in 2024",
    );
  });
});
