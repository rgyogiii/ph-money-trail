import { describe, expect, it } from "vitest";
import {
  type OverviewAgency,
  type OverviewFile,
  type OverviewGroup,
  type OverviewYear,
} from "../../model/files";
import {
  type AuditAmounts,
  type AwardSummary,
  type BudgetAgencyRef,
  type OfficeRecord,
  type OfficeYear,
} from "../../model/records";
import { overviewOf } from "../overview";

const DEPARTMENT = "Department of Example Affairs";

function ref(changes: Partial<BudgetAgencyRef> = {}): BudgetAgencyRef {
  return {
    id: "07-001",
    name: "Office of the Example Secretary",
    departmentId: "07",
    departmentName: DEPARTMENT,
    ...changes,
  };
}

function year(changes: Partial<OfficeYear> = {}): OfficeYear {
  return { year: 2024, budgetLaw: 1000, audit: null, awards: null, ...changes };
}

function audit(assigned: number | null, paid: number | null): AuditAmounts {
  return {
    assigned,
    released: null,
    committed: null,
    paid,
    page: null,
    printedName: "Office of the Example Secretary",
  };
}

function awards(total: number, count: number): AwardSummary {
  return {
    total,
    count,
    contractors: 0,
    unnamed: count,
    unknownAmount: 0,
    top: [],
    largest: [],
  };
}

/** The record of one budget agency. Its record id is `a-` and the id of the agency in the budget. */
function record(
  agency: BudgetAgencyRef | null,
  years: Array<OfficeYear> = [year()],
  name = "Office of the Example Secretary",
): OfficeRecord {
  return {
    id: agency == null ? "o-0000000001" : `a-${agency.id}`,
    name,
    kind: "national-agency",
    kindLink: { method: "Sample method", score: 1 },
    agency,
    agencyLink: null,
    auditLink: null,
    members: [],
    memberCount: 0,
    place: null,
    hasProjects: false,
    projectYears: [],
    years,
    undatedAwards: 0,
    flags: [],
    flagCount: 0,
  };
}

/** The years of the first agency of the overview. */
function yearsOf(years: Array<OfficeYear>): Array<OverviewYear> | undefined {
  return overviewOf([record(ref(), years)], [], []).agencies[0]?.years;
}

function idsOf(
  items: ReadonlyArray<OverviewAgency | OverviewGroup>,
): Array<string> {
  return items.map((item: OverviewAgency | OverviewGroup) => item.id);
}

