import {
  type PlaceRecord,
  type ProjectOffice,
} from "@ph-money-trail/pipeline/model/files";
import {
  type AuditAmounts,
  type AwardSummary,
  type ContractorProjects,
  type ContractorRecord,
  type OfficeRecord,
  type OfficeYear,
  type ProjectRecord,
} from "@ph-money-trail/pipeline/model/records";
import { describe, expect, it } from "vitest";
import {
  awardRecipients,
  budgetAnswer,
  caseAnswer,
  casesAnswer,
  contractorAnswer,
  departmentAnswer,
  flagsAnswer,
  flagsOfYearAnswer,
  graphAnswer,
  noAwardsAnswer,
  officeAnswer,
  placeAnswer,
  projectAnswer,
  projectOfficeAnswer,
  projectOfficesAnswer,
  projectsSentence,
  receivedSentence,
} from "../sentences";

const NAME = "Department of Example Affairs";

function office(changes: Partial<OfficeRecord> = {}): OfficeRecord {
  return {
    id: "a-99-001",
    name: NAME,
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

function officeYear(changes: Partial<OfficeYear> = {}): OfficeYear {
  return { year: 2024, budgetLaw: null, audit: null, awards: null, ...changes };
}

function audit(changes: Partial<AuditAmounts> = {}): AuditAmounts {
  return {
    assigned: null,
    released: null,
    committed: null,
    paid: null,
    page: null,
    printedName: NAME,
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

function contractor(changes: Partial<ContractorRecord> = {}): ContractorRecord {
  return {
    id: "c-0123456789",
    name: "Luntian Builders",
    spellings: [{ name: "Luntian Builders", count: 42 }],
    total: 88_500_000,
    count: 42,
    unknownAmount: 0,
    years: [],
    offices: [],
    officeCount: 5,
    largest: [],
    possible: [],
    partners: [],
    jointProjects: null,
    projects: null,
    flags: [],
    flagCount: 0,
    ...changes,
  };
}

function projects(
  changes: Partial<ContractorProjects> = {},
): ContractorProjects {
  return {
    count: 7,
    total: 12_000_000,
    ongoing: 0,
    largest: [],
    link: { method: "Same name after normalizing", score: 1 },
    ...changes,
  };
}

function project(changes: Partial<ProjectRecord> = {}): ProjectRecord {
  return {
    id: "21AB0123",
    description: "Sample road in Example Province",
    category: null,
    status: "Completed",
    budget: 9_500_000,
    progress: 85,
    contractorName: "Malaya Trading",
    contractorId: null,
    contractorLink: null,
    office: "Example 2nd DEO",
    region: "Region X",
    startDate: null,
    completionDate: null,
    expiryDate: null,
    year: 2021,
    program: null,
    fundSource: null,
    bidders: null,
    budgetLine: null,
    partners: [],
    ...changes,
  };
}

describe("officeAnswer", () => {
  it.each([
    {
      label: "both amounts",
      entry: officeYear({
        budgetLaw: 1,
        audit: audit({ assigned: 12_440_000_000, paid: 10_076_400_000 }),
      }),
      sentence:
        "In 2024, Department of Example Affairs was assigned ₱12.4 billion and paid out ₱10.1 billion, 81% of it.",
    },
    {
      label: "the budget law amount when the report assigns none",
      entry: officeYear({
        budgetLaw: 10_000_000,
        audit: audit({ paid: 5_000_000 }),
      }),
      sentence:
        "In 2024, Department of Example Affairs was assigned ₱10 million and paid out ₱5 million, 50% of it.",
    },
    {
      label: "no share when the assigned amount is zero",
      entry: officeYear({ audit: audit({ assigned: 0, paid: 5_000_000 }) }),
      sentence:
        "In 2024, Department of Example Affairs was assigned ₱0 and paid out ₱5 million.",
    },
    {
      label: "only the assigned amount",
      entry: officeYear({ budgetLaw: 10_000_000 }),
      sentence:
        "In 2024, Department of Example Affairs was assigned ₱10 million, and the amount it paid out is unknown.",
    },
    {
      label: "only the paid amount",
      entry: officeYear({ audit: audit({ paid: 5_000_000 }) }),
      sentence:
        "In 2024, Department of Example Affairs paid out ₱5 million, and the amount it was assigned is unknown.",
    },
    {
      label: "neither amount",
      entry: officeYear({ audit: audit() }),
      sentence:
        "The amounts that Department of Example Affairs was assigned and paid out in 2024 are unknown.",
    },
  ])("states $label in the first sentence", ({ entry, sentence }) => {
    expect(officeAnswer(office({ years: [entry] }), 2024)[0]).toBe(sentence);
  });

  it("reads the entry of the asked year", () => {
    const record = office({
      years: [
        officeYear({ year: 2025, budgetLaw: 20_000_000 }),
        officeYear({ year: 2023, budgetLaw: 30_000_000 }),
      ],
    });
    expect(officeAnswer(record, 2023)[0]).toBe(
      "In 2023, Department of Example Affairs was assigned ₱30 million, and the amount it paid out is unknown.",
    );
  });

  it("calls the amounts and awards unknown for a year with no entry", () => {
    expect(officeAnswer(office(), 2024)).toEqual([
      "The amounts that Department of Example Affairs was assigned and paid out in 2024 are unknown.",
      "PhilGEPS holds no award from it for 2024.",
    ]);
  });

  it.each([
    { label: "there is no award summary", summary: null },
    { label: "the award count is zero", summary: awards({ count: 0 }) },
  ])("says PhilGEPS holds no award when $label", ({ summary }) => {
    const record = office({
      memberCount: 3,
      years: [officeYear({ awards: summary })],
    });
    expect(officeAnswer(record, 2024)[1]).toBe(
      "PhilGEPS holds no award from it for 2024.",
    );
  });

  it.each([
    {
      label: "an agency with several offices",
      id: "a-99-001",
      memberCount: 1204,
      summary: awards({ count: 1, contractors: 1, total: 5_000_000 }),
      sentence:
        "The 1,204 offices that belong to it posted 1 award worth ₱5 million on PhilGEPS, to 1 contractor.",
    },
    {
      label: "an agency with two offices",
      id: "a-99-001",
      memberCount: 2,
      summary: awards(),
      sentence:
        "The 2 offices that belong to it posted 1,204 awards worth ₱3.2 billion on PhilGEPS, to 310 contractors.",
    },
    {
      label: "an agency with one office",
      id: "a-99-001",
      memberCount: 1,
      summary: awards(),
      sentence:
        "It posted 1,204 awards worth ₱3.2 billion on PhilGEPS, to 310 contractors.",
    },
    {
      label: "an office name",
      id: "o-0000000001",
      memberCount: 3,
      summary: awards(),
      sentence:
        "It posted 1,204 awards worth ₱3.2 billion on PhilGEPS, to 310 contractors.",
    },
  ])(
    "states the awards of $label",
    ({ id, memberCount, summary, sentence }) => {
      const record = office({
        id,
        memberCount,
        years: [officeYear({ awards: summary })],
      });
      expect(officeAnswer(record, 2024)[1]).toBe(sentence);
    },
  );

  it.each([
    {
      label: "no award has a contractor name",
      id: "o-0000000001",
      memberCount: 0,
      contractors: 0,
      unnamed: 40,
      sentence:
        "It posted 40 awards worth ₱3 million on PhilGEPS, with no contractor name that the page can show.",
    },
    {
      label: "some awards have no contractor name",
      id: "o-0000000001",
      memberCount: 0,
      contractors: 6,
      unnamed: 15,
      sentence:
        "It posted 40 awards worth ₱3 million on PhilGEPS, 25 to 6 named contractors and 15 with no contractor name that the page can show.",
    },
    {
      label: "some awards of an agency's offices have no contractor name",
      id: "a-99-001",
      memberCount: 2,
      contractors: 6,
      unnamed: 15,
      sentence:
        "The 2 offices that belong to it posted 40 awards worth ₱3 million on PhilGEPS, 25 to 6 named contractors and 15 with no contractor name that the page can show.",
    },
  ])(
    "says who received the awards when $label",
    ({ id, memberCount, contractors, unnamed, sentence }) => {
      const summary = awards({
        count: 40,
        total: 3_000_000,
        contractors,
        unnamed,
      });
      const record = office({
        id,
        memberCount,
        years: [officeYear({ awards: summary })],
      });
      expect(officeAnswer(record, 2024)[1]).toBe(sentence);
    },
  );
});

describe("officeAnswer with awards that have no amount", () => {
  it.each([
    {
      label: "an office name with one award",
      id: "o-0000000001",
      memberCount: 0,
      count: 1,
      contractors: 1,
      sentence:
        "It posted 1 award with no known amount on PhilGEPS, to 1 contractor.",
    },
    {
      label: "an agency with several offices",
      id: "a-99-001",
      memberCount: 392,
      count: 3,
      contractors: 2,
      sentence:
        "The 392 offices that belong to it posted 3 awards with no known amount on PhilGEPS, to 2 contractors.",
    },
  ])(
    "states no sum for $label",
    ({ id, memberCount, count, contractors, sentence }) => {
      const summary = awards({
        total: 0,
        count,
        contractors,
        unknownAmount: count,
      });
      const record = office({
        id,
        memberCount,
        years: [officeYear({ awards: summary })],
      });
      expect(officeAnswer(record, 2024)[1]).toBe(sentence);
    },
  );
});

describe("officeAnswer for a year with no award", () => {
  it.each([
    { label: "there is no award summary", summary: null },
    { label: "the award count is zero", summary: awards({ count: 0 }) },
  ])("says the award data ends before 2026 when $label", ({ summary }) => {
    const record = office({
      memberCount: 3,
      years: [officeYear({ year: 2026, awards: summary })],
    });
    expect(officeAnswer(record, 2026)[1]).toBe(
      "The PhilGEPS award data ends in 2025, so its awards for 2026 are unknown.",
    );
  });

  it("says PhilGEPS holds no award for 2025, the last year of the data", () => {
    const record = office({ years: [officeYear({ year: 2025 })] });
    expect(officeAnswer(record, 2025)[1]).toBe(
      "PhilGEPS holds no award from it for 2025.",
    );
  });
});

describe("receivedSentence with a total of 0", () => {
  it.each([
    {
      label: "several years",
      firstYear: 2019,
      sentence:
        "Example Trading received 1 award with no known amount from 1 office, from 2019 to 2024.",
    },
    {
      label: "one year",
      firstYear: 2024,
      sentence:
        "Example Trading received 1 award with no known amount from 1 office in 2024.",
    },
  ])("states no sum for awards of $label", ({ firstYear, sentence }) => {
    const sum = { count: 1, total: 0 };
    expect(
      receivedSentence("Example Trading", sum, "1 office", firstYear, 2024),
    ).toBe(sentence);
  });
});

describe("projectsSentence with a total of 0", () => {
  it.each([
    {
      count: 1,
      sentence:
        "DPWH lists 1 project with no known contract cost under a name that matches it.",
    },
    {
      count: 3,
      sentence:
        "DPWH lists 3 projects with no known contract cost under a name that matches it.",
    },
  ])("states no contract cost for $count projects", ({ count, sentence }) => {
    expect(projectsSentence(projects({ count, total: 0 }), "it")).toBe(
      sentence,
    );
  });
});

describe("awardRecipients", () => {
  it.each([
    {
      count: 40,
      contractors: 6,
      unnamed: 0,
      words: "to 6 contractors",
    },
    { count: 1, contractors: 1, unnamed: 0, words: "to 1 contractor" },
    {
      count: 12,
      contractors: 0,
      unnamed: 12,
      words: "with no contractor name that the page can show",
    },
    {
      count: 40,
      contractors: 6,
      unnamed: 15,
      words:
        "25 to 6 named contractors and 15 with no contractor name that the page can show",
    },
    {
      count: 1204,
      contractors: 1,
      unnamed: 1000,
      words:
        "204 to 1 named contractor and 1,000 with no contractor name that the page can show",
    },
  ])(
    "names the recipients of $count awards, $contractors contractors and $unnamed unnamed",
    ({ count, contractors, unnamed, words }) => {
      expect(awardRecipients(awards({ count, contractors, unnamed }))).toBe(
        words,
      );
    },
  );
});

describe("contractorAnswer", () => {
  it.each([
    {
      label: "no years",
      years: [],
      sentence:
        "Luntian Builders received 42 awards worth ₱88.5 million from 5 offices.",
    },
    {
      label: "one year",
      years: [{ year: 2022, total: 88_500_000, count: 42 }],
      sentence:
        "Luntian Builders received 42 awards worth ₱88.5 million from 5 offices in 2022.",
    },
    {
      label: "the smallest and largest of several years",
      years: [
        { year: 2024, total: 1, count: 1 },
        { year: 2021, total: 1, count: 1 },
        { year: 2019, total: 1, count: 1 },
      ],
      sentence:
        "Luntian Builders received 42 awards worth ₱88.5 million from 5 offices, from 2019 to 2024.",
    },
  ])("states $label in the first sentence", ({ years, sentence }) => {
    expect(contractorAnswer(contractor({ years }))[0]).toBe(sentence);
  });

  it("states no sum for a contractor with a total of 0", () => {
    const record = contractor({
      name: "Example Trading",
      count: 1,
      officeCount: 1,
      total: 0,
      unknownAmount: 1,
      years: [
        { year: 2024, total: 0, count: 1 },
        { year: 2019, total: 0, count: 0 },
      ],
    });
    expect(contractorAnswer(record)[0]).toBe(
      "Example Trading received 1 award with no known amount from 1 office, from 2019 to 2024.",
    );
  });

  it("writes one award and one office in the singular", () => {
    const record = contractor({
      count: 1,
      officeCount: 1,
      total: 950_000,
    });
    expect(contractorAnswer(record)[0]).toBe(
      "Luntian Builders received 1 award worth ₱950,000 from 1 office.",
    );
  });

  it.each([
    {
      label: "several projects",
      listed: projects(),
      sentence:
        "DPWH lists 7 projects with contract costs of ₱12 million under a name that matches it.",
    },
    {
      label: "one project",
      listed: projects({ count: 1 }),
      sentence:
        "DPWH lists 1 project with contract costs of ₱12 million under a name that matches it.",
    },
    {
      label: "no project data",
      listed: null,
      sentence: "The DPWH project data lists no project under this name.",
    },
  ])("states $label in the second sentence", ({ listed, sentence }) => {
    expect(contractorAnswer(contractor({ projects: listed }))[1]).toBe(
      sentence,
    );
  });
});

describe("projectAnswer", () => {
  it.each([
    {
      label: "the cost and the contractor",
      changes: {},
      sentence:
        "This DPWH project has a contract cost of ₱9.5 million, and its contractor is Malaya Trading.",
    },
    {
      label: "a cost with no contractor",
      changes: { contractorName: null },
      sentence:
        "This DPWH project has a contract cost of ₱9.5 million, and DPWH names no contractor for it.",
    },
    {
      label: "a contractor with no cost",
      changes: { budget: null },
      sentence:
        "The contract cost of this DPWH project is unknown, and its contractor is Malaya Trading.",
    },
    {
      label: "neither cost nor contractor",
      changes: { budget: null, contractorName: null },
      sentence:
        "The contract cost and the contractor of this DPWH project are unknown.",
    },
    {
      label: "a cost of zero as known",
      changes: { budget: 0 },
      sentence:
        "This DPWH project has a contract cost of ₱0, and its contractor is Malaya Trading.",
    },
  ])("states $label in the first sentence", ({ changes, sentence }) => {
    expect(projectAnswer(project(changes))[0]).toBe(sentence);
  });

  it.each([
    {
      label: "the status and the progress",
      changes: {},
      sentence: "DPWH marks it as Completed, with progress at 85%.",
    },
    {
      label: "a progress of zero as known",
      changes: { status: "On-Going", progress: 0 },
      sentence: "DPWH marks it as On-Going, with progress at 0%.",
    },
    {
      label: "a status with no progress",
      changes: { progress: null },
      sentence: "DPWH marks it as Completed and states no progress.",
    },
    {
      label: "a progress with no status",
      changes: { status: null },
      sentence: "DPWH states no status for it, and its progress is 85%.",
    },
    {
      label: "neither status nor progress",
      changes: { status: null, progress: null },
      sentence: "DPWH states no status and no progress for it.",
    },
  ])("states $label in the second sentence", ({ changes, sentence }) => {
    expect(projectAnswer(project(changes))[1]).toBe(sentence);
  });
});

describe("placeAnswer", () => {
  it.each([
    {
      offices: 1,
      sentence:
        "1 office in Example Province posted awards worth ₱88.5 million on PhilGEPS.",
    },
    {
      offices: 1204,
      sentence:
        "1,204 offices in Example Province posted awards worth ₱88.5 million on PhilGEPS.",
    },
  ])("states the awards of $offices offices", ({ offices, sentence }) => {
    const place: PlaceRecord = {
      id: "p-region-x-example-province",
      region: "Region X",
      province: "Example Province",
      offices,
      total: 88_500_000,
    };
    expect(placeAnswer(place)).toBe(sentence);
  });
});

describe("noAwardsAnswer", () => {
  it.each([
    {
      count: 1,
      first:
        "1 agency of the national budget has no award on PhilGEPS that the build could match.",
    },
    {
      count: 0,
      first:
        "0 agencies of the national budget have no award on PhilGEPS that the build could match.",
    },
    {
      count: 1204,
      first:
        "1,204 agencies of the national budget have no award on PhilGEPS that the build could match.",
    },
  ])(
    "states $count agencies and what a missing award means",
    ({ count, first }) => {
      expect(noAwardsAnswer(count)).toEqual([
        first,
        "A missing award does not show that an agency bought nothing: PhilGEPS does not hold every award, and a name can fail to match.",
      ]);
    },
  );
});

function projectOffice(changes: Partial<ProjectOffice> = {}): ProjectOffice {
  return {
    name: "Example Works District Office",
    region: "Region X",
    count: 12,
    total: 88_500_000,
    ...changes,
  };
}

describe("projectOfficesAnswer", () => {
  it.each([
    {
      label: "the sum of the projects of two offices",
      offices: [
        projectOffice({ count: 3 }),
        projectOffice({ name: "Example 2nd District Office", count: 4 }),
      ],
      sentence:
        "The DPWH project data lists 7 projects under 2 implementing offices.",
    },
    {
      label: "zero projects for an empty list",
      offices: [],
      sentence:
        "The DPWH project data lists 0 projects under 0 implementing offices.",
    },
  ])("states $label", ({ offices, sentence }) => {
    expect(projectOfficesAnswer(offices)).toBe(sentence);
  });
});

describe("projectOfficeAnswer", () => {
  it("states the projects and contract costs of one office", () => {
    expect(projectOfficeAnswer(projectOffice())).toBe(
      "DPWH lists 12 projects with contract costs of ₱88.5 million under Example Works District Office.",
    );
  });
});

describe("graphAnswer", () => {
  it.each<{
    label: string;
    kind: "office" | "contractor";
    shown: number;
    year: number | null;
    sentence: string;
  }>([
    {
      label: "no link for a contractor",
      kind: "contractor",
      shown: 0,
      year: null,
      sentence: "The records link Luntian Builders to no other record.",
    },
    {
      label: "no link for an office in a year",
      kind: "office",
      shown: 0,
      year: 2024,
      sentence: "The records link Luntian Builders to no contractor in 2024.",
    },
    {
      label: "no link for an office in the year 2026",
      kind: "office",
      shown: 0,
      year: 2026,
      sentence: "The records link Luntian Builders to no contractor in 2026.",
    },
    {
      label: "no link for an office with no year",
      kind: "office",
      shown: 0,
      year: null,
      sentence: "The records link Luntian Builders to no other record.",
    },
    {
      label: "the one office of a contractor",
      kind: "contractor",
      shown: 1,
      year: null,
      sentence:
        "The graph shows the 1 office that gave Luntian Builders awards.",
    },
    {
      label: "the one contractor of an office in a year",
      kind: "office",
      shown: 1,
      year: 2024,
      sentence:
        "The graph shows the 1 contractor that received awards from Luntian Builders in 2024.",
    },
    {
      label: "the one contractor of an office with no year",
      kind: "office",
      shown: 1,
      year: null,
      sentence:
        "The graph shows the 1 contractor that received awards from Luntian Builders.",
    },
    {
      label: "the offices of a contractor",
      kind: "contractor",
      shown: 3,
      year: null,
      sentence:
        "The graph shows the 3 offices that gave Luntian Builders the largest sums.",
    },
    {
      label: "the contractors of an office in a year",
      kind: "office",
      shown: 3,
      year: 2024,
      sentence:
        "The graph shows the 3 contractors that received the largest sums from Luntian Builders in 2024.",
    },
    {
      label: "the contractors of an office with no year",
      kind: "office",
      shown: 3,
      year: null,
      sentence:
        "The graph shows the 3 contractors that received the largest sums from Luntian Builders.",
    },
  ])("states $label", ({ kind, shown, year, sentence }) => {
    expect(graphAnswer("Luntian Builders", kind, shown, year)).toBe(sentence);
  });
});

describe("casesAnswer", () => {
  it.each([
    { count: 0, sentence: "This browser holds no case file yet." },
    {
      count: 1,
      sentence: "1 case file is stored in this browser, and nowhere else.",
    },
    {
      count: 3,
      sentence: "3 case files are stored in this browser, and nowhere else.",
    },
  ])("states $count case files", ({ count, sentence }) => {
    expect(casesAnswer(count)).toBe(sentence);
  });
});

describe("caseAnswer", () => {
  it("counts the facts, the open questions and the additions", () => {
    expect(caseAnswer(2, 1, 0)).toBe(
      "This case file holds 2 facts from the records, 1 open question and 0 additions of yours.",
    );
  });
});

describe("flagsOfYearAnswer", () => {
  it.each([
    {
      count: 312,
      sentence:
        "The list holds the 2,000 strongest of 5,459 patterns, and 312 of them are of 2024.",
    },
    {
      count: 1,
      sentence:
        "The list holds the 2,000 strongest of 5,459 patterns, and 1 of them is of 2024.",
    },
    {
      count: 0,
      sentence:
        "The list holds the 2,000 strongest of 5,459 patterns, and none of them is of 2024.",
    },
  ])(
    "states the cut list with $count patterns of the year",
    ({ count, sentence }) => {
      expect(flagsOfYearAnswer(count, 2000, 5459, "2024")).toBe(sentence);
    },
  );
});

describe("flagsAnswer", () => {
  it.each([
    {
      total: 0,
      shown: 0,
      sentence: "The rules found no pattern for this choice.",
    },
    { total: 1, shown: 1, sentence: "The rules found 1 pattern." },
    { total: 2000, shown: 2000, sentence: "The rules found 2,000 patterns." },
    {
      total: 2500,
      shown: 2000,
      sentence:
        "The rules found 2,500 patterns, and the list shows the 2,000 strongest.",
    },
  ])(
    "states $total patterns with $shown shown",
    ({ total, shown, sentence }) => {
      expect(flagsAnswer(total, shown)).toBe(sentence);
    },
  );
});

describe("budgetAnswer", () => {
  it.each([
    {
      total: 5_800_000_000_000,
      parts: 39,
      sentence:
        "The budget law of 2024 gives ₱5.8 trillion to 39 departments and groups of funds.",
    },
    {
      total: 70_000_000_000,
      parts: 1,
      sentence:
        "The budget law of 2024 gives ₱70 billion to 1 department or group of funds.",
    },
    {
      total: null,
      parts: 2,
      sentence: "The amount of the budget law for 2024 is unknown.",
    },
  ])(
    "states a total of $total for $parts parts",
    ({ total, parts, sentence }) => {
      expect(budgetAnswer(2024, total, parts)).toBe(sentence);
    },
  );
});

describe("departmentAnswer", () => {
  const funds =
    "These are funds and not offices: the budget law files them under the code of another department.";
  const unknown = "The amount of the budget law for 2024 is unknown.";

  it.each([
    {
      label: "agencies that all get money",
      total: 762_100_000_000,
      count: { all: 8, receiving: 8 },
      isFund: false,
      sentences: [
        "The budget law of 2024 gives ₱762.1 billion to its 8 agencies.",
      ],
    },
    {
      label: "one agency",
      total: 90_000_000_000,
      count: { all: 1, receiving: 1 },
      isFund: false,
      sentences: ["The budget law of 2024 gives ₱90 billion to its 1 agency."],
    },
    {
      label: "agencies of which none has a budget above 0",
      total: 90_000_000_000,
      count: { all: 3, receiving: 0 },
      isFund: false,
      sentences: [
        "The budget law of 2024 gives ₱90 billion to its 3 agencies.",
      ],
    },
    {
      label: "agencies of which some get money",
      total: 198_000_000_000,
      count: { all: 62, receiving: 48 },
      isFund: false,
      sentences: [
        "The budget law of 2024 gives ₱198 billion to 48 of its 62 agencies.",
      ],
    },
    {
      label: "one agency of several that gets money",
      total: 90_000_000_000,
      count: { all: 3, receiving: 1 },
      isFund: false,
      sentences: [
        "The budget law of 2024 gives ₱90 billion to 1 of its 3 agencies.",
      ],
    },
    {
      label: "funds that all get money",
      total: 300_000_000_000,
      count: { all: 2, receiving: 2 },
      isFund: true,
      sentences: [
        "The budget law of 2024 gives ₱300 billion to its 2 funds.",
        funds,
      ],
    },
    {
      label: "one fund",
      total: 80_000_000_000,
      count: { all: 1, receiving: 1 },
      isFund: true,
      sentences: [
        "The budget law of 2024 gives ₱80 billion to its 1 fund.",
        funds,
      ],
    },
    {
      label: "funds of which some get money",
      total: 300_000_000_000,
      count: { all: 11, receiving: 2 },
      isFund: true,
      sentences: [
        "The budget law of 2024 gives ₱300 billion to 2 of its 11 funds.",
        funds,
      ],
    },
    {
      label: "agencies with no known total",
      total: null,
      count: { all: 3, receiving: 0 },
      isFund: false,
      sentences: [unknown],
    },
    {
      label: "funds with no known total",
      total: null,
      count: { all: 2, receiving: 0 },
      isFund: true,
      sentences: [unknown, funds],
    },
  ])("describes $label", ({ total, count, isFund, sentences }) => {
    expect(departmentAnswer(2024, total, count, isFund)).toEqual(sentences);
  });
});

describe("a name that ends with a period", () => {
  const NAME_WITH_PERIOD = "Sample Supply Inc.";

  it.each<{ label: string; changes: Partial<ProjectRecord>; sentence: string }>(
    [
      {
        label: "the cost and the contractor",
        changes: {},
        sentence:
          "This DPWH project has a contract cost of ₱9.5 million, and its contractor is Sample Supply Inc.",
      },
      {
        label: "a contractor with no cost",
        changes: { budget: null },
        sentence:
          "The contract cost of this DPWH project is unknown, and its contractor is Sample Supply Inc.",
      },
    ],
  )("ends the sentence of $label with one period", ({ changes, sentence }) => {
    const record = project({ ...changes, contractorName: NAME_WITH_PERIOD });

    expect(projectAnswer(record)[0]).toBe(sentence);
  });

  it.each<{ label: string; shown: number; sentence: string }>([
    {
      label: "one contractor",
      shown: 1,
      sentence:
        "The graph shows the 1 contractor that received awards from Sample Supply Inc.",
    },
    {
      label: "three contractors",
      shown: 3,
      sentence:
        "The graph shows the 3 contractors that received the largest sums from Sample Supply Inc.",
    },
  ])(
    "ends the graph sentence of $label with one period",
    ({ shown, sentence }) => {
      expect(graphAnswer(NAME_WITH_PERIOD, "office", shown, null)).toBe(
        sentence,
      );
    },
  );
});

describe("contractorAnswer on projects with partners", () => {
  const NONE_ALONE =
    "The DPWH project data lists no project under this name alone, and";
  const OWN =
    "DPWH lists 7 projects with contract costs of ₱12 million under a name that matches it.";

  it.each([
    {
      label: "only several projects with partners",
      own: null,
      joint: 91,
      sentence: `${NONE_ALONE} 91 projects with partners.`,
    },
    {
      label: "only one project with partners",
      own: null,
      joint: 1,
      sentence: `${NONE_ALONE} 1 project with partners.`,
    },
    {
      label: "own projects and several with partners",
      own: projects(),
      joint: 391,
      sentence: `${OWN} It has 391 more projects with partners.`,
    },
    {
      label: "own projects and one with partners",
      own: projects(),
      joint: 1,
      sentence: `${OWN} It has 1 more project with partners.`,
    },
  ])("counts them for $label", ({ own, joint, sentence }) => {
    const record = contractor({
      projects: own,
      jointProjects: projects({ count: joint }),
    });

    expect(contractorAnswer(record)[1]).toBe(sentence);
  });
});
