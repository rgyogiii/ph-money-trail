import { describe, expect, it } from "vitest";
import { type CoverageRow } from "../../model/files";
import {
  type AuditAmounts,
  type AwardSummary,
  type OfficeKind,
  type OfficeRecord,
  type OfficeYear,
} from "../../model/records";
import { coverageTable } from "../coverage";

const KINDS: Array<OfficeKind> = [
  "national-agency",
  "state-university",
  "government-corporation",
  "local-government",
  "barangay",
  "unclassified",
];

function office(changes: Partial<OfficeRecord> = {}): OfficeRecord {
  return {
    id: "o-0000000001",
    name: "Bureau of Sample Services",
    kind: "national-agency",
    kindLink: { method: "Sample method", score: 1 },
    agency: null,
    agencyLink: null,
    auditLink: null,
    members: [],
    memberCount: 0,
    place: null,
    hasProjects: false,
    projectYears: [],
    years: [],
    undatedAwards: 0,
    flags: [],
    flagCount: 0,
    ...changes,
  };
}

function year(changes: Partial<OfficeYear> = {}): OfficeYear {
  return { year: 2024, budgetLaw: null, audit: null, awards: null, ...changes };
}

function audit(changes: Partial<AuditAmounts> = {}): AuditAmounts {
  return {
    assigned: null,
    released: null,
    committed: null,
    paid: null,
    page: null,
    printedName: "Bureau of Sample Services",
    ...changes,
  };
}

function awards(count: number): AwardSummary {
  return {
    total: 0,
    count,
    contractors: 0,
    unnamed: 0,
    unknownAmount: count,
    top: [],
    largest: [],
  };
}

function emptyRow(kind: OfficeKind): CoverageRow {
  return {
    kind,
    offices: 0,
    assigned: 0,
    released: 0,
    spent: 0,
    awards: 0,
    projects: 0,
  };
}

/** The row of the national agencies in the table of one office. */
function rowFor(record: OfficeRecord): CoverageRow | undefined {
  return coverageTable([record]).find(
    (row: CoverageRow) => row.kind === "national-agency",
  );
}

/** The row of one national agency that has only the given counts. */
function counted(changes: Partial<CoverageRow>): CoverageRow {
  return { ...emptyRow("national-agency"), offices: 1, ...changes };
}

describe("coverageTable", () => {
  it("gives a row of zeros for every kind, in order, with no offices", () => {
    expect(coverageTable([])).toEqual(KINDS.map(emptyRow));
  });

  it("counts the offices of each kind from any iterable", () => {
    const offices = new Map([
      ["1", office({ id: "1", kind: "barangay" })],
      ["2", office({ id: "2", kind: "barangay" })],
      ["3", office({ id: "3", kind: "state-university" })],
    ]);
    const table = coverageTable(offices.values());
    expect(table.map((row: CoverageRow) => row.kind)).toEqual(KINDS);
    expect(table.map((row: CoverageRow) => row.offices)).toEqual([
      0, 1, 0, 0, 2, 0,
    ]);
  });

  it.each([
    {
      label: "an assigned amount of the audit report",
      years: [year({ audit: audit({ assigned: 10 }) })],
      expected: { assigned: 1 },
    },
    {
      label: "an amount of the budget law",
      years: [year({ budgetLaw: 10 })],
      expected: { assigned: 1 },
    },
    {
      label: "an assigned amount of zero",
      years: [year({ audit: audit({ assigned: 0 }) })],
      expected: { assigned: 1 },
    },
    {
      label: "a released amount",
      years: [year({ audit: audit({ released: 10 }) })],
      expected: { released: 1 },
    },
    {
      label: "a committed amount",
      years: [year({ audit: audit({ committed: 10 }) })],
      expected: { spent: 1 },
    },
    {
      label: "a paid amount",
      years: [year({ audit: audit({ paid: 10 }) })],
      expected: { spent: 1 },
    },
    {
      label: "awards",
      years: [year({ awards: awards(2) })],
      expected: { awards: 1 },
    },
    {
      label: "an award summary with a count of zero",
      years: [year({ awards: awards(0) })],
      expected: {},
    },
    {
      label: "an audit row with no amounts",
      years: [year({ audit: audit() })],
      expected: {},
    },
  ])("counts $label in the right column", ({ years, expected }) => {
    expect(rowFor(office({ years }))).toEqual(counted(expected));
  });

  it("counts an office once when several years qualify", () => {
    const years = [
      year({ year: 2025 }),
      year({ year: 2024, budgetLaw: 5, awards: awards(1) }),
      year({ year: 2023, budgetLaw: 5, awards: awards(1) }),
    ];
    expect(rowFor(office({ years }))).toEqual(
      counted({ assigned: 1, awards: 1 }),
    );
  });

  it("counts an office with projects", () => {
    expect(rowFor(office({ hasProjects: true }))).toEqual(
      counted({ projects: 1 }),
    );
  });
});
