import {
  type BuildMeta,
  type OverviewFile,
  type OverviewYear,
  type SourceSnapshot,
} from "@ph-money-trail/pipeline/model/files";
import {
  type AwardSummary,
  type ContractorRecord,
  type FlagRecord,
  type OfficeRecord,
  type OfficeYear,
  type ProjectRecord,
} from "@ph-money-trail/pipeline/model/records";
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "../App";
import {
  loadCleaning,
  loadContractor,
  loadContractorIndex,
  loadContractorShard,
  loadMeta,
  loadOffice,
  loadOfficeSearch,
  loadOverview,
  loadProject,
} from "../data/load";

vi.mock("../data/load");

const AGENCY_NAME = "Department of Example Affairs";
const UNKNOWN = "? Unknown";
const NONE_FOUND = "None found";
const BILLION = 1_000_000_000;

const OFFICE_PAGE = {
  hash: "#/office/a-00-001/2024",
  heading: "Where did this office's money go in 2024?",
};
const CONTRACTOR_PAGE = {
  hash: "#/contractor/c-0000000001",
  heading: "What did this contractor receive from the government?",
};
const PROJECT_PAGE = {
  hash: "#/project/24XX0001",
  heading: "What do the records say about this project?",
};

function snapshot(file: string): SourceSnapshot {
  return { file, retrieved: "2026-12-01", sha256: "abc123", bytes: 10 };
}

const META: BuildMeta = {
  built: "2026-12-24",
  sources: {
    philgeps: snapshot("awards.parquet"),
    gaa: snapshot("budget.parquet"),
    coa: snapshot("audit.parquet"),
    dpwh: snapshot("projects.parquet"),
  },
  counts: {
    awards: 1204,
    offices: 2,
    agencies: 1,
    contractors: 1,
    projects: 1,
    flags: 9515,
  },
  buckets: {
    offices: 1,
    contractors: 1,
    awards: 1,
    projects: 1,
    projectLists: 1,
  },
  example: { officeId: "a-00-001", year: 2024 },
  projectOffice: { id: "a-00-001", name: AGENCY_NAME },
};

const AWARDS: AwardSummary = {
  total: 1_200_000_000_000,
  count: 50_679,
  contractors: 6198,
  unnamed: 295,
  unknownAmount: 0,
  top: [
    {
      id: "c-0000000001",
      name: "Luntian Builders",
      count: 42,
      total: 88_500_000,
    },
  ],
  largest: [],
};

const NO_AWARDS: AwardSummary = {
  total: 0,
  count: 0,
  contractors: 0,
  unnamed: 0,
  unknownAmount: 0,
  top: [],
  largest: [],
};

function audit(
  assigned: number | null,
  paid: number | null,
): OfficeYear["audit"] {
  return {
    assigned,
    released: null,
    committed: null,
    paid,
    page: 12,
    printedName: AGENCY_NAME,
  };
}

const FLAG: FlagRecord = {
  id: "contractor-share:a-00-001:c-0000000001:2024",
  rule: "contractor-share",
  officeId: "a-00-001",
  officeName: AGENCY_NAME,
  contractorId: "c-0000000001",
  contractorName: "Luntian Builders",
  year: 2024,
  values: {
    share: 0.6,
    contractorTotal: 12_000_000,
    officeTotal: 20_000_000,
    awards: 3,
    officeAwards: 12,
  },
  records: ["REF-0001", "REF-0002", "REF-0003"],
  recordCount: 3,
  strength: 0.1,
};

const YEAR_2024: OfficeYear = {
  year: 2024,
  budgetLaw: null,
  audit: audit(12_440_000_000, 10_076_400_000),
  awards: AWARDS,
};