describe("the overview of the budget", () => {
  it("files an agency under its department, with the amounts of its year", () => {
    const years = [
      year({
        budgetLaw: 900,
        audit: audit(800, 600),
        awards: awards(250.5, 3),
      }),
    ];
    const file: OverviewFile = overviewOf([record(ref(), years)], [], []);
    expect(file).toEqual({
      groups: [{ id: "07", name: DEPARTMENT, isFund: false }],
      agencies: [
        {
          id: "a-07-001",
          name: "Office of the Example Secretary",
          groupId: "07",
          years: [[2024, 900, 800, 600, 250.5, 3]],
        },
      ],
      awards: [],
      topShares: [],
    });
  });

  it.each([
    {
      departmentName: "New General Appropriations",
      departmentId: "01",
      group: { id: "01-funds", name: "Special purpose funds", isFund: true },
    },
    {
      departmentName: "Automatic Appropriations",
      departmentId: "04",
      group: {
        id: "04-funds",
        name: "Automatic appropriations",
        isFund: true,
      },
    },
  ])(
    "makes a fund group for $departmentName",
    ({ departmentName, departmentId, group }) => {
      const agency = ref({
        id: `${departmentId}-252`,
        name: "Example Fund",
        departmentId,
        departmentName,
      });
      const file = overviewOf(
        [record(agency, [year()], "Example Fund")],
        [],
        [],
      );
      expect(file.groups).toEqual([group]);
      expect(file.agencies[0]?.groupId).toBe(group.id);
    },
  );

  it("keeps a department and a fund group of the same code apart", () => {
    const office = ref({
      id: "01-001",
      departmentId: "01",
      departmentName: "Example Assembly",
    });
    const fund = ref({
      id: "01-252",
      departmentId: "01",
      departmentName: "New General Appropriations",
    });
    const file = overviewOf([record(fund), record(office)], [], []);
    expect(file.groups).toEqual([
      { id: "01", name: "Example Assembly", isFund: false },
      { id: "01-funds", name: "Special purpose funds", isFund: true },
    ]);
    expect(
      file.agencies.map((agency: OverviewAgency) => agency.groupId),
    ).toEqual(["01", "01-funds"]);
  });

  it("lists a department once, and groups and agencies by id", () => {
    const later = ref({
      id: "18-001",
      departmentId: "18",
      departmentName: "Department of Sample Works",
    });
    const file = overviewOf(
      [record(later), record(ref({ id: "07-002" })), record(ref())],
      [],
      [],
    );
    expect(idsOf(file.groups)).toEqual(["07", "18"]);
    expect(idsOf(file.agencies)).toEqual(["a-07-001", "a-07-002", "a-18-001"]);
  });

  it("leaves out a record with no budget agency", () => {
    const file = overviewOf([record(null)], [], []);
    expect(file.groups).toEqual([]);
    expect(file.agencies).toEqual([]);
  });

  it("gives zero awards and unknown audit amounts for a year with a budget law only", () => {
    expect(yearsOf([year({ budgetLaw: 500 })])).toEqual([
      [2024, 500, null, null, 0, 0],
    ]);
  });

  it.each<{ label: string; changes: Partial<OfficeYear>; row: OverviewYear }>([
    {
      label: "a budget law of zero",
      changes: { budgetLaw: 0 },
      row: [2024, 0, null, null, 0, 0],
    },
    {
      label: "an audit row only",
      changes: { budgetLaw: null, audit: audit(800, 600) },
      row: [2024, null, 800, 600, 0, 0],
    },
    {
      label: "awards only",
      changes: { budgetLaw: null, awards: awards(75, 2) },
      row: [2024, null, null, null, 75, 2],
    },
    {
      label: "an audit row with no paid amount",
      changes: { budgetLaw: null, audit: audit(800, null) },
      row: [2024, null, 800, null, 0, 0],
    },
  ])("keeps a year with $label", ({ changes, row }) => {
    expect(yearsOf([year(changes)])).toEqual([row]);
  });

  it("holds the years 2020 to 2026 in ascending order", () => {
    const years = [2027, 2026, 2023, 2020, 2019].map((value: number) =>
      year({ year: value }),
    );
    expect(yearsOf(years)?.map((row: OverviewYear) => row[0])).toEqual([
      2020, 2023, 2026,
    ]);
  });

  it("leaves out a year with no budget law, audit row or awards", () => {
    const years = [year({ year: 2024 }), year({ year: 2023, budgetLaw: null })];
    expect(yearsOf(years)?.map((row: OverviewYear) => row[0])).toEqual([2024]);
  });

  it.each([
    { label: "no year at all", years: [] as Array<OfficeYear> },
    { label: "only years before 2020", years: [year({ year: 2019 })] },
    { label: "only an empty year", years: [year({ budgetLaw: null })] },
  ])("leaves out an agency with $label, and its empty group", ({ years }) => {
    const empty = ref({
      id: "18-001",
      departmentId: "18",
      departmentName: "Department of Sample Works",
    });
    const file = overviewOf([record(empty, years), record(ref())], [], []);
    expect(idsOf(file.agencies)).toEqual(["a-07-001"]);
    expect(idsOf(file.groups)).toEqual(["07"]);
  });

  it("passes on the awards of 2020 to 2026 in ascending order", () => {
    const totals: Array<[number, number, number]> = [
      [2027, 7, 1],
      [2026, 6, 2],
      [2020, 2.5, 3],
      [2019, 1, 4],
    ];
    expect(overviewOf([], totals, []).awards).toEqual([
      [2020, 2.5, 3],
      [2026, 6, 2],
    ]);
  });

  it("is empty with no record and no award", () => {
    expect(overviewOf([], [], [])).toEqual({
      groups: [],
      agencies: [],
      awards: [],
      topShares: [],
    });
  });

  it("passes on the top shares unchanged", () => {
    const row = {
      typical: 0.5,
      count: 30,
      groups: [0, 0, 0, 0, 0, 30, 0, 0, 0, 0],
    };
    const topShares = [
      { ...row, year: 2024, from: 100_000_000 },
      { ...row, year: 2019, from: 10_000_000 },
    ];

    expect(overviewOf([], [], topShares).topShares).toEqual([
      { ...row, year: 2024, from: 100_000_000 },
      { ...row, year: 2019, from: 10_000_000 },
    ]);
  });
});
