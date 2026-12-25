import {
  type BuildMeta,
  type OverviewFile,
  type SourceSnapshot,
} from "@ph-money-trail/pipeline/model/files";
import {
  type ContractorOffice,
  type ContractorRecord,
  type ContractorShare,
  type OfficeRecord,
  type OfficeYear,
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

const OFFICE_NAME = "Department of Example Affairs";
const NAME = "Luntian Builders";
const OFFICE_ID = "a-00-001";
const OFFICE_GRAPH = "#/graph/office/a-00-001/2024";
const CONTRACTOR_GRAPH = "#/graph/contractor/c-0000000001";
const CASES_KEY = "ph-money-trail.cases.v1";
const OFFICE_LIST = "Contractors with the largest sums";
const CONTRACTOR_LIST = "Offices that gave it the most";
const LINE_WORDS =
  "A thicker line is a larger sum. A line shows awards in the records and nothing else.";
const DASHED_WORDS = "A dashed line has no known amount.";
const OFFICE_ANSWER =
  "The graph shows the 2 contractors that received the largest sums from Department of Example Affairs in 2024.";
const CONTRACTOR_ANSWER =
  "The graph shows the 2 offices that gave Luntian Builders the largest sums.";
const WATER_FACT =
  "Luntian Builders received 38 awards worth ₱70 million from Example Town Water Office, from 2019 to 2024.";
const ENGINEERING_FACT =
  "Luntian Builders received 2 awards worth ₱8.5 million from Example City Engineering Office in 2024.";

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
    contractors: 2,
    projects: 1,
    flags: 0,
  },
  buckets: {
    offices: 1,
    contractors: 1,
    awards: 1,
    projects: 1,
    projectLists: 1,
  },
  example: { officeId: OFFICE_ID, year: 2024 },
  projectOffice: { id: OFFICE_ID, name: OFFICE_NAME },
};

const LUNTIAN: ContractorShare = {
  id: "c-0000000001",
  name: NAME,
  total: 70_000_000,
  count: 38,
};

const BUGHAW: ContractorShare = {
  id: "c-0000000003",
  name: "Bughaw Trading",
  total: 18_000_000,
  count: 3,
};

function shares(top: Array<ContractorShare>, total: number): OfficeYear {
  return {
    year: 2024,
    budgetLaw: null,
    audit: null,
    awards: {
      total,
      count: 50,
      contractors: top.length,
      unnamed: 0,
      unknownAmount: 0,
      top,
      largest: [],
    },
  };
}

/** A year with audit amounts and no award. */
const AUDIT_ONLY: OfficeYear = {
  year: 2025,
  budgetLaw: null,
  audit: {
    assigned: 12_440_000_000,
    released: 11_000_000_000,
    committed: 10_500_000_000,
    paid: 10_076_400_000,
    page: 12,
    printedName: OFFICE_NAME,
  },
  awards: null,
};

/** A year whose awards name no contractor. */
const UNNAMED_YEAR: OfficeYear = {
  year: 2023,
  budgetLaw: null,
  audit: null,
  awards: {
    total: 1_500_000,
    count: 3,
    contractors: 0,
    unnamed: 3,
    unknownAmount: 0,
    top: [],
    largest: [],
  },
};

const OFFICE: OfficeRecord = {
  id: OFFICE_ID,
  name: OFFICE_NAME,
  kind: "national-agency",
  kindLink: { method: "Sample method", score: 1 },
  agency: null,
  agencyLink: null,
  auditLink: null,
  members: [],
  memberCount: 1,
  place: null,
  hasProjects: false,
  projectYears: [],
  years: [AUDIT_ONLY, shares([LUNTIAN, BUGHAW], 100_000_000), UNNAMED_YEAR],
  undatedAwards: 0,
  flags: [],
  flagCount: 0,
};

/** The office with the contractors of one year, 2024. */
function officeWith(top: Array<ContractorShare>, total: number): OfficeRecord {
  return { ...OFFICE, years: [shares(top, total)] };
}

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

const HEALTH: ContractorOffice = {
  id: "o-0000000004",
  name: "Example Provincial Health and Sanitation District Office",
  total: 10_000_000,
  count: 1,
  firstYear: 2019,
  lastYear: 2021,
};

