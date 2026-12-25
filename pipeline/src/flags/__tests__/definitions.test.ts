import { describe, expect, it } from "vitest";
import {
  FLAG_RULE_IDS,
  type FlagRecord,
  type FlagRuleId,
} from "../../model/records";
import { describeFlag, FLAG_RULES } from "../definitions";

function flag(
  rule: FlagRuleId,
  values: FlagRecord["values"],
  fields: Partial<FlagRecord> = {},
): FlagRecord {
  return {
    id: `${rule}:o-sample`,
    rule,
    officeId: "o-sample",
    officeName: "Bureau of Sample Services",
    contractorId: "c-luntian",
    contractorName: "Luntian Builders",
    year: 2024,
    values,
    records: [],
    recordCount: 0,
    strength: 0,
    ...fields,
  };
}

describe("FLAG_RULES", () => {
  it("has exactly one entry for each rule id", () => {
    expect(Object.keys(FLAG_RULES).sort()).toEqual([...FLAG_RULE_IDS].sort());
  });

  it.each(FLAG_RULE_IDS)("describes the rule %s in full", (id) => {
    const rule = FLAG_RULES[id];

    expect(rule.id).toBe(id);
    expect(rule.title.trim()).not.toBe("");
    expect(rule.definition.trim()).not.toBe("");
    expect(rule.innocent.length).toBeGreaterThanOrEqual(1);
    for (const sentence of rule.innocent) {
      expect(sentence.trim()).not.toBe("");
    }
  });

  it.each(FLAG_RULE_IDS.filter((id) => id !== "year-end-rush"))(
    "enables the rule %s with no disabled reason",
    (id) => {
      expect(FLAG_RULES[id].enabled).toBe(true);
      expect(FLAG_RULES[id].disabledReason).toBeNull();
    },
  );

  it("disables year-end-rush and states why", () => {
    expect(FLAG_RULES["year-end-rush"].enabled).toBe(false);
    expect(FLAG_RULES["year-end-rush"].disabledReason).toBe(
      "This rule needs the amounts by quarter. Only COMPASS has them, and COMPASS states no terms of use, so the build reads no data from it.",
    );
  });

  it("states which awards the contractor-share rule counts", () => {
    expect(FLAG_RULES["contractor-share"].definition).toBe(
      "One contractor received 50% or more of the value of the awards that an office posted on PhilGEPS in one year. The rule looks only at a year with 10 or more awards that add up to ₱5 million or more. It counts the awards with a known amount and a known date, also those with a withheld or missing contractor name.",
    );
  });

  it.each([
    "fraud",
    "corrupt",
    "anomal",
    "illegal",
    "guilty",
    "suspicious",
    "ghost",
  ])("never uses the word %s", (word) => {
    expect(JSON.stringify(FLAG_RULES).toLowerCase()).not.toContain(word);
  });
});

describe("describeFlag", () => {
  it.each([
    {
      name: "low-spending",
      input: flag("low-spending", {
        years: 3,
        firstYear: 2019,
        lastYear: 2021,
      }),
      sentence:
        "Bureau of Sample Services paid out less than 60% of the money released to it in each of 3 years in a row, 2019 to 2021.",
    },
    {
      name: "year-end-rush",
      input: flag("year-end-rush", { share: 0.57 }),
      sentence:
        "Bureau of Sample Services made 57% of its 2024 commitments in the last quarter of the year.",
    },
    {
      name: "contractor-share",
      input: flag("contractor-share", {
        share: 0.62,
        contractorTotal: 31_000_000,
        officeTotal: 50_000_000,
      }),
      sentence:
        "Luntian Builders received 62% of the value of the awards that Bureau of Sample Services posted in 2024: ₱31 million of ₱50 million.",
    },
    {
      name: "split-awards",
      input: flag("split-awards", { count: 4, days: 12, total: 3_820_000 }),
      sentence:
        "Bureau of Sample Services gave Luntian Builders 4 awards within 12 days, each from ₱900,000 to ₱1 million, for ₱3.8 million in all.",
    },
    {
      name: "short-notice with counts above a thousand",
      input: flag("short-notice", { count: 1200, of: 3400 }),
      sentence:
        "Bureau of Sample Services gave 1,200 of its 3,400 public bidding awards in 2024 after a notice of fewer than 7 days.",
    },
    {
      name: "amount-at-budget above, several awards",
      input: flag("amount-at-budget", { kind: "above", count: 3 }),
      sentence:
        "Bureau of Sample Services posted 3 awards in 2024 with a contract amount above the approved budget.",
    },
    {
      name: "amount-at-budget above, one award",
      input: flag("amount-at-budget", { kind: "above", count: 1 }),
      sentence:
        "Bureau of Sample Services posted 1 award in 2024 with a contract amount above the approved budget.",
    },
    {
      name: "amount-at-budget equal",
      input: flag("amount-at-budget", { kind: "equal", count: 5, of: 6 }),
      sentence:
        "5 of the 6 public bidding awards from Bureau of Sample Services to Luntian Builders in 2024 equal the approved budget to the peso.",
    },
    {
      name: "complete-not-finished",
      input: flag("complete-not-finished", {
        project: "TEST-001",
        progress: 85,
      }),
      sentence:
        "DPWH marks the project TEST-001 as completed, and its progress is 85%.",
    },
    {
      name: "many-projects",
      input: flag("many-projects", { count: 63, date: "2023-05-02" }),
      sentence:
        "Luntian Builders had 63 DPWH projects running on the same day, 2023-05-02.",
    },
  ])("writes the sentence for $name", ({ input, sentence }) => {
    expect(describeFlag(input)).toBe(sentence);
  });
});
