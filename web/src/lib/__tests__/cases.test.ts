import {
  describeFlag,
  FLAG_RULES,
} from "@ph-money-trail/pipeline/flags/definitions";
import {
  type SourceId,
  UNKNOWN_REASONS,
  type UnknownReason,
} from "@ph-money-trail/pipeline/model/evidence";
import {
  type ContractorRecord,
  type FlagRecord,
  type FlagRuleId,
  type OfficeRecord,
  type ProjectRecord,
} from "@ph-money-trail/pipeline/model/records";
import { describe, expect, it } from "vitest";
import {
  caseFromContractor,
  caseFromContractorPart,
  caseFromFlag,
  caseFromOffice,
  caseFromProject,
  caseFromStep,
} from "../caseBuilders";
import {
  addAddition,
  addRecord,
  answerQuestion,
  type CaseContext,
  type CaseFile,
  type CaseResult,
  type CaseStorage,
  type CaseStore,
  CONFIDENCE,
  createCaseStore,
  DAMAGED_KEY,
  holdsRecord,
  removeAddition,
  STORAGE_KEY,
  setNotes,
} from "../cases";
import { type ContractorSelection, partOf } from "../contractorMap";
import { type TrailStep, type TrailStepId, trailOf } from "../trail";

const CONTEXT: CaseContext = {
  id: "case-1",
  today: "2026-12-24",
  retrieved: {
    coa: "2026-12-01",
    gaa: "2026-12-02",
    philgeps: "2026-12-03",
    dpwh: "2026-12-04",
  },
};

/** The parts that every new case file shares. */
const NEW_FILE = {
  id: "case-1",
  created: "2026-12-24",
  updated: "2026-12-24",
  additions: [],
  notes: "",
};

function question(number: number, text: string, key: UnknownReason) {
  return {
    id: `q-${number}`,
    text,
    reason: UNKNOWN_REASONS[key].reason,
    whereToGet: UNKNOWN_REASONS[key].whereToGet,
    answer: null,
  };
}

function flag(changes: Partial<FlagRecord> = {}): FlagRecord {
  return {
    id: "split-awards:o-1:c-1:2024",
    rule: "split-awards",
    officeId: "o-0000000001",
    officeName: "Example District Office",
    contractorId: "c-0123456789",
    contractorName: "Luntian Builders",
    year: 2024,
    values: { count: 3, days: 12, total: 2_900_000 },
    records: ["REF-1", "REF-2"],
    recordCount: 2,
    strength: 1,
    ...changes,
  };
}

