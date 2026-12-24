import { describe, expect, it } from "vitest";
import {
  CLEANING_RULES,
  type CleaningRuleId,
  cleanAward,
  createCleaningReport,
  type RawAward,
} from "../awards";

const DESCRIPTIONS = [
  {
    rule: "line-items-collapsed",
    description:
      "An award with several line items repeats its amount on each line. The build counts the award once.",
  },
  {
    rule: "republished-counted-once",
    description:
      "Some quarters were exported more than once. The build counts an award that is in several exports once.",
  },
  {
    rule: "entities-decoded",
    description:
      'A name or a title with an HTML entity such as "&amp;" is written with the plain character.',
  },
  { rule: "cancelled-removed", description: "A cancelled award is removed." },
  {
    rule: "not-approved-removed",
    description: "An award that still waits for approval is removed.",
  },
  {
    rule: "no-office-removed",
    description: "An award with no office name is removed.",
  },
  {
    rule: "amount-missing",
    description: "An award with no contract amount keeps an unknown amount.",
  },
  {
    rule: "amount-not-positive",
    description: "A contract amount of zero or less is treated as unknown.",
  },
  {
    rule: "budget-not-positive",
    description: "An approved budget of zero or less is treated as unknown.",
  },
  {
    rule: "award-date-out-of-range",
    description:
      "An award date that is missing, before 2000 or after 2025 is treated as unknown.",
  },
  {
    rule: "no-contractor",
    description:
      "An award with no contractor name keeps an unknown contractor.",
  },
  {
    rule: "closing-before-notice",
    description: "A closing date before the notice date is treated as unknown.",
  },
];

/** A raw award that no cleaning rule changes, with the given fields replaced. */
function rawAward(changes: Partial<RawAward> = {}): RawAward {
  return {
    ref: "1000001",
    officeName: "Department of Education",
    title: "Supply of classroom chairs",
    contractorName: "Luntian Builders Corporation",
    amount: 125000.5,
    approvedBudget: 130000,
    awardDate: "2024-03-15",
    publishedDate: "2024-02-01",
    closingDate: "2024-02-15",
    mode: "Public Bidding",
    status: "Posted",
    lineItems: 1,
    sourceFiles: 1,
    ...changes,
  };
}

