import {
  type BuildMeta,
  type ContractorSearchRow,
  type OfficeSearchRow,
  type OverviewFile,
  type SourceSnapshot,
} from "@ph-money-trail/pipeline/model/files";
import {
  type ContractorRecord,
  type FlagRecord,
  type OfficeRecord,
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
  loadFlagIndex,
  loadFlags,
  loadMeta,
  loadNoAwards,
  loadOffice,
  loadOfficeSearch,
  loadOverview,
  loadPlaces,
  loadProject,
  loadProjectOffices,
} from "../data/load";
import { deviceStorage } from "../deviceStorage";
import { type CaseFile } from "../lib/cases";

vi.mock("../data/load");

const AGENCY_NAME = "Department of Example Affairs";
const AGENCY_PAGE = "#/office/a-00-001/2024";
const WATER_PAGE = "#/office/o-0000000002/2023";
const CASES_KEY = "ph-money-trail.cases.v1";
const NOTICE = "An independent project. Not a government website.";
const PATTERN_NOTICE = "This pattern does not show wrongdoing.";
const EXAMPLE =
  "In 2024, Department of Example Affairs was assigned ₱12.4 billion and paid out ₱10.1 billion, 81% of it. It posted 1,204 awards worth ₱3.2 billion on PhilGEPS, to 310 contractors.";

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
  example: { officeId: "a-00-001", year: 2024 },
  projectOffice: { id: "a-00-001", name: AGENCY_NAME },
};

const AGENCY_OFFICE: OfficeRecord = {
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
  years: [
    {
      year: 2024,
      budgetLaw: null,
      audit: {
        assigned: 12_440_000_000,
        released: 11_000_000_000,
        committed: 10_500_000_000,
        paid: 10_076_400_000,
        page: 12,
        printedName: AGENCY_NAME,
      },
      awards: {
        total: 3_210_000_000,
        count: 1204,
        contractors: 310,
        unnamed: 0,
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
      },
    },
  ],
  undatedAwards: 0,
  flags: [],
  flagCount: 0,
};

const WATER_OFFICE: OfficeRecord = {
  id: "o-0000000002",
  name: "Example Town Water Office",
  kind: "unclassified",
  kindLink: { method: "Sample method", score: 1 },
  agency: null,
  agencyLink: null,
  auditLink: null,
  members: [],
  memberCount: 0,
  place: null,
  hasProjects: false,
  projectYears: [],
  years: [
    {
      year: 2023,
      budgetLaw: null,
      audit: null,
      awards: {
        total: 1_500_000,
        count: 3,
        contractors: 2,
        unnamed: 0,
        unknownAmount: 0,
        top: [],
        largest: [],
      },
    },
  ],
  undatedAwards: 0,
  flags: [],
  flagCount: 0,
};

const CONTRACTOR: ContractorRecord = {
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
  offices: [],
  officeCount: 5,
  largest: [],
  possible: [],
  partners: [],
  jointProjects: null,
  projects: null,
  flags: [],
  flagCount: 0,
};

