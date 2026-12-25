import {
  type OverviewAgency,
  type OverviewFile,
  type OverviewGroup,
  type OverviewYear,
} from "@ph-money-trail/pipeline/model/files";
import { describe, expect, it } from "vitest";
import {
  agencyParts,
  type BudgetPart,
  groupParts,
  overviewYears,
  startYear,
  totalBudget,
} from "../overview";

function group(id: string, isFund = false): OverviewGroup {
  return { id, name: `Department of Example ${id}`, isFund };
}

function agency(
  id: string,
  groupId: string,
  years: Array<OverviewYear>,
): OverviewAgency {
  return { id, name: `Example Agency ${id}`, groupId, years };
}

function row(
  year: number,
  budgetLaw: number | null,
  assigned: number | null = null,
  paid: number | null = null,
): OverviewYear {
  return [year, budgetLaw, assigned, paid, 0, 0];
}

function fileOf(
  groups: Array<OverviewGroup>,
  agencies: Array<OverviewAgency>,
): OverviewFile {
  return { groups, agencies, awards: [], topShares: [] };
}

/** One group of two agencies, each with the given year of 2024. */
function pair(first: OverviewYear, second: OverviewYear): OverviewFile {
  return fileOf(
    [group("07")],
    [agency("a-07-001", "07", [first]), agency("a-07-002", "07", [second])],
  );
}

function idsOf(parts: ReadonlyArray<BudgetPart>): Array<string> {
  return parts.map((part: BudgetPart) => part.id);
}

describe("overviewYears", () => {
  it("lists the years with a budget law once each, newest first", () => {
    const file = fileOf(
      [group("07")],
      [
        agency("a-07-001", "07", [row(2022, 10), row(2024, 10)]),
        agency("a-07-002", "07", [
          row(2023, 0),
          row(2024, 5),
          row(2025, null, 100, 50),
        ]),
      ],
    );
    expect(overviewYears(file)).toEqual([2024, 2023, 2022]);
  });

  it("is empty with no agency", () => {
    expect(overviewYears(fileOf([], []))).toEqual([]);
  });
});

describe("startYear", () => {
  const file = fileOf(
    [group("07")],
    [
      agency("a-07-001", "07", [
        row(2023, 10),
        row(2024, 10),
        row(2025, 10),
        row(2026, null, 100, 50),
      ]),
    ],
  );

  it.each([
    { label: "the year of the example", example: 2024, year: 2024 },
    { label: "the newest year with no example", example: null, year: 2025 },
    {
      label: "the newest year when the example year has no budget law",
      example: 2026,
      year: 2025,
    },
    {
      label: "the newest year when the example year has no data",
      example: 2019,
      year: 2025,
    },
  ])("gives $label", ({ example, year }) => {
    expect(startYear(file, example)).toBe(year);
  });

  it.each([2024, null])(
    "gives no year when no agency has a budget law, with the example %s",
    (example) => {
      const unpriced = fileOf(
        [group("07")],
        [agency("a-07-001", "07", [row(2024, null, 100, 50)])],
      );
      expect(startYear(unpriced, example)).toBeNull();
    },
  );
});