describe("cleanAward", () => {
  it("keeps a clean award and applies no rule", () => {
    expect(cleanAward(rawAward())).toEqual({
      applied: [],
      award: {
        ref: "1000001",
        officeKey: "DEPARTMENT OF EDUCATION",
        officeName: "Department of Education",
        title: "Supply of classroom chairs",
        contractorKey: "LUNTIAN BUILDERS CORP",
        contractorName: "Luntian Builders Corporation",
        amount: 125000.5,
        approvedBudget: 130000,
        awardDate: "2024-03-15",
        year: 2024,
        publishedDate: "2024-02-01",
        closingDate: "2024-02-15",
        mode: "Public Bidding",
        lineItems: 1,
      },
    });
  });

  it("trims the text fields and keys the office by its normalized name", () => {
    const { award } = cleanAward(
      rawAward({
        officeName: "  Department of   Education ",
        title: "  Supply of chairs ",
        contractorName: " Mabini Hardware Trading  ",
        mode: "  Shopping ",
      }),
    );

    expect(award).toMatchObject({
      officeKey: "DEPARTMENT OF EDUCATION",
      officeName: "Department of   Education",
      title: "Supply of chairs",
      contractorKey: "MABINI HARDWARE TRADING",
      contractorName: "Mabini Hardware Trading",
      mode: "Shopping",
    });
  });

  it.each([null, "", "   "])(
    "reads the title and mode %j as unknown",
    (blank) => {
      const { award, applied } = cleanAward(
        rawAward({ title: blank, mode: blank }),
      );

      expect(award).toMatchObject({ title: null, mode: null });
      expect(applied).toEqual([]);
    },
  );

  it.each([
    { changes: { lineItems: 3 }, rule: "line-items-collapsed" },
    { changes: { sourceFiles: 2 }, rule: "republished-counted-once" },
  ])("notes $rule and keeps the amount", ({ changes, rule }) => {
    const { award, applied } = cleanAward(rawAward(changes));

    expect(applied).toEqual([rule]);
    expect(award).toMatchObject({
      amount: 125000.5,
      lineItems: changes.lineItems ?? 1,
    });
  });

  it.each([
    {
      title: "a cancelled award",
      changes: { status: "Cancelled" },
      rule: "cancelled-removed",
    },
    {
      title: "a padded upper-case cancelled status",
      changes: { status: "  CANCELLED " },
      rule: "cancelled-removed",
    },
    {
      title: "an award for approval",
      changes: { status: "For Approval" },
      rule: "not-approved-removed",
    },
    {
      title: "a padded approval status",
      changes: { status: " for approval " },
      rule: "not-approved-removed",
    },
    {
      title: "a missing office name",
      changes: { officeName: null },
      rule: "no-office-removed",
    },
    {
      title: "an empty office name",
      changes: { officeName: "" },
      rule: "no-office-removed",
    },
    {
      title: "a blank office name",
      changes: { officeName: "   " },
      rule: "no-office-removed",
    },
  ])("removes $title", ({ changes, rule }) => {
    expect(cleanAward(rawAward(changes))).toEqual({
      award: null,
      applied: [rule],
    });
  });

  it.each([
    {
      changes: { status: "Cancelled", officeName: null },
      rule: "cancelled-removed",
    },
    {
      changes: { status: "For Approval", officeName: null },
      rule: "not-approved-removed",
    },
    { changes: { officeName: null }, rule: "no-office-removed" },
  ])("runs no rule after $rule", ({ changes, rule }) => {
    const result = cleanAward(
      rawAward({
        ...changes,
        lineItems: 2,
        sourceFiles: 2,
        amount: null,
        approvedBudget: 0,
        awardDate: null,
        contractorName: null,
        closingDate: "2024-01-01",
      }),
    );

    expect(result).toEqual({
      award: null,
      applied: ["line-items-collapsed", "republished-counted-once", rule],
    });
  });

  it("writes a contractor with an entity as the plain name and groups it with that name", () => {
    const { award, applied } = cleanAward(
      rawAward({ contractorName: "Mabini &AMP; Sons Trading" }),
    );
    const plain = cleanAward(
      rawAward({ contractorName: "Mabini & Sons Trading" }),
    );

    expect(applied).toEqual(["entities-decoded"]);
    expect(award).toMatchObject({ contractorName: "Mabini & Sons Trading" });
    expect(award?.contractorKey).toBe(plain.award?.contractorKey);
  });

  it("decodes an office name before it makes the office key", () => {
    const { award, applied } = cleanAward(
      rawAward({ officeName: "Bureau of Parks &amp; Wildlife" }),
    );

    expect(applied).toEqual(["entities-decoded"]);
    expect(award).toMatchObject({
      officeName: "Bureau of Parks & Wildlife",
      officeKey: "BUREAU OF PARKS & WILDLIFE",
    });
  });

  it("decodes an entity in a title", () => {
    const { award, applied } = cleanAward(
      rawAward({ title: "Supply of &quot;A4&quot; paper" }),
    );

    expect(applied).toEqual(["entities-decoded"]);
    expect(award).toMatchObject({ title: 'Supply of "A4" paper' });
  });

  it("notes the decoding once for an award with entities in two values", () => {
    const { award, applied } = cleanAward(
      rawAward({
        officeName: "Bureau of Parks &amp; Wildlife",
        contractorName: "Mabini &amp; Sons Trading",
      }),
    );

    expect(applied).toEqual(["entities-decoded"]);
    expect(award).toMatchObject({
      officeName: "Bureau of Parks & Wildlife",
      contractorName: "Mabini & Sons Trading",
    });
  });

  it("keeps an entity that is not in the table and applies no rule", () => {
    const { award, applied } = cleanAward(
      rawAward({ contractorName: "Mabini &mpcsr; Trading" }),
    );

    expect(applied).toEqual([]);
    expect(award).toMatchObject({ contractorName: "Mabini &mpcsr; Trading" });
  });

  it("reads a contractor of only a space entity as unknown", () => {
    const { award, applied } = cleanAward(
      rawAward({ contractorName: "&nbsp;" }),
    );

    expect(applied).toEqual(["entities-decoded", "no-contractor"]);
    expect(award).toMatchObject({
      contractorName: null,
      contractorKey: null,
    });
  });

  it("removes an award whose office name is only a space entity", () => {
    expect(cleanAward(rawAward({ officeName: "&nbsp;" }))).toEqual({
      award: null,
      applied: ["entities-decoded", "no-office-removed"],
    });
  });

  it("notes the decoding after the count rules and before a removal", () => {
    const result = cleanAward(
      rawAward({
        lineItems: 2,
        sourceFiles: 2,
        status: "Cancelled",
        contractorName: "Mabini &amp; Sons",
      }),
    );

    expect(result).toEqual({
      award: null,
      applied: [
        "line-items-collapsed",
        "republished-counted-once",
        "entities-decoded",
        "cancelled-removed",
      ],
    });
  });

  it("keeps an award with no status", () => {
    const { award, applied } = cleanAward(rawAward({ status: null }));

    expect(award).not.toBeNull();
    expect(applied).toEqual([]);
  });

  it.each([
    { amount: null, rule: "amount-missing" },
    { amount: 0, rule: "amount-not-positive" },
    { amount: -500, rule: "amount-not-positive" },
  ])("treats the amount $amount as unknown", ({ amount, rule }) => {
    const { award, applied } = cleanAward(rawAward({ amount }));

    expect(applied).toEqual([rule]);
    expect(award).toMatchObject({ amount: null });
  });

  it("keeps an amount just above zero", () => {
    const { award, applied } = cleanAward(rawAward({ amount: 0.01 }));

    expect(applied).toEqual([]);
    expect(award).toMatchObject({ amount: 0.01 });
  });

  it.each([0, -1])(
    "treats the approved budget %i as unknown",
    (approvedBudget) => {
      const { award, applied } = cleanAward(rawAward({ approvedBudget }));

      expect(applied).toEqual(["budget-not-positive"]);
      expect(award).toMatchObject({ approvedBudget: null });
    },
  );

  it("applies no rule to a missing approved budget", () => {
    const { award, applied } = cleanAward(rawAward({ approvedBudget: null }));

    expect(applied).toEqual([]);
    expect(award).toMatchObject({ approvedBudget: null });
  });

  it.each([null, "1999-12-31", "2026-01-01"])(
    "treats the award date %s as unknown",
    (awardDate) => {
      const { award, applied } = cleanAward(rawAward({ awardDate }));

      expect(applied).toEqual(["award-date-out-of-range"]);
      expect(award).toMatchObject({ awardDate: null, year: null });
    },
  );

  it.each([
    { awardDate: "2000-01-01", year: 2000 },
    { awardDate: "2025-12-31", year: 2025 },
  ])("keeps the award date $awardDate", ({ awardDate, year }) => {
    const { award, applied } = cleanAward(rawAward({ awardDate }));

    expect(applied).toEqual([]);
    expect(award).toMatchObject({ awardDate, year });
  });

  it.each([null, "", "   "])(
    "keeps the contractor %j unknown",
    (contractorName) => {
      const { award, applied } = cleanAward(rawAward({ contractorName }));

      expect(applied).toEqual(["no-contractor"]);
      expect(award).toMatchObject({
        contractorName: null,
        contractorKey: null,
      });
    },
  );

  it("gives no contractor key to a name with an empty key", () => {
    const { award, applied } = cleanAward(
      rawAward({ contractorName: " ... " }),
    );

    expect(applied).toEqual([]);
    expect(award).toMatchObject({ contractorName: "...", contractorKey: null });
  });

  it("treats a closing date before the notice date as unknown", () => {
    const { award, applied } = cleanAward(
      rawAward({ publishedDate: "2024-02-01", closingDate: "2024-01-31" }),
    );

    expect(applied).toEqual(["closing-before-notice"]);
    expect(award).toMatchObject({
      publishedDate: "2024-02-01",
      closingDate: null,
    });
  });

  it.each([
    {
      title: "on the notice date",
      publishedDate: "2024-02-01",
      closingDate: "2024-02-01",
    },
    {
      title: "with no notice date",
      publishedDate: null,
      closingDate: "2024-01-01",
    },
    {
      title: "that is missing",
      publishedDate: "2024-02-01",
      closingDate: null,
    },
  ])(
    "applies no rule to a closing date $title",
    ({ publishedDate, closingDate }) => {
      const { award, applied } = cleanAward(
        rawAward({ publishedDate, closingDate }),
      );

      expect(applied).toEqual([]);
      expect(award).toMatchObject({ publishedDate, closingDate });
    },
  );

  it.each<{ amount: number | null; amountRule: CleaningRuleId }>([
    { amount: null, amountRule: "amount-missing" },
    { amount: -1, amountRule: "amount-not-positive" },
  ])(
    "lists every rule that fired in order, with $amountRule",
    ({ amount, amountRule }) => {
      const { award, applied } = cleanAward(
        rawAward({
          lineItems: 2,
          sourceFiles: 2,
          amount,
          approvedBudget: 0,
          awardDate: null,
          contractorName: null,
          closingDate: "2024-01-01",
        }),
      );

      expect(award).not.toBeNull();
      expect(applied).toEqual([
        "line-items-collapsed",
        "republished-counted-once",
        amountRule,
        "budget-not-positive",
        "award-date-out-of-range",
        "no-contractor",
        "closing-before-notice",
      ]);
    },
  );
});

