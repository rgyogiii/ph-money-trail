import { UNKNOWN_REASONS } from "@ph-money-trail/pipeline/model/evidence";
import {
  type BuildMeta,
  type OverviewFile,
  type SourceSnapshot,
} from "@ph-money-trail/pipeline/model/files";
import {
  type ContractorOffice,
  type ContractorProjects,
  type ContractorRecord,
  type FlagRecord,
  type ProjectRecord,
} from "@ph-money-trail/pipeline/model/records";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "../App";
import {
  loadCleaning,
  loadContractor,
  loadContractorIndex,
  loadContractorShard,
  loadCoverage,
  loadMeta,
  loadOffice,
  loadOfficeSearch,
  loadOverview,
  loadProject,
} from "../data/load";
import { type CaseFile } from "../lib/cases";

vi.mock("../data/load");

const PAGE = "#/contractor/c-0000000001";
const NAME = "Luntian Builders";
const CASES_KEY = "ph-money-trail.cases.v1";
const CURRENT_KEY = "ph-money-trail.current-case.v1";
const YEARS_LIST = "Its awards by year";
const OFFICES_LIST = "Offices that gave it the most";
const AWARDS_FACT =
  "Luntian Builders received 42 awards worth ₱88.5 million from 29 offices, from 2019 to 2024.";
const YEAR_FACT =
  "Luntian Builders received 40 awards worth ₱80 million in 2024.";
const OFFICE_FACT =
  "Luntian Builders received 38 awards worth ₱70 million from Example Town Water Office, from 2019 to 2024.";
const PART_IDS = ["awards", "projects", "owners"];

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
    flags: 1,
  },
  buckets: {
    offices: 1,
    contractors: 1,
    awards: 1,
    projects: 1,
    projectLists: 1,
  },
  example: null,
  projectOffice: { id: "a-00-001", name: "Department of Example Affairs" },
};

