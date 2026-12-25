import {
  UNKNOWN_REASONS,
  type UnknownReason,
} from "@ph-money-trail/pipeline/model/evidence";
import {
  type AuditAmounts,
  type AwardSummary,
  type OfficeRecord,
  type OfficeYear,
} from "@ph-money-trail/pipeline/model/records";
import { describe, expect, it } from "vitest";
import {
  defaultYear,
  TRAIL_STEPS,
  type TrailStep,
  type TrailStepId,
  trailOf,
} from "../trail";

const RETRIEVED = {
  coa: "2026-12-01",
  gaa: "2026-12-02",
  philgeps: "2026-12-03",
  dpwh: "2026-12-04",
};

const STEPS = [
  {
    id: "assigned",
    title: "Assigned",
    question: "How much money did the budget assign to it?",
  },
  {
    id: "released",
    title: "Released",
    question: "How much of it was released to the office?",
  },
  {
    id: "spent",
    title: "Spent",
    question: "How much did the office pay out?",
  },
  {
    id: "who",
    title: "Who got it",
    question: "Who received contracts from it?",
  },
  {
    id: "built",
    title: "What it built",
    question: "What did the money build?",
  },
];

const AGENCY = {
  id: "99-001",
  name: "Department of Example Affairs",
  departmentId: "99",
  departmentName: "Department of Example Affairs",
};