describe("CLEANING_RULES", () => {
  it("describes every rule", () => {
    const expected: Record<string, string> = {};
    for (const { rule, description } of DESCRIPTIONS) {
      expected[rule] = description;
    }

    expect(CLEANING_RULES).toEqual(expected);
  });
});

describe("createCleaningReport", () => {
  it("lists every rule in order with no awards before the first add", () => {
    expect(createCleaningReport().counts()).toEqual(
      DESCRIPTIONS.map((entry) => ({ ...entry, awards: 0 })),
    );
  });

  it("counts one award for each rule of each add", () => {
    const report = createCleaningReport();
    report.add(["no-contractor", "line-items-collapsed"]);
    report.add(["no-contractor"]);
    report.add([]);
    report.add(["closing-before-notice"]);

    const awards: Record<string, number> = {
      "line-items-collapsed": 1,
      "no-contractor": 2,
      "closing-before-notice": 1,
    };

    expect(report.counts()).toEqual(
      DESCRIPTIONS.map((entry) => ({
        ...entry,
        awards: awards[entry.rule] ?? 0,
      })),
    );
  });

  it("keeps the counts of two reports apart", () => {
    const first = createCleaningReport();
    const second = createCleaningReport();
    first.add(["cancelled-removed"]);

    expect(second.counts()).toEqual(
      DESCRIPTIONS.map((entry) => ({ ...entry, awards: 0 })),
    );
  });
});