const PROJECT: ProjectRecord = {
  id: "24XX0001",
  description: "Construction of Example Road",
  category: null,
  status: "Completed",
  budget: 12_400_000,
  progress: 85,
  contractorName: NAME,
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

const WATER: ContractorOffice = {
  id: "o-0000000002",
  name: "Example Town Water Office",
  total: 70_000_000,
  count: 38,
  firstYear: 2019,
  lastYear: 2024,
};

const ENGINEERING: ContractorOffice = {
  id: "o-0000000003",
  name: "Example City Engineering Office",
  total: 8_500_000,
  count: 2,
  firstYear: 2024,
  lastYear: 2024,
};

/** `count` offices in the order of the record: the water office, the engineering office, then small ones. */
function officesOf(count: number): Array<ContractorOffice> {
  const offices = [WATER, ENGINEERING];
  for (let i = offices.length + 1; i <= count; i++) {
    offices.push({
      id: `o-00000001${String(i).padStart(2, "0")}`,
      name: `Sample Office ${String(i).padStart(2, "0")}`,
      total: 100_000,
      count: 1,
      firstYear: 2024,
      lastYear: 2024,
    });
  }
  return offices.slice(0, count);
}

function flag(id: string, office: ContractorOffice): FlagRecord {
  return {
    id,
    rule: "contractor-share",
    officeId: office.id,
    officeName: office.name,
    contractorId: "c-0000000001",
    contractorName: NAME,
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
}

/** A contractor with several years, many offices, DPWH projects and patterns. */
const FULL: ContractorRecord = {
  id: "c-0000000001",
  name: NAME,
  spellings: [{ name: NAME, count: 42 }],
  total: 88_500_000,
  count: 42,
  unknownAmount: 0,
  years: [
    { year: 2024, total: 80_000_000, count: 40 },
    { year: 2019, total: 8_500_000, count: 2 },
  ],
  offices: officesOf(12),
  officeCount: 29,
  largest: [
    {
      officeId: WATER.id,
      officeName: WATER.name,
      award: [
        "REF-0001",
        "Supply of sample pipes",
        "c-0000000001",
        NAME,
        5_000_000,
        null,
        "2024-03-01",
        null,
        null,
        null,
      ],
    },
  ],
  possible: [],
  partners: [],
  jointProjects: null,
  projects: {
    count: 805,
    total: 12_000_000_000,
    ongoing: 253,
    largest: [PROJECT],
    link: { method: "Same name after normalizing", score: 1 },
  },
  flags: [
    flag("flag-1", WATER),
    flag("flag-2", WATER),
    flag("flag-3", ENGINEERING),
  ],
  flagCount: 8,
};

/** A contractor with one year, one office, no project, no pattern and no listed award. */
const SMALL: ContractorRecord = {
  ...FULL,
  total: 8_500_000,
  count: 2,
  years: [{ year: 2024, total: 8_500_000, count: 2 }],
  offices: [ENGINEERING],
  officeCount: 1,
  largest: [],
  projects: null,
  flags: [],
  flagCount: 0,
};

/** A contractor with no amount in any record. */
const AMOUNTLESS: ContractorRecord = {
  ...FULL,
  total: 0,
  count: 3,
  unknownAmount: 3,
  years: [
    { year: 2013, total: 0, count: 2 },
    { year: 2012, total: 0, count: 1 },
  ],
  offices: [{ ...WATER, total: 0, count: 3 }],
  officeCount: 1,
  largest: [],
  projects: {
    count: 805,
    total: 0,
    ongoing: 253,
    largest: [],
    link: { method: "Same name after normalizing", score: 1 },
  },
  flags: [],
  flagCount: 0,
};

/** A budget for the start page. Its names differ from the office records, so no query matches both. */
const OVERVIEW: OverviewFile = {
  groups: [{ id: "99", name: "Department of Overview Affairs", isFund: false }],
  agencies: [
    {
      id: "a-99-001",
      name: "Department of Overview Affairs",
      groupId: "99",
      years: [[2024, 1_000_000_000, 900_000_000, 450_000_000, 0, 0]],
    },
  ],
  awards: [[2024, 100_000_000, 5]],
  topShares: [],
};

beforeEach(() => {
  vi.clearAllMocks();
  window.localStorage.clear();
  window.history.replaceState(null, "", "/");

  vi.mocked(loadMeta).mockResolvedValue(META);
  vi.mocked(loadOverview).mockResolvedValue(OVERVIEW);
  vi.mocked(loadContractor).mockResolvedValue(FULL);
  vi.mocked(loadOffice).mockResolvedValue(null);
  vi.mocked(loadProject).mockResolvedValue(null);
  vi.mocked(loadOfficeSearch).mockResolvedValue([]);
  vi.mocked(loadContractorIndex).mockResolvedValue({
    stop: [],
    shards: [],
    contractors: 0,
  });
  vi.mocked(loadContractorShard).mockResolvedValue([]);
  vi.mocked(loadCoverage).mockResolvedValue([]);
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

/** Tells whether `later` stands after `earlier` in the document. */
function isAfter(earlier: Element, later: Element): boolean {
  const position = earlier.compareDocumentPosition(later);
  return (position & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
}

function renderAt(hash: string) {
  window.location.hash = hash;
  return render(<App />);
}

/** Opens an address on the rendered app. jsdom fires `hashchange` late, so the helper fires it at once. */
function go(hash: string) {
  act(() => {
    window.location.hash = hash;
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  });
}

/** Renders the page of a contractor record and waits for its map. */
async function openPage(record: ContractorRecord = FULL) {
  vi.mocked(loadContractor).mockResolvedValue(record);
  renderAt(PAGE);
  await screen.findByTestId("part-awards");
}

function panel(): HTMLElement {
  return screen.getByRole("complementary", { name: "Details" });
}

function panelText(): string {
  return panel().textContent ?? "";
}

function panelHeading(name: string): HTMLElement {
  return within(panel()).getByRole("heading", { level: 2, name });
}

function mapPart(id: string): HTMLElement {
  return screen.getByTestId(`part-${id}`);
}

function yearButton(name: string): HTMLElement {
  const list = screen.getByRole("list", { name: YEARS_LIST });
  return within(list).getByRole("button", { name });
}

function officeButtons(): Array<HTMLElement> {
  const list = screen.getByRole("list", { name: OFFICES_LIST });
  return within(list).getAllByRole("button");
}

function officeButton(name: string): HTMLElement {
  const button = officeButtons().find((item) =>
    item.textContent?.includes(name),
  );
  if (button == null) throw new Error(`no button of ${name}`);
  return button;
}

/** One button of each kind that the map has. */
const PICKS = [
  { label: "part", button: () => mapPart("projects") },
  { label: "year", button: () => yearButton("2024: ₱80 million, 40 awards") },
  { label: "office", button: () => officeButton("Example Town Water Office") },
];

function pressed(): Array<Element> {
  return [...document.querySelectorAll('button[aria-pressed="true"]')];
}

function pin() {
  fireEvent.click(within(panel()).getByRole("button", { name: "Pin to case" }));
}

function pinButtons(): Array<HTMLElement> {
  return screen.queryAllByRole("button", { name: "Pin to case" });
}

function storedCases(): Array<CaseFile> {
  const text = window.localStorage.getItem(CASES_KEY);
  return JSON.parse(text ?? "[]") as Array<CaseFile>;
}

/** The one stored case file. */
function onlyCase(): CaseFile {
  const files = storedCases();
  expect(files).toHaveLength(1);
  const [file] = files;
  if (file == null) throw new Error("no case file");
  return file;
}

function factsOf(file: CaseFile): Array<string> {
  return file.facts.map((fact) => fact.text);
}

describe("the header of the contractor page", () => {
  it("opens the search of the typed name", async () => {
    await openPage();
    const box = screen.getByRole("searchbox", {
      name: "Name of an office or a contractor",
    });
    expect(box.closest("header")).not.toBeNull();
    expect(box.closest("main")).toBeNull();

    fireEvent.change(box, { target: { value: "luntian" } });
    // jsdom does not submit a form on a key press, so the test sends the submit that Enter causes.
    fireEvent.submit(box.closest("form") ?? box);

    expect(window.location.hash).toBe("#/search/luntian");
  });
});

describe("the map of a contractor", () => {
  it("has the three parts as buttons in their order", async () => {
    await openPage();

    const parts = [...document.querySelectorAll('[data-testid^="part-"]')];
    expect(parts.map((item) => item.getAttribute("data-testid"))).toEqual([
      "part-awards",
      "part-projects",
      "part-owners",
    ]);
    expect(parts.map((item) => item.tagName)).toEqual([
      "BUTTON",
      "BUTTON",
      "BUTTON",
    ]);
  });

  it.each([
    {
      label: "the full record",
      record: FULL,
      id: "awards",
      title: "Received",
      amount: "₱88.5 million",
    },
    {
      label: "the full record",
      record: FULL,
      id: "projects",
      title: "DPWH projects",
      amount: "₱12 billion",
    },
    {
      label: "the full record",
      record: FULL,
      id: "owners",
      title: "Owners",
      amount: "? Unknown",
    },
    {
      label: "a record with no project",
      record: SMALL,
      id: "projects",
      title: "DPWH projects",
      amount: "None listed",
    },
    {
      label: "a record with no amount",
      record: AMOUNTLESS,
      id: "awards",
      title: "Received",
      amount: "? Unknown",
    },
    {
      label: "a record with no amount",
      record: AMOUNTLESS,
      id: "projects",
      title: "DPWH projects",
      amount: "? Unknown",
    },
  ])(
    "shows $amount on the $id part of $label",
    async ({ record, id, title, amount }) => {
      await openPage(record);

      expect(mapPart(id).textContent).toContain(title);
      expect(mapPart(id).textContent).toContain(amount);
    },
  );

  it("selects the awards part at first", async () => {
    await openPage();

    expect(
      PART_IDS.map((id) => mapPart(id).getAttribute("aria-pressed")),
    ).toEqual(["true", "false", "false"]);
    expect(pressed()).toEqual([mapPart("awards")]);
  });

  it.each(PICKS)(
    "has only the picked $label button pressed",
    async ({ button }) => {
      await openPage();

      fireEvent.click(button());

      expect(pressed()).toEqual([button()]);
    },
  );

  it("lists the years oldest first with their sums", async () => {
    await openPage();

    const list = screen.getByRole("list", { name: YEARS_LIST });
    expect(within(list).getAllByRole("button")).toEqual([
      yearButton("2019: ₱8.5 million, 2 awards"),
      yearButton("2024: ₱80 million, 40 awards"),
    ]);
  });

  it("shows a year with a sum of 0 as unknown", async () => {
    await openPage(AMOUNTLESS);

    expect(yearButton("2012: ? Unknown, 1 award")).toBeTruthy();
  });

  it.each([
    { label: "one year", record: SMALL },
    { label: "no year", record: { ...SMALL, years: [] } },
  ])("has no list of years for a record with $label", async ({ record }) => {
    await openPage(record);

    expect(screen.queryByRole("list", { name: YEARS_LIST })).toBeNull();
  });

  it.each([
    { offices: 1, shown: 1 },
    { offices: 10, shown: 10 },
    { offices: 11, shown: 10 },
  ])(
    "lists $shown of $offices offices in the order of the record",
    async ({ offices, shown }) => {
      const record = {
        ...FULL,
        offices: officesOf(offices),
        officeCount: offices,
      };
      await openPage(record);

      const buttons = officeButtons();
      expect(buttons).toHaveLength(shown);
      for (const [index, office] of record.offices.slice(0, shown).entries()) {
        expect(buttons[index]?.textContent).toContain(office.name);
      }
    },
  );

  it("shows the name, sum and awards of an office", async () => {
    await openPage();
    const text = officeButton("Example Town Water Office").textContent;

    expect(text).toContain("₱70 million");
    expect(text).toContain("38 awards");
  });

  it("shows an office with a sum of 0 as unknown", async () => {
    await openPage(AMOUNTLESS);

    expect(officeButton("Example Town Water Office").textContent).toContain(
      "? Unknown",
    );
  });

  it("has no list of offices when the record lists none", async () => {
    await openPage({ ...SMALL, offices: [] });

    expect(screen.queryByRole("list", { name: OFFICES_LIST })).toBeNull();
    expect(
      screen.queryByRole("link", { name: "See these offices as a graph" }),
    ).toBeNull();
  });

  it("no longer has the old chart and the old section of unknowns", async () => {
    await openPage();

    expect(
      screen.queryByRole("img", { name: /^Value of awards by year/ }),
    ).toBeNull();
    expect(screen.queryByText("What the records do not say")).toBeNull();
  });

  it("keeps one Open a case button", async () => {
    await openPage();

    expect(screen.getAllByRole("button", { name: "Open a case" })).toHaveLength(
      1,
    );
  });
});

describe("the details panel of a contractor", () => {
  it("shows the awards part with its source open", async () => {
    await openPage();

    expect(panelHeading("Received")).toBeTruthy();
    const inside = within(panel());
    expect(inside.getByText("How much did it receive in awards?")).toBeTruthy();
    expect(panelText()).toContain("₱88.5 million");
    expect(panelText()).toContain("Exact figure: ₱88,500,000.00");
    expect(panelText()).toContain(
      "42 awards from 29 offices, from 2019 to 2024.",
    );
    const details = inside
      .getByText("Source", { selector: "summary" })
      .closest("details");
    expect(details?.open).toBe(true);
    expect(inside.getByText("Retrieved on December 1, 2026.")).toBeTruthy();
    const link = inside.getByRole("link", { name: "Open the source" });
    expect(link.getAttribute("href")?.startsWith("https://")).toBe(true);
    const graph = inside.getByRole("link", {
      name: "See these offices as a graph",
    });
    expect(graph.getAttribute("href")).toContain(
      "#/graph/contractor/c-0000000001",
    );
  });

  it("shows the DPWH projects with the method of the link", async () => {
    await openPage();
    fireEvent.click(mapPart("projects"));

    expect(panelHeading("DPWH projects")).toBeTruthy();
    expect(
      within(panel()).getByText(
        "Which projects does DPWH list under its name?",
      ),
    ).toBeTruthy();
    expect(panelText()).toContain("Exact figure: ₱12,000,000,000.00");
    expect(panelText()).toContain(
      "Link: Same name after normalizing. Score 1.00 of 1.",
    );
    expect(panelText()).toContain(
      "805 projects under a name that matches it. DPWH marks 253 of them as on-going.",
    );
    expect(
      within(panel()).getByText("Source", { selector: "summary" }),
    ).toBeTruthy();
  });

  it("shows only the note, with no pin, when DPWH lists no project", async () => {
    await openPage(SMALL);
    fireEvent.click(mapPart("projects"));

    expect(panelHeading("DPWH projects")).toBeTruthy();
    expect(panelText()).toContain(
      "The DPWH project data lists no project under this name.",
    );
    expect(pinButtons()).toHaveLength(0);
  });

  it.each([
    {
      id: "owners",
      title: "Owners",
      label: "Unknown: the owners of this company",
      reason: UNKNOWN_REASONS.owners.reason,
    },
    {
      id: "awards",
      title: "Received",
      label: "Unknown: the value of its awards",
      reason: UNKNOWN_REASONS.awardAmount.reason,
    },
    {
      id: "projects",
      title: "DPWH projects",
      label: "Unknown: the contract costs of its DPWH projects",
      reason: "DPWH lists no contract cost for these projects.",
    },
  ])(
    "shows one unknown note for the $id part with no amount",
    async ({ id, title, label, reason }) => {
      await openPage(AMOUNTLESS);
      fireEvent.click(mapPart(id));

      expect(panelHeading(title)).toBeTruthy();
      const notes = within(panel()).getAllByTestId("unknown");
      expect(notes).toHaveLength(1);
      expect(notes[0]?.textContent).toContain(label);
      expect(notes[0]?.textContent).toContain(reason);
      expect(panelText()).not.toContain("₱0");
    },
  );

  it("shows a picked year with its share and no question", async () => {
    await openPage();
    fireEvent.click(yearButton("2024: ₱80 million, 40 awards"));

    expect(panelHeading("2024")).toBeTruthy();
    expect(within(panel()).getByText("Year")).toBeTruthy();
    expect(panelText()).toContain("Exact figure: ₱80,000,000.00");
    expect(panelText()).toContain(
      "40 awards. That is 90% of the value of all its awards.",
    );
  });

  it.each([
    {
      name: "Example Town Water Office",
      id: "o-0000000002",
      note: "38 awards, from 2019 to 2024. That is 79% of the value of all its awards.",
      patterns:
        "The Patterns tab shows 2 patterns with this office. A pattern is not a finding.",
    },
    {
      name: "Example City Engineering Office",
      id: "o-0000000003",
      note: "2 awards, in 2024.",
      patterns:
        "The Patterns tab shows 1 pattern with this office. A pattern is not a finding.",
    },
  ])(
    "shows $name with its page and its patterns, and stays on the page",
    async ({ name, id, note, patterns }) => {
      await openPage();
      fireEvent.click(officeButton(name));

      expect(panelHeading(name)).toBeTruthy();
      expect(panelText()).toContain(note);
      expect(panelText()).toContain(patterns);
      const link = within(panel()).getByRole("link", { name: "Open its page" });
      expect(link.getAttribute("href")).toBe(`#/office/${id}`);
      expect(window.location.hash).toBe(PAGE);
    },
  );

  it("says nothing about patterns for an office with none", async () => {
    await openPage();
    fireEvent.click(officeButton("Sample Office 03"));

    expect(panelHeading("Sample Office 03")).toBeTruthy();
    expect(panelText()).not.toContain("The Patterns tab shows");
  });

  it.each(PICKS)(
    "opens at its top after a click on the $label button",
    async ({ button }) => {
      await openPage();
      panel().scrollTop = 300;

      fireEvent.click(button());

      expect(panel().scrollTop).toBe(0);
    },
  );

  it.each(PICKS)(
    "gives the focus back to the picked $label button on close",
    async ({ button }) => {
      await openPage();
      fireEvent.click(button());

      fireEvent.click(
        within(panel()).getByRole("button", { name: "Close the details" }),
      );

      expect(document.activeElement).toBe(button());
    },
  );

  it.each(PICKS)(
    "gives the focus back to the picked $label button on Escape",
    async ({ button }) => {
      await openPage();
      fireEvent.click(button());

      fireEvent.keyDown(panel(), { key: "Escape" });

      expect(document.activeElement).toBe(button());
    },
  );
});

describe("pinning a part of a contractor", () => {
  it("starts a case titled with the contractor's name", async () => {
    await openPage();
    pin();

    const file = onlyCase();
    expect(file.title).toBe(NAME);
    expect(factsOf(file)).toEqual([AWARDS_FACT]);
    expect(file.questions).toEqual([]);
    expect(window.localStorage.getItem(CURRENT_KEY)).toBe(file.id);
    expect(window.location.hash).toBe(PAGE);
    expect(pinButtons()).toHaveLength(0);
    expect(panelText()).toContain(`Pinned to "${NAME}"`);
    const link = within(panel()).getByRole("link", { name: "Open the case" });
    expect(link.getAttribute("href")).toBe(`#/case/${file.id}`);
  });

  it("adds a year, an office and the owners to the same case", async () => {
    await openPage();

    fireEvent.click(yearButton("2024: ₱80 million, 40 awards"));
    pin();
    fireEvent.click(officeButton("Example Town Water Office"));
    pin();
    fireEvent.click(mapPart("owners"));
    pin();

    const file = onlyCase();
    expect(factsOf(file)).toEqual([YEAR_FACT, OFFICE_FACT]);
    expect(file.questions.map((item) => item.text)).toEqual([
      "Who owns Luntian Builders?",
    ]);
    expect(panelText()).toContain(`Pinned to "${NAME}"`);
  });

  it("adds to the current case", async () => {
    const current: CaseFile = {
      id: "case-a",
      title: "First sample case",
      created: "2026-12-01",
      updated: "2026-12-01",
      subject: {
        kind: "office",
        id: "o-0000000002",
        name: "Example Town Water Office",
        href: "#/office/o-0000000002",
      },
      facts: [],
      cautions: [],
      questions: [],
      additions: [],
      notes: "",
    };
    window.localStorage.setItem(CASES_KEY, JSON.stringify([current]));
    window.localStorage.setItem(CURRENT_KEY, current.id);
    await openPage();
    pin();

    const file = onlyCase();
    expect(file.title).toBe("First sample case");
    expect(factsOf(file)).toEqual([AWARDS_FACT]);
    expect(panelText()).toContain('Pinned to "First sample case"');
  });

  it("adds a year to the case that Open a case made", async () => {
    await openPage();
    fireEvent.click(screen.getByRole("button", { name: "Open a case" }));
    go(window.location.hash);
    const before = onlyCase();
    go(PAGE);
    await screen.findByTestId("part-awards");
    fireEvent.click(yearButton("2024: ₱80 million, 40 awards"));
    pin();

    const file = onlyCase();
    expect(factsOf(file)).toEqual([...factsOf(before), YEAR_FACT]);
    expect(file.questions).toEqual(before.questions);
  });

  it("offers the pin again for another part", async () => {
    await openPage();
    pin();

    fireEvent.click(mapPart("projects"));

    expect(pinButtons()).toHaveLength(1);
    expect(panelText()).not.toContain("Pinned to");
  });
});

/** Renders the page of a record and returns its tabs. */
async function tabsOf(record: ContractorRecord): Promise<Array<HTMLElement>> {
  await openPage(record);
  const list = screen.getByRole("tablist", {
    name: "More about this contractor",
  });
  return within(list).getAllByRole("tab");
}

function selected(tabs: ReadonlyArray<HTMLElement>): Array<string | null> {
  return tabs.map((tab) => tab.getAttribute("aria-selected"));
}

function tabPanels(): NodeListOf<Element> {
  return document.querySelectorAll('[role="tabpanel"]');
}

describe("the tabs of a contractor", () => {
  const ALL = [
    "Awards (42)",
    "Projects (805)",
    "Patterns (8)",
    "Offices (29)",
    "About this record",
  ];

  it.each([
    { label: "the full record", record: FULL, names: ALL },
    {
      label: "the smallest record",
      record: SMALL,
      names: ["About this record"],
    },
    {
      label: "a record with 10 offices",
      record: { ...SMALL, offices: officesOf(10), officeCount: 10 },
      names: ["About this record"],
    },
    {
      label: "a record with 11 offices",
      record: { ...SMALL, offices: officesOf(11), officeCount: 11 },
      names: ["Offices (11)", "About this record"],
    },
  ])("has the tabs of $label in order", async ({ record, names }) => {
    const tabs = await tabsOf(record);

    expect(tabs.map((tab) => tab.textContent)).toEqual(names);
  });

  it("selects the first tab and holds only its panel", async () => {
    const tabs = await tabsOf(FULL);

    expect(selected(tabs)).toEqual([
      "true",
      "false",
      "false",
      "false",
      "false",
    ]);
    expect(tabPanels()).toHaveLength(1);
  });

  it.each([
    { key: "ArrowRight", from: 0, to: 1 },
    { key: "ArrowRight", from: 4, to: 0 },
    { key: "ArrowLeft", from: 0, to: 4 },
    { key: "Home", from: 2, to: 0 },
    { key: "End", from: 0, to: 4 },
  ])("moves with $key from tab $from to tab $to", async ({ key, from, to }) => {
    const tabs = await tabsOf(FULL);
    const start = tabs[from];
    const target = tabs[to];
    if (start == null || target == null) throw new Error("no tab");
    fireEvent.click(start);
    act(() => start.focus());

    fireEvent.keyDown(start, { key });

    expect(target.getAttribute("aria-selected")).toBe("true");
    expect(selected(tabs).filter((value) => value === "true")).toHaveLength(1);
    expect(document.activeElement).toBe(target);
    expect(tabPanels()).toHaveLength(1);
  });

  it.each([
    { name: "Awards (42)", text: "Supply of sample pipes" },
    { name: "Projects (805)", text: "Construction of Example Road" },
    { name: "Patterns (8)", text: "This pattern does not show wrongdoing." },
    { name: "Offices (29)", text: "Sample Office 12" },
    {
      name: "About this record",
      text: "that the build grouped under this contractor",
    },
  ])("shows the section of the $name tab", async ({ name, text }) => {
    await tabsOf(FULL);
    fireEvent.click(screen.getByRole("tab", { name }));

    expect(tabPanels()).toHaveLength(1);
    expect(screen.getByRole("tabpanel").textContent).toContain(text);
  });
});

describe("the sentence about the largest year", () => {
  it.each([
    {
      year: 2024,
      years: [
        { year: 2024, total: 80_000_000, count: 40 },
        { year: 2019, total: 8_500_000, count: 2 },
      ],
    },
    {
      year: 2019,
      years: [
        { year: 2024, total: 8_500_000, count: 2 },
        { year: 2019, total: 80_000_000, count: 40 },
      ],
    },
  ])("names $year and its sum", async ({ year, years }) => {
    await openPage({ ...FULL, years });

    expect(
      screen.getByText(`The largest sum is ₱80 million, in ${year}.`),
    ).toBeTruthy();
  });

  it("is absent when every year has a sum of 0", async () => {
    await openPage(AMOUNTLESS);

    expect(screen.getByRole("list", { name: YEARS_LIST })).toBeTruthy();
    expect(screen.queryByText(/The largest sum is/)).toBeNull();
  });
});

describe("the share of the offices on the map", () => {
  /** Ten offices with 90 of 100 million pesos, then two that the map does not list. */
  const twelve = officesOf(12).map((office, index) => ({
    ...office,
    total: index < 10 ? 9_000_000 : 5_000_000,
  }));

  it.each([
    {
      label: "the ten listed offices of 12",
      record: { ...FULL, total: 100_000_000, offices: twelve },
      line: "Together they hold 90% of the value of all its awards.",
    },
    {
      label: "one office",
      record: { ...SMALL, total: WATER.total, offices: [WATER] },
      line: "It holds 100% of the value of all its awards.",
    },
  ])("states the share of $label", async ({ record, line }) => {
    await openPage(record);

    expect(screen.getByText(line)).toBeTruthy();
  });

  it("is not stated when the total is 0", async () => {
    await openPage(AMOUNTLESS);

    expect(screen.getByRole("list", { name: OFFICES_LIST })).toBeTruthy();
    expect(screen.queryByText(/^(It holds|Together they hold) /)).toBeNull();
  });
});

describe("the tab of all offices", () => {
  it("shows an office with a sum of 0 as unknown", async () => {
    const offices = officesOf(11).map((office, index) =>
      index === 10 ? { ...office, total: 0 } : office,
    );
    await openPage({ ...FULL, offices, officeCount: 11 });
    fireEvent.click(screen.getByRole("tab", { name: "Offices (11)" }));

    const row = within(screen.getByRole("tabpanel"))
      .getByRole("link", { name: "Sample Office 11" })
      .closest("li");
    expect(row?.textContent).toContain("? Unknown");
    expect(row?.textContent).not.toContain("₱0");
  });
});

describe("the warning about the two amounts", () => {
  const WARNING = /Do not add the two amounts\./;

  it("stands on the map of a record with projects", async () => {
    await openPage(FULL);

    expect(screen.getByText(WARNING)).toBeTruthy();
  });

  it("is absent for a record with no project", async () => {
    await openPage(SMALL);

    expect(screen.queryByText(WARNING)).toBeNull();
  });
});

describe("Open a case on the contractor page", () => {
  it("opens a case with the awards fact and the projects fact", async () => {
    await openPage();
    fireEvent.click(screen.getByRole("button", { name: "Open a case" }));

    expect(factsOf(onlyCase())).toEqual([
      AWARDS_FACT,
      "DPWH lists 805 projects with contract costs of ₱12 billion under a name that matches Luntian Builders.",
    ]);
  });
});

describe("the DPWH projects with partners", () => {
  const PARTNERS_TEXT =
    "DPWH lists these projects under this name together with other names. Each contract cost is for the whole project, so these costs are not in the sum above.";
  const OWN_TITLE = /^DPWH projects under a matching name/;
  const PARTNERS_TITLE = /^DPWH projects with partners/;

  function projectsOf(count: number, word: string): Array<ProjectRecord> {
    return Array.from({ length: count }, (_, index) => ({
      ...PROJECT,
      id: `${word}-${index}`,
      description: `${word} project ${index}`,
    }));
  }

  function cutNote(shown: number): string {
    return `The list shows the ${shown} projects with the largest contract costs.`;
  }

  function group(
    count: number,
    largest: Array<ProjectRecord>,
  ): ContractorProjects {
    return {
      count,
      total: 1_000_000_000,
      ongoing: 0,
      largest,
      link: { method: "Same name after normalizing", score: 1 },
    };
  }

  function sectionOf(name: RegExp): HTMLElement {
    const section = screen
      .getByRole("heading", { level: 2, name })
      .closest("section");
    if (section == null) throw new Error("the heading is in no section");
    return section;
  }

  async function openProjects(record: ContractorRecord) {
    await openPage(record);
    fireEvent.click(screen.getByRole("tab", { name: /^Projects/ }));
  }

  it.each([
    {
      label: "both kinds",
      record: { ...FULL, jointProjects: group(391, []) },
      tab: "Projects (1,196)",
    },
    {
      label: "only projects with partners",
      record: { ...SMALL, jointProjects: group(91, []) },
      tab: "Projects (91)",
    },
  ])("counts $label on the tab", async ({ record, tab }) => {
    await openPage(record);

    expect(screen.getByRole("tab", { name: tab })).toBeTruthy();
  });

  it("stands as a second section under the list of its own projects", async () => {
    await openProjects({
      ...FULL,
      jointProjects: group(91, projectsOf(2, "Joint")),
    });

    const own = screen.getByRole("heading", { level: 2, name: OWN_TITLE });
    const joint = screen.getByRole("heading", {
      level: 2,
      name: "DPWH projects with partners (91 projects)",
    });
    expect(isAfter(own, joint)).toBe(true);
    const section = sectionOf(PARTNERS_TITLE);
    expect(within(section).getByText(PARTNERS_TEXT)).toBeTruthy();
    const link = within(section).getByRole("link", { name: "Joint project 1" });
    expect(link.getAttribute("href")).toBe("#/project/Joint-1");
    expect(link.closest("li")?.textContent).toContain("₱12.4 million");
  });

  it("is the only section for a contractor with no project of its own", async () => {
    await openProjects({
      ...SMALL,
      jointProjects: group(1, projectsOf(1, "Joint")),
    });

    expect(
      screen.getByRole("heading", {
        level: 2,
        name: "DPWH projects with partners (1 project)",
      }),
    ).toBeTruthy();
    expect(screen.queryByRole("heading", { name: OWN_TITLE })).toBeNull();
  });

  it("has no section for a contractor with no project with partners", async () => {
    await openProjects(FULL);

    expect(screen.queryByRole("heading", { name: PARTNERS_TITLE })).toBeNull();
  });

  it.each([
    { count: 21, listed: 20, note: cutNote(20) },
    { count: 20, listed: 20, note: null },
  ])(
    "says that it is cut when it lists $listed of $count",
    async ({ count, listed, note }) => {
      await openProjects({
        ...SMALL,
        jointProjects: group(count, projectsOf(listed, "Joint")),
      });

      const found = within(sectionOf(PARTNERS_TITLE)).queryByText(
        /^The list shows the/,
      );
      expect(found?.textContent ?? null).toBe(note);
    },
  );

  it.each([
    {
      label: "with partners only",
      record: { ...SMALL, jointProjects: group(91, []) },
      texts: ["With partners only", "91 projects"],
    },
    {
      label: "of both kinds",
      record: {
        ...FULL,
        projects: group(645, []),
        jointProjects: group(391, []),
      },
      texts: ["₱1 billion", "645 projects, 391 more with partners"],
    },
  ])("is told on the map $label", async ({ record, texts }) => {
    await openPage(record);

    for (const text of texts) {
      expect(mapPart("projects").textContent).toContain(text);
    }
  });
});

describe("the list of a contractor's own DPWH projects", () => {
  it.each([
    {
      count: 805,
      ongoing: 253,
      sentence: "DPWH marks 253 of them as on-going.",
    },
    { count: 2, ongoing: 0, sentence: "DPWH marks none of them as on-going." },
    { count: 1, ongoing: 1, sentence: "DPWH marks it as on-going." },
    { count: 1, ongoing: 0, sentence: "DPWH does not mark it as on-going." },
  ])(
    "says above the list how many of $count projects are on-going when $ongoing are",
    async ({ count, ongoing, sentence }) => {
      await openPage({
        ...SMALL,
        projects: {
          count,
          total: 1_000_000_000,
          ongoing,
          largest: [PROJECT],
          link: { method: "Same name after normalizing", score: 1 },
        },
      });
      fireEvent.click(screen.getByRole("tab", { name: /^Projects/ }));

      expect(screen.getByRole("tabpanel").textContent).toContain(sentence);
    },
  );

  it.each([
    { count: 21, listed: 20, note: true },
    { count: 805, listed: 3, note: true },
    { count: 20, listed: 20, note: false },
  ])(
    "says that it is cut, or not, when it lists $listed of $count",
    async ({ count, listed, note }) => {
      const largest = Array.from({ length: listed }, (_, index) => ({
        ...PROJECT,
        id: `own-${index}`,
        description: `Own project ${index}`,
      }));
      await openPage({
        ...SMALL,
        projects: {
          count,
          total: 1_000_000_000,
          ongoing: 0,
          largest,
          link: { method: "Same name after normalizing", score: 1 },
        },
      });
      fireEvent.click(screen.getByRole("tab", { name: /^Projects/ }));

      const found = screen.queryByText(
        `The list shows the ${listed} projects with the largest contract costs.`,
      );
      if (note) {
        const last = screen.getByRole("link", {
          name: `Own project ${listed - 1}`,
        });
        expect(found).not.toBeNull();
        expect(isAfter(last, found ?? last)).toBe(true);
      } else {
        expect(screen.queryByText(/^The list shows the/)).toBeNull();
      }
    },
  );
});

describe("Show all patterns on the contractor page", () => {
  it("puts the focus on the first control of the first new pattern", async () => {
    await openPage({
      ...FULL,
      flags: ["flag-1", "flag-2", "flag-3", "flag-4", "flag-5"].map((id) =>
        flag(id, WATER),
      ),
      flagCount: 5,
    });
    fireEvent.click(screen.getByRole("tab", { name: /^Patterns/ }));
    const all = screen.getByRole("button", { name: "Show all 5 patterns" });
    act(() => all.focus());

    fireEvent.click(all);

    const cards = screen.getAllByTestId("pattern");
    expect(cards).toHaveLength(5);
    const first = cards[3]?.querySelector("a, button, summary");
    expect(first).toBeTruthy();
    expect(document.activeElement).toBe(first);
  });
});