const OFFICE: OfficeRecord = {
  id: "a-00-001",
  name: AGENCY_NAME,
  kind: "national-agency",
  kindLink: { method: "Sample method", score: 1 },
  agency: {
    id: "00-001",
    name: AGENCY_NAME,
    departmentId: "00",
    departmentName: AGENCY_NAME,
  },
  agencyLink: null,
  auditLink: null,
  members: [],
  memberCount: 1,
  place: null,
  hasProjects: false,
  projectYears: [],
  years: [YEAR_2024],
  undatedAwards: 0,
  // A record that counts patterns carries them, so the page has the tab of the patterns.
  flags: [FLAG],
  flagCount: 4,
};

const CONTRACTOR: ContractorRecord = {
  id: "c-0000000001",
  name: "Luntian Builders",
  spellings: [{ name: "Luntian Builders", count: 242 }],
  total: 100_000_000,
  count: 242,
  unknownAmount: 0,
  years: [{ year: 2024, total: 100_000_000, count: 242 }],
  offices: [
    {
      id: "a-00-001",
      name: AGENCY_NAME,
      total: 52_000_000,
      count: 200,
      firstYear: 2024,
      lastYear: 2024,
    },
    {
      id: "o-0000000002",
      name: "Example Town Water Office",
      total: 20_000_000,
      count: 42,
      firstYear: 2024,
      lastYear: 2024,
    },
  ],
  officeCount: 5,
  largest: [],
  possible: [],
  partners: [],
  jointProjects: null,
  projects: {
    count: 1754,
    total: 1_200_000_000,
    ongoing: 0,
    largest: [],
    link: { method: "Same name after normalizing", score: 1 },
  },
  flags: [FLAG],
  flagCount: 3,
};

const PROJECT: ProjectRecord = {
  id: "24XX0001",
  description: "Construction of Example Road",
  category: null,
  status: "On-Going",
  budget: 12_400_000,
  progress: 45,
  contractorName: "Luntian Builders",
  contractorId: "c-0000000001",
  contractorLink: { method: "Same name after normalizing", score: 1 },
  office: "Example Works District Office",
  region: "Region X",
  startDate: null,
  completionDate: null,
  expiryDate: null,
  year: 2024,
  program: null,
  fundSource: null,
  bidders: null,
  budgetLine: null,
  partners: [],
};

/** One year of an agency, with the amounts in billions of pesos. */
function yearIn(
  year: number,
  budgetLaw: number | null,
  assigned: number | null = null,
  paid: number | null = null,
): OverviewYear {
  const pesos = (value: number | null) =>
    value == null ? null : value * BILLION;
  return [year, pesos(budgetLaw), pesos(assigned), pesos(paid), 0, 0];
}

function agency(id: string, groupId: string, row: OverviewYear) {
  return { id, name: `Example Agency ${id}`, groupId, years: [row] };
}

const OVERVIEW: OverviewFile = {
  groups: [
    { id: "01-funds", name: "Special purpose funds", isFund: true },
    { id: "04-funds", name: "Automatic appropriations", isFund: true },
    { id: "07", name: "Department of Alpha Affairs", isFund: false },
    { id: "08", name: "Department of Beta Affairs", isFund: false },
    { id: "09", name: "Department of Gamma Affairs", isFund: false },
    { id: "10", name: "Department of Delta Affairs", isFund: false },
  ],
  agencies: [
    agency("a-01-101", "01-funds", yearIn(2024, 200)),
    agency("a-01-102", "01-funds", yearIn(2024, 100)),
    agency("a-04-101", "04-funds", yearIn(2024, 80, 100, 90)),
    agency("a-04-102", "04-funds", yearIn(2024, 0)),
    agency("a-07-001", "07", yearIn(2024, 60, 80, 60)),
    agency("a-07-002", "07", yearIn(2024, 40, 20, 15)),
    agency("a-07-003", "07", yearIn(2024, 0)),
    // 40 of 100 billion has no audit, so the start page shows the paid share as unknown.
    agency("a-08-001", "08", yearIn(2024, 60, 80, 60)),
    agency("a-08-002", "08", yearIn(2024, 40)),
    agency("a-09-001", "09", yearIn(2022, null, 10, 5)),
    agency("a-10-001", "10", yearIn(2024, 0)),
    agency("a-10-002", "10", yearIn(2024, 0)),
  ],
  awards: [[2024, 22 * BILLION, 1234]],
  topShares: [],
};