function office(changes: Partial<OfficeRecord> = {}): OfficeRecord {
  return {
    id: "a-99-001",
    name: "Department of Example Affairs",
    kind: "national-agency",
    kindLink: { method: "Sample method", score: 1 },
    agency: {
      id: "99-001",
      name: "Department of Example Affairs",
      departmentId: "99",
      departmentName: "Department of Example Affairs",
    },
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

function contractor(changes: Partial<ContractorRecord> = {}): ContractorRecord {
  return {
    id: "c-0123456789",
    name: "Luntian Builders",
    spellings: [{ name: "Luntian Builders", count: 42 }],
    total: 88_500_000,
    count: 42,
    unknownAmount: 0,
    years: [
      { year: 2024, total: 1, count: 1 },
      { year: 2019, total: 1, count: 1 },
    ],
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

function project(): ProjectRecord {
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
  };
}

function caseFile(changes: Partial<CaseFile> = {}): CaseFile {
  return {
    id: "case-1",
    title: "Example case",
    created: "2026-12-01",
    updated: "2026-12-01",
    subject: {
      kind: "office",
      id: "a-99-001",
      name: "Department of Example Affairs",
      href: "#/office/a-99-001",
    },
    facts: [],
    cautions: [],
    questions: [
      {
        id: "q-1",
        text: "Who owns Luntian Builders?",
        reason: "Sample reason.",
        whereToGet: "Sample place.",
        answer: null,
      },
      {
        id: "q-2",
        text: "How many bidders did each award have?",
        reason: "Sample reason.",
        whereToGet: "Sample place.",
        answer: "Two",
      },
    ],
    additions: [
      {
        id: "add-1",
        text: "A sample note",
        citation: "Sample notice of award",
        confidence: "likely",
        added: "2026-12-01",
      },
    ],
    notes: "",
    ...changes,
  };
}

function fileOf(result: CaseResult): CaseFile {
  if (!result.ok) throw new Error(result.message);
  return result.file;
}

describe("caseFromFlag", () => {
  it("builds the case of a pattern", () => {
    const found = flag();
    const file: CaseFile = caseFromFlag(found, CONTEXT);
    expect(file).toEqual({
      ...NEW_FILE,
      title: "Pattern: Several awards just under ₱1 million",
      subject: {
        kind: "flag",
        id: "split-awards:o-1:c-1:2024",
        name: "Example District Office",
        href: "#/office/o-0000000001/2024",
      },
      facts: [
        {
          text: "Example District Office gave Luntian Builders 3 awards within 12 days, each from ₱900,000 to ₱1 million, for ₱2.9 million in all.",
          source: "philgeps",
          retrieved: "2026-12-03",
          locator: `Rule: ${FLAG_RULES["split-awards"].definition}`,
        },
        {
          text: "The rule used 2 records: REF-1, REF-2.",
          source: "philgeps",
          retrieved: "2026-12-03",
          locator: null,
        },
      ],
      cautions: [
        "This pattern does not show wrongdoing.",
        ...FLAG_RULES["split-awards"].innocent,
      ],
      questions: [
        question(1, "How many bidders did each award have?", "bidders"),
        question(2, "Who owns Luntian Builders?", "owners"),
      ],
    });
  });

  it("links to the office with no year when the pattern has none", () => {
    const file: CaseFile = caseFromFlag(flag({ year: null }), CONTEXT);
    expect(file.subject.href).toBe("#/office/o-0000000001");
  });

  it.each([
    {
      label: "more records than the list",
      recordCount: 60,
      records: ["REF-1", "REF-2"],
      text: "The rule used 60 records: REF-1, REF-2, and more.",
    },
    {
      label: "one record",
      recordCount: 1,
      records: ["REF-1"],
      text: "The rule used 1 record: REF-1.",
    },
  ])("lists $label", ({ recordCount, records, text }) => {
    const file: CaseFile = caseFromFlag(
      flag({ recordCount, records }),
      CONTEXT,
    );
    expect(file.facts[1]?.text).toBe(text);
  });

  it("leaves out the record fact when the flag lists no record", () => {
    const found = flag({ records: [] });
    const file: CaseFile = caseFromFlag(found, CONTEXT);
    expect(file.facts).toHaveLength(1);
    expect(file.facts[0]?.text).toBe(describeFlag(found));
  });

  it.each<{ rule: FlagRuleId; source: SourceId; date: string }>([
    { rule: "low-spending", source: "coa", date: "2026-12-01" },
    { rule: "year-end-rush", source: "coa", date: "2026-12-01" },
    { rule: "contractor-share", source: "philgeps", date: "2026-12-03" },
    { rule: "split-awards", source: "philgeps", date: "2026-12-03" },
    { rule: "short-notice", source: "philgeps", date: "2026-12-03" },
    { rule: "amount-at-budget", source: "philgeps", date: "2026-12-03" },
    { rule: "complete-not-finished", source: "dpwh", date: "2026-12-04" },
    { rule: "many-projects", source: "dpwh", date: "2026-12-04" },
  ])("cites $source for the rule $rule", ({ rule, source, date }) => {
    const file: CaseFile = caseFromFlag(flag({ rule }), CONTEXT);
    expect(
      file.facts.map((fact: CaseFile["facts"][number]) => ({
        source: fact.source,
        retrieved: fact.retrieved,
      })),
    ).toEqual([
      { source, retrieved: date },
      { source, retrieved: date },
    ]);
  });

  it("leaves the date empty when the source has no download day", () => {
    const file: CaseFile = caseFromFlag(flag(), {
      ...CONTEXT,
      retrieved: {},
    });
    expect(file.facts[0]?.retrieved).toBe("");
  });

  const BIDDERS = ["How many bidders did each award have?", "bidders"] as const;
  const OWNERS = ["Who owns Luntian Builders?", "owners"] as const;

  it.each<{
    rule: FlagRuleId;
    named: boolean;
    asked: ReadonlyArray<readonly [string, UnknownReason]>;
  }>([
    { rule: "contractor-share", named: true, asked: [BIDDERS, OWNERS] },
    { rule: "split-awards", named: false, asked: [BIDDERS] },
    { rule: "short-notice", named: false, asked: [BIDDERS] },
    { rule: "amount-at-budget", named: true, asked: [BIDDERS, OWNERS] },
    { rule: "amount-at-budget", named: false, asked: [BIDDERS] },
    {
      rule: "complete-not-finished",
      named: true,
      asked: [["How much has DPWH paid for the project?", "projectPaid"]],
    },
    {
      rule: "many-projects",
      named: true,
      asked: [
        ["How much has DPWH paid for each project?", "projectPaid"],
        OWNERS,
      ],
    },
    {
      rule: "many-projects",
      named: false,
      asked: [["How much has DPWH paid for each project?", "projectPaid"]],
    },
    {
      rule: "low-spending",
      named: false,
      asked: [["Which budget lines were not spent?", "budgetLineSpending"]],
    },
    {
      rule: "year-end-rush",
      named: false,
      asked: [["How much did the office commit in each quarter?", "quarterly"]],
    },
  ])(
    "asks the questions of $rule (contractor named: $named)",
    ({ rule, named, asked }) => {
      const file: CaseFile = caseFromFlag(
        flag({ rule, contractorName: named ? "Luntian Builders" : null }),
        CONTEXT,
      );
      expect(file.questions).toEqual(
        asked.map(([text, key]: readonly [string, UnknownReason], index) =>
          question(index + 1, text, key),
        ),
      );
    },
  );
});

describe("caseFromOffice", () => {
  it("states each amount of the trail as a fact", () => {
    const record = office({
      hasProjects: true,
      projectYears: [{ year: 2024, count: 3, total: 45_000_000 }],
      years: [
        {
          year: 2024,
          budgetLaw: null,
          audit: {
            assigned: 12_440_000_000,
            released: 11_000_000_000,
            committed: null,
            paid: 10_076_400_000,
            page: 424,
            printedName: "Dept. of Example Affairs",
          },
          awards: {
            total: 3_210_000_000,
            count: 1204,
            contractors: 310,
            unnamed: 0,
            unknownAmount: 0,
            top: [],
            largest: [],
          },
        },
      ],
    });
    const audit = {
      source: "coa",
      retrieved: "2026-12-01",
      locator: 'Page 424 of the report, row "Dept. of Example Affairs"',
    };
    expect(caseFromOffice(record, 2024, CONTEXT)).toEqual({
      ...NEW_FILE,
      title: "Department of Example Affairs, 2024",
      subject: {
        kind: "office",
        id: "a-99-001",
        name: "Department of Example Affairs",
        href: "#/office/a-99-001/2024",
      },
      facts: [
        {
          ...audit,
          text: "Department of Example Affairs was assigned ₱12,440,000,000.00 in 2024.",
        },
        {
          ...audit,
          text: "₱11,000,000,000.00 was released to Department of Example Affairs in 2024.",
        },
        {
          ...audit,
          text: "Department of Example Affairs paid out ₱10,076,400,000.00 in 2024.",
        },
        {
          text: "Department of Example Affairs posted awards worth ₱3,210,000,000.00 on PhilGEPS in 2024.",
          source: "philgeps",
          retrieved: "2026-12-03",
          locator: null,
        },
        {
          text: "DPWH lists projects with contract costs of ₱45,000,000.00 for the 2024 programme.",
          source: "dpwh",
          retrieved: "2026-12-04",
          locator: null,
        },
      ],
      questions: [],
      cautions: [],
    });
  });

  it("turns each missing amount into a question", () => {
    const file: CaseFile = caseFromOffice(office(), 2024, CONTEXT);
    expect(file.facts).toEqual([]);
    expect(file.questions).toEqual([
      question(
        1,
        "Department of Example Affairs, 2024: How much money did the budget assign to it?",
        "auditAmounts",
      ),
      question(
        2,
        "Department of Example Affairs, 2024: How much of it was released to the office?",
        "auditAmounts",
      ),
      question(
        3,
        "Department of Example Affairs, 2024: How much did the office pay out?",
        "auditAmounts",
      ),
      question(
        4,
        "Department of Example Affairs, 2024: Who received contracts from it?",
        "noAwards",
      ),
      question(
        5,
        "Department of Example Affairs, 2024: What did the money build?",
        "projects",
      ),
    ]);
  });

  it("numbers the questions from one when some amounts are known", () => {
    const record = office({
      years: [{ year: 2024, budgetLaw: 500, audit: null, awards: null }],
    });
    const file: CaseFile = caseFromOffice(record, 2024, CONTEXT);
    expect(file.facts).toEqual([
      {
        text: "Department of Example Affairs was assigned ₱500.00 in 2024.",
        source: "gaa",
        retrieved: "2026-12-02",
        locator: null,
      },
    ]);
    expect(
      file.questions.map((item: CaseFile["questions"][number]) => item.id),
    ).toEqual(["q-1", "q-2", "q-3", "q-4"]);
  });
});

describe("caseFromContractor", () => {
  const first = {
    text: "Luntian Builders received 42 awards worth ₱88.5 million from 5 offices, from 2019 to 2024.",
    source: "philgeps",
    retrieved: "2026-12-03",
    locator: null,
  };
  const base = {
    ...NEW_FILE,
    title: "Luntian Builders",
    subject: {
      kind: "contractor",
      id: "c-0123456789",
      name: "Luntian Builders",
      href: "#/contractor/c-0123456789",
    },
    cautions: [],
    questions: [
      question(1, "Who owns Luntian Builders?", "owners"),
      question(
        2,
        "How many bidders did each award of Luntian Builders have?",
        "bidders",
      ),
    ],
  };

  it("states only the awards when DPWH lists no project", () => {
    expect(caseFromContractor(contractor(), CONTEXT)).toEqual({
      ...base,
      facts: [first],
    });
  });

  it("adds the DPWH projects with the method of the link", () => {
    const record = contractor({
      projects: {
        count: 7,
        total: 12_000_000,
        ongoing: 0,
        largest: [],
        link: { method: "Same name after normalizing", score: 1 },
      },
    });
    expect(caseFromContractor(record, CONTEXT)).toEqual({
      ...base,
      facts: [
        first,
        {
          text: "DPWH lists 7 projects with contract costs of ₱12 million under a name that matches Luntian Builders.",
          source: "dpwh",
          retrieved: "2026-12-04",
          locator: "Link: Same name after normalizing",
        },
      ],
    });
  });

  it("ends the DPWH fact with one period when the name ends with a period", () => {
    const record = contractor({
      name: "Luntian Builders, Inc.",
      projects: {
        count: 7,
        total: 12_000_000,
        ongoing: 0,
        largest: [],
        link: { method: "Same name after normalizing", score: 1 },
      },
    });

    const file: CaseFile = caseFromContractor(record, CONTEXT);

    expect(file.facts.find((fact) => fact.source === "dpwh")?.text).toBe(
      "DPWH lists 7 projects with contract costs of ₱12 million under a name that matches Luntian Builders, Inc.",
    );
  });

  it("keeps the facts and questions of two contractors apart in one case", () => {
    const projects = {
      count: 7,
      total: 12_000_000,
      ongoing: 0,
      largest: [],
      link: { method: "Same name after normalizing", score: 1 },
    };
    const first: CaseFile = caseFromContractor(
      contractor({ projects }),
      CONTEXT,
    );
    const second: CaseFile = caseFromContractor(
      contractor({ id: "c-9876543210", name: "Bughaw Trading", projects }),
      CONTEXT,
    );

    const both: CaseFile = addRecord(first, second, "2026-12-24");

    expect(
      both.facts
        .filter((fact: CaseFile["facts"][number]) => fact.source === "dpwh")
        .map((fact: CaseFile["facts"][number]) => fact.text),
    ).toEqual([
      "DPWH lists 7 projects with contract costs of ₱12 million under a name that matches Luntian Builders.",
      "DPWH lists 7 projects with contract costs of ₱12 million under a name that matches Bughaw Trading.",
    ]);
    const texts = both.questions.map(
      (item: CaseFile["questions"][number]) => item.text,
    );
    expect(texts).toContain(
      "How many bidders did each award of Luntian Builders have?",
    );
    expect(texts).toContain(
      "How many bidders did each award of Bughaw Trading have?",
    );
  });
});

describe("caseFromProject", () => {
  it("builds the case of a DPWH project", () => {
    const fact = {
      source: "dpwh",
      retrieved: "2026-12-04",
      locator: "Contract 21AB0123",
    };
    expect(caseFromProject(project(), CONTEXT)).toEqual({
      ...NEW_FILE,
      title: "Project 21AB0123",
      subject: {
        kind: "project",
        id: "21AB0123",
        name: "Sample road in Example Province",
        href: "#/project/21AB0123",
      },
      facts: [
        {
          ...fact,
          text: "This DPWH project has a contract cost of ₱9.5 million, and its contractor is Malaya Trading.",
        },
        { ...fact, text: "DPWH marks it as Completed, with progress at 85%." },
      ],
      cautions: [],
      questions: [
        question(1, "How much has DPWH paid for the project?", "projectPaid"),
      ],
    });
  });
});

describe("addAddition", () => {
  const input = {
    id: "add-2",
    text: "  The office posted a second notice  ",
    citation: "  Sample bulletin, page 2  ",
    confidence: "confirmed",
  } as const;

  it("appends the trimmed addition to a copy", () => {
    const file = caseFile();
    const before = structuredClone(file);
    const changed = fileOf(addAddition(file, input, "2026-12-24"));
    expect(changed).toEqual({
      ...before,
      updated: "2026-12-24",
      additions: [
        ...before.additions,
        {
          id: "add-2",
          text: "The office posted a second notice",
          citation: "Sample bulletin, page 2",
          confidence: "confirmed",
          added: "2026-12-24",
        },
      ],
    });
    expect(file).toEqual(before);
  });

  it.each([
    { text: "", citation: "Sample bulletin", message: "Write what you found." },
    {
      text: "   ",
      citation: "Sample bulletin",
      message: "Write what you found.",
    },
    { text: "", citation: "", message: "Write what you found." },
    {
      text: "A finding",
      citation: "  ",
      message: "Name the source, so a reader can check it.",
    },
  ])(
    "refuses text '$text' with source '$citation'",
    ({ text, citation, message }) => {
      const file = caseFile();
      const before = structuredClone(file);
      expect(
        addAddition(file, { ...input, text, citation }, "2026-12-24"),
      ).toEqual({ ok: false, message });
      expect(file).toEqual(before);
    },
  );

  it("offers three levels of confidence", () => {
    expect(CONFIDENCE).toEqual({
      confirmed: "Confirmed by a document",
      likely: "Likely, not confirmed",
      unverified: "Not checked",
    });
  });
});

describe("changes to a case file", () => {
  it.each([
    { id: "add-1", left: 0 },
    { id: "add-9", left: 1 },
  ])("keeps $left additions after removing $id", ({ id, left }) => {
    const file = caseFile();
    const before = structuredClone(file);
    const changed: CaseFile = removeAddition(file, id, "2026-12-24");
    expect(changed).toEqual({
      ...before,
      updated: "2026-12-24",
      additions: before.additions.slice(0, left),
    });
    expect(file).toEqual(before);
  });

  it.each([
    { label: "stores a trimmed answer", answer: "  Three  ", stored: "Three" },
    { label: "clears an empty answer", answer: "   ", stored: null },
  ])("$label for the question", ({ answer, stored }) => {
    const file = caseFile();
    const before = structuredClone(file);
    const changed: CaseFile = answerQuestion(file, "q-2", answer, "2026-12-24");
    expect(changed.updated).toBe("2026-12-24");
    expect(changed.questions).toEqual([
      before.questions[0],
      { ...before.questions[1], answer: stored },
    ]);
    expect(file).toEqual(before);
  });

  it("changes no question for an unknown id", () => {
    const file = caseFile();
    const changed: CaseFile = answerQuestion(
      file,
      "q-9",
      "Three",
      "2026-12-24",
    );
    expect(changed.questions).toEqual(caseFile().questions);
  });

  it("sets the notes on a copy", () => {
    const file = caseFile();
    const before = structuredClone(file);
    expect(setNotes(file, "Ask next week", "2026-12-24")).toEqual({
      ...before,
      updated: "2026-12-24",
      notes: "Ask next week",
    });
    expect(file).toEqual(before);
  });
});

/** A storage that keeps its values in memory, in place of the browser's. */
function memory(stored?: string): CaseStorage {
  const values = new Map<string, string>();
  if (stored != null) values.set("ph-money-trail.cases.v1", stored);
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => {
      values.set(key, value);
    },
  };
}

function idsOf(store: CaseStore): Array<string> {
  return store.list().map((file: CaseFile) => file.id);
}

describe("createCaseStore", () => {
  it("lists nothing when the storage is empty", () => {
    const store: CaseStore = createCaseStore(memory());
    expect(store.list()).toEqual([]);
    expect(store.get("case-1")).toBeNull();
  });

  it("keeps the files as one JSON array under the storage key", () => {
    const storage = memory();
    const store: CaseStore = createCaseStore(storage);
    store.save(caseFile());
    expect(STORAGE_KEY).toBe("ph-money-trail.cases.v1");
    expect(JSON.parse(storage.getItem(STORAGE_KEY) ?? "null")).toEqual([
      caseFile(),
    ]);
    expect(createCaseStore(storage).get("case-1")).toEqual(caseFile());
  });

  it("adds a new file and replaces one with the same id", () => {
    const store: CaseStore = createCaseStore(memory());
    store.save(caseFile());
    store.save(caseFile({ id: "case-2" }));
    store.save(caseFile({ title: "Renamed case" }));
    expect(store.list()).toHaveLength(2);
    expect(store.get("case-1")?.title).toBe("Renamed case");
    expect(store.get("case-2")?.title).toBe("Example case");
  });

  it("lists the newest first and keeps the stored order for a tie", () => {
    const store: CaseStore = createCaseStore(
      memory(
        JSON.stringify([
          caseFile({ id: "old", updated: "2026-01-01" }),
          caseFile({ id: "tie-b", updated: "2026-06-01" }),
          caseFile({ id: "new", updated: "2026-12-01" }),
          caseFile({ id: "tie-a", updated: "2026-06-01" }),
        ]),
      ),
    );
    expect(idsOf(store)).toEqual(["new", "tie-b", "tie-a", "old"]);
  });

  it("removes a file by id and ignores an unknown id", () => {
    const store: CaseStore = createCaseStore(memory());
    store.save(caseFile());
    store.save(caseFile({ id: "case-2" }));
    store.remove("case-9");
    expect(idsOf(store)).toHaveLength(2);
    store.remove("case-1");
    expect(idsOf(store)).toEqual(["case-2"]);
    expect(store.get("case-1")).toBeNull();
  });

  it.each(["not json", "", '{"id":"case-1"}', "null", "3"])(
    "lists nothing for the stored text '%s'",
    (stored: string) => {
      expect(createCaseStore(memory(stored)).list()).toEqual([]);
    },
  );

  it.each<{ label: string; entry: unknown }>([
    { label: "null", entry: null },
    { label: "a text", entry: "case" },
    { label: "no id", entry: { ...caseFile(), id: undefined } },
    { label: "a number as id", entry: { ...caseFile(), id: 7 } },
    { label: "no title", entry: { ...caseFile(), title: undefined } },
    { label: "no facts", entry: { ...caseFile(), facts: undefined } },
    { label: "no questions", entry: { ...caseFile(), questions: "none" } },
    { label: "no additions", entry: { ...caseFile(), additions: {} } },
    { label: "no cautions", entry: { ...caseFile(), cautions: null } },
    { label: "a number as notes", entry: { ...caseFile(), notes: 7 } },
    {
      label: "a number as the updated day",
      entry: { ...caseFile(), updated: 20261224 },
    },
    {
      label: "no created day",
      entry: { ...caseFile(), created: undefined },
    },
    { label: "a text as subject", entry: { ...caseFile(), subject: "office" } },
    { label: "a null subject", entry: { ...caseFile(), subject: null } },
  ])("skips a stored entry that is $label", ({ entry }) => {
    const good = caseFile({ id: "good" });
    const store: CaseStore = createCaseStore(
      memory(JSON.stringify([entry, good])),
    );
    expect(store.list()).toEqual([good]);
  });
});

/** A record to add to a case file: one new fact, caution and question. */
function addedRecord(changes: Partial<CaseFile> = {}): CaseFile {
  return caseFile({
    id: "case-9",
    title: "Another case",
    created: "2026-12-20",
    updated: "2026-12-20",
    subject: {
      kind: "contractor",
      id: "c-0123456789",
      name: "Luntian Builders",
      href: "#/contractor/c-0123456789",
    },
    facts: [
      {
        text: "A second sample fact.",
        source: "philgeps",
        retrieved: "2026-12-03",
        locator: null,
      },
    ],
    cautions: ["A second sample caution."],
    questions: [
      {
        id: "q-1",
        text: "A new sample question?",
        reason: "Another reason.",
        whereToGet: "Another place.",
        answer: null,
      },
    ],
    additions: [],
    notes: "Notes of the record",
    ...changes,
  });
}

/** A case file that already holds one fact and one caution. */
function heldFile(): CaseFile {
  return caseFile({
    facts: [
      {
        text: "A first sample fact.",
        source: "coa",
        retrieved: "2026-12-01",
        locator: "Page 1",
      },
    ],
    cautions: ["A first sample caution."],
    notes: "My notes",
  });
}

describe("addRecord", () => {
  it("adds the new facts, cautions and questions after the ones of the file", () => {
    const file = heldFile();
    const record = addedRecord();
    const before = structuredClone(file);
    const recordBefore = structuredClone(record);

    const changed: CaseFile = addRecord(file, record, "2026-12-24");

    expect(changed).toEqual({
      ...before,
      updated: "2026-12-24",
      facts: [...before.facts, ...recordBefore.facts],
      cautions: ["A first sample caution.", "A second sample caution."],
      questions: [
        ...before.questions,
        { ...recordBefore.questions[0], id: "q-3" },
      ],
    });
    expect(file).toEqual(before);
    expect(record).toEqual(recordBefore);
  });

  it("does not add again a fact, caution or question that the file holds", () => {
    const file = heldFile();
    const fresh = addedRecord();
    const record = addedRecord({
      facts: [
        {
          text: "A first sample fact.",
          source: "gaa",
          retrieved: "2026-12-02",
          locator: null,
        },
        ...fresh.facts,
      ],
      cautions: ["A first sample caution.", ...fresh.cautions],
      questions: [
        {
          id: "q-1",
          text: "How many bidders did each award have?",
          reason: "Another reason.",
          whereToGet: "Another place.",
          answer: null,
        },
        {
          id: "q-2",
          text: "A new sample question?",
          reason: "Another reason.",
          whereToGet: "Another place.",
          answer: null,
        },
      ],
    });

    const changed: CaseFile = addRecord(file, record, "2026-12-24");

    expect(changed.facts).toEqual([...heldFile().facts, ...fresh.facts]);
    expect(changed.cautions).toEqual([
      "A first sample caution.",
      "A second sample caution.",
    ]);
    // The answer of the held question stays, and the only new question gets the next free id.
    expect(changed.questions).toEqual([
      ...heldFile().questions,
      { ...fresh.questions[0], id: "q-3" },
    ]);
  });

  it("numbers several added questions on from the ones of the file", () => {
    const [first] = addedRecord().questions;
    if (first == null) throw new Error("no question");
    const record = addedRecord({
      questions: [
        first,
        { ...first, id: "q-2", text: "One more sample question?" },
      ],
    });

    const changed: CaseFile = addRecord(heldFile(), record, "2026-12-24");

    expect(
      changed.questions.map((item: CaseFile["questions"][number]) => item.id),
    ).toEqual(["q-1", "q-2", "q-3", "q-4"]);
  });

  it("starts at q-1 for a file with no question", () => {
    const record = addedRecord();

    const changed: CaseFile = addRecord(
      caseFile({ questions: [] }),
      record,
      "2026-12-24",
    );

    expect(changed.questions).toEqual(record.questions);
  });
});

describe("holdsRecord", () => {
  const record = addedRecord();
  const [fact] = record.facts;
  const [asked] = record.questions;
  if (fact == null || asked == null) throw new Error("no sample record");

  it.each([
    {
      label: "the text of every fact and question",
      facts: [{ ...fact, source: "coa" as const }],
      questions: [{ ...asked, id: "q-7", answer: "Three" }],
      held: true,
    },
    {
      label: "the questions but not the fact",
      facts: [],
      questions: [asked],
      held: false,
    },
    {
      label: "the fact but not the question",
      facts: [fact],
      questions: [],
      held: false,
    },
  ])("is $held for a file with $label", ({ facts, questions, held }) => {
    expect(holdsRecord(caseFile({ facts, questions }), record)).toBe(held);
  });

  it("is true for a record that was just added", () => {
    const changed: CaseFile = addRecord(heldFile(), record, "2026-12-24");

    expect(holdsRecord(changed, record)).toBe(true);
    expect(holdsRecord(heldFile(), record)).toBe(false);
  });
});

/** An office with a known amount in every step of 2024. */
function fullOffice(): OfficeRecord {
  return office({
    hasProjects: true,
    projectYears: [{ year: 2024, count: 3, total: 45_000_000 }],
    years: [
      {
        year: 2024,
        budgetLaw: null,
        audit: {
          assigned: 12_440_000_000,
          released: 11_000_000_000,
          committed: null,
          paid: 10_076_400_000,
          page: 424,
          printedName: "Dept. of Example Affairs",
        },
        awards: {
          total: 3_210_000_000,
          count: 1204,
          contractors: 310,
          unnamed: 0,
          unknownAmount: 0,
          top: [],
          largest: [],
        },
      },
    ],
  });
}

function stepOf(record: OfficeRecord, id: TrailStepId): TrailStep {
  const step = trailOf(record, 2024, CONTEXT.retrieved).find(
    (item: TrailStep) => item.id === id,
  );
  if (step == null) throw new Error(`no step ${id}`);
  return step;
}

/** What every case file of one step of the office shares. */
const STEP_FILE = {
  ...NEW_FILE,
  title: "Department of Example Affairs, 2024",
  subject: {
    kind: "office",
    id: "a-99-001",
    name: "Department of Example Affairs",
    href: "#/office/a-99-001/2024",
  },
  cautions: [],
};

describe("caseFromStep", () => {
  const audit = {
    source: "coa",
    retrieved: "2026-12-01",
    locator: 'Page 424 of the report, row "Dept. of Example Affairs"',
  };

  it.each<{ id: TrailStepId; fact: CaseFile["facts"][number] }>([
    {
      id: "assigned",
      fact: {
        ...audit,
        source: "coa",
        text: "Department of Example Affairs was assigned ₱12,440,000,000.00 in 2024.",
      },
    },
    {
      id: "released",
      fact: {
        ...audit,
        source: "coa",
        text: "₱11,000,000,000.00 was released to Department of Example Affairs in 2024.",
      },
    },
    {
      id: "spent",
      fact: {
        ...audit,
        source: "coa",
        text: "Department of Example Affairs paid out ₱10,076,400,000.00 in 2024.",
      },
    },
    {
      id: "who",
      fact: {
        text: "Department of Example Affairs posted awards worth ₱3,210,000,000.00 on PhilGEPS in 2024.",
        source: "philgeps",
        retrieved: "2026-12-03",
        locator: null,
      },
    },
    {
      id: "built",
      fact: {
        text: "DPWH lists projects with contract costs of ₱45,000,000.00 for the 2024 programme.",
        source: "dpwh",
        retrieved: "2026-12-04",
        locator: null,
      },
    },
  ])("states only the fact of the known step $id", ({ id, fact }) => {
    const record = fullOffice();

    expect(caseFromStep(record, 2024, stepOf(record, id), CONTEXT)).toEqual({
      ...STEP_FILE,
      facts: [fact],
      questions: [],
    });
  });

  it.each<{ id: TrailStepId; text: string; key: UnknownReason }>([
    {
      id: "assigned",
      text: "Department of Example Affairs, 2024: How much money did the budget assign to it?",
      key: "auditAmounts",
    },
    {
      id: "who",
      text: "Department of Example Affairs, 2024: Who received contracts from it?",
      key: "noAwards",
    },
    {
      id: "built",
      text: "Department of Example Affairs, 2024: What did the money build?",
      key: "projects",
    },
  ])(
    "asks one question, named by office and year, for the unknown step $id",
    ({ id, text, key }) => {
      const record = office();

      expect(caseFromStep(record, 2024, stepOf(record, id), CONTEXT)).toEqual({
        ...STEP_FILE,
        facts: [],
        questions: [question(1, text, key)],
      });
    },
  );
});

describe("an office case and a pin of the same office", () => {
  it("asks an unknown step once", () => {
    const record = office();
    const whole: CaseFile = caseFromOffice(record, 2024, CONTEXT);
    const pinned: CaseFile = caseFromStep(
      record,
      2024,
      stepOf(record, "built"),
      CONTEXT,
    );

    expect(holdsRecord(whole, pinned)).toBe(true);
    expect(addRecord(whole, pinned, "2026-12-24").questions).toHaveLength(
      whole.questions.length,
    );
  });
});

/** A contractor with a known amount in every part of its map. */
function mapped(changes: Partial<ContractorRecord> = {}): ContractorRecord {
  return contractor({
    years: [
      { year: 2024, total: 80_000_000, count: 40 },
      { year: 2019, total: 8_500_000, count: 2 },
    ],
    offices: [
      {
        id: "o-0000000002",
        name: "Example Town Water Office",
        total: 70_000_000,
        count: 38,
        firstYear: 2019,
        lastYear: 2024,
      },
    ],
    projects: {
      count: 7,
      total: 12_000_000,
      ongoing: 0,
      largest: [],
      link: { method: "Same name after normalizing", score: 1 },
    },
    ...changes,
  });
}

/** The same contractor with no amount in any part. */
function amountless(): ContractorRecord {
  const record = mapped();
  return {
    ...record,
    total: 0,
    unknownAmount: record.count,
    years: record.years.map((year) => ({ ...year, total: 0 })),
    offices: record.offices.map((item) => ({ ...item, total: 0 })),
    projects: record.projects == null ? null : { ...record.projects, total: 0 },
  };
}

function partCase(
  record: ContractorRecord,
  selection: ContractorSelection,
): CaseFile {
  const part = partOf(record, selection, CONTEXT.retrieved);
  if (part == null) throw new Error("no part");
  return caseFromContractorPart(record, part, CONTEXT);
}

/** What every case file of one part of the contractor shares. */
const PART_FILE = {
  ...NEW_FILE,
  title: "Luntian Builders",
  subject: {
    kind: "contractor",
    id: "c-0123456789",
    name: "Luntian Builders",
    href: "#/contractor/c-0123456789",
  },
  cautions: [],
};

describe("caseFromContractorPart", () => {
  const philgeps = {
    source: "philgeps" as const,
    retrieved: "2026-12-03",
    locator: null,
  };

  it.each<{
    label: string;
    selection: ContractorSelection;
    fact: CaseFile["facts"][number];
  }>([
    {
      label: "the awards",
      selection: { kind: "step", id: "awards" },
      fact: {
        ...philgeps,
        text: "Luntian Builders received 42 awards worth ₱88.5 million from 5 offices, from 2019 to 2024.",
      },
    },
    {
      label: "the DPWH projects",
      selection: { kind: "step", id: "projects" },
      fact: {
        text: "DPWH lists 7 projects with contract costs of ₱12 million under a name that matches Luntian Builders.",
        source: "dpwh",
        retrieved: "2026-12-04",
        locator: "Link: Same name after normalizing",
      },
    },
    {
      label: "a year",
      selection: { kind: "year", year: 2024 },
      fact: {
        ...philgeps,
        text: "Luntian Builders received 40 awards worth ₱80 million in 2024.",
      },
    },
    {
      label: "an office",
      selection: { kind: "office", id: "o-0000000002" },
      fact: {
        ...philgeps,
        text: "Luntian Builders received 38 awards worth ₱70 million from Example Town Water Office, from 2019 to 2024.",
      },
    },
  ])("states the one fact of $label", ({ selection, fact }) => {
    expect(partCase(mapped(), selection)).toEqual({
      ...PART_FILE,
      facts: [fact],
      questions: [],
    });
  });

  const AWARD_AMOUNT = UNKNOWN_REASONS.awardAmount;

  it.each<{
    label: string;
    selection: ContractorSelection;
    text: string;
    reason: string;
    whereToGet: string;
  }>([
    {
      label: "the awards",
      selection: { kind: "step", id: "awards" },
      text: "How much did Luntian Builders receive in awards?",
      ...AWARD_AMOUNT,
    },
    {
      label: "the DPWH projects",
      selection: { kind: "step", id: "projects" },
      text: "What did the DPWH projects of Luntian Builders cost?",
      reason: "DPWH lists no contract cost for these projects.",
      whereToGet: "Open the projects on the DPWH transparency portal.",
    },
    {
      label: "the owners",
      selection: { kind: "step", id: "owners" },
      text: "Who owns Luntian Builders?",
      ...UNKNOWN_REASONS.owners,
    },
    {
      label: "a year",
      selection: { kind: "year", year: 2024 },
      text: "How much did Luntian Builders receive in awards in 2024?",
      ...AWARD_AMOUNT,
    },
    {
      label: "an office",
      selection: { kind: "office", id: "o-0000000002" },
      text: "How much did Luntian Builders receive in awards from Example Town Water Office?",
      ...AWARD_AMOUNT,
    },
  ])(
    "asks one question for the unknown amount of $label",
    ({ selection, text, reason, whereToGet }) => {
      expect(partCase(amountless(), selection)).toEqual({
        ...PART_FILE,
        facts: [],
        questions: [{ id: "q-1", text, reason, whereToGet, answer: null }],
      });
    },
  );

  it.each<{ id: "awards" | "projects" | "owners" }>([
    { id: "awards" },
    { id: "projects" },
    { id: "owners" },
  ])("adds nothing twice to a case of the contractor for $id", ({ id }) => {
    const whole: CaseFile = caseFromContractor(mapped(), CONTEXT);
    const pinned = partCase(mapped(), { kind: "step", id });

    const changed: CaseFile = addRecord(whole, pinned, "2026-12-24");

    expect(holdsRecord(whole, pinned)).toBe(true);
    expect(changed.facts).toEqual(whole.facts);
    expect(changed.questions).toEqual(whole.questions);
  });
});

describe("caseFromContractor with amounts that no award or project has", () => {
  const AWARDS_FACT =
    "Luntian Builders received 42 awards worth ₱88.5 million from 5 offices, from 2019 to 2024.";
  const PROJECTS_FACT =
    "DPWH lists 7 projects with contract costs of ₱12 million under a name that matches Luntian Builders.";
  const AWARDS_ASKED = {
    text: "How much did Luntian Builders receive in awards?",
    ...UNKNOWN_REASONS.awardAmount,
  };
  const PROJECTS_ASKED = {
    text: "What did the DPWH projects of Luntian Builders cost?",
    reason: "DPWH lists no contract cost for these projects.",
    whereToGet: "Open the projects on the DPWH transparency portal.",
  };
  const ALWAYS_ASKED = [
    { text: "Who owns Luntian Builders?", ...UNKNOWN_REASONS.owners },
    {
      text: "How many bidders did each award of Luntian Builders have?",
      ...UNKNOWN_REASONS.bidders,
    },
  ];

  const noProjectCost = (): ContractorRecord => {
    const record = mapped();
    if (record.projects == null) throw new Error("no projects");
    return { ...record, projects: { ...record.projects, total: 0 } };
  };

  it.each<{
    label: string;
    record: () => ContractorRecord;
    facts: Array<string>;
    asked: Array<{ text: string; reason: string; whereToGet: string }>;
  }>([
    {
      label: "no award and no project has an amount",
      record: amountless,
      facts: [],
      asked: [AWARDS_ASKED, PROJECTS_ASKED],
    },
    {
      label: "no award has an amount",
      record: () => mapped({ total: 0, unknownAmount: 42 }),
      facts: [PROJECTS_FACT],
      asked: [AWARDS_ASKED],
    },
    {
      label: "no project has a contract cost",
      record: noProjectCost,
      facts: [AWARDS_FACT],
      asked: [PROJECTS_ASKED],
    },
  ])(
    "asks instead of stating a zero when $label",
    ({ record, facts, asked }) => {
      const file: CaseFile = caseFromContractor(record(), CONTEXT);

      expect(
        file.facts.map((fact: CaseFile["facts"][number]) => fact.text),
      ).toEqual(facts);
      expect(file.questions).toEqual(
        [...asked, ...ALWAYS_ASKED].map((item, index) => ({
          id: `q-${index + 1}`,
          ...item,
          answer: null,
        })),
      );
    },
  );

  it.each<{ id: "awards" | "projects" }>([
    { id: "awards" },
    { id: "projects" },
  ])("adds nothing twice when the unknown $id part is pinned", ({ id }) => {
    const whole: CaseFile = caseFromContractor(amountless(), CONTEXT);
    const pinned = partCase(amountless(), { kind: "step", id });

    const changed: CaseFile = addRecord(whole, pinned, "2026-12-24");

    expect(holdsRecord(whole, pinned)).toBe(true);
    expect(changed.facts).toEqual(whole.facts);
    expect(changed.questions).toEqual(whole.questions);
  });
});

/** A storage that also records the key of each write, in order. */
function recording(stored?: string) {
  const storage = memory(stored);
  const written: Array<string> = [];
  const recorded: CaseStorage = {
    getItem: (key: string) => storage.getItem(key),
    setItem: (key: string, value: string) => {
      written.push(key);
      storage.setItem(key, value);
    },
  };
  return { storage: recorded, written };
}

function storedEntries(storage: CaseStorage): Array<unknown> {
  const parsed: unknown = JSON.parse(storage.getItem(STORAGE_KEY) ?? "null");
  if (!Array.isArray(parsed)) throw new Error("the stored text is no array");
  return parsed;
}

describe("createCaseStore with an entry that it cannot read", () => {
  const good = caseFile({ id: "good" });
  const ENTRIES: Array<{ label: string; entry: unknown }> = [
    {
      label: "an entry with no cautions",
      entry: { ...caseFile({ id: "broken" }), cautions: undefined },
    },
    { label: "null", entry: null },
  ];

  it.each(ENTRIES)(
    "keeps $label in the storage after another file is saved",
    ({ entry }) => {
      const storage = memory(JSON.stringify([entry, good]));
      const store: CaseStore = createCaseStore(storage);

      store.save(caseFile({ id: "case-2" }));

      expect(storedEntries(storage)).toHaveLength(3);
      expect(storedEntries(storage)).toContainEqual(entry);
      expect(idsOf(store)).toHaveLength(2);
      expect(store.get("broken")).toBeNull();
    },
  );

  it.each(ENTRIES)(
    "keeps $label in the storage after another file is removed",
    ({ entry }) => {
      const storage = memory(JSON.stringify([entry, good]));
      const store: CaseStore = createCaseStore(storage);

      store.remove("good");

      expect(storedEntries(storage)).toEqual([entry]);
      expect(store.list()).toEqual([]);
    },
  );
});

describe("createCaseStore with a stored text that is no list", () => {
  const DAMAGED = "ph-money-trail.cases.v1.damaged";

  it.each([
    { label: "a cut JSON text", old: '[{"id":"case-1"' },
    { label: "a JSON object", old: '{"id":"case-1"}' },
  ])(
    "copies $label to the damaged key before the first save writes the list",
    ({ old }) => {
      const { storage, written } = recording(old);
      const store: CaseStore = createCaseStore(storage);

      store.save(caseFile());

      expect(DAMAGED_KEY).toBe(DAMAGED);
      expect(storage.getItem(DAMAGED)).toBe(old);
      expect(written).toEqual([DAMAGED, STORAGE_KEY]);
      expect(storedEntries(storage)).toEqual([caseFile()]);

      store.save(caseFile({ id: "case-2" }));

      expect(storage.getItem(DAMAGED)).toBe(old);
    },
  );

  it.each<{ label: string; stored: string | undefined }>([
    { label: "an empty storage", stored: undefined },
    { label: "a stored list", stored: JSON.stringify([caseFile()]) },
    {
      label: "a list with an entry that it cannot read",
      stored: JSON.stringify([null]),
    },
  ])("never writes the damaged key for $label", ({ stored }) => {
    const { storage, written } = recording(stored);
    const store: CaseStore = createCaseStore(storage);

    store.save(caseFile({ id: "case-2" }));
    store.remove("case-2");

    expect(written).not.toContain(DAMAGED);
    expect(storage.getItem(DAMAGED)).toBeNull();
  });
});

const SAMPLE_FACT = {
  text: "A sample fact.",
  source: "philgeps",
  retrieved: "2026-12-03",
  locator: null,
} as const;

const SAMPLE_QUESTION = {
  id: "q-1",
  text: "A sample question?",
  reason: "A sample reason.",
  whereToGet: "A sample place.",
  answer: null,
} as const;

const SAMPLE_ADDITION = {
  id: "add-1",
  text: "A sample note",
  citation: "Sample notice of award",
  confidence: "likely",
  added: "2026-12-01",
} as const;

/** A case file with one complete item in each of its lists. */
function completeFile(changes: Partial<CaseFile> = {}): CaseFile {
  return caseFile({
    facts: [SAMPLE_FACT],
    questions: [SAMPLE_QUESTION],
    additions: [SAMPLE_ADDITION],
    cautions: ["A sample caution."],
    ...changes,
  });
}

/** A list whose second item is damaged, so a check of the first item alone is not enough. */
function factsWith(changes: Record<string, unknown>) {
  return { facts: [SAMPLE_FACT, { ...SAMPLE_FACT, ...changes }] };
}

function questionsWith(changes: Record<string, unknown>) {
  return { questions: [SAMPLE_QUESTION, { ...SAMPLE_QUESTION, ...changes }] };
}

function additionsWith(changes: Record<string, unknown>) {
  return { additions: [SAMPLE_ADDITION, { ...SAMPLE_ADDITION, ...changes }] };
}

function subjectWith(changes: Record<string, unknown>) {
  return { subject: { ...caseFile().subject, ...changes } };
}

describe("createCaseStore with a damaged part of an entry", () => {
  it("reads an entry with a complete item in each list", () => {
    const file = completeFile();
    const store: CaseStore = createCaseStore(memory(JSON.stringify([file])));

    expect(store.list()).toEqual([file]);
  });

  // `JSON.stringify` drops a field that is `undefined`, so such a row stores an entry without the field.
  it.each<{ label: string; changes: Record<string, unknown> }>([
    { label: "a null fact", changes: { facts: [SAMPLE_FACT, null] } },
    { label: "a text as a fact", changes: { facts: ["A sample fact."] } },
    { label: "a fact with no text", changes: factsWith({ text: undefined }) },
    { label: "a fact with a number as text", changes: factsWith({ text: 7 }) },
    {
      label: "a fact with no retrieval day",
      changes: factsWith({ retrieved: undefined }),
    },
    {
      label: "a fact with a number as locator",
      changes: factsWith({ locator: 7 }),
    },
    {
      label: "a fact with no locator",
      changes: factsWith({ locator: undefined }),
    },
    {
      label: "a fact of an unknown source",
      changes: factsWith({ source: "rumor" }),
    },
    {
      label: "a fact of the source 'constructor'",
      changes: factsWith({ source: "constructor" }),
    },
    {
      label: "a fact with no source",
      changes: factsWith({ source: undefined }),
    },
    { label: "a null question", changes: { questions: [null] } },
    { label: "a text as a question", changes: { questions: ["Who?"] } },
    {
      label: "a question with no id",
      changes: questionsWith({ id: undefined }),
    },
    {
      label: "a question with no text",
      changes: questionsWith({ text: undefined }),
    },
    {
      label: "a question with no reason",
      changes: questionsWith({ reason: undefined }),
    },
    {
      label: "a question with no place to get the answer",
      changes: questionsWith({ whereToGet: undefined }),
    },
    {
      label: "a question with a number as answer",
      changes: questionsWith({ answer: 7 }),
    },
    {
      label: "a question with no answer field",
      changes: questionsWith({ answer: undefined }),
    },
    { label: "a null addition", changes: { additions: [null] } },
    { label: "a text as an addition", changes: { additions: ["A note"] } },
    {
      label: "an addition with no id",
      changes: additionsWith({ id: undefined }),
    },
    {
      label: "an addition with no text",
      changes: additionsWith({ text: undefined }),
    },
    {
      label: "an addition with no citation",
      changes: additionsWith({ citation: undefined }),
    },
    {
      label: "an addition with no day",
      changes: additionsWith({ added: undefined }),
    },
    {
      label: "an addition of an unknown confidence",
      changes: additionsWith({ confidence: "sure" }),
    },
    {
      label: "an addition of the confidence 'constructor'",
      changes: additionsWith({ confidence: "constructor" }),
    },
    {
      label: "an addition with no confidence",
      changes: additionsWith({ confidence: undefined }),
    },
    { label: "a number as a caution", changes: { cautions: ["Fine.", 7] } },
    { label: "a null caution", changes: { cautions: [null] } },
    {
      label: "a subject with no name",
      changes: subjectWith({ name: undefined }),
    },
    {
      label: "a subject with a number as name",
      changes: subjectWith({ name: 7 }),
    },
    {
      label: "a subject with no address",
      changes: subjectWith({ href: undefined }),
    },
    {
      label: "a subject with a number as address",
      changes: subjectWith({ href: 7 }),
    },
    {
      label: "a subject with the address of another site",
      changes: subjectWith({ href: "https://example.test/#/office/a-99-001" }),
    },
    {
      label: "a subject with a script as address",
      changes: subjectWith({ href: "javascript:void(0)" }),
    },
    {
      label: "a subject with an address without the hash",
      changes: subjectWith({ href: "/office/a-99-001" }),
    },
    {
      label: "a subject with an address without the slash",
      changes: subjectWith({ href: "#office" }),
    },
  ])("skips an entry with $label", ({ changes }) => {
    const entry = { ...completeFile({ id: "bad" }), ...changes };
    const good = completeFile({ id: "good" });
    const store: CaseStore = createCaseStore(
      memory(JSON.stringify([entry, good])),
    );

    expect(store.list()).toEqual([good]);
    expect(store.get("bad")).toBeNull();
  });

  it.each<{ label: string; build: () => CaseFile }>([
    { label: "a pattern", build: () => caseFromFlag(flag(), CONTEXT) },
    {
      label: "an office with every amount",
      build: () => caseFromOffice(fullOffice(), 2024, CONTEXT),
    },
    {
      label: "an office with no amount",
      build: () => caseFromOffice(office(), 2024, CONTEXT),
    },
    {
      label: "a contractor",
      build: () => caseFromContractor(mapped(), CONTEXT),
    },
    { label: "a project", build: () => caseFromProject(project(), CONTEXT) },
  ])("reads the file that a builder makes of $label", ({ build }) => {
    const file = build();
    const store: CaseStore = createCaseStore(memory());

    store.save(file);

    expect(store.list()).toEqual([file]);
  });
});
