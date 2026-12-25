import { UNKNOWN_REASONS } from "@ph-money-trail/pipeline/model/evidence";
import {
  type ContractorOffice,
  type ContractorProjects,
  type ContractorRecord,
} from "@ph-money-trail/pipeline/model/records";
import { describe, expect, it } from "vitest";
import {
  type ContractorPart,
  type ContractorSelection,
  partOf,
} from "../contractorMap";

const RETRIEVED = { philgeps: "2026-12-03", dpwh: "2026-12-04" };

const LINK = { method: "Same name after normalizing", score: 1 };

const PROJECTS: ContractorProjects = {
  count: 805,
  total: 12_000_000_000,
  ongoing: 253,
  largest: [],
  link: LINK,
};

const WATER: ContractorOffice = {
  id: "o-0000000002",
  name: "Example Town Water Office",
  total: 70_000_000,
  count: 38,
  firstYear: 2019,
  lastYear: 2024,
};

const CO_OP: ContractorOffice = {
  id: "o-0000000003",
  name: "Example Supply Co-op Inc.",
  total: 1_000_000,
  count: 2,
  firstYear: null,
  lastYear: null,
};

function contractor(changes: Partial<ContractorRecord> = {}): ContractorRecord {
  return {
    id: "c-0000000001",
    name: "Luntian Builders",
    spellings: [{ name: "Luntian Builders", count: 42 }],
    total: 88_500_000,
    count: 42,
    unknownAmount: 0,
    years: [
      { year: 2024, total: 80_000_000, count: 40 },
      { year: 2019, total: 8_500_000, count: 2 },
    ],
    offices: [WATER, CO_OP],
    officeCount: 5,
    largest: [],
    possible: [],
    partners: [],
    jointProjects: null,
    projects: PROJECTS,
    flags: [],
    flagCount: 0,
    ...changes,
  };
}

function part(
  record: ContractorRecord,
  selection: ContractorSelection,
): ContractorPart {
  const found = partOf(record, selection, RETRIEVED);
  if (found == null) throw new Error("no part");
  return found;
}

/** What a known amount of the source holds. */
function known(value: number, source: "philgeps" | "dpwh") {
  return expect.objectContaining({
    value,
    source,
    date: RETRIEVED[source],
    kind: "derived",
    locator: null,
  });
}

const AWARDS = { kind: "step", id: "awards" } as const;
const PROJECTS_STEP = { kind: "step", id: "projects" } as const;
const OWNERS = { kind: "step", id: "owners" } as const;
const YEAR_2024 = { kind: "year", year: 2024 } as const;
const WATER_PICK = { kind: "office", id: "o-0000000002" } as const;
const CO_OP_PICK = { kind: "office", id: "o-0000000003" } as const;