/** `count` offices of 1 million each. */
function smallOffices(count: number): Array<ContractorOffice> {
  const offices: Array<ContractorOffice> = [];
  for (let i = 1; i <= count; i++) {
    offices.push({
      id: `o-00000001${String(i).padStart(2, "0")}`,
      name: `Sample Office ${String(i).padStart(2, "0")}`,
      total: 1_000_000,
      count: 1,
      firstYear: 2024,
      lastYear: 2024,
    });
  }
  return offices;
}

const CONTRACTOR: ContractorRecord = {
  id: "c-0000000001",
  name: NAME,
  spellings: [{ name: NAME, count: 40 }],
  total: 88_500_000,
  count: 40,
  unknownAmount: 0,
  years: [
    { year: 2024, total: 80_000_000, count: 38 },
    { year: 2019, total: 8_500_000, count: 2 },
  ],
  offices: [WATER, ENGINEERING],
  officeCount: 2,
  largest: [],
  possible: [],
  partners: [],
  jointProjects: null,
  projects: null,
  flags: [],
  flagCount: 0,
};

const SECOND: ContractorRecord = {
  ...CONTRACTOR,
  id: BUGHAW.id,
  name: BUGHAW.name,
  spellings: [{ name: BUGHAW.name, count: 7 }],
  total: 12_000_000,
  count: 7,
  years: [
    { year: 2024, total: 10_000_000, count: 5 },
    { year: 2019, total: 2_000_000, count: 2 },
  ],
  offices: [HEALTH, { ...ENGINEERING, total: 2_000_000, count: 6 }],
};

/** The contractor with some offices. */
function contractorWith(
  offices: Array<ContractorOffice>,
  total: number,
): ContractorRecord {
  return { ...CONTRACTOR, offices, officeCount: offices.length, total };
}

function serveOffice(record: OfficeRecord) {
  vi.mocked(loadOffice).mockImplementation(async (id) =>
    id === record.id ? record : null,
  );
}

function serveContractors(...records: Array<ContractorRecord>) {
  vi.mocked(loadContractor).mockImplementation(
    async (id) => records.find((record) => record.id === id) ?? null,
  );
}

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
  serveOffice(OFFICE);
  serveContractors(CONTRACTOR, SECOND);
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

/**
 * Lets jsdom finish a navigation inside the test that started it. It follows a clicked link in a later task,
 * so a link left in the queue changes the address of the next test.
 */
async function navigationEnds() {
  // jsdom queues with `setImmediate`, and immediates run in order. The second turn is for `hashchange`.
  await act(async () => {
    await new Promise((resolve) => setImmediate(resolve));
    await new Promise((resolve) => setImmediate(resolve));
  });
}

/** Renders a graph address and waits for the list of its map. */
async function openGraph(hash: string, listName: string) {
  renderAt(hash);
  await screen.findByRole("list", { name: listName });
}

async function openOfficeGraph(record: OfficeRecord = OFFICE) {
  serveOffice(record);
  await openGraph(OFFICE_GRAPH, OFFICE_LIST);
}

async function openContractorGraph(record: ContractorRecord = CONTRACTOR) {
  serveContractors(record, SECOND);
  await openGraph(CONTRACTOR_GRAPH, CONTRACTOR_LIST);
}

function main(): HTMLElement {
  return screen.getByRole("main");
}

function mainText(): string {
  return main().textContent ?? "";
}

