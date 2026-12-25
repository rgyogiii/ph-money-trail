import {
  type BuildMeta,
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
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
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
  loadOffice,
  loadOfficeSearch,
  loadOverview,
  loadProject,
} from "../data/load";
import { type CaseFile } from "../lib/cases";

vi.mock("../data/load");

const SEARCH_NAME = "Name of an office or a contractor";
const NOTICE = "An independent project. Not a government website.";
const CASES_KEY = "ph-money-trail.cases.v1";
const PATTERNS_FIGURE = "Patterns to look at";
const SEE_PATTERNS = "See patterns";
const THEME_BUTTON = /^Switch to (dark|light) mode$/;
const AGENCY_NAME = "Department of Example Affairs";
const BUDGET_HEADING = "Where does the national budget of 2024 go?";

const OFFICE_PAGE = "#/office/a-00-001/2024";
const CONTRACTOR_PAGE = "#/contractor/c-0000000001";
const PROJECT_PAGE = "#/project/24XX0001";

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
  years: [
    {
      year: 2024,
      budgetLaw: 12_440_000_000,
      audit: null,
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
  years: [{ year: 2024, total: 88_500_000, count: 42 }],
  offices: [],
  officeCount: 5,
  largest: [],
  possible: [],
  partners: [],
  jointProjects: null,
  projects: {
    count: 12,
    total: 1_200_000_000,
    ongoing: 0,
    largest: [],
    link: { method: "Same name after normalizing", score: 1 },
  },
  flags: [],
  flagCount: 0,
};

/** A completed project at 85%, so its page shows one pattern. */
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

const STORED_CASE: CaseFile = {
  id: "case-stored",
  title: "Sample stored case",
  created: "2026-12-01",
  updated: "2026-12-01",
  subject: {
    kind: "office",
    id: "a-00-001",
    name: AGENCY_NAME,
    href: "#/office/a-00-001",
  },
  facts: [],
  cautions: [],
  questions: [],
  additions: [],
  notes: "",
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
  vi.mocked(loadCoverage).mockResolvedValue([]);
  vi.mocked(loadCleaning).mockResolvedValue({
    read: 10,
    kept: 9,
    withheld: 1,
    rules: [],
  });
  vi.mocked(loadFlagIndex).mockResolvedValue([
    { rule: "contractor-share", total: 1 },
  ]);
  vi.mocked(loadFlags).mockResolvedValue({ total: 1, flags: [FLAG] });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

async function renderAt(hash: string) {
  window.location.hash = hash;
  render(<App />);
  await screen.findByRole("heading", { level: 1 });
}

/** The header that holds the main navigation. */
function pageHeader(): HTMLElement {
  const header = screen
    .getByRole("navigation", { name: "Main" })
    .closest("header");
  if (header == null) throw new Error("no header");
  return header;
}

function searchField(): HTMLElement {
  return screen.getByRole("searchbox", { name: SEARCH_NAME });
}

function isAfter(earlier: Element, later: Element): boolean {
  const position = earlier.compareDocumentPosition(later);
  return (position & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
}

const PAGES = [
  { hash: "#/" },
  { hash: "#/search/sample" },
  { hash: "#/offices" },
  { hash: "#/patterns" },
  { hash: "#/sources" },
  { hash: OFFICE_PAGE },
];

describe("the search box", () => {
  it.each(PAGES)("has no button named Search on $hash", async ({ hash }) => {
    await renderAt(hash);

    expect(searchField()).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Search" })).toBeNull();
  });

  it("asks a phone keyboard for a search key", async () => {
    await renderAt("#/sources");

    expect(searchField().getAttribute("enterkeyhint")).toBe("search");
  });

  it("holds a decorative icon inside the search landmark", async () => {
    await renderAt("#/sources");

    // The test library gives the `search` element no role, so the selector names the element too.
    const landmark = searchField().closest('search, [role="search"]');
    expect(landmark).not.toBeNull();
    expect(landmark?.querySelector('svg[aria-hidden="true"]')).not.toBeNull();
  });

  it("opens the results of the words when the form is submitted", async () => {
    await renderAt("#/sources");
    const field = searchField();
    fireEvent.change(field, { target: { value: "sample" } });

    fireEvent.submit(field.closest("form") ?? field);

    expect(window.location.hash).toBe("#/search/sample");
  });
});

describe("the header", () => {
  it("keeps the name of the site as a link to the start page", async () => {
    await renderAt("#/sources");

    const name = within(pageHeader()).getByRole("link", {
      name: "PH Money Trail",
    });

    expect(name.getAttribute("href")).toBe("#/");
  });

  it.each(PAGES)(
    "holds the name, the search, the theme switch, the navigation and the notice in this order on $hash",
    async ({ hash }) => {
      await renderAt(hash);
      const header = within(pageHeader());
      const name = header.getByRole("link", { name: "PH Money Trail" });
      const search = header.getByRole("searchbox", { name: SEARCH_NAME });
      const theme = header.getByRole("button", { name: THEME_BUTTON });
      const nav = header.getByRole("navigation", { name: "Main" });
      const notice = header.getByText(NOTICE);

      expect(isAfter(name, search)).toBe(true);
      expect(isAfter(search, theme)).toBe(true);
      expect(isAfter(theme, nav)).toBe(true);
      expect(isAfter(nav, notice)).toBe(true);
    },
  );

  it.each(PAGES)(
    "shows the notice once, in the header and not in the footer, on $hash",
    async ({ hash }) => {
      await renderAt(hash);

      const text = document.body.textContent ?? "";
      expect(text.split(NOTICE)).toHaveLength(2);
      expect(pageHeader().textContent).toContain(NOTICE);
      expect(screen.getByRole("contentinfo").textContent).not.toContain(NOTICE);
    },
  );
});

const NAV_LINKS = [
  { title: "Home", href: "#/" },
  { title: "Patterns", href: "#/patterns" },
  { title: "Case files", href: "#/cases" },
  { title: "Sources and credits", href: "#/sources" },
];

/** The value of `aria-current` of each link of the main navigation, in the order of `NAV_LINKS`. */
function currentMarks(): Array<string | null> {
  const nav = within(screen.getByRole("navigation", { name: "Main" }));
  return NAV_LINKS.map((item) =>
    nav.getByRole("link", { name: item.title }).getAttribute("aria-current"),
  );
}

describe("the main navigation", () => {
  it("links to the start page, the patterns, the case files and the sources", async () => {
    await renderAt("#/");
    const nav = within(screen.getByRole("navigation", { name: "Main" }));

    for (const item of NAV_LINKS) {
      expect(
        nav.getByRole("link", { name: item.title }).getAttribute("href"),
      ).toBe(item.href);
    }
  });

  it("lists Home first, then the patterns, the case files and the sources", async () => {
    await renderAt("#/sources");
    const nav = within(screen.getByRole("navigation", { name: "Main" }));

    expect(nav.getAllByRole("link").map((link) => link.textContent)).toEqual(
      NAV_LINKS.map((item) => item.title),
    );
  });

  it.each([
    { hash: "#/patterns", marks: [null, "page", null, null] },
    { hash: "#/cases", marks: [null, null, "page", null] },
    { hash: "#/sources", marks: [null, null, null, "page"] },
    { hash: "#/patterns/low-spending", marks: [null, "true", null, null] },
    { hash: "#/case/case-stored", marks: [null, null, "true", null] },
    { hash: "#/", marks: ["page", null, null, null] },
    { hash: "", marks: ["page", null, null, null] },
    // The start page with a year in the address.
    { hash: "#/budget/2024", marks: ["true", null, null, null] },
    // A search shows its results and not the start page.
    { hash: "#/search/sample", marks: [null, null, null, null] },
    { hash: "#/offices", marks: [null, null, null, null] },
  ])(
    "marks the open part of the site on the address '$hash'",
    async ({ hash, marks }) => {
      window.localStorage.setItem(CASES_KEY, JSON.stringify([STORED_CASE]));

      await renderAt(hash);

      expect(currentMarks()).toEqual(marks);
    },
  );

  it.each([{ hash: "#/patterns" }, { hash: "#/cases" }, { hash: "#/sources" }])(
    "opens the start page with a click on Home from $hash",
    async ({ hash }) => {
      await renderAt(hash);
      const nav = within(screen.getByRole("navigation", { name: "Main" }));

      fireEvent.click(nav.getByRole("link", { name: "Home" }));

      expect(
        await screen.findByRole("heading", { level: 1, name: BUDGET_HEADING }),
      ).toBeTruthy();
      expect(window.location.hash).toBe("#/");
    },
  );
});

/** Waits for the key figures. The start page has a title before its budget loads. */
async function findFigures() {
  await screen.findByRole("list", { name: "Key figures" });
}

/** The key figure "Patterns to look at". */
function patternsFigure(): HTMLElement {
  const list = screen.getByRole("list", { name: "Key figures" });
  const item = within(list)
    .getAllByRole("listitem")
    .find((entry) => entry.textContent?.includes(PATTERNS_FIGURE));
  if (item == null) throw new Error("no figure of the patterns");
  return item;
}

const WITH_PATTERNS = [
  {
    page: "an office",
    hash: OFFICE_PAGE,
    flagCount: 1,
    tab: "Patterns (1)",
  },
  {
    page: "a contractor",
    hash: CONTRACTOR_PAGE,
    flagCount: 1204,
    tab: "Patterns (1,204)",
  },
];

/** Opens a record page whose record has one held pattern of `flagCount` in all. */
async function openFlagged(hash: string, flagCount: number) {
  vi.mocked(loadOffice).mockResolvedValue({
    ...OFFICE,
    flags: [FLAG],
    flagCount,
  });
  vi.mocked(loadContractor).mockResolvedValue({
    ...CONTRACTOR,
    flags: [FLAG],
    flagCount,
  });
  await renderAt(hash);
  await findFigures();
}

/** Asserts that the tab is selected and has the focus. */
async function expectOpened(name: string) {
  const tab = screen.getByRole("tab", { name });
  await waitFor(() => {
    expect(tab.getAttribute("aria-selected")).toBe("true");
    expect(document.activeElement).toBe(tab);
  });
}

describe("the figure of the patterns", () => {
  it.each([
    { page: "the start", hash: "#/" },
    { page: "an office", hash: OFFICE_PAGE },
    { page: "a contractor", hash: CONTRACTOR_PAGE },
    { page: "a project", hash: PROJECT_PAGE },
  ])("has a label that is no link on the page of $page", async ({ hash }) => {
    await openFlagged(hash, 1);

    expect(
      within(patternsFigure()).queryByRole("link", { name: PATTERNS_FIGURE }),
    ).toBeNull();
  });

  it("links to the patterns with See patterns on the start page", async () => {
    await renderAt("#/");
    await findFigures();

    const link = within(patternsFigure()).getByRole("link", {
      name: SEE_PATTERNS,
    });
    expect(link.getAttribute("href")).toBe("#/patterns");
    expect(within(patternsFigure()).queryByRole("button")).toBeNull();
  });

  it.each(WITH_PATTERNS)(
    "opens and focuses the tab of the patterns from the page of $page",
    async ({ hash, flagCount, tab }) => {
      await openFlagged(hash, flagCount);
      expect(
        screen.getByRole("tab", { name: tab }).getAttribute("aria-selected"),
      ).toBe("false");

      fireEvent.click(
        within(patternsFigure()).getByRole("button", { name: SEE_PATTERNS }),
      );

      await expectOpened(tab);
    },
  );

  it.each(WITH_PATTERNS)(
    "opens the tab again after the visitor picks another one on the page of $page",
    async ({ hash, flagCount, tab }) => {
      await openFlagged(hash, flagCount);
      const see = () =>
        within(patternsFigure()).getByRole("button", { name: SEE_PATTERNS });
      fireEvent.click(see());
      await expectOpened(tab);
      fireEvent.click(screen.getByRole("tab", { name: "About this record" }));
      expect(
        screen.getByRole("tab", { name: tab }).getAttribute("aria-selected"),
      ).toBe("false");

      fireEvent.click(see());

      await expectOpened(tab);
    },
  );

  it.each([
    { page: "an office", hash: OFFICE_PAGE },
    { page: "a contractor", hash: CONTRACTOR_PAGE },
  ])("has no button on the page of $page with no pattern", async ({ hash }) => {
    await renderAt(hash);

    expect(within(patternsFigure()).queryByRole("button")).toBeNull();
  });

  it("has no link and no button on the page of a project", async () => {
    await renderAt(PROJECT_PAGE);
    const figure = within(patternsFigure());

    expect(figure.queryByRole("link", { name: SEE_PATTERNS })).toBeNull();
    expect(figure.queryByRole("button", { name: SEE_PATTERNS })).toBeNull();
  });
});