describe("partOf", () => {
  it("describes the value of the awards", () => {
    expect(part(contractor(), AWARDS)).toEqual({
      key: "awards",
      about: "PhilGEPS",
      title: "Received",
      question: "How much did it receive in awards?",
      label: "the value of its awards",
      amount: known(88_500_000, "philgeps"),
      note: "42 awards from 5 offices, from 2019 to 2024.",
      link: null,
      fact: "Luntian Builders received 42 awards worth ₱88.5 million from 5 offices, from 2019 to 2024.",
      asked: "How much did Luntian Builders receive in awards?",
    });
  });

  it("describes the DPWH projects with the link of the match", () => {
    expect(part(contractor(), PROJECTS_STEP)).toEqual({
      key: "projects",
      about: "DPWH",
      title: "DPWH projects",
      question: "Which projects does DPWH list under its name?",
      label: "the contract costs of its DPWH projects",
      amount: known(12_000_000_000, "dpwh"),
      note: "805 projects under a name that matches it. DPWH marks 253 of them as on-going.",
      link: LINK,
      fact: "DPWH lists 805 projects with contract costs of ₱12 billion under a name that matches Luntian Builders.",
      asked: "What did the DPWH projects of Luntian Builders cost?",
    });
  });

  it.each([
    {
      count: 1,
      ongoing: 0,
      note: "1 project under a name that matches it. DPWH does not mark it as on-going.",
    },
    {
      count: 1,
      ongoing: 1,
      note: "1 project under a name that matches it. DPWH marks it as on-going.",
    },
    {
      count: 2,
      ongoing: 0,
      note: "2 projects under a name that matches it. DPWH marks none of them as on-going.",
    },
    {
      count: 2,
      ongoing: 1,
      note: "2 projects under a name that matches it. DPWH marks 1 of them as on-going.",
    },
  ])(
    "notes $ongoing on-going of $count projects",
    ({ count, ongoing, note }) => {
      const found = part(
        contractor({ projects: { ...PROJECTS, count, ongoing } }),
        PROJECTS_STEP,
      );

      expect(found.note).toBe(note);
    },
  );

  it("has no amount and no link when DPWH lists no project", () => {
    expect(part(contractor({ projects: null }), PROJECTS_STEP)).toMatchObject({
      key: "projects",
      amount: null,
      link: null,
      note: "The DPWH project data lists no project under this name.",
    });
  });

  it("gives an unknown, not zero, for projects with no contract cost", () => {
    const found = part(
      contractor({ projects: { ...PROJECTS, total: 0 } }),
      PROJECTS_STEP,
    );

    expect(found.amount).toMatchObject({
      reason: "DPWH lists no contract cost for these projects.",
      whereToGet: "Open the projects on the DPWH transparency portal.",
    });
    expect(found.amount).not.toHaveProperty("value");
    expect(found.link).toEqual(LINK);
    expect(found.asked).toBe(
      "What did the DPWH projects of Luntian Builders cost?",
    );
  });

  it("describes the owners as an unknown", () => {
    expect(part(contractor(), OWNERS)).toMatchObject({
      key: "owners",
      about: "Not in the records",
      title: "Owners",
      question: "Who owns this company?",
      label: "the owners of this company",
      amount: {
        reason: UNKNOWN_REASONS.owners.reason,
        whereToGet: UNKNOWN_REASONS.owners.whereToGet,
      },
      note: null,
      link: null,
      asked: "Who owns Luntian Builders?",
    });
  });

  it("describes one year with its share of all awards", () => {
    expect(part(contractor(), YEAR_2024)).toEqual({
      key: "year:2024",
      about: "Year",
      title: "2024",
      question: null,
      label: "the value of its awards of 2024",
      amount: known(80_000_000, "philgeps"),
      note: "40 awards. That is 90% of the value of all its awards.",
      link: null,
      fact: "Luntian Builders received 40 awards worth ₱80 million in 2024.",
      asked: "How much did Luntian Builders receive in awards in 2024?",
    });
  });

  it("describes one office with its years and share", () => {
    expect(part(contractor(), WATER_PICK)).toEqual({
      key: "office:o-0000000002",
      about: "Office",
      title: "Example Town Water Office",
      question: null,
      label: "the value of its awards from this office",
      amount: known(70_000_000, "philgeps"),
      note: "38 awards, from 2019 to 2024. That is 79% of the value of all its awards.",
      link: null,
      fact: "Luntian Builders received 38 awards worth ₱70 million from Example Town Water Office, from 2019 to 2024.",
      asked:
        "How much did Luntian Builders receive in awards from Example Town Water Office?",
    });
  });

  it("writes one year of an office as a single year", () => {
    const office = { ...WATER, firstYear: 2024, lastYear: 2024, count: 2 };

    const found = part(contractor({ offices: [office] }), WATER_PICK);

    expect(found.note).toBe(
      "2 awards, in 2024. That is 79% of the value of all its awards.",
    );
    expect(found.fact).toBe(
      "Luntian Builders received 2 awards worth ₱70 million from Example Town Water Office in 2024.",
    );
  });

  it("leaves the years out and ends with one period for an office with no year", () => {
    const found = part(contractor(), CO_OP_PICK);

    expect(found.note).toBe(
      "2 awards. That is 1% of the value of all its awards.",
    );
    expect(found.fact).toBe(
      "Luntian Builders received 2 awards worth ₱1 million from Example Supply Co-op Inc.",
    );
  });

  it.each([
    {
      label: "one year",
      years: [{ year: 2024, total: 88_500_000, count: 42 }],
      note: "42 awards from 1 office, in 2024.",
    },
    { label: "no year", years: [], note: "42 awards from 1 office." },
  ])("notes the awards of a record with $label", ({ years, note }) => {
    const found = part(contractor({ years, officeCount: 1 }), AWARDS);

    expect(found.note).toBe(note);
  });

  it.each([
    { missing: 1, more: "1 award has no amount and is not in the sum." },
    { missing: 2, more: "2 awards have no amount and are not in the sum." },
    { missing: 3, more: "3 awards have no amount and are not in the sum." },
  ])("notes $missing awards that are not in the sum", ({ missing, more }) => {
    const found = part(contractor({ unknownAmount: missing }), AWARDS);

    expect(found.note).toBe(
      `42 awards from 5 offices, from 2019 to 2024. ${more}`,
    );
  });

  it.each<{ label: string; selection: ContractorSelection; note: string }>([
    {
      label: "the awards",
      selection: AWARDS,
      note: "42 awards from 5 offices, from 2019 to 2024.",
    },
    { label: "a year", selection: YEAR_2024, note: "1 award." },
    {
      label: "an office",
      selection: WATER_PICK,
      note: "38 awards, from 2019 to 2024.",
    },
  ])(
    "gives an unknown, not zero, for a sum of 0 of $label",
    ({ selection, note }) => {
      const record = contractor({
        total: 0,
        unknownAmount: 42,
        years: [
          { year: 2024, total: 0, count: 1 },
          { year: 2019, total: 0, count: 41 },
        ],
        offices: [{ ...WATER, total: 0 }],
      });

      const found = part(record, selection);

      expect(found.amount).toMatchObject({
        reason: UNKNOWN_REASONS.awardAmount.reason,
        whereToGet: UNKNOWN_REASONS.awardAmount.whereToGet,
      });
      expect(found.amount).not.toHaveProperty("value");
      expect(found.note).toBe(note);
    },
  );

  it("leaves the date empty when the source has no download day", () => {
    const found = partOf(contractor(), AWARDS, {});

    expect(found?.amount).toMatchObject({ date: "" });
  });

  it.each<{ label: string; selection: ContractorSelection }>([
    { label: "a year", selection: { kind: "year", year: 2001 } },
    { label: "an office", selection: { kind: "office", id: "o-9999999999" } },
  ])("is null for $label that the record does not hold", ({ selection }) => {
    expect(partOf(contractor(), selection, RETRIEVED)).toBeNull();
  });
});