function answerText(): string | null {
  return screen.getByTestId("answer").textContent;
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

function panelLink(name: string): HTMLElement {
  return within(panel()).getByRole("link", { name });
}

function rowsOf(listName: string): Array<HTMLElement> {
  const list = screen.getByRole("list", { name: listName });
  return within(list).getAllByRole("listitem");
}

function buttonsOf(listName: string): Array<HTMLElement> {
  return rowsOf(listName).map((row) => within(row).getByRole("button"));
}

function rowButton(listName: string, name: string): HTMLElement {
  const button = buttonsOf(listName).find((item) =>
    item.textContent?.includes(name),
  );
  if (button == null) throw new Error(`no button of ${name}`);
  return button;
}

function pressedOf(listName: string): Array<string | null> {
  return buttonsOf(listName).map((item) => item.getAttribute("aria-pressed"));
}

function pin() {
  fireEvent.click(within(panel()).getByRole("button", { name: "Pin to case" }));
}

/** The one stored case file. */
function onlyCase(): CaseFile {
  const text = window.localStorage.getItem(CASES_KEY);
  const files = JSON.parse(text ?? "[]") as Array<CaseFile>;
  expect(files).toHaveLength(1);
  const [file] = files;
  if (file == null) throw new Error("no case file");
  return file;
}

const GRAPHS = [
  {
    kind: "office",
    open: () => openOfficeGraph(),
    list: OFFICE_LIST,
    name: OFFICE_NAME,
    answer: OFFICE_ANSWER,
  },
  {
    kind: "contractor",
    open: () => openContractorGraph(),
    list: CONTRACTOR_LIST,
    name: NAME,
    answer: CONTRACTOR_ANSWER,
  },
];

describe("the frame of a graph page", () => {
  it.each(GRAPHS)(
    "has the search box in the header of the $kind graph",
    async ({ open }) => {
      await open();

      const box = screen.getByRole("searchbox", {
        name: "Name of an office or a contractor",
      });
      expect(box.closest("header")).not.toBeNull();
      expect(box.closest("main")).toBeNull();
    },
  );

  it("suggests names and opens the search of the typed name", async () => {
    vi.mocked(loadContractorIndex).mockResolvedValue({
      stop: [],
      shards: ["l"],
      contractors: 1,
    });
    vi.mocked(loadContractorShard).mockResolvedValue([
      ["c-0000000001", "LUNTIAN BUILDERS", 88_500_000, 42],
    ]);
    await openOfficeGraph();
    const box = screen.getByRole("searchbox", {
      name: "Name of an office or a contractor",
    });

    fireEvent.change(box, { target: { value: "luntian" } });

    const list = await screen.findByRole("list", {
      name: "Suggested contractors",
    });
    expect(
      within(list).getByRole("link", { name: "LUNTIAN BUILDERS" }),
    ).toBeTruthy();

    // jsdom does not submit a form on a key press, so the test sends the submit that Enter causes.
    fireEvent.submit(box.closest("form") ?? box);
    const hash = window.location.hash;
    await navigationEnds();

    expect(hash).toBe("#/search/luntian");
  });
});

describe("the top of a graph page", () => {
  it.each(GRAPHS)(
    "answers in one sentence on the $kind graph",
    async ({ open, answer }) => {
      await open();

      expect(answerText()).toBe(answer);
    },
  );

  it.each([
    {
      kind: "office",
      hash: OFFICE_GRAPH,
      heading: "Which contractors is this office linked to?",
      back: "Back to the page of this office",
      href: "#/office/a-00-001/2024",
    },
    {
      kind: "contractor",
      hash: CONTRACTOR_GRAPH,
      heading: "Which offices is this contractor linked to?",
      back: "Back to the page of this contractor",
      href: "#/contractor/c-0000000001",
    },
  ])(
    "asks its question and leads back to the page of the $kind",
    async ({ hash, heading, back, href }) => {
      renderAt(hash);

      expect(
        await screen.findByRole("heading", { level: 1, name: heading }),
      ).toBeTruthy();
      const link = screen.getByRole("link", { name: back });
      expect(link.getAttribute("href")).toBe(href);
    },
  );
});

describe("the map of a graph", () => {
  it.each(GRAPHS)(
    "names its list and its heading on the $kind graph",
    async ({ open, list }) => {
      await open();

      expect(
        screen.getByRole("heading", { level: 2, name: list }),
      ).toBeTruthy();
      expect(screen.getByRole("list", { name: list })).toBeTruthy();
    },
  );

  it.each(GRAPHS)(
    "says what a line means and names the $kind in the centre",
    async ({ open, name }) => {
      await open();

      expect(mainText()).toContain(LINE_WORDS);
      const names = screen
        .getAllByText(name)
        .filter((item) => !panel().contains(item));
      expect(names).toHaveLength(2);
    },
  );

  it.each(GRAPHS)(
    "hides its lines from a screen reader on the $kind graph",
    async ({ open }) => {
      await open();

      const drawings = [...main().querySelectorAll("svg")];
      expect(drawings.length).toBeGreaterThan(0);
      for (const drawing of drawings) {
        expect(drawing.getAttribute("aria-hidden")).toBe("true");
      }
    },
  );

  it.each(GRAPHS)(
    "no longer has the second list on the $kind graph",
    async ({ open }) => {
      await open();

      expect(screen.queryByText("The same links as a list")).toBeNull();
    },
  );

  it("lists each office with its full name, sum and count, in order", async () => {
    await openContractorGraph(
      contractorWith([WATER, HEALTH, { ...ENGINEERING, total: 0 }], 88_500_000),
    );

    const rows = rowsOf(CONTRACTOR_LIST);
    expect(rows).toHaveLength(3);
    const texts = buttonsOf(CONTRACTOR_LIST).map((item) => item.textContent);
    expect(texts[0]).toContain(WATER.name);
    expect(texts[0]).toContain("₱70 million");
    expect(texts[0]).toContain("38 awards");
    expect(texts[1]).toContain(HEALTH.name);
    expect(texts[1]).toContain("₱10 million");
    expect(texts[1]).toContain("1 award");
    expect(texts[1]).not.toContain("1 awards");
    expect(texts[2]).toContain(ENGINEERING.name);
    expect(texts[2]).toContain("? Unknown");
    expect(mainText()).not.toContain("…");
    expect(mainText()).not.toContain("₱0");
  });

  it("lists each contractor of the year with its sum and count, in order", async () => {
    await openOfficeGraph();

    const texts = buttonsOf(OFFICE_LIST).map((item) => item.textContent);
    expect(texts).toHaveLength(2);
    expect(texts[0]).toContain(NAME);
    expect(texts[0]).toContain("₱70 million");
    expect(texts[0]).toContain("38 awards");
    expect(texts[1]).toContain("Bughaw Trading");
    expect(texts[1]).toContain("₱18 million");
    expect(texts[1]).toContain("3 awards");
  });

  it.each([
    { offices: 1, shown: 1 },
    { offices: 12, shown: 12 },
    { offices: 13, shown: 12 },
  ])("lists $shown of $offices offices", async ({ offices, shown }) => {
    const record = contractorWith(smallOffices(offices), 20_000_000);
    await openContractorGraph(record);

    const buttons = buttonsOf(CONTRACTOR_LIST);
    expect(buttons).toHaveLength(shown);
    for (const [index, office] of record.offices.slice(0, shown).entries()) {
      expect(buttons[index]?.textContent).toContain(office.name);
    }
  });

  it.each([
    {
      label: "a shown office has a sum of 0",
      offices: [WATER, { ...ENGINEERING, total: 0 }],
      dashed: true,
    },
    {
      label: "every office has a sum",
      offices: [WATER, ENGINEERING],
      dashed: false,
    },
    {
      label: "only an office past the list has a sum of 0",
      offices: [
        ...smallOffices(12),
        { ...ENGINEERING, total: 0, name: "Example Last Office" },
      ],
      dashed: false,
    },
  ])(
    "says what a dashed line means only when $label",
    async ({ offices, dashed }) => {
      await openContractorGraph(contractorWith(offices, 88_500_000));

      expect(mainText().includes(DASHED_WORDS)).toBe(dashed);
    },
  );

  it.each([
    {
      label: "two offices",
      offices: [WATER, ENGINEERING],
      total: 88_500_000,
      sentence: "Together they hold 89% of the value of all its awards.",
    },
    {
      label: "one office",
      offices: [WATER],
      total: 88_500_000,
      sentence: "It holds 79% of the value of all its awards.",
    },
    {
      label: "12 of 13 offices",
      offices: smallOffices(13),
      total: 20_000_000,
      sentence: "Together they hold 60% of the value of all its awards.",
    },
  ])(
    "states the share of $label of a contractor",
    async ({ offices, total, sentence }) => {
      await openContractorGraph(contractorWith(offices, total));

      expect(mainText()).toContain(sentence);
    },
  );

  it.each([
    {
      label: "two contractors",
      top: [LUNTIAN, BUGHAW],
      sentence: "Together they hold 88% of the value of the year's awards.",
    },
    {
      label: "one contractor",
      top: [LUNTIAN],
      sentence: "It holds 70% of the value of the year's awards.",
    },
  ])("states the share of $label of an office", async ({ top, sentence }) => {
    await openOfficeGraph(officeWith(top, 100_000_000));

    expect(mainText()).toContain(sentence);
  });

  it("states no share when the whole sum is 0", async () => {
    await openContractorGraph(contractorWith([{ ...WATER, total: 0 }], 0));

    expect(mainText()).not.toContain("It holds");
    expect(mainText()).not.toContain("of the value of");
  });
});

describe("the details panel of an office graph", () => {
  it("shows the first contractor at first", async () => {
    await openOfficeGraph();

    expect(pressedOf(OFFICE_LIST)).toEqual(["true", "false"]);
    expect(panelHeading(NAME)).toBeTruthy();
  });

  it("shows the clicked contractor with its source and both ways on", async () => {
    await openOfficeGraph();

    fireEvent.click(rowButton(OFFICE_LIST, "Bughaw Trading"));

    expect(pressedOf(OFFICE_LIST)).toEqual(["false", "true"]);
    expect(within(panel()).getByText("Contractor")).toBeTruthy();
    expect(panelHeading("Bughaw Trading")).toBeTruthy();
    expect(panelText()).toContain("₱18 million");
    expect(panelText()).toContain(
      "From this office in 2024, in 3 awards. That is 18% of the value of the year's awards.",
    );
    expect(
      within(panel()).getByText("Source", { selector: "summary" }),
    ).toBeTruthy();
    expect(panelLink("Open its page").getAttribute("href")).toBe(
      "#/contractor/c-0000000003",
    );
    expect(panelLink("See its offices as a graph").getAttribute("href")).toBe(
      "#/graph/contractor/c-0000000003",
    );
    expect(
      await within(panel()).findByText(
        "Bughaw Trading received 7 awards worth ₱12 million from 2 offices, from 2019 to 2024.",
      ),
    ).toBeTruthy();
    expect(window.location.hash).toBe(OFFICE_GRAPH);
  });

  it("opens the graph of the contractor with its first office", async () => {
    await openOfficeGraph();
    fireEvent.click(rowButton(OFFICE_LIST, "Bughaw Trading"));

    fireEvent.click(panelLink("See its offices as a graph"));
    await navigationEnds();
    await screen.findByRole("list", { name: CONTRACTOR_LIST });

    expect(window.location.hash).toBe("#/graph/contractor/c-0000000003");
    expect(pressedOf(CONTRACTOR_LIST)).toEqual(["true", "false"]);
    expect(panelHeading(HEALTH.name)).toBeTruthy();
  });
});

describe("the details panel of a contractor graph", () => {
  it("shows the first office with its sum, note and ways on", async () => {
    await openContractorGraph();

    expect(pressedOf(CONTRACTOR_LIST)).toEqual(["true", "false"]);
    expect(within(panel()).getByText("Office")).toBeTruthy();
    expect(panelHeading(WATER.name)).toBeTruthy();
    expect(panelText()).toContain("Exact figure: ₱70,000,000.00");
    expect(
      within(panel()).getByText("Source", { selector: "summary" }),
    ).toBeTruthy();
    expect(panelText()).toContain(
      "38 awards, from 2019 to 2024. That is 79% of the value of all its awards.",
    );
    expect(panelLink("Open its page").getAttribute("href")).toBe(
      "#/office/o-0000000002",
    );
    expect(
      panelLink("See its contractors as a graph").getAttribute("href"),
    ).toBe("#/graph/office/o-0000000002/2024");
  });

  it("shows the clicked office", async () => {
    await openContractorGraph();

    fireEvent.click(rowButton(CONTRACTOR_LIST, ENGINEERING.name));

    expect(pressedOf(CONTRACTOR_LIST)).toEqual(["false", "true"]);
    expect(panelHeading(ENGINEERING.name)).toBeTruthy();
    expect(panelText()).toContain("Exact figure: ₱8,500,000.00");
    expect(panelLink("Open its page").getAttribute("href")).toBe(
      "#/office/o-0000000003",
    );
    expect(window.location.hash).toBe(CONTRACTOR_GRAPH);
  });

  it("links to the graph with no year when the office has no last year", async () => {
    await openContractorGraph(
      contractorWith(
        [{ ...WATER, firstYear: null, lastYear: null }],
        88_500_000,
      ),
    );

    expect(
      panelLink("See its contractors as a graph").getAttribute("href"),
    ).toBe("#/graph/office/o-0000000002");
  });

  it("pins the same fact of each office as the contractor page", async () => {
    await openContractorGraph();
    pin();
    fireEvent.click(rowButton(CONTRACTOR_LIST, ENGINEERING.name));
    pin();

    const file = onlyCase();
    expect(file.title).toBe(NAME);
    expect(file.facts.map((fact) => fact.text)).toEqual([
      WATER_FACT,
      ENGINEERING_FACT,
    ]);
  });

  it("shows the unknown note for an office with a sum of 0", async () => {
    await openContractorGraph(
      contractorWith([WATER, { ...ENGINEERING, total: 0 }], 70_000_000),
    );

    fireEvent.click(rowButton(CONTRACTOR_LIST, ENGINEERING.name));

    expect(panelHeading(ENGINEERING.name)).toBeTruthy();
    expect(within(panel()).getAllByTestId("unknown")).toHaveLength(1);
    expect(panelText()).not.toContain("₱0");
  });

  it("starts the next graph with its own first office", async () => {
    await openContractorGraph();
    fireEvent.click(rowButton(CONTRACTOR_LIST, ENGINEERING.name));

    go("#/graph/contractor/c-0000000003");
    await screen.findByRole("heading", { level: 2, name: HEALTH.name });

    expect(pressedOf(CONTRACTOR_LIST)).toEqual(["true", "false"]);
    expect(panelHeading(HEALTH.name)).toBeTruthy();
  });
});

describe("a graph with no linked record", () => {
  it.each([
    {
      label: "a year with no named contractor",
      hash: "#/graph/office/a-00-001/2023",
      office: OFFICE,
      sentence: "The records name no contractor for this office in 2023.",
    },
    {
      label: "an office that names none in any year",
      hash: "#/graph/office/a-00-001",
      office: { ...OFFICE, years: [AUDIT_ONLY, UNNAMED_YEAR] },
      sentence: "The records name no contractor for this office in 2025.",
    },
    {
      label: "an office with no year",
      hash: "#/graph/office/a-00-001",
      office: { ...OFFICE, years: [] },
      sentence: "The records name no contractor for this office.",
    },
    {
      label: "a contractor with no office",
      hash: CONTRACTOR_GRAPH,
      office: OFFICE,
      sentence: "The records name no office for this contractor.",
    },
  ])(
    "says so, with no map and no panel, for $label",
    async ({ hash, office, sentence }) => {
      serveOffice(office);
      serveContractors(contractorWith([], 0));
      renderAt(hash);

      const words = await screen.findByText(sentence);

      expect(words.tagName).toBe("P");
      expect(screen.queryByRole("list", { name: OFFICE_LIST })).toBeNull();
      expect(screen.queryByRole("list", { name: CONTRACTOR_LIST })).toBeNull();
      expect(screen.queryByRole("complementary")).toBeNull();
    },
  );
});

describe("the address of a graph", () => {
  it("opens on the newest year with a named contractor", async () => {
    await openGraph("#/graph/office/a-00-001", OFFICE_LIST);

    expect(answerText()).toBe(OFFICE_ANSWER);
    const back = screen.getByRole("link", {
      name: "Back to the page of this office",
    });
    expect(back.getAttribute("href")).toBe("#/office/a-00-001/2024");
  });

  it("says that no year of the office has the address", async () => {
    renderAt("#/graph/office/a-00-001/1999");
    const heading = await screen.findByRole("heading", { level: 1 });

    expect(heading.textContent).toBe("No year of this office has this address");
  });

  it.each([
    {
      hash: "#/graph/office/o-0000009999",
      title: "No office has this address",
    },
    {
      hash: "#/graph/contractor/c-0000009999",
      title: "No contractor has this address",
    },
  ])("says $title for an unknown id", async ({ hash, title }) => {
    renderAt(hash);

    expect(
      await screen.findByRole("heading", { level: 1, name: title }),
    ).toBeTruthy();
  });

  it.each([
    {
      kind: "office",
      hash: OFFICE_GRAPH,
      fail: () => vi.mocked(loadOffice).mockRejectedValue(new Error("boom")),
    },
    {
      kind: "contractor",
      hash: CONTRACTOR_GRAPH,
      fail: () =>
        vi.mocked(loadContractor).mockRejectedValue(new Error("boom")),
    },
  ])("shows one alert when the $kind does not load", async ({ hash, fail }) => {
    fail();
    renderAt(hash);

    await screen.findByRole("alert");

    const alerts = screen.getAllByRole("alert");
    expect(alerts).toHaveLength(1);
    expect(alerts[0]?.textContent).toBe("boom");
  });
});

describe("the pages that the graph does not change", () => {
  it("gives a contractor on the office page no link to its graph", async () => {
    renderAt("#/office/a-00-001/2024");
    const list = await screen.findByRole("list", { name: OFFICE_LIST });
    fireEvent.click(
      within(list).getByRole("button", { name: /Bughaw Trading/ }),
    );
    await within(panel()).findByText("Across the government");

    expect(panelHeading("Bughaw Trading")).toBeTruthy();
    expect(
      screen.queryByRole("link", { name: "See its offices as a graph" }),
    ).toBeNull();
  });

  it("gives an office on the contractor page no link to its graph", async () => {
    renderAt("#/contractor/c-0000000001");
    const list = await screen.findByRole("list", { name: CONTRACTOR_LIST });
    fireEvent.click(
      within(list).getByRole("button", { name: /Example Town Water Office/ }),
    );

    expect(panelHeading(WATER.name)).toBeTruthy();
    expect(
      screen.queryByRole("link", { name: "See its contractors as a graph" }),
    ).toBeNull();
  });
});

/** The box of the map with a list of this name. */
function mapOf(listName: string): HTMLElement {
  const section = screen
    .getByRole("list", { name: listName })
    .closest("section");
  if (section == null) throw new Error("no map");
  return section;
}

/** The paths of each drawing of the map. */
function linesOf(listName: string): Array<Array<Element>> {
  const drawings = [...mapOf(listName).querySelectorAll("svg")];
  expect(drawings.length).toBeGreaterThan(0);
  return drawings.map((drawing) => [...drawing.querySelectorAll("path")]);
}

describe("the lines of a map", () => {
  it.each([
    {
      label: "no sum is 0",
      offices: [WATER, ENGINEERING],
      total: 78_500_000,
      dashed: 0,
    },
    {
      label: "one sum is 0",
      offices: [WATER, { ...ENGINEERING, total: 0 }],
      total: 70_000_000,
      dashed: 1,
    },
    {
      label: "every sum is 0",
      offices: [
        { ...WATER, total: 0 },
        { ...ENGINEERING, total: 0 },
      ],
      total: 0,
      dashed: 2,
    },
  ])(
    "draws one line for each row, dashed for a sum of 0, when $label",
    async ({ offices, total, dashed }) => {
      await openContractorGraph(contractorWith(offices, total));

      const rows = rowsOf(CONTRACTOR_LIST);
      for (const paths of linesOf(CONTRACTOR_LIST)) {
        expect(paths).toHaveLength(rows.length);
        expect(
          paths.filter((path) => path.hasAttribute("stroke-dasharray")),
        ).toHaveLength(dashed);
      }
    },
  );

  it("draws a thicker line for a larger sum, at most 14", async () => {
    await openContractorGraph(
      contractorWith(
        [
          { ...WATER, total: 100_000_000 },
          { ...HEALTH, total: 50_000_000 },
          { ...ENGINEERING, total: 1_000_000 },
        ],
        151_000_000,
      ),
    );

    for (const paths of linesOf(CONTRACTOR_LIST)) {
      const widths = paths.map((path) =>
        Number(path.getAttribute("stroke-width")),
      );
      expect(new Set(widths).size).toBe(3);
      expect(Math.max(...widths)).toBe(14);
    }
  });
});

describe("a graph with one linked record", () => {
  it.each([
    {
      kind: "office",
      open: () => openOfficeGraph(officeWith([LUNTIAN], LUNTIAN.total)),
      list: OFFICE_LIST,
    },
    {
      kind: "contractor",
      open: () => openContractorGraph(contractorWith([WATER], WATER.total)),
      list: CONTRACTOR_LIST,
    },
  ])(
    "presses its one button and states the whole share on the $kind graph",
    async ({ open, list }) => {
      await open();

      expect(pressedOf(list)).toEqual(["true"]);
      expect(mainText()).toContain("It holds 100% of the value of");
    },
  );
});

describe("the keys and tabs of a graph", () => {
  it.each([
    {
      kind: "office",
      open: () => openOfficeGraph(),
      list: OFFICE_LIST,
      row: "Bughaw Trading",
    },
    {
      kind: "contractor",
      open: () => openContractorGraph(),
      list: CONTRACTOR_LIST,
      row: ENGINEERING.name,
    },
  ])(
    "gives the focus back to the row on Escape in the panel of the $kind graph",
    async ({ open, list, row }) => {
      await open();
      fireEvent.click(rowButton(list, row));
      const inside = panelLink("Open its page");
      act(() => inside.focus());
      expect(document.activeElement).toBe(inside);

      fireEvent.keyDown(inside, { key: "Escape" });

      expect(document.activeElement).toBe(rowButton(list, row));
    },
  );

  it.each(GRAPHS)("has no tabs on the $kind graph", async ({ open }) => {
    await open();

    expect(screen.queryByRole("tablist")).toBeNull();
  });
});

describe("the contractor in the panel of an office graph", () => {
  it("pins a case titled with the contractor's name", async () => {
    await openOfficeGraph();
    fireEvent.click(rowButton(OFFICE_LIST, "Bughaw Trading"));
    await within(panel()).findByRole("button", { name: "Pin to case" });

    pin();

    expect(onlyCase().title).toBe("Bughaw Trading");
  });

  it("reads unknown, not ₱0, for a contractor with a sum of 0", async () => {
    await openOfficeGraph(
      officeWith([LUNTIAN, { ...BUGHAW, total: 0 }], LUNTIAN.total),
    );
    fireEvent.click(rowButton(OFFICE_LIST, "Bughaw Trading"));
    await within(panel()).findByText("Across the government");

    // The part below this heading is about every office, not about this sum.
    const top = panelText().split("Across the government")[0] ?? "";
    expect(top).toContain("? Unknown");
    expect(top).not.toContain("₱0");
    expect(rowButton(OFFICE_LIST, "Bughaw Trading").textContent).toContain(
      "? Unknown",
    );
    expect(mapOf(OFFICE_LIST).textContent).not.toContain("₱0");
  });

  it("reads unknown, not ₱0, for an office with a sum of 0 in its list of offices", async () => {
    serveContractors(
      contractorWith([WATER, { ...ENGINEERING, total: 0 }], WATER.total),
    );
    await openOfficeGraph();
    const heading = await within(panel()).findByRole("heading", {
      level: 3,
      name: "Offices that gave it the most",
    });
    const section = heading.parentElement;
    if (section == null) throw new Error("no list of offices");
    const rows = within(section).getAllByRole("listitem");
    const rowOf = (name: string) =>
      rows.find((row) => row.textContent?.includes(name))?.textContent;

    expect(rowOf(ENGINEERING.name)).toContain("? Unknown");
    expect(rowOf(WATER.name)).toContain("₱70 million");
    expect(panelText()).not.toContain("₱0");
  });
});

describe("the graph of the same office in another year", () => {
  it("starts with the first contractor of the new year", async () => {
    const older: OfficeYear = {
      ...shares(
        [{ ...LUNTIAN, id: "c-0000000005", name: "Sinag Supply" }, BUGHAW],
        100_000_000,
      ),
      year: 2022,
    };
    await openOfficeGraph({
      ...OFFICE,
      years: [shares([LUNTIAN, BUGHAW], 100_000_000), older],
    });
    fireEvent.click(rowButton(OFFICE_LIST, "Bughaw Trading"));

    go("#/graph/office/a-00-001/2022");
    await screen.findByRole("button", { name: /Sinag Supply/ });

    expect(pressedOf(OFFICE_LIST)).toEqual(["true", "false"]);
    expect(panelHeading("Sinag Supply")).toBeTruthy();
    expect(panelText()).toContain("From this office in 2022");
  });
});