const PROJECT: ProjectRecord = {
  id: "24XX0001",
  description: "Construction of Example Road",
  category: null,
  status: "Completed",
  budget: 12_400_000,
  progress: 85,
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

const AGENCY_ROW: OfficeSearchRow = [
  "a-00-001",
  AGENCY_NAME,
  "national-agency",
  3_210_000_000,
  1204,
];

const CONTRACTOR_ROW: ContractorSearchRow = [
  "c-0000000001",
  "LUNTIAN BUILDERS",
  88_500_000,
  42,
];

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
  window.localStorage.clear();
  window.history.replaceState(null, "", "/");

  vi.mocked(loadMeta).mockResolvedValue(META);
  vi.mocked(loadOverview).mockResolvedValue(OVERVIEW);
  vi.mocked(loadOffice).mockImplementation(async (id) => {
    if (id === AGENCY_OFFICE.id) return AGENCY_OFFICE;
    if (id === WATER_OFFICE.id) return WATER_OFFICE;
    return null;
  });
  vi.mocked(loadContractor).mockImplementation(async (id) =>
    id === CONTRACTOR.id ? CONTRACTOR : null,
  );
  vi.mocked(loadProject).mockImplementation(async (id) =>
    id === PROJECT.id ? PROJECT : null,
  );
  vi.mocked(loadOfficeSearch).mockResolvedValue([AGENCY_ROW]);
  vi.mocked(loadContractorIndex).mockResolvedValue({
    stop: [],
    shards: [],
    contractors: 0,
  });
  vi.mocked(loadContractorShard).mockResolvedValue([]);
  vi.mocked(loadFlagIndex).mockResolvedValue([
    { rule: "contractor-share", total: 1 },
  ]);
  vi.mocked(loadFlags).mockResolvedValue({ total: 1, flags: [FLAG] });
  vi.mocked(loadCoverage).mockResolvedValue([]);
  vi.mocked(loadCleaning).mockResolvedValue({
    read: 10,
    kept: 9,
    withheld: 1,
    rules: [],
  });
  vi.mocked(loadPlaces).mockResolvedValue([]);
  vi.mocked(loadProjectOffices).mockResolvedValue([]);
  vi.mocked(loadNoAwards).mockResolvedValue([]);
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

function follow(link: HTMLElement) {
  const href = link.getAttribute("href");
  expect(href).not.toBeNull();
  go(href ?? "");
}

function search(query: string) {
  const box = screen.getByRole("searchbox", {
    name: "Name of an office or a contractor",
  });
  fireEvent.change(box, { target: { value: query } });
  // jsdom does not submit a form on a key press, so the test sends the submit that Enter causes.
  fireEvent.submit(box.closest("form") ?? box);
}

/** Selects one step of the trail map and returns the details panel. */
function selectStep(step: HTMLElement): HTMLElement {
  fireEvent.click(step);
  return screen.getByRole("complementary", { name: "Details" });
}

function storedCases(): Array<{ additions: Array<unknown> }> {
  const text = window.localStorage.getItem(CASES_KEY);
  const parsed: unknown = JSON.parse(text ?? "[]");
  return Array.isArray(parsed) ? parsed : [];
}

/** Tells whether `later` stands after `earlier` in the document. */
function isAfter(earlier: Element, later: Element): boolean {
  const position = earlier.compareDocumentPosition(later);
  return (position & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
}

describe("every page", () => {
  it.each([
    {
      hash: "#/",
      heading: "Where does the national budget of 2024 go?",
    },
    {
      hash: "#/office/a-00-001",
      heading: "Where did this office's money go in 2024?",
    },
    { hash: "#/sources", heading: "Where do the records come from?" },
  ])("states the independence notice on $hash", async ({ hash, heading }) => {
    renderAt(hash);
    await screen.findByRole("heading", { level: 1, name: heading });
    expect(screen.getAllByText(NOTICE).length).toBeGreaterThanOrEqual(1);
  });
});

const HEADER_BOX = "Name of an office or a contractor";

/** The pages with no search box of their own. */
const ONE_BOX_PAGES = [
  { hash: "#/", heading: "Where does the national budget of 2024 go?" },
  {
    hash: "#/search/example",
    heading: 'Which offices and contractors match "example"?',
  },
  { hash: AGENCY_PAGE, heading: "Where did this office's money go in 2024?" },
  { hash: "#/contractor/c-0000000001", heading: /./ },
  { hash: "#/patterns", heading: "Which patterns do the rules look for?" },
  {
    hash: "#/no-awards",
    heading: "Which agencies have a budget and no award on PhilGEPS?",
  },
  { hash: "#/cases", heading: "Which case files do you have?" },
  { hash: "#/sources", heading: "Where do the records come from?" },
  { hash: "#/no-such-address", heading: "No page has this address" },
  {
    hash: "#/how-to-follow-the-money",
    heading: "How do you follow the money?",
  },
];

/** The pages that also filter their own list, with the name of that box. */
const FILTER_PAGES = [
  {
    hash: "#/offices",
    heading: "Which office do you want to follow?",
    filter: "Name of an office",
  },
  {
    hash: "#/contractors",
    heading: "Which contractor do you want to look up?",
    filter: "Name of a contractor",
  },
  {
    hash: "#/places",
    heading: "Which place do you want to look at?",
    filter: "Name of a place or a region",
  },
  {
    hash: "#/projects",
    heading: "Which office of the public works department built what?",
    filter: "Name of an implementing office or a region",
  },
  {
    hash: "#/departments/2024",
    heading: "How much did each department and fund get in 2024?",
    filter: "Name of a department or a fund",
  },
];

async function openHeading(hash: string, heading: string | RegExp) {
  renderAt(hash);
  await screen.findByRole("heading", { level: 1, name: heading });
}

/** The header that holds the main navigation. */
function pageHeader(): HTMLElement {
  const header = screen
    .getByRole("navigation", { name: "Main" })
    .closest("header");
  if (header == null) throw new Error("no header");
  return header;
}

/** Asserts that the page has one box for an office or a contractor, in the header and outside `main`. */
function headerBox(): HTMLElement {
  const boxes = screen.getAllByRole("searchbox", { name: HEADER_BOX });
  expect(boxes).toHaveLength(1);
  const [box] = boxes;
  if (box == null) throw new Error("no search box");
  expect(pageHeader().contains(box)).toBe(true);
  expect(box.closest("main")).toBeNull();
  return box;
}

describe("the search box in the header of every page", () => {
  it.each(ONE_BOX_PAGES)(
    "is the only search box on $hash",
    async ({ hash, heading }) => {
      await openHeading(hash, heading);

      headerBox();
      expect(screen.getAllByRole("searchbox")).toHaveLength(1);
    },
  );

  it.each(FILTER_PAGES)(
    "stands in the header beside the filter box of $hash",
    async ({ hash, heading, filter }) => {
      await openHeading(hash, heading);
      const own = await screen.findByRole("searchbox", { name: filter });

      expect(own.closest("main")).not.toBeNull();
      expect(headerBox()).not.toBe(own);
      expect(screen.getAllByRole("searchbox")).toHaveLength(2);
    },
  );

  it.each(FILTER_PAGES)(
    "leaves the filter box of $hash its own words as a placeholder, and a search icon",
    async ({ hash, heading, filter }) => {
      await openHeading(hash, heading);
      const own = await screen.findByRole("searchbox", { name: filter });

      expect(own.getAttribute("placeholder")).toBe(filter);
      expect(screen.getByText(filter, { selector: "label" })).toBeTruthy();
      expect(
        own.parentElement?.querySelector('svg[aria-hidden="true"]') ?? null,
      ).not.toBeNull();
    },
  );

  it.each([...ONE_BOX_PAGES, ...FILTER_PAGES])(
    "has the placeholder 'Office or contractor' on $hash",
    async ({ hash, heading }) => {
      await openHeading(hash, heading);

      expect(headerBox().getAttribute("placeholder")).toBe(
        "Office or contractor",
      );
    },
  );
});

/** The links of the ways to start on the start screen. */
const WAY_NAMES = [
  "Offices",
  "Places",
  "Contractors",
  "Projects",
  "New here? How to follow the money",
];

function findWays(): Promise<HTMLElement> {
  return screen.findByRole("navigation", { name: "Ways to start" });
}

describe("the start screen", () => {
  it("has no search box in the main part, and keeps its heading and five links", async () => {
    renderAt("#/");
    // The nav moves when the budget loads, so take it after the figures show.
    await screen.findByRole("list", { name: "Key figures" });
    const ways = await findWays();
    const main = screen.getByRole("main");

    expect(within(main).queryByRole("searchbox")).toBeNull();
    expect(
      await within(main).findByRole("heading", {
        level: 1,
        name: "Where does the national budget of 2024 go?",
      }),
    ).toBeTruthy();
    expect(main.contains(ways)).toBe(true);
    for (const name of WAY_NAMES) {
      expect(within(main).getByRole("link", { name })).toBeTruthy();
    }
  });

  it("asks one question and offers a search box and five ways to start", async () => {
    const { container } = renderAt("#/");
    await screen.findByRole("list", { name: "Key figures" });

    const headings = container.querySelectorAll("h1");
    expect(headings).toHaveLength(1);
    expect(headings[0]?.textContent).toBe(
      "Where does the national budget of 2024 go?",
    );
    expect(
      screen.getByRole("searchbox", {
        name: "Name of an office or a contractor",
      }),
    ).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Search" })).toBeNull();
    const ways = within(await findWays());
    for (const name of WAY_NAMES) {
      expect(ways.getByRole("link", { name })).toBeTruthy();
    }
  });
});

describe("the office budget trail", () => {
  it("is reached from the start in three actions, with its five steps in order", async () => {
    renderAt("#/");
    await screen.findByRole("searchbox");

    // Actions 1 and 2: type the name, then search.
    search("example");
    // Action 3: follow the result.
    follow(await screen.findByRole("link", { name: AGENCY_NAME }));

    await screen.findByTestId("step-assigned");
    const steps = [...document.querySelectorAll('[data-testid^="step-"]')];
    expect(steps.map((step) => step.getAttribute("data-testid"))).toEqual([
      "step-assigned",
      "step-released",
      "step-spent",
      "step-who",
      "step-built",
    ]);
  });

  it("says what the office got and paid out in the first two sentences", async () => {
    const { container } = renderAt(AGENCY_PAGE);
    const answer = await screen.findByTestId("answer");

    expect(answer.textContent).toBe(EXAMPLE);
    const headings = container.querySelectorAll("h1");
    expect(headings).toHaveLength(1);
    expect(headings[0]?.textContent).toBe(
      "Where did this office's money go in 2024?",
    );
  });

  it.each(["assigned", "released", "spent", "built"])(
    "shows the unknown %s amount as a question mark with the reason and where to get it",
    async (id) => {
      renderAt(WATER_PAGE);
      const step = await screen.findByTestId(`step-${id}`);

      const notes = within(selectStep(step)).getAllByTestId("unknown");
      expect(notes).toHaveLength(1);
      const text = notes[0]?.textContent ?? "";
      expect(text.startsWith("?")).toBe(true);
      expect(text).toContain("Unknown: ");
      expect(text).toContain("Where to get it: ");
    },
  );

  it("shows the known awards of an office whose other amounts are unknown", async () => {
    renderAt(WATER_PAGE);
    const who = await screen.findByTestId("step-who");

    expect(within(who).queryAllByTestId("unknown")).toHaveLength(0);
    expect(who.textContent).toContain("₱1.5 million");
    const panel = selectStep(who);
    expect(within(panel).queryAllByTestId("unknown")).toHaveLength(0);
    expect(panel.textContent).toContain("₱1.5 million");
  });

  it("never shows a missing amount as zero", async () => {
    renderAt(WATER_PAGE);
    await screen.findByTestId("step-assigned");

    const steps = [...document.querySelectorAll('[data-testid^="step-"]')];
    expect(steps).toHaveLength(5);
    for (const step of steps) {
      expect(step.textContent).not.toContain("₱0");
    }
  });

  it("writes an amount in plain words with the exact figure in the details", async () => {
    renderAt(AGENCY_PAGE);
    const step = await screen.findByTestId("step-assigned");

    expect(step.textContent).toContain("₱12.4 billion");
    expect(selectStep(step).textContent).toContain(
      "Exact figure: ₱12,440,000,000.00",
    );
  });

  it("opens the source of a fact in one action", async () => {
    renderAt(AGENCY_PAGE);
    const step = await screen.findByTestId("step-assigned");

    // The one action is the click on the step: the source is open in the panel.
    const summary = within(selectStep(step)).getByText("Source", {
      selector: "summary",
    });
    const details = summary.closest("details");
    expect(details).not.toBeNull();
    if (details == null) return;
    expect(details.open).toBe(true);

    const source = within(details);
    expect(source.getByText("Retrieved on December 1, 2026.")).toBeTruthy();
    expect(
      source.getByText(
        'Page 12 of the report, row "Department of Example Affairs".',
      ),
    ).toBeTruthy();
    const link = source.getByRole("link", { name: "Open the source" });
    expect(link.getAttribute("href")?.startsWith("https://")).toBe(true);
  });
});

describe("a record page", () => {
  it.each([
    { kind: "office", hash: AGENCY_PAGE },
    { kind: "contractor", hash: "#/contractor/c-0000000001" },
    { kind: "project", hash: "#/project/24XX0001" },
  ])(
    "has one main action and a report link on the $kind page",
    async ({ hash }) => {
      renderAt(hash);
      await screen.findByTestId("answer");

      expect(
        screen.getAllByRole("button", { name: "Open a case" }),
      ).toHaveLength(1);
      const report = screen.getByRole("link", {
        name: "Report a problem with this record",
      });
      expect(
        report
          .getAttribute("href")
          ?.startsWith(
            "https://github.com/romardoinog/ph-money-trail/issues/new",
          ),
      ).toBe(true);
    },
  );
});

describe("the contractor page", () => {
  it("is reached from the start in three actions", async () => {
    vi.mocked(loadContractorIndex).mockResolvedValue({
      stop: [],
      shards: ["l"],
      contractors: 1,
    });
    vi.mocked(loadContractorShard).mockResolvedValue([CONTRACTOR_ROW]);
    renderAt("#/");
    await screen.findByRole("searchbox");

    // Actions 1 and 2: type the name, then search.
    search("luntian");
    // Action 3: follow the result.
    follow(await screen.findByRole("link", { name: "LUNTIAN BUILDERS" }));

    const answer = await screen.findByText(/^Luntian Builders received/, {
      selector: '[data-testid="answer"]',
    });
    expect(answer.textContent).toBe(
      "Luntian Builders received 42 awards worth ₱88.5 million from 5 offices, from 2019 to 2024. The DPWH project data lists no project under this name.",
    );
  });
});

describe("a flag", () => {
  it("reads as the pattern, why it may be normal, then the records", async () => {
    renderAt("#/patterns/contractor-share");
    const card = await screen.findByTestId("pattern");
    expect(screen.getAllByTestId("pattern")).toHaveLength(1);

    const inside = within(card);
    const word = inside.getByText("Pattern");
    const sentence = inside.getByText(/Department of Example Affairs/, {
      selector: "p",
    });
    const heading = inside.getByRole("heading", {
      name: "Why this may be normal",
    });
    const notice = inside.getByText(PATTERN_NOTICE);
    const summary = inside.getByText(/ the rule used$/, {
      selector: "summary",
    });

    expect(sentence.textContent).toContain("Luntian Builders");
    expect(summary.textContent?.startsWith("The ")).toBe(true);
    expect(summary.closest("details")).not.toBeNull();
    expect(isAfter(word, sentence)).toBe(true);
    expect(isAfter(sentence, heading)).toBe(true);
    expect(isAfter(heading, notice)).toBe(true);
    expect(isAfter(notice, summary)).toBe(true);
  });

  it("uses the review colour and never red", async () => {
    renderAt("#/patterns/contractor-share");
    const card = await screen.findByTestId("pattern");

    const label = within(card).getByText("Pattern");
    expect(label.className).toContain("border-review");
    for (const element of [card, ...card.querySelectorAll("*")]) {
      // An SVG element has no string `className`, so the test reads the attribute.
      expect(element.getAttribute("class") ?? "").not.toContain("stop");
    }
  });
});

describe("a flagged project", () => {
  it("says what is unusual from the first sentences", async () => {
    renderAt("#/project/24XX0001");
    const answer = await screen.findByTestId("answer");

    expect(answer.textContent).toBe(
      "This DPWH project has a contract cost of ₱12.4 million, and its contractor is Luntian Builders. DPWH marks it as Completed, with progress at 85%.",
    );
    const cards = screen.getAllByTestId("pattern");
    expect(cards).toHaveLength(1);
    expect(cards[0]?.textContent).toContain(PATTERN_NOTICE);
  });

  it("shows no pattern when the progress is 100%", async () => {
    vi.mocked(loadProject).mockResolvedValue({ ...PROJECT, progress: 100 });
    renderAt("#/project/24XX0001");
    await screen.findByTestId("answer");

    expect(screen.queryAllByTestId("pattern")).toHaveLength(0);
  });
});

/** The value that stands under a label on a record page. */
function detailOf(label: string): HTMLElement {
  const term = screen.getByText(label, { selector: "dt" });
  const value = term.nextElementSibling;
  if (!(value instanceof HTMLElement)) throw new Error(`no value of ${label}`);
  return value;
}

describe("the project page", () => {
  it("labels the fund source as the source of funds that DPWH states", async () => {
    vi.mocked(loadProject).mockResolvedValue({
      ...PROJECT,
      fundSource: "Sample fund source",
    });
    renderAt("#/project/24XX0001");
    await screen.findByTestId("answer");

    expect(detailOf("Source of funds that DPWH states").textContent).toBe(
      "Sample fund source",
    );
    expect(screen.queryByText("Budget line that funds it")).toBeNull();
  });

  it("shows the line of the national budget with its amount and its link", async () => {
    vi.mocked(loadProject).mockResolvedValue({
      ...PROJECT,
      budgetLine: {
        title: "Rehabilitation of Sample Road, Barangay Uno",
        year: 2025,
        amount: 5_000_000,
        link: {
          method:
            "The end of the project's title is the title of a budget line of 2025",
          score: 0.9,
        },
      },
    });
    renderAt("#/project/24XX0001");
    await screen.findByTestId("answer");

    const value = within(detailOf("Budget line of the national budget"));
    expect(
      value.getByText("Rehabilitation of Sample Road, Barangay Uno"),
    ).toBeTruthy();
    expect(value.getByText("₱5 million (₱5,000,000.00)")).toBeTruthy();
    expect(
      value.getByText(
        "Link: The end of the project's title is the title of a budget line of 2025. Score 0.90 of 1.",
      ),
    ).toBeTruthy();
  });

  it("says that no single budget line carries the title of the project", async () => {
    renderAt("#/project/24XX0001");
    await screen.findByTestId("answer");

    const value = within(detailOf("Budget line of the national budget"));
    expect(
      value.getByText(
        "No single budget line carries the title of this project.",
      ),
    ).toBeTruthy();
  });
});

/** Goes from the start to a new case file of the flag in three actions. */
async function openCaseFromFlag() {
  renderAt("#/");
  await findWays();

  // Action 1: the header link.
  const header = screen.getByRole("navigation", { name: "Main" });
  const patterns = within(header).getByRole("link", { name: "Patterns" });
  expect(patterns.getAttribute("href")?.endsWith("#/patterns")).toBe(true);
  follow(patterns);

  // Action 2: the link of the rule.
  await screen.findByRole("heading", {
    level: 1,
    name: "Which patterns do the rules look for?",
  });
  const rule = screen
    .getAllByRole("link")
    .find((link) =>
      link.getAttribute("href")?.endsWith("#/patterns/contractor-share"),
    );
  expect(rule).toBeDefined();
  if (rule == null) throw new Error("no link of the rule");
  follow(rule);

  // Action 3: the button of the pattern.
  const card = await screen.findByTestId("pattern");
  fireEvent.click(within(card).getByRole("button", { name: "Open a case" }));
}

describe("a case file", () => {
  it("is opened from a flag in three actions", async () => {
    await openCaseFromFlag();

    expect(window.location.hash.startsWith("#/case/")).toBe(true);
    expect(storedCases()).toHaveLength(1);
  });

  it("is exported as Markdown with the fourth action", async () => {
    const create = vi.fn((_object: Blob | MediaSource) => "blob:test");
    const revoke = vi.fn((_url: string) => {});
    const originalCreate = URL.createObjectURL;
    const originalRevoke = URL.revokeObjectURL;
    URL.createObjectURL = create;
    URL.revokeObjectURL = revoke;
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    try {
      await openCaseFromFlag();
      go(window.location.hash);

      // Action 4: export.
      fireEvent.click(
        await screen.findByRole("button", {
          name: "Export with every source",
        }),
      );

      expect(create).toHaveBeenCalledTimes(1);
      const blob = create.mock.calls[0]?.[0];
      expect(blob).toBeInstanceOf(Blob);
      expect(blob).toHaveProperty("type", "text/markdown;charset=utf-8");
    } finally {
      URL.createObjectURL = originalCreate;
      URL.revokeObjectURL = originalRevoke;
    }
  });

  it("refuses an addition with no source and keeps one with a source", async () => {
    await openCaseFromFlag();
    go(window.location.hash);

    const found = await screen.findByRole("textbox", {
      name: "What you found",
    });
    const source = screen.getByRole("textbox", {
      name: "Its source: a document, a page or an address",
    });
    const add = screen.getByRole("button", { name: "Add to the case file" });
    fireEvent.change(found, {
      target: { value: "Checked the notice of award" },
    });
    fireEvent.click(add);

    expect(screen.getByRole("alert").textContent).toBe(
      "Name the source, so a reader can check it.",
    );
    expect(storedCases()[0]?.additions).toHaveLength(0);

    fireEvent.change(source, { target: { value: "Notice of award, page 2" } });
    fireEvent.click(add);

    expect(screen.getByText("Source: Notice of award, page 2")).toBeTruthy();
    expect(storedCases()[0]?.additions).toHaveLength(1);
  });

  it("says that no source states a fact, and shows no list, for a case with no fact", async () => {
    const file: CaseFile = {
      id: "case-without-facts",
      title: "Sample case with no fact",
      created: "2026-12-01",
      updated: "2026-12-01",
      subject: {
        kind: "office",
        id: WATER_OFFICE.id,
        name: WATER_OFFICE.name,
        href: "#/office/o-0000000002",
      },
      facts: [],
      cautions: [],
      questions: [],
      additions: [],
      notes: "",
    };
    window.localStorage.setItem(CASES_KEY, JSON.stringify([file]));
    renderAt("#/case/case-without-facts");

    const heading = await screen.findByRole("heading", {
      name: "What the records say",
    });
    const section = heading.closest("section");
    if (section == null) throw new Error("the heading is in no section");

    expect(
      within(section).getByText(
        "No source states a fact about this yet. The open questions say where to look.",
      ),
    ).toBeTruthy();
    expect(within(section).queryByRole("list")).toBeNull();
  });
});

const OPEN_QUESTION: CaseFile["questions"][number] = {
  id: "q-1",
  text: "A sample question?",
  reason: "A sample reason.",
  whereToGet: "A sample place.",
  answer: null,
};

const STORED_CASE: CaseFile = {
  id: "case-stored",
  title: "Sample stored case",
  created: "2026-12-01",
  updated: "2026-12-01",
  subject: {
    kind: "office",
    id: WATER_OFFICE.id,
    name: WATER_OFFICE.name,
    href: "#/office/o-0000000002",
  },
  facts: [],
  cautions: [],
  questions: [OPEN_QUESTION],
  additions: [],
  notes: "Notes of this tab",
};

function storeCase(file: CaseFile) {
  window.localStorage.setItem(CASES_KEY, JSON.stringify([file]));
}

async function openStoredCase(file: CaseFile) {
  storeCase(file);
  renderAt(`#/case/${file.id}`);
  await screen.findByRole("button", { name: "Delete this case file" });
}

function notesBox(): HTMLTextAreaElement {
  return screen.getByRole<HTMLTextAreaElement>("textbox", {
    name: "Your notes. The export marks them as yours.",
  });
}

/** Sends the event that a browser sends to a tab when another tab changes the storage. */
function otherTabChanged(key: string | null) {
  act(() => {
    window.dispatchEvent(new StorageEvent("storage", { key }));
  });
}

describe("a case file that another tab changes", () => {
  const CHANGED = { ...STORED_CASE, notes: "Notes of the other tab" };

  it("shows the notes that the other tab saved", async () => {
    await openStoredCase(STORED_CASE);

    storeCase(CHANGED);
    otherTabChanged(CASES_KEY);

    expect(notesBox().value).toBe("Notes of the other tab");
  });

  it("changes nothing for a storage event of another key", async () => {
    await openStoredCase(STORED_CASE);

    storeCase(CHANGED);
    otherTabChanged("ph-money-trail.theme.v1");

    expect(notesBox().value).toBe("Notes of this tab");
  });

  it("stays on the screen when the other tab clears the storage", async () => {
    await openStoredCase(STORED_CASE);

    window.localStorage.clear();
    otherTabChanged(null);

    expect(notesBox()).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Delete this case file" }),
    ).toBeTruthy();
  });
});

describe("an answer that another tab stores", () => {
  const ANSWERED: CaseFile = {
    ...STORED_CASE,
    questions: [{ ...OPEN_QUESTION, answer: "Answer of the other tab" }],
  };

  function answerField(): HTMLTextAreaElement {
    return screen.getByRole<HTMLTextAreaElement>("textbox", {
      name: "Your answer",
    });
  }

  /** The button of the question, whatever it reads. */
  function answerButton(): HTMLElement {
    return screen.getByRole("button", { name: /^(Saved|Save the answer)$/ });
  }

  function otherTabStoresAnswer() {
    storeCase(ANSWERED);
    otherTabChanged(CASES_KEY);
  }

  it("shows in the field of a question that this tab has not edited", async () => {
    await openStoredCase(STORED_CASE);

    otherTabStoresAnswer();

    expect(answerField().value).toBe("Answer of the other tab");
    expect(answerButton().textContent).toBe("Saved");
  });

  it("stays in the storage after a click on the button", async () => {
    await openStoredCase(STORED_CASE);
    otherTabStoresAnswer();

    fireEvent.click(answerButton());

    expect(window.localStorage.getItem(CASES_KEY)).toBe(
      JSON.stringify([ANSWERED]),
    );
  });

  it("leaves a typed answer that is not saved", async () => {
    await openStoredCase(STORED_CASE);
    fireEvent.change(answerField(), { target: { value: "Typed here" } });

    otherTabStoresAnswer();

    expect(answerField().value).toBe("Typed here");
    expect(answerButton().textContent).toBe("Save the answer");
  });
});

describe("the count of open questions of a case file", () => {
  it("leaves out a question that has an answer", async () => {
    await openStoredCase({
      ...STORED_CASE,
      questions: [
        { ...OPEN_QUESTION, id: "q-2", answer: "Two" },
        OPEN_QUESTION,
      ],
    });

    expect(screen.getByTestId("answer").textContent).toContain(
      "1 open question and",
    );
  });

  it("drops to zero when the visitor answers the only question", async () => {
    await openStoredCase(STORED_CASE);

    fireEvent.change(screen.getByRole("textbox", { name: "Your answer" }), {
      target: { value: "Two" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save the answer" }));

    expect(screen.getByTestId("answer").textContent).toContain(
      "0 open questions",
    );
  });
});

describe("the sources and credits page", () => {
  it("asks where the records come from and credits BetterGov.ph", async () => {
    renderAt("#/sources");
    const heading = await screen.findByRole("heading", { level: 1 });

    expect(heading.textContent).toBe("Where do the records come from?");
    expect(document.body.textContent).toContain("BetterGov.ph");
  });

  it("heads the known problems of a source", async () => {
    renderAt("#/sources");
    await screen.findByRole("heading", { level: 1 });

    expect(
      screen.queryAllByRole("heading", { name: "Known problems" }).length,
    ).toBeGreaterThanOrEqual(1);
  });

  it.each([
    "PhilGEPS awards",
    "National budget (GAA)",
    "Audit commission's annual financial reports",
    "DPWH projects",
    "Budget API of BetterGov.ph",
    "Added by you",
  ])("names the source %s", async (name) => {
    renderAt("#/sources");
    await screen.findByRole("heading", { level: 1 });

    expect(screen.queryAllByText(name).length).toBeGreaterThanOrEqual(1);
  });
});

/** A pattern of the contractor-share rule with its own id and year. */
function flagOfYear(year: number, id: string): FlagRecord {
  return { ...FLAG, id, year };
}

const THREE_FLAGS = [
  flagOfYear(2024, "flag-1"),
  flagOfYear(2024, "flag-2"),
  flagOfYear(2023, "flag-3"),
];

describe("the patterns of one rule with a year picked", () => {
  it.each([
    {
      list: "cut",
      total: 5,
      sentence:
        "The list holds the 3 strongest of 5 patterns, and 2 of them are of 2024.",
    },
    { list: "whole", total: 3, sentence: "The rules found 2 patterns." },
  ])(
    "counts the patterns of the year when the list is $list",
    async ({ total, sentence }) => {
      vi.mocked(loadFlags).mockResolvedValue({ total, flags: THREE_FLAGS });
      renderAt("#/patterns/contractor-share");

      const picker = await screen.findByRole("combobox", { name: "Year" });
      // The picker shows before the list does, and the year is an option only after it.
      await screen.findByRole("option", { name: "2024" });
      fireEvent.change(picker, { target: { value: "2024" } });

      expect(screen.getByTestId("answer").textContent).toBe(
        `${sentence} ${PATTERN_NOTICE}`,
      );
    },
  );
});

describe("the list of rules", () => {
  it("counts only the rules that are switched on", async () => {
    renderAt("#/patterns");
    await screen.findByRole("heading", {
      level: 1,
      name: "Which patterns do the rules look for?",
    });

    expect(screen.getByTestId("answer").textContent).toMatch(
      /^7 rules read the records, and they found /,
    );
    expect(document.body.textContent).not.toContain("Eight rules");
  });

  it("is what the address of a switched-off rule shows", async () => {
    renderAt("#/patterns/year-end-rush");
    const heading = await screen.findByRole("heading", { level: 1 });

    expect(heading.textContent).toBe("Which patterns do the rules look for?");
    expect(screen.queryByText("Which patterns did this rule find?")).toBeNull();
  });
});

describe("an office address with a year that the record does not list", () => {
  it("says that no year of the office has the address", async () => {
    renderAt("#/office/a-00-001/1999");
    const heading = await screen.findByRole("heading", { level: 1 });

    expect(heading.textContent).toBe("No year of this office has this address");
  });
});

describe("the DPWH projects of a contractor", () => {
  it("shows a project with no contract cost as unknown", async () => {
    vi.mocked(loadContractor).mockResolvedValue({
      ...CONTRACTOR,
      projects: {
        count: 1,
        total: 0,
        ongoing: 0,
        largest: [{ ...PROJECT, budget: null }],
        link: { method: "Same name after normalizing", score: 1 },
      },
    });
    renderAt("#/contractor/c-0000000001");

    fireEvent.click(await screen.findByRole("tab", { name: "Projects (1)" }));
    const link = await screen.findByRole("link", {
      name: "Construction of Example Road",
    });

    expect(link.closest("li")?.textContent).toContain("? Unknown");
  });
});

describe("missing data", () => {
  it("says so when the facts about the build do not load", async () => {
    vi.mocked(loadMeta).mockRejectedValue(new Error("boom"));
    renderAt("#/");

    expect(await screen.findByRole("alert")).toBeTruthy();
  });
});

const SAMPLE_ADDITION: CaseFile["additions"][number] = {
  id: "add-1",
  text: "A sample finding of this tab",
  citation: "A sample page",
  confidence: "unverified",
  added: "2026-12-01",
};

function answerBox(): HTMLElement {
  return screen.getByRole("textbox", { name: "Your answer" });
}

describe("the focus on a case page", () => {
  it("stays on the button that saved the answer, which saves nothing more", async () => {
    await openStoredCase(STORED_CASE);
    fireEvent.change(answerBox(), { target: { value: "Two" } });
    const button = screen.getByRole("button", { name: "Save the answer" });
    act(() => button.focus());

    fireEvent.click(button);

    expect(document.activeElement).toBe(button);
    expect(button.textContent).toBe("Saved");
    expect(button.getAttribute("aria-disabled")).toBe("true");
    expect(button.hasAttribute("disabled")).toBe(false);

    const setItem = vi.spyOn(Storage.prototype, "setItem");
    fireEvent.click(button);
    expect(setItem).not.toHaveBeenCalled();
  });

  it("saves nothing on a click of Saved before the visitor types", async () => {
    await openStoredCase(STORED_CASE);
    const setItem = vi.spyOn(Storage.prototype, "setItem");

    fireEvent.click(screen.getByRole("button", { name: "Saved" }));

    expect(setItem).not.toHaveBeenCalled();
  });

  it("goes to the heading of the additions after Remove", async () => {
    await openStoredCase({ ...STORED_CASE, additions: [SAMPLE_ADDITION] });
    const remove = screen.getByRole("button", { name: "Remove" });
    act(() => remove.focus());

    fireEvent.click(remove);

    expect(screen.queryByText(SAMPLE_ADDITION.text)).toBeNull();
    expect(document.activeElement).toBe(
      screen.getByRole("heading", { name: "What you added" }),
    );
  });
});

/** Reads a file of the export. */
function textOf(blob: Blob): Promise<string> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.readAsText(blob);
  });
}

describe("the export of a case file that another tab changes", () => {
  const originalCreate = URL.createObjectURL;
  const originalRevoke = URL.revokeObjectURL;
  const create = vi.fn((_object: Blob | MediaSource) => "blob:test");

  beforeEach(() => {
    create.mockClear();
    URL.createObjectURL = create;
    URL.revokeObjectURL = () => {};
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
  });

  afterEach(() => {
    URL.createObjectURL = originalCreate;
    URL.revokeObjectURL = originalRevoke;
  });

  it("holds what the other tab stored after the page opened", async () => {
    await openStoredCase(STORED_CASE);
    storeCase({
      ...STORED_CASE,
      additions: [{ ...SAMPLE_ADDITION, text: "A finding of the other tab" }],
    });

    fireEvent.click(
      screen.getByRole("button", { name: "Export with every source" }),
    );

    const blob = create.mock.calls[0]?.[0];
    if (!(blob instanceof Blob)) throw new Error("no exported file");
    expect(await textOf(blob)).toContain("A finding of the other tab");
  });
});

describe("a case page whose save the browser refuses", () => {
  const NOT_STORED =
    "This browser did not store the case file. Export it before you close this tab.";

  // A save that the browser refused stays in the memory of the application, so a good save clears it.
  afterEach(() => {
    vi.restoreAllMocks();
    deviceStorage.setItem(CASES_KEY, "[]");
    deviceStorage.setItem("ph-money-trail.current-case.v1", "");
    window.localStorage.clear();
  });

  function refuseSaves() {
    return vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("The storage is full.", "QuotaExceededError");
    });
  }

  it.each([
    {
      change: "typed note",
      act: () => {
        fireEvent.change(notesBox(), { target: { value: "Ask next week" } });
      },
    },
    {
      change: "saved answer",
      act: () => {
        fireEvent.change(answerBox(), { target: { value: "Two" } });
        fireEvent.click(
          screen.getByRole("button", { name: "Save the answer" }),
        );
      },
    },
  ])(
    "warns after a $change, until a later save works",
    async ({ act: change }) => {
      await openStoredCase(STORED_CASE);
      const refused = refuseSaves();

      change();

      expect(screen.getByRole("alert").textContent).toBe(NOT_STORED);

      refused.mockRestore();
      fireEvent.change(notesBox(), { target: { value: "A later note" } });

      expect(screen.queryByText(NOT_STORED)).toBeNull();
    },
  );

  it("shows no warning while the browser stores each save", async () => {
    await openStoredCase(STORED_CASE);

    fireEvent.change(notesBox(), { target: { value: "Ask next week" } });

    expect(screen.queryByText(NOT_STORED)).toBeNull();
  });
});