describe("groupParts", () => {
  it("describes a department with several agencies and links to its page", () => {
    const file = pair(row(2024, 100, 100, 50), row(2024, 300, 300, 270));
    expect(groupParts(file, 2024)).toEqual([
      {
        id: "07",
        name: "Department of Example 07",
        href: "#/department/07/2024",
        budget: 400,
        spent: 0.8,
        unpaid: 80,
        isFund: false,
      },
    ]);
  });

  it("reads the amounts of the chosen year", () => {
    const file = fileOf(
      [group("07")],
      [
        agency("a-07-001", "07", [
          row(2023, 10, 10, 1),
          row(2024, 200, 200, 100),
        ]),
        agency("a-07-002", "07", [row(2023, 30, 30, 9)]),
      ],
    );
    expect(groupParts(file, 2023)).toEqual([
      expect.objectContaining({ budget: 40, spent: 0.25 }),
    ]);
  });

  it("has no part for a group with no agency in the year", () => {
    const file = fileOf(
      [group("07"), group("18")],
      [
        agency("a-07-001", "07", [row(2024, 10)]),
        agency("a-18-001", "18", [row(2023, 10)]),
      ],
    );
    expect(idsOf(groupParts(file, 2024))).toEqual(["07"]);
    expect(groupParts(file, 2021)).toEqual([]);
  });

  it.each([
    { label: "one budget law is unknown", second: null, budget: 100 },
    { label: "both budget laws are known", second: 25, budget: 125 },
  ])("sums the known budget laws when $label", ({ second, budget }) => {
    const file = pair(row(2024, 100), row(2024, second));
    expect(groupParts(file, 2024)[0]?.budget).toBe(budget);
  });

  it("gives an unknown budget when no budget law is known", () => {
    const file = pair(row(2024, null), row(2024, null));
    expect(groupParts(file, 2024)[0]?.budget).toBeNull();
  });

  it("counts as spent only the agencies with both amounts known", () => {
    const file = fileOf(
      [group("07")],
      [
        agency("a-07-001", "07", [row(2024, 18, 100, 50)]),
        agency("a-07-002", "07", [row(2024, 1, 900, null)]),
        agency("a-07-003", "07", [row(2024, 1, null, 80)]),
      ],
    );
    expect(groupParts(file, 2024)[0]?.spent).toBe(0.5);
  });

  it("gives a spent share of zero when nothing was paid", () => {
    const file = pair(row(2024, 9, 100, 0), row(2024, 1));
    expect(groupParts(file, 2024)[0]?.spent).toBe(0);
  });

  it.each([
    {
      label: "no agency has both amounts",
      first: row(2024, 1, 100, null),
      second: row(2024, 1, null, 50),
    },
    {
      label: "the assigned amounts add up to zero",
      first: row(2024, 1, 0, 0),
      second: row(2024, 1, 0, 5),
    },
    {
      label: "the assigned amounts add up to less than zero",
      first: row(2024, 1, -100, 5),
      second: row(2024, 1, 40, 5),
    },
  ])("gives no spent share when $label", ({ first, second }) => {
    expect(groupParts(pair(first, second), 2024)[0]?.spent).toBeNull();
  });

  it.each([
    { label: "9%", covered: 91, uncovered: 9 },
    { label: "exactly 10%", covered: 90, uncovered: 10 },
  ])(
    "keeps the spent share when the uncovered rows hold $label of the budget",
    ({ covered, uncovered }) => {
      const file = pair(row(2024, covered, 100, 50), row(2024, uncovered));
      expect(groupParts(file, 2024)[0]?.spent).toBe(0.5);
    },
  );

  it.each([
    { label: "neither amount", assigned: null, paid: null },
    { label: "an assigned amount only", assigned: 100, paid: null },
    { label: "a paid amount only", assigned: null, paid: 80 },
  ])(
    "gives no spent share when rows with $label hold 11% of the budget",
    ({ assigned, paid }) => {
      const file = pair(row(2024, 89, 100, 50), row(2024, 11, assigned, paid));
      expect(groupParts(file, 2024)[0]?.spent).toBeNull();
    },
  );

  it("adds up the uncovered rows before it compares them with 10%", () => {
    const file = fileOf(
      [group("07")],
      [
        agency("a-07-001", "07", [row(2024, 88, 100, 50)]),
        agency("a-07-002", "07", [row(2024, 6)]),
        agency("a-07-003", "07", [row(2024, 6)]),
      ],
    );
    expect(groupParts(file, 2024)[0]?.spent).toBeNull();
  });

  it("gives no spent share when the only covered row has an unknown budget", () => {
    const file = pair(row(2024, null, 100, 50), row(2024, 10));
    expect(groupParts(file, 2024)[0]?.spent).toBeNull();
  });

  it.each([
    { label: "an unknown", uncovered: null },
    { label: "a zero", uncovered: 0 },
  ])(
    "does not count an uncovered row with $label budget against the share",
    ({ uncovered }) => {
      const file = pair(row(2024, 100, 100, 50), row(2024, uncovered));
      expect(groupParts(file, 2024)[0]?.spent).toBe(0.5);
    },
  );

  it.each([
    { label: "unknown", budget: null },
    { label: "zero", budget: 0 },
  ])(
    "keeps the spent share of a group whose whole budget is $label",
    ({ budget }) => {
      const file = pair(row(2024, budget, 100, 50), row(2024, budget));
      expect(groupParts(file, 2024)[0]?.spent).toBe(0.5);
    },
  );

  it("sorts by budget, largest first and unknown last, with ties by id", () => {
    const budgets: Array<[string, number | null]> = [
      ["06", null],
      ["05", 10],
      ["04", 50],
      ["03", 10],
      ["02", null],
      ["01", 0],
    ];
    const file = fileOf(
      budgets.map(([id]) => group(id)),
      budgets.map(([id, budget]) =>
        agency(`a-${id}-001`, id, [row(2024, budget)]),
      ),
    );
    expect(idsOf(groupParts(file, 2024))).toEqual([
      "04",
      "03",
      "05",
      "01",
      "02",
      "06",
    ]);
  });

  it("links a department with one agency in the file to that agency", () => {
    const file = fileOf(
      [group("07")],
      [agency("a-07-001", "07", [row(2024, 10)])],
    );
    expect(groupParts(file, 2024)).toEqual([
      expect.objectContaining({
        id: "07",
        name: "Department of Example 07",
        href: "#/office/a-07-001/2024",
      }),
    ]);
  });

  it("links to the department when a second agency of the file lacks the year", () => {
    const file = pair(row(2024, 10), row(2023, 10));
    expect(groupParts(file, 2024)[0]?.href).toBe("#/department/07/2024");
  });

  it("links a fund group with one agency to its own page and marks it", () => {
    const file = fileOf(
      [group("01-funds", true)],
      [agency("a-01-252", "01-funds", [row(2024, 10)])],
    );
    expect(groupParts(file, 2024)).toEqual([
      expect.objectContaining({
        href: "#/department/01-funds/2024",
        isFund: true,
      }),
    ]);
  });
});