function office(changes: Partial<OfficeRecord> = {}): OfficeRecord {
  return {
    id: "a-99-001",
    name: "Department of Example Affairs",
    kind: "national-agency",
    kindLink: { method: "Sample method", score: 1 },
    agency: AGENCY,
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

function officeYear(changes: Partial<OfficeYear> = {}): OfficeYear {
  return { year: 2024, budgetLaw: null, audit: null, awards: null, ...changes };
}

function audit(changes: Partial<AuditAmounts> = {}): AuditAmounts {
  return {
    assigned: null,
    released: null,
    committed: null,
    paid: null,
    page: 424,
    printedName: "Dept. of Example Affairs",
    ...changes,
  };
}

function awards(changes: Partial<AwardSummary> = {}): AwardSummary {
  return {
    total: 3_210_000_000,
    count: 1204,
    contractors: 310,
    unnamed: 0,
    unknownAmount: 0,
    top: [],
    largest: [],
    ...changes,
  };
}

const LOCATOR = 'Page 424 of the report, row "Dept. of Example Affairs"';

const AUDIT_CELL = {
  reason:
    "The audit commission's annual financial report has a row for this office, but the row does not state this amount.",
  whereToGet:
    "Read the office's page on COMPASS, the budget department's site.",
};

const PROJECTS_BY_OFFICE = {
  reason:
    "DPWH lists projects under its own names for its offices, and the build does not match those names to this office.",
  whereToGet: "Open the list of DPWH offices and find this office there.",
};

/** The agency of DPWH, whose offices DPWH names in its own way. */
const DPWH_AGENCY = { ...AGENCY, id: "18-001" };

function stepOf(record: OfficeRecord, id: TrailStepId, year = 2024): TrailStep {
  const steps: Array<TrailStep> = trailOf(record, year, RETRIEVED);
  const found = steps.find((step: TrailStep) => step.id === id);
  if (found == null) throw new Error(`no step ${id}`);
  return found;
}

/** The amount of a step that no source states. */
function missing(field: TrailStepId, key: UnknownReason, subject: string) {
  return {
    subject,
    field,
    reason: UNKNOWN_REASONS[key].reason,
    whereToGet: UNKNOWN_REASONS[key].whereToGet,
  };
}

describe("defaultYear", () => {
  it.each<{
    label: string;
    years: Array<OfficeYear>;
    year: number | null;
  }>([
    {
      label: "the newest year with audit amounts, over a newer year of awards",
      years: [
        officeYear({ year: 2025, awards: awards() }),
        officeYear({ year: 2024, audit: audit() }),
        officeYear({ year: 2023, audit: audit() }),
      ],
      year: 2024,
    },
    {
      label: "the newest year with awards when no year has audit amounts",
      years: [
        officeYear({ year: 2025, awards: awards() }),
        officeYear({ year: 2024, awards: awards() }),
      ],
      year: 2025,
    },
    {
      label: "the year with awards, over a newer year of the budget law only",
      years: [
        officeYear({ year: 2026, budgetLaw: 5 }),
        officeYear({ year: 2025, awards: awards() }),
      ],
      year: 2025,
    },
    {
      label: "the first year when none has audit amounts or awards",
      years: [officeYear({ year: 2026, budgetLaw: 5 })],
      year: 2026,
    },
    { label: "no year when the record has no year", years: [], year: null },
  ])("opens on $label", ({ years, year }) => {
    expect(defaultYear(office({ years }))).toBe(year);
  });
});

describe("TRAIL_STEPS", () => {
  it("lists the five steps with their titles and questions, in order", () => {
    expect(TRAIL_STEPS).toEqual(STEPS);
  });
});

describe("trailOf", () => {
  it("returns five steps in order when the office has no data", () => {
    const steps: Array<TrailStep> = trailOf(office(), 2024, RETRIEVED);
    expect(
      steps.map(({ id, title, question }: TrailStep) => ({
        id,
        title,
        question,
      })),
    ).toEqual(STEPS);
  });

  it("reads the entry of the asked year", () => {
    const record = office({
      years: [
        officeYear({ year: 2025, budgetLaw: 3 }),
        officeYear({ year: 2024, budgetLaw: 2 }),
        officeYear({ year: 2023, budgetLaw: 1 }),
      ],
    });
    expect(stepOf(record, "assigned").amount).toMatchObject({
      subject: "office:a-99-001:2024",
      value: 2,
    });
  });

  it("counts every amount as missing when the year has no entry", () => {
    const record = office({
      years: [
        officeYear({
          year: 2023,
          budgetLaw: 5,
          audit: audit({ assigned: 5, released: 4, paid: 3 }),
          awards: awards(),
        }),
      ],
    });
    const subject = "office:a-99-001:2024";
    const steps: Array<TrailStep> = trailOf(record, 2024, RETRIEVED);
    expect(steps.map((step: TrailStep) => step.amount)).toEqual([
      missing("assigned", "auditAmounts", subject),
      missing("released", "auditAmounts", subject),
      missing("spent", "auditAmounts", subject),
      missing("who", "noAwards", subject),
      missing("built", "projects", subject),
    ]);
    expect(steps.map((step: TrailStep) => step.note)).toEqual([
      null,
      null,
      null,
      null,
      null,
    ]);
  });

  describe("assigned", () => {
    it("takes the audit report's amount and notes the budget law", () => {
      const record = office({
        years: [
          officeYear({
            budgetLaw: 12_000_000_000,
            audit: audit({ assigned: 12_440_000_000 }),
          }),
        ],
      });
      const step = stepOf(record, "assigned");
      expect(step.amount).toEqual({
        subject: "office:a-99-001:2024",
        field: "assigned",
        value: 12_440_000_000,
        source: "coa",
        date: "2026-12-01",
        kind: "published",
        locator: LOCATOR,
        method: null,
      });
      expect(step.note).toBe("The budget law of 2024 gives it ₱12 billion.");
    });

    it("has no note when the budget law has no amount", () => {
      const record = office({
        years: [officeYear({ audit: audit({ assigned: 10 }) })],
      });
      expect(stepOf(record, "assigned").note).toBeNull();
    });

    it("names only the row when the report page is unknown", () => {
      const record = office({
        years: [officeYear({ audit: audit({ assigned: 10, page: null }) })],
      });
      expect(stepOf(record, "assigned").amount).toMatchObject({
        locator: 'Row "Dept. of Example Affairs" of the report',
      });
    });

    it("treats an assigned amount of zero as a stated amount", () => {
      const record = office({
        years: [officeYear({ budgetLaw: 10, audit: audit({ assigned: 0 }) })],
      });
      expect(stepOf(record, "assigned").amount).toMatchObject({
        value: 0,
        source: "coa",
      });
    });

    it.each([
      { label: "no audit row", row: null },
      { label: "an audit row with no assigned amount", row: audit() },
    ])("derives the amount from the budget law with $label", ({ row }) => {
      const record = office({
        years: [officeYear({ budgetLaw: 500, audit: row })],
      });
      const step = stepOf(record, "assigned");
      expect(step.amount).toEqual({
        subject: "office:a-99-001:2024",
        field: "assigned",
        value: 500,
        source: "gaa",
        date: "2026-12-02",
        kind: "derived",
        locator: null,
        method: "Sum of the agency's lines in the budget law",
      });
      expect(step.note).toBeNull();
    });

    it("leaves the date empty when the source has no download day", () => {
      const steps: Array<TrailStep> = trailOf(
        office({ years: [officeYear({ budgetLaw: 500 })] }),
        2024,
        {},
      );
      expect(steps[0]?.amount).toMatchObject({ source: "gaa", date: "" });
    });

    it.each<{
      label: string;
      changes: Partial<OfficeRecord>;
      year: number;
      key: UnknownReason;
    }>([
      {
        label: "a local government with no agency",
        changes: { agency: null, kind: "local-government" },
        year: 2024,
        key: "budgetNotNational",
      },
      {
        label: "a barangay with no agency",
        changes: { agency: null, kind: "barangay" },
        year: 2024,
        key: "budgetNotNational",
      },
      {
        label: "a local government also outside the budget years",
        changes: {
          id: "o-0000000001",
          agency: null,
          kind: "local-government",
        },
        year: 2019,
        key: "budgetNotNational",
      },
      {
        label: "another office with no agency",
        changes: { agency: null },
        year: 2024,
        key: "budgetNoMatch",
      },
      {
        label: "an office name with no agency",
        changes: { id: "o-0000000001", agency: null },
        year: 2019,
        key: "budgetNoMatch",
      },
      {
        label: "an office that belongs to an agency",
        changes: { id: "o-0000000001" },
        year: 2024,
        key: "budgetOfParent",
      },
      {
        label: "an office of an agency outside the budget years",
        changes: { id: "o-0000000001" },
        year: 2019,
        key: "budgetOfParent",
      },
      {
        label: "the year before the budget data",
        changes: {},
        year: 2019,
        key: "budgetYear",
      },
      {
        label: "the year after the budget data",
        changes: {},
        year: 2027,
        key: "budgetYear",
      },
      {
        label: "the first year of the budget data",
        changes: {},
        year: 2020,
        key: "auditAmounts",
      },
      {
        label: "the last year of the budget data",
        changes: {},
        year: 2026,
        key: "auditAmounts",
      },
    ])("gives the reason $key for $label", ({ changes, year, key }) => {
      const record = office({ ...changes, years: [officeYear({ year })] });
      const step = stepOf(record, "assigned", year);
      expect(step.amount).toEqual(
        missing("assigned", key, `office:${record.id}:${year}`),
      );
      expect(step.note).toBeNull();
    });
  });

  describe("released and spent", () => {
    it("takes the released amount from the audit report", () => {
      const record = office({
        years: [officeYear({ audit: audit({ released: 900 }) })],
      });
      const step = stepOf(record, "released");
      expect(step.amount).toEqual({
        subject: "office:a-99-001:2024",
        field: "released",
        value: 900,
        source: "coa",
        date: "2026-12-01",
        kind: "published",
        locator: LOCATOR,
        method: null,
      });
      expect(step.note).toBeNull();
    });

    it("takes the paid amount and notes the committed amount", () => {
      const record = office({
        years: [
          officeYear({
            audit: audit({ paid: 800, committed: 11_500_000_000 }),
          }),
        ],
      });
      const step = stepOf(record, "spent");
      expect(step.amount).toEqual({
        subject: "office:a-99-001:2024",
        field: "spent",
        value: 800,
        source: "coa",
        date: "2026-12-01",
        kind: "published",
        locator: LOCATOR,
        method: null,
      });
      expect(step.note).toBe(
        "It committed ₱11.5 billion, which is the value of the contracts and orders it signed.",
      );
    });

    it("has no note when the committed amount is unknown", () => {
      const record = office({
        years: [officeYear({ audit: audit({ paid: 800 }) })],
      });
      expect(stepOf(record, "spent").note).toBeNull();
    });

    describe.each(["released", "spent"] as const)("%s", (id: TrailStepId) => {
      it.each<{
        label: string;
        changes: Partial<OfficeRecord>;
        year: number;
        key: UnknownReason;
      }>([
        {
          label: "a barangay with no agency",
          changes: { agency: null, kind: "barangay" },
          year: 2024,
          key: "budgetNotNational",
        },
        {
          label: "another office with no agency",
          changes: { agency: null },
          year: 2024,
          key: "budgetNoMatch",
        },
        {
          label: "an office that belongs to an agency",
          changes: { id: "o-0000000001" },
          year: 2024,
          key: "budgetOfParent",
        },
        {
          label: "an agency in a year outside the budget data",
          changes: {},
          year: 2019,
          key: "auditAmounts",
        },
      ])("gives the reason $key for $label", ({ changes, year, key }) => {
        const record = office({
          ...changes,
          years: [officeYear({ year, budgetLaw: 5 })],
        });
        const step = stepOf(record, id, year);
        expect(step.amount).toEqual(
          missing(id, key, `office:${record.id}:${year}`),
        );
        expect(step.note).toBeNull();
      });

      it.each<{
        label: string;
        changes: Partial<OfficeRecord>;
        year: number;
      }>([
        { label: "an agency", changes: {}, year: 2024 },
        {
          label: "a barangay with no agency",
          changes: { agency: null, kind: "barangay" },
          year: 2024,
        },
        {
          label: "another office with no agency",
          changes: { agency: null },
          year: 2024,
        },
        {
          label: "an office that belongs to an agency",
          changes: { id: "o-0000000001" },
          year: 2024,
        },
        {
          label: "an agency in a year outside the budget data",
          changes: {},
          year: 2019,
        },
      ])(
        "says that the audit row does not state the amount for $label",
        ({ changes, year }) => {
          const record = office({
            ...changes,
            years: [officeYear({ year, budgetLaw: 5, audit: audit() })],
          });
          const step = stepOf(record, id, year);
          expect(step.amount).toEqual({
            subject: `office:${record.id}:${year}`,
            field: id,
            ...AUDIT_CELL,
          });
          expect(step.note).toBeNull();
        },
      );
    });
  });

  describe("an amount that the audit row does not state", () => {
    it.each<{ label: string; changes: Partial<OfficeRecord> }>([
      { label: "an agency", changes: {} },
      { label: "an office with no agency", changes: { agency: null } },
      {
        label: "an office that belongs to an agency",
        changes: { id: "o-0000000001" },
      },
    ])(
      "is the reason for Assigned of $label with no budget law",
      ({ changes }) => {
        const record = office({
          ...changes,
          years: [officeYear({ audit: audit({ released: 4, paid: 3 }) })],
        });

        expect(stepOf(record, "assigned").amount).toEqual({
          subject: `office:${record.id}:2024`,
          field: "assigned",
          ...AUDIT_CELL,
        });
      },
    );

    it("is the reason for Released when the row states the paid amount", () => {
      const record = office({
        years: [officeYear({ audit: audit({ assigned: 5, paid: 3 }) })],
      });

      expect(stepOf(record, "released").amount).toMatchObject(AUDIT_CELL);
      expect(stepOf(record, "spent").amount).toMatchObject({ value: 3 });
    });
  });

  describe("who got it", () => {
    it("sums the awards of the year", () => {
      const record = office({
        years: [officeYear({ awards: awards() })],
      });
      expect(stepOf(record, "who").amount).toEqual({
        subject: "office:a-99-001:2024",
        field: "who",
        value: 3_210_000_000,
        source: "philgeps",
        date: "2026-12-03",
        kind: "derived",
        locator: null,
        method: "Sum of the contract amounts of the awards with a known amount",
      });
    });

    it.each([
      {
        label: "every amount is known",
        changes: {},
        note: "1,204 awards to 310 contractors.",
      },
      {
        label: "there is one award and one contractor",
        changes: { count: 1, contractors: 1 },
        note: "1 award to 1 contractor.",
      },
      {
        label: "one award has no amount",
        changes: { unknownAmount: 1 },
        note: "1,204 awards to 310 contractors. 1 award has no amount and is not in the sum.",
      },
      {
        label: "several awards have no amount",
        changes: { unknownAmount: 3 },
        note: "1,204 awards to 310 contractors. 3 awards have no amount and are not in the sum.",
      },
      {
        label: "no award has a contractor name",
        changes: { count: 40, contractors: 0, unnamed: 40 },
        note: "40 awards with no contractor name that the page can show.",
      },
      {
        label: "some awards have no contractor name",
        changes: { count: 40, contractors: 6, unnamed: 15 },
        note: "40 awards: 25 to 6 named contractors and 15 with no contractor name that the page can show.",
      },
      {
        label: "some awards have no contractor name and some no amount",
        changes: {
          count: 40,
          contractors: 6,
          unnamed: 15,
          unknownAmount: 3,
        },
        note: "40 awards: 25 to 6 named contractors and 15 with no contractor name that the page can show. 3 awards have no amount and are not in the sum.",
      },
    ])("notes the counts when $label", ({ changes, note }) => {
      const record = office({
        years: [officeYear({ awards: awards(changes) })],
      });
      expect(stepOf(record, "who").note).toBe(note);
    });

    it.each([
      { label: "there is no award summary", summary: null },
      { label: "the award count is zero", summary: awards({ count: 0 }) },
    ])("is unknown when $label", ({ summary }) => {
      const record = office({ years: [officeYear({ awards: summary })] });
      const step = stepOf(record, "who");
      expect(step.amount).toEqual(
        missing("who", "noAwards", "office:a-99-001:2024"),
      );
      expect(step.note).toBeNull();
    });

    it.each([
      {
        label: "one award",
        count: 1,
        contractors: 1,
        note: "1 award to 1 contractor.",
      },
      {
        label: "several awards",
        count: 3,
        contractors: 2,
        note: "3 awards to 2 contractors.",
      },
    ])(
      "gives an unknown amount, not a sum of 0, for $label with no amount",
      ({ count, contractors, note }) => {
        const summary = awards({
          total: 0,
          count,
          contractors,
          unknownAmount: count,
        });
        const record = office({ years: [officeYear({ awards: summary })] });
        const step = stepOf(record, "who");
        expect(step.amount).toEqual(
          missing("who", "awardAmount", "office:a-99-001:2024"),
        );
        expect(step.note).toBe(note);
      },
    );

    it.each([
      { label: "there is no award summary", summary: null },
      { label: "the award count is zero", summary: awards({ count: 0 }) },
    ])("says the award data ends before 2026 when $label", ({ summary }) => {
      const record = office({
        years: [officeYear({ year: 2026, awards: summary })],
      });
      const step = stepOf(record, "who", 2026);
      expect(step.amount).toEqual({
        subject: "office:a-99-001:2026",
        field: "who",
        reason:
          "The award data of the build ends in 2025, and this year is after it.",
        whereToGet:
          "Ask the office's Bids and Awards Committee for its list of awards for the year.",
      });
      expect(step.note).toBeNull();
    });

    it("finds no award, not an end of the data, in 2025", () => {
      const record = office({ years: [officeYear({ year: 2025 })] });
      expect(stepOf(record, "who", 2025).amount).toEqual(
        missing("who", "noAwards", "office:a-99-001:2025"),
      );
    });
  });

  describe("what it built", () => {
    it("sums the projects of the asked year's programme", () => {
      const record = office({
        hasProjects: true,
        projectYears: [
          { year: 2025, count: 9, total: 900 },
          { year: 2024, count: 1204, total: 450 },
        ],
      });
      const step = stepOf(record, "built");
      expect(step.amount).toEqual({
        subject: "office:a-99-001:2024",
        field: "built",
        value: 450,
        source: "dpwh",
        date: "2026-12-04",
        kind: "derived",
        locator: null,
        method:
          "Sum of the contract costs of the DPWH projects of the year's programme",
      });
      expect(step.note).toBe("1,204 projects.");
    });

    it("writes one project in the singular", () => {
      const record = office({
        hasProjects: true,
        projectYears: [{ year: 2024, count: 1, total: 450 }],
      });
      expect(stepOf(record, "built").note).toBe("1 project.");
    });

    it.each([
      { count: 363, note: "363 projects." },
      { count: 1, note: "1 project." },
    ])(
      "is unknown with the note $note when no project has a contract cost",
      ({ count, note }) => {
        const record = office({
          hasProjects: true,
          projectYears: [{ year: 2024, count, total: 0 }],
        });
        const step = stepOf(record, "built");
        expect(step.amount).toEqual({
          subject: "office:a-99-001:2024",
          field: "built",
          reason: "DPWH lists no contract cost for these projects.",
          whereToGet: "Open the projects on the DPWH transparency portal.",
        });
        expect(step.note).toBe(note);
      },
    );

    it.each<{ label: string; hasProjects: boolean; key: UnknownReason }>([
      {
        label: "has projects of other years only",
        hasProjects: true,
        key: "projectsYear",
      },
      { label: "has no projects", hasProjects: false, key: "projects" },
    ])(
      "gives the reason $key when the office $label",
      ({ hasProjects, key }) => {
        const record = office({
          hasProjects,
          projectYears: hasProjects
            ? [{ year: 2023, count: 2, total: 100 }]
            : [],
        });
        expect(stepOf(record, "built").amount).toEqual(
          missing("built", key, "office:a-99-001:2024"),
        );
      },
    );

    it("says that DPWH names its own offices in another way", () => {
      const record = office({ id: "o-0000000001", agency: DPWH_AGENCY });

      expect(stepOf(record, "built").amount).toEqual({
        subject: "office:o-0000000001:2024",
        field: "built",
        ...PROJECTS_BY_OFFICE,
      });
    });

    it.each<{
      label: string;
      changes: Partial<OfficeRecord>;
      key: UnknownReason;
    }>([
      {
        label: "the agency of DPWH itself",
        changes: { id: "a-18-001", agency: DPWH_AGENCY },
        key: "projects",
      },
      {
        label: "an office of another agency",
        changes: { id: "o-0000000001" },
        key: "projects",
      },
      {
        label: "an office with no agency",
        changes: { id: "o-0000000001", agency: null },
        key: "projects",
      },
      {
        label: "an office of DPWH with projects of other years",
        changes: {
          id: "o-0000000001",
          agency: DPWH_AGENCY,
          hasProjects: true,
          projectYears: [{ year: 2023, count: 2, total: 100 }],
        },
        key: "projectsYear",
      },
    ])("keeps the reason $key for $label", ({ changes, key }) => {
      const record = office(changes);

      expect(stepOf(record, "built").amount).toEqual(
        missing("built", key, `office:${record.id}:2024`),
      );
    });
  });
});