beforeEach(() => {
  vi.clearAllMocks();
  window.localStorage.clear();
  window.history.replaceState(null, "", "/");

  vi.mocked(loadMeta).mockResolvedValue(META);
  vi.mocked(loadOverview).mockResolvedValue(OVERVIEW);
  vi.mocked(loadOffice).mockResolvedValue(OFFICE);
  vi.mocked(loadContractor).mockResolvedValue(CONTRACTOR);
  vi.mocked(loadProject).mockResolvedValue(PROJECT);
  vi.mocked(loadOfficeSearch).mockResolvedValue([]);
  vi.mocked(loadContractorIndex).mockResolvedValue({
    stop: [],
    shards: [],
    contractors: 0,
  });
  vi.mocked(loadContractorShard).mockResolvedValue([]);
  vi.mocked(loadCleaning).mockResolvedValue({
    read: 10,
    kept: 9,
    withheld: 1,
    rules: [],
  });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

interface Page {
  hash: string;
  heading: string;
}

interface Figure {
  label: string;
  value: string;
  note: string | null;
  /** The name of the button of the figure, or `null` for a figure with no button. */
  button: string | null;
}

function figureOf(
  label: string,
  value: string,
  note: string | null = null,
  button: string | null = null,
): Figure {
  return { label, value, note, button };
}

/** The figure of the patterns of an office or a contractor whose record carries patterns. */
function patternsWithButton(value: string): Figure {
  return figureOf(PATTERNS, value, "in every year", "See patterns");
}

async function openPage({ hash, heading }: Page) {
  window.history.replaceState(null, "", hash);
  render(<App />);
  await screen.findByRole("heading", { level: 1, name: heading });
}

function figureItems(): Array<HTMLElement> {
  const list = screen.getByRole("list", { name: "Key figures" });
  return within(list).getAllByRole("listitem");
}

function squash(text: string): string {
  return text.replace(/\s+/g, "");
}

/** Asserts that the item holds its label, its value, its note and its button, and no other text. */
function expectFigure(item: Element | undefined, figure: Figure) {
  if (!(item instanceof HTMLElement)) {
    throw new Error(`no item of ${figure.label}`);
  }
  const parts = [figure.label, figure.value];
  if (figure.note != null) parts.push(figure.note);
  if (figure.button != null) {
    expect(
      within(item).getByRole("button", { name: figure.button }),
    ).toBeTruthy();
    parts.push(figure.button);
  }
  let rest = squash(item.textContent ?? "");
  // The longest part goes first, so a short value is not taken out of a note.
  const longestFirst = parts.map(squash).sort((a, b) => b.length - a.length);
  for (const part of longestFirst) {
    expect(rest).toContain(part);
    rest = rest.replace(part, "");
  }
  expect(rest).toBe("");
}

function expectFigures(figures: Array<Figure>) {
  const items = figureItems();
  expect(items).toHaveLength(figures.length);
  figures.forEach((figure, index) => {
    expectFigure(items[index], figure);
  });
}

function isAfter(earlier: Element, later: Element): boolean {
  const position = earlier.compareDocumentPosition(later);
  return (position & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
}

describe("the place of the key figures", () => {
  it.each([
    { page: "an office", ...OFFICE_PAGE },
    { page: "a contractor", ...CONTRACTOR_PAGE },
    { page: "a project", ...PROJECT_PAGE },
    {
      page: "a department",
      hash: "#/department/07/2024",
      heading: "Where does its budget of 2024 go?",
    },
    {
      page: "the start screen",
      hash: "#/",
      heading: "Where does the national budget of 2024 go?",
    },
    {
      page: "the budget of a year",
      hash: "#/budget/2024",
      heading: "Where does the national budget of 2024 go?",
    },
  ])(
    "is between the title and the answer on the page of $page",
    async ({ hash, heading }) => {
      await openPage({ hash, heading });

      const title = screen.getByRole("heading", { level: 1 });
      const figures = screen.getByRole("list", { name: "Key figures" });
      const answer = screen.getByTestId("answer");
      expect(isAfter(title, figures)).toBe(true);
      expect(isAfter(figures, answer)).toBe(true);
    },
  );
});

const PAID = "Paid out of its assigned money";
const AWARDS_POSTED = "Awards posted on PhilGEPS";
const NAMED = "Named contractors";
const PATTERNS = "Patterns to look at";

/** Opens the office page with these changes to its year 2024 and to its record. */
async function openOffice(
  year: Partial<OfficeYear>,
  record: Partial<OfficeRecord> = {},
) {
  vi.mocked(loadOffice).mockResolvedValue({
    ...OFFICE,
    ...record,
    years: [{ ...YEAR_2024, ...year }],
  });
  await openPage(OFFICE_PAGE);
}

describe("the key figures of an office", () => {
  it("are the paid share, the awards, the contractors and the patterns", async () => {
    await openOffice({});

    expectFigures([
      figureOf(PAID, "81%", "₱10.1 billion of ₱12.4 billion"),
      figureOf(AWARDS_POSTED, "₱1.2 trillion", "50,679 awards"),
      figureOf(NAMED, "6,198", "295 awards show no name"),
      patternsWithButton("4"),
    ]);
  });

  it("keeps the assigned amount of an office with a budget law, no audit and no awards", async () => {
    await openOffice({
      budgetLaw: 12_440_000_000,
      audit: null,
      awards: null,
    });

    expectFigures([
      figureOf(PAID, UNKNOWN, "assigned ₱12.4 billion"),
      figureOf(AWARDS_POSTED, NONE_FOUND),
      figureOf(NAMED, NONE_FOUND),
      patternsWithButton("4"),
    ]);
  });

  it.each<{
    when: string;
    year: Partial<OfficeYear>;
    value: string;
    note: string | null;
  }>([
    {
      when: "the audit and the budget law both state an assigned amount",
      year: { budgetLaw: 20_000_000_000 },
      value: "81%",
      note: "₱10.1 billion of ₱12.4 billion",
    },
    {
      when: "only the budget law states the assigned amount",
      year: {
        budgetLaw: 12_440_000_000,
        audit: audit(null, 10_076_400_000),
      },
      value: "81%",
      note: "₱10.1 billion of ₱12.4 billion",
    },
    {
      when: "nothing was paid out",
      year: { audit: audit(12_440_000_000, 0) },
      value: "0%",
      note: "₱0 of ₱12.4 billion",
    },
    {
      when: "only the assigned amount of the audit is known",
      year: { audit: audit(12_440_000_000, null) },
      value: UNKNOWN,
      note: "assigned ₱12.4 billion",
    },
    {
      when: "only the budget law is known",
      year: { budgetLaw: 12_440_000_000, audit: null },
      value: UNKNOWN,
      note: "assigned ₱12.4 billion",
    },
    {
      when: "only the paid amount is known",
      year: { audit: audit(null, 10_076_400_000) },
      value: UNKNOWN,
      note: "paid out ₱10.1 billion",
    },
    {
      when: "neither amount is known",
      year: { audit: null },
      value: UNKNOWN,
      note: null,
    },
    {
      when: "the assigned amount is 0",
      year: { audit: audit(0, 10_076_400_000) },
      value: UNKNOWN,
      note: null,
    },
  ])(
    "shows the paid share as '$value' when $when",
    async ({ year, value, note }) => {
      await openOffice(year);

      expectFigure(figureItems()[0], figureOf(PAID, value, note));
    },
  );

  it.each<{
    when: string;
    awards: AwardSummary | null;
    value: string;
    note: string | null;
  }>([
    {
      when: "no award has an amount",
      awards: { ...AWARDS, total: 0, count: 3 },
      value: UNKNOWN,
      note: "3 awards",
    },
    {
      when: "PhilGEPS holds no awards",
      awards: null,
      value: NONE_FOUND,
      note: null,
    },
    {
      when: "the count of awards is 0",
      awards: NO_AWARDS,
      value: NONE_FOUND,
      note: null,
    },
  ])(
    "shows the awards as '$value' when $when",
    async ({ awards, value, note }) => {
      await openOffice({ awards });

      expectFigure(figureItems()[1], figureOf(AWARDS_POSTED, value, note));
    },
  );

  it.each<{
    when: string;
    awards: AwardSummary | null;
    value: string;
    note: string | null;
  }>([
    {
      when: "one award shows no name",
      awards: { ...AWARDS, contractors: 310, unnamed: 1 },
      value: "310",
      note: "1 award shows no name",
    },
    {
      when: "every award shows a name",
      awards: { ...AWARDS, contractors: 310, unnamed: 0 },
      value: "310",
      note: null,
    },
    {
      when: "PhilGEPS holds no awards",
      awards: null,
      value: NONE_FOUND,
      note: null,
    },
    {
      when: "the count of awards is 0",
      awards: NO_AWARDS,
      value: NONE_FOUND,
      note: null,
    },
  ])(
    "shows the named contractors as '$value' when $when",
    async ({ awards, value, note }) => {
      await openOffice({ awards });

      expectFigure(figureItems()[2], figureOf(NAMED, value, note));
    },
  );

  it.each([
    {
      flagCount: 0,
      flags: [],
      figure: figureOf(PATTERNS, "0", "in every year"),
    },
    { flagCount: 1204, flags: [FLAG], figure: patternsWithButton("1,204") },
  ])("counts $figure.value patterns", async ({ flagCount, flags, figure }) => {
    await openOffice({}, { flagCount, flags });

    expectFigure(figureItems()[3], figure);
  });
});

/** Opens the office page of a year that has a budget law, no audit and these awards. */
async function openOfficeYear(year: number, awards: AwardSummary | null) {
  const entry: OfficeYear = {
    year,
    budgetLaw: 12_440_000_000,
    audit: null,
    awards,
  };
  vi.mocked(loadOffice).mockResolvedValue({ ...OFFICE, years: [entry] });
  await openPage({
    hash: `#/office/a-00-001/${year}`,
    heading: `Where did this office's money go in ${year}?`,
  });
}

describe("the office page of a year with no award", () => {
  it.each([
    { when: "there is no award summary", awards: null },
    { when: "the count of awards is 0", awards: NO_AWARDS },
  ])(
    "shows the awards of 2026 as unknown, because the data ends in 2025, when $when",
    async ({ awards }) => {
      await openOfficeYear(2026, awards);

      expectFigures([
        figureOf(PAID, UNKNOWN, "assigned ₱12.4 billion"),
        figureOf(AWARDS_POSTED, UNKNOWN, "the award data ends in 2025"),
        figureOf(NAMED, UNKNOWN),
        patternsWithButton("4"),
      ]);
    },
  );

  it("finds no award in 2025, the last year of the data", async () => {
    await openOfficeYear(2025, null);

    const items = figureItems();
    expectFigure(items[1], figureOf(AWARDS_POSTED, NONE_FOUND));
    expectFigure(items[2], figureOf(NAMED, NONE_FOUND));
    expect(screen.getByTestId("answer").textContent).toContain(
      "PhilGEPS holds no award from it for 2025.",
    );
  });
});

describe("a page of a record whose awards have no amount", () => {
  it("never shows the sum of an office's awards as ₱0", async () => {
    await openOffice({
      awards: {
        total: 0,
        count: 3,
        contractors: 1,
        unnamed: 0,
        unknownAmount: 3,
        top: [
          { id: "c-0000000001", name: "Luntian Builders", count: 3, total: 0 },
        ],
        largest: [],
      },
    });

    expect(document.body.textContent).not.toContain("₱0");
    expect(screen.getByTestId("answer").textContent).toContain(
      "with no known amount",
    );
  });

  it("never shows the sum of a contractor's awards as ₱0", async () => {
    vi.mocked(loadContractor).mockResolvedValue({
      ...CONTRACTOR,
      total: 0,
      unknownAmount: 242,
      years: [{ year: 2024, total: 0, count: 242 }],
      offices: CONTRACTOR.offices.map((office) => ({ ...office, total: 0 })),
    });
    await openPage(CONTRACTOR_PAGE);

    expect(document.body.textContent).not.toContain("₱0");
    expect(screen.getByTestId("answer").textContent).toContain(
      "with no known amount",
    );
  });
});

const RECEIVED = "Awards received";
const GAVE = "Offices that gave them";
const DPWH = "DPWH projects";

async function openContractor(record: Partial<ContractorRecord>) {
  vi.mocked(loadContractor).mockResolvedValue({ ...CONTRACTOR, ...record });
  await openPage(CONTRACTOR_PAGE);
}

describe("the key figures of a contractor", () => {
  it("are the awards, the offices, the DPWH projects and the patterns", async () => {
    await openContractor({});

    expectFigures([
      figureOf(RECEIVED, "₱100 million", "242 awards"),
      figureOf(GAVE, "5", "the largest gave 52% of the value"),
      figureOf(DPWH, "1,754", "₱1.2 billion in contract costs"),
      patternsWithButton("3"),
    ]);
  });

  it("shows the sum as unknown and no share of it when no award has an amount", async () => {
    await openContractor({ total: 0 });

    const items = figureItems();
    expectFigure(items[0], figureOf(RECEIVED, UNKNOWN, "242 awards"));
    expectFigure(items[1], figureOf(GAVE, "5"));
  });

  it("states no share of the largest office when the record lists no office", async () => {
    await openContractor({ offices: [], officeCount: 0 });

    expectFigure(figureItems()[1], figureOf(GAVE, "0"));
  });

  it.each<{
    when: string;
    projects: ContractorRecord["projects"];
    jointProjects?: ContractorRecord["jointProjects"];
    value: string;
    note: string | null;
  }>([
    {
      when: "DPWH lists none",
      projects: null,
      jointProjects: null,
      value: "None listed",
      note: null,
    },
    {
      when: "DPWH lists projects with partners only",
      projects: null,
      jointProjects: {
        count: 91,
        total: 4_000_000_000,
        ongoing: 7,
        largest: [],
        link: { method: "Same name after normalizing", score: 1 },
      },
      value: "91",
      note: "with partners only",
    },
    {
      when: "DPWH lists projects of its own and with partners",
      projects: {
        count: 645,
        total: 28_900_000_000,
        ongoing: 12,
        largest: [],
        link: { method: "Same name after normalizing", score: 1 },
      },
      jointProjects: {
        count: 391,
        total: 4_000_000_000,
        ongoing: 7,
        largest: [],
        link: { method: "Same name after normalizing", score: 1 },
      },
      value: "645",
      note: "₱28.9 billion in contract costs",
    },
    {
      when: "no project has a contract cost",
      projects: {
        count: 3,
        total: 0,
        ongoing: 0,
        largest: [],
        link: { method: "Same name after normalizing", score: 1 },
      },
      value: "3",
      note: "contract costs unknown",
    },
  ])(
    "shows the DPWH projects as '$value' when $when",
    async ({ projects, jointProjects = null, value, note }) => {
      await openContractor({ projects, jointProjects });

      expectFigure(figureItems()[2], figureOf(DPWH, value, note));
    },
  );
});

const COST = "Contract cost";
const PROGRESS = "Progress";
const PAID_FOR = "Paid for it";
const NOT_STATED = "the DPWH data does not state it";

async function openProject(record: Partial<ProjectRecord>) {
  vi.mocked(loadProject).mockResolvedValue({ ...PROJECT, ...record });
  await openPage(PROJECT_PAGE);
}

describe("the key figures of a project", () => {
  it("are the cost, the progress, the payment and the patterns", async () => {
    await openProject({});

    expectFigures([
      figureOf(COST, "₱12.4 million"),
      figureOf(PROGRESS, "45%", "On-Going"),
      figureOf(PAID_FOR, UNKNOWN, NOT_STATED),
      figureOf(PATTERNS, "0"),
    ]);
  });

  it("shows a missing contract cost as unknown", async () => {
    await openProject({ budget: null });

    expectFigure(figureItems()[0], figureOf(COST, UNKNOWN));
  });

  it.each([
    { progress: null, status: "On-Going", value: UNKNOWN, note: "On-Going" },
    { progress: 45, status: null, value: "45%", note: "no status stated" },
    { progress: null, status: null, value: UNKNOWN, note: "no status stated" },
    { progress: 0, status: "On-Going", value: "0%", note: "On-Going" },
  ])(
    "shows the progress $progress with the status $status as '$value'",
    async ({ progress, status, value, note }) => {
      await openProject({ progress, status });

      expectFigure(figureItems()[1], figureOf(PROGRESS, value, note));
    },
  );

  it.each([
    { progress: 85, value: "1" },
    { progress: 100, value: "0" },
  ])(
    "counts $value patterns for a completed project at $progress%",
    async ({ progress, value }) => {
      await openProject({ status: "Completed", progress });

      expectFigure(figureItems()[3], figureOf(PATTERNS, value));
    },
  );
});

const BUDGET_LAW = "Budget law";

async function openDepartment(id: string, year: number) {
  await openPage({
    hash: `#/department/${id}/${year}`,
    heading: `Where does its budget of ${year} go?`,
  });
}

describe("the key figures of a department", () => {
  it.each([
    {
      what: "a department with an agency that gets nothing",
      id: "07",
      year: 2024,
      figures: [
        figureOf(BUDGET_LAW, "₱100 billion"),
        figureOf(PAID, "75%"),
        figureOf("Agencies", "3", "2 with a budget"),
      ],
    },
    {
      what: "a department with a large unaudited part",
      id: "08",
      year: 2024,
      figures: [
        figureOf(BUDGET_LAW, "₱100 billion"),
        figureOf(PAID, UNKNOWN),
        figureOf("Agencies", "2"),
      ],
    },
    {
      what: "a group of funds with no audit",
      id: "01-funds",
      year: 2024,
      figures: [
        figureOf(BUDGET_LAW, "₱300 billion"),
        figureOf(PAID, UNKNOWN),
        figureOf("Funds", "2"),
      ],
    },
    {
      what: "a group of funds with a fund that gets nothing",
      id: "04-funds",
      year: 2024,
      figures: [
        figureOf(BUDGET_LAW, "₱80 billion"),
        figureOf(PAID, "90%"),
        figureOf("Funds", "2", "1 with a budget"),
      ],
    },
    {
      what: "a year with no budget law",
      id: "09",
      year: 2022,
      figures: [
        figureOf(BUDGET_LAW, UNKNOWN),
        figureOf(PAID, "50%"),
        figureOf("Agencies", "1"),
      ],
    },
  ])(
    "are the budget, the paid share and the count for $what",
    async ({ id, year, figures }) => {
      await openDepartment(id, year);

      expectFigures(figures);
    },
  );

  it("states no count of agencies with a budget when none has one", async () => {
    await openDepartment("10", 2024);

    expectFigure(figureItems()[2], figureOf("Agencies", "2"));
  });
});