describe("the unpaid money of a part", () => {
  it.each([
    {
      label: "part of each assigned amount was paid",
      file: pair(row(2024, 100, 100, 60), row(2024, 100, 200, 150)),
      unpaid: 90,
    },
    {
      label: "nothing was paid",
      file: pair(row(2024, 9, 100, 0), row(2024, 1)),
      unpaid: 100,
    },
    {
      label: "all of it was paid",
      file: pair(row(2024, 9, 100, 100), row(2024, 1)),
      unpaid: 0,
    },
    {
      label: "more was paid than assigned",
      file: pair(row(2024, 9, 40, 50), row(2024, 1)),
      unpaid: -10,
    },
  ])("is the assigned less the paid amount when $label", ({ file, unpaid }) => {
    expect(groupParts(file, 2024)[0]?.unpaid).toBe(unpaid);
  });

  it("adds up only the agencies with both amounts known", () => {
    const file = fileOf(
      [group("07")],
      [
        agency("a-07-001", "07", [row(2024, 18, 100, 50)]),
        agency("a-07-002", "07", [row(2024, 1, 900, null)]),
        agency("a-07-003", "07", [row(2024, 1, null, 80)]),
      ],
    );
    expect(groupParts(file, 2024)[0]?.unpaid).toBe(50);
  });

  it.each([
    {
      label: "the uncovered rows hold 11% of the budget",
      file: pair(row(2024, 89, 100, 50), row(2024, 11)),
    },
    {
      label: "no agency has both amounts",
      file: pair(row(2024, 1, 100, null), row(2024, 1, null, 50)),
    },
    {
      label: "the assigned amounts add up to zero",
      file: pair(row(2024, 1, 0, 0), row(2024, 1, 0, 5)),
    },
  ])("is unknown, like the spent share, when $label", ({ file }) => {
    const [part] = groupParts(file, 2024);
    expect(part?.spent).toBeNull();
    expect(part?.unpaid).toBeNull();
  });
});

describe("agencyParts", () => {
  const file = fileOf(
    [group("07"), group("18")],
    [
      agency("a-07-001", "07", [row(2024, 100, 200, 50), row(2023, 7)]),
      agency("a-07-002", "07", [row(2024, null)]),
      agency("a-07-003", "07", [row(2024, 300, 0, 0)]),
      agency("a-07-004", "07", [row(2023, 900)]),
      agency("a-07-005", "07", [row(2024, 100)]),
      agency("a-18-001", "18", [row(2024, 500)]),
    ],
  );

  it("gives the agencies of the group with the year, largest budget first", () => {
    expect(idsOf(agencyParts(file, "07", 2024))).toEqual([
      "a-07-003",
      "a-07-001",
      "a-07-005",
      "a-07-002",
    ]);
  });

  it("describes each agency and links to its office page", () => {
    expect(agencyParts(file, "07", 2024)).toContainEqual({
      id: "a-07-001",
      name: "Example Agency a-07-001",
      href: "#/office/a-07-001/2024",
      budget: 100,
      spent: 0.25,
      unpaid: 150,
      isFund: false,
    });
  });

  it.each([
    { label: "an assigned amount of zero", id: "a-07-003" },
    { label: "no audit amounts", id: "a-07-005" },
  ])("gives no spent share to an agency with $label", ({ id }) => {
    const part = agencyParts(file, "07", 2024).find(
      (item: BudgetPart) => item.id === id,
    );
    expect(part).toBeDefined();
    expect(part?.spent).toBeNull();
  });

  it("marks the agencies of a fund group", () => {
    const funds = fileOf(
      [group("01-funds", true)],
      [agency("a-01-252", "01-funds", [row(2024, 10)])],
    );
    expect(agencyParts(funds, "01-funds", 2024)).toEqual([
      expect.objectContaining({
        id: "a-01-252",
        href: "#/office/a-01-252/2024",
        isFund: true,
      }),
    ]);
  });

  it.each([
    { label: "an unknown group", groupId: "99", year: 2024 },
    { label: "a year with no agency of the group", groupId: "18", year: 2023 },
  ])("is empty for $label", ({ groupId, year }) => {
    expect(agencyParts(file, groupId, year)).toEqual([]);
  });
});

describe("totalBudget", () => {
  function part(budget: number | null): BudgetPart {
    return {
      id: "07",
      name: "Department of Example Affairs",
      href: "#/department/07/2024",
      budget,
      spent: null,
      unpaid: null,
      isFund: false,
    };
  }

  it.each([
    { label: "all known budgets", budgets: [10, 30], total: 40 },
    { label: "the known budgets only", budgets: [10, null, 30], total: 40 },
    { label: "a known zero", budgets: [null, 0], total: 0 },
    { label: "nothing known", budgets: [null, null], total: null },
    { label: "no part", budgets: [], total: null },
  ])("adds $label", ({ budgets, total }) => {
    expect(totalBudget(budgets.map(part))).toBe(total);
  });
});
