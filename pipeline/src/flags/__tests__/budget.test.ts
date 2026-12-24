import { describe, expect, it } from "vitest";
import {
  LOW_SPENDING,
  lowSpending,
  type QuarterAmounts,
  YEAR_END_RUSH,
  type YearAmounts,
  yearEndRush,
} from "../budget";

const office = { id: "o-sample", name: "Bureau of Sample Services" };

function paidOf100(year: number, paid: number): YearAmounts {
  return { year, released: 100, paid };
}

function quarters(
  year: number,
  committed: [number, number, number, number],
): Array<QuarterAmounts> {
  const [first, second, third, fourth] = committed;
  return [
    { year, quarter: 1, committed: first },
    { year, quarter: 2, committed: second },
    { year, quarter: 3, committed: third },
    { year, quarter: 4, committed: fourth },
  ];
}

describe("lowSpending", () => {
  it("uses 60% and 3 years as its limits", () => {
    expect(LOW_SPENDING).toEqual({ share: 0.6, years: 3 });
  });

  it("flags three low years in a row, whatever the input order", () => {
    const flags = lowSpending(office, [
      paidOf100(2023, 30),
      paidOf100(2021, 50),
      paidOf100(2022, 40),
    ]);

    expect(flags).toEqual([
      {
        id: "low-spending:o-sample:2023",
        rule: "low-spending",
        officeId: "o-sample",
        officeName: "Bureau of Sample Services",
        contractorId: null,
        contractorName: null,
        year: 2023,
        values: {
          years: 3,
          firstYear: 2021,
          lastYear: 2023,
          lowestShare: expect.closeTo(0.3, 10),
          averageShare: expect.closeTo(0.4, 10),
        },
        records: ["2021", "2022", "2023"],
        recordCount: 3,
        strength: expect.closeTo(0.2, 10),
      },
    ]);
  });

  it("makes one flag for a longer run, not one for each window of three", () => {
    const flags = lowSpending(
      office,
      [2019, 2020, 2021, 2022].map((year) => paidOf100(year, 10)),
    );

    expect(flags).toHaveLength(1);
    expect(flags[0]?.records).toEqual(["2019", "2020", "2021", "2022"]);
    expect(flags[0]?.recordCount).toBe(4);
    expect(flags[0]?.year).toBe(2022);
  });

  it("makes no flag for two low years", () => {
    expect(
      lowSpending(office, [paidOf100(2021, 10), paidOf100(2022, 10)]),
    ).toEqual([]);
  });

  it("does not count a share of exactly 0.6 as low", () => {
    expect(
      lowSpending(
        office,
        [2021, 2022, 2023].map((year) => paidOf100(year, 60)),
      ),
    ).toEqual([]);
  });

  it("counts a share just under 0.6 as low", () => {
    expect(
      lowSpending(
        office,
        [2021, 2022, 2023].map((year) => paidOf100(year, 59.9)),
      ),
    ).toHaveLength(1);
  });

  it("makes two flags for two runs around a year that is not low", () => {
    const flags = lowSpending(office, [
      ...[2019, 2020, 2021].map((year) => paidOf100(year, 10)),
      paidOf100(2022, 90),
      ...[2023, 2024, 2025].map((year) => paidOf100(year, 10)),
    ]);

    expect(flags.map((found) => found.id).sort()).toEqual([
      "low-spending:o-sample:2021",
      "low-spending:o-sample:2025",
    ]);
  });

  it("ends a run at a missing year", () => {
    expect(
      lowSpending(
        office,
        [2019, 2020, 2022, 2023].map((year) => paidOf100(year, 10)),
      ),
    ).toEqual([]);
  });

  it.each([
    { name: "unknown released", released: null, paid: 10 },
    { name: "unknown paid", released: 100, paid: null },
    { name: "released of 0", released: 0, paid: 0 },
  ])("ends a run at a year with $name", ({ released, paid }) => {
    expect(
      lowSpending(office, [
        paidOf100(2020, 10),
        paidOf100(2021, 10),
        { year: 2022, released, paid },
        paidOf100(2023, 10),
        paidOf100(2024, 10),
      ]),
    ).toEqual([]);
  });
});

describe("yearEndRush", () => {
  it("uses a half as its limit", () => {
    expect(YEAR_END_RUSH).toEqual({ share: 0.5 });
  });

  it("flags a last quarter of exactly half the year", () => {
    expect(yearEndRush(office, quarters(2024, [10, 20, 20, 50]))).toEqual([
      {
        id: "year-end-rush:o-sample:2024",
        rule: "year-end-rush",
        officeId: "o-sample",
        officeName: "Bureau of Sample Services",
        contractorId: null,
        contractorName: null,
        year: 2024,
        values: { share: 0.5, lastQuarter: 50, yearTotal: 100 },
        records: [],
        recordCount: 0,
        strength: 0,
      },
    ]);
  });

  it("states the strength as the share above a half", () => {
    const flags = yearEndRush(office, quarters(2024, [10, 10, 10, 70]));

    expect(flags[0]?.strength).toBeCloseTo(0.2, 10);
  });

  it("makes no flag for a share under a half", () => {
    expect(yearEndRush(office, quarters(2024, [50.1, 0, 0, 49.9]))).toEqual([]);
  });

  it("makes no flag for a year with a missing quarter", () => {
    const threeQuarters = quarters(2024, [10, 10, 10, 70]).filter(
      (entry) => entry.quarter !== 2,
    );

    expect(yearEndRush(office, threeQuarters)).toEqual([]);
  });

  it("makes no flag for a year whose sum is 0", () => {
    expect(yearEndRush(office, quarters(2024, [0, 0, 0, 0]))).toEqual([]);
  });

  it("looks at each year on its own", () => {
    const flags = yearEndRush(office, [
      ...quarters(2023, [30, 30, 30, 10]),
      ...quarters(2024, [10, 10, 10, 70]),
    ]);

    expect(flags.map((found) => found.year)).toEqual([2024]);
  });
});