describe("Show more patterns", () => {
  it("puts the focus on the first control of the first new pattern", async () => {
    vi.mocked(loadFlags).mockResolvedValue({
      total: 25,
      flags: Array.from({ length: 25 }, (_, index) =>
        flagOfYear(2024, `flag-${index}`),
      ),
    });
    renderAt("#/patterns/contractor-share");
    const more = await screen.findByRole("button", {
      name: "Show more patterns",
    });
    act(() => more.focus());

    fireEvent.click(more);

    const cards = screen.getAllByTestId("pattern");
    expect(cards).toHaveLength(25);
    const first = cards[20]?.querySelector("a, button, summary");
    expect(first).toBeTruthy();
    expect(document.activeElement).toBe(first);
  });
});

describe("a project of a contractor with partners", () => {
  const NO_PAGE =
    "No contractor on PhilGEPS has this name, so the name has no page.";
  const WITHHELD = "Name withheld: it reads like the name of a person";

  async function openWithPartners() {
    vi.mocked(loadProject).mockResolvedValue({
      ...PROJECT,
      contractorName: "Sample Road Builders / Sample Bridge Works",
      contractorId: null,
      contractorLink: null,
      partners: [
        {
          name: "Sample Road Builders",
          contractorId: "c-0000000007",
          link: { method: "Same name after normalizing", score: 1 },
        },
        { name: "Sample Bridge Works", contractorId: null, link: null },
        { name: WITHHELD, contractorId: null, link: null },
      ],
    });
    renderAt("#/project/24XX0001");
    await screen.findByTestId("answer");
    return within(detailOf("Contractor"));
  }

  it("links a partner with a page, with the method of the link", async () => {
    const value = await openWithPartners();

    const link = value.getByRole("link", { name: "Sample Road Builders" });
    expect(link.getAttribute("href")).toBe("#/contractor/c-0000000007");
    const line = link.parentElement?.textContent;
    expect(line).toContain(
      "Link: Same name after normalizing. Score 1.00 of 1.",
    );
    expect(line).not.toContain("Sample Bridge Works");
  });

  it("says on the line of a partner with no page why it has none", async () => {
    const value = await openWithPartners();

    const line = value.getByText(NO_PAGE).parentElement?.textContent;
    expect(line).toContain("Sample Bridge Works");
    expect(line).not.toContain("Sample Road Builders");
    expect(line).not.toContain(WITHHELD);
  });

  it("shows only the text of a withheld partner", async () => {
    const value = await openWithPartners();

    expect(value.getByText(WITHHELD).textContent).toBe(WITHHELD);
    expect(value.queryByRole("link", { name: WITHHELD })).toBeNull();
  });
});
