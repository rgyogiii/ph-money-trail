import {
  type BuildMeta,
  type OverviewFile,
  type SourceSnapshot,
} from "@ph-money-trail/pipeline/model/files";
import {
  type ContractorOffice,
  type ContractorRecord,
  type ContractorShare,
  type FlagRecord,
  type OfficeRecord,
  type OfficeYear,
} from "@ph-money-trail/pipeline/model/records";
import {
  act,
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

vi.mock("../data/load");

const OFFICE_ID = "a-00-001";
const OFFICE_PAGE = "#/office/a-00-001/2024";
const OFFICE_GRAPH = "#/graph/office/a-00-001/2024";
const CONTRACTOR_PAGE = "#/contractor/c-0000000001";
const CONTRACTOR_GRAPH = "#/graph/contractor/c-0000000001";
const OFFICE_LIST = "Contractors with the largest sums";
const CONTRACTOR_LIST = "Offices that gave it the most";
const RULE_LIST = "#/patterns";
const SHARE_RULE_PAGE = "#/patterns/contractor-share";
/** The title of the rule `contractor-share`. */
const SHARE_RULE = "One contractor with half of an office's awards";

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
  projectOffice: { id: OFFICE_ID, name: "Department of Example Affairs" },
};

const LUNTIAN: ContractorShare = {
  id: "c-0000000001",
  name: "Luntian Builders",
  total: 70_000_000,
  count: 38,
};

function yearWith(year: number): OfficeYear {
  return {
    year,
    budgetLaw: null,
    audit: null,
    awards: {
      total: 100_000_000,
      count: 50,
      contractors: 1,
      unnamed: 0,
      unknownAmount: 0,
      top: [LUNTIAN],
      largest: [],
    },
  };
}

const OFFICE: OfficeRecord = {
  id: OFFICE_ID,
  name: "Department of Example Affairs",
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
  years: [yearWith(2024), yearWith(2022)],
  undatedAwards: 0,
  flags: [],
  flagCount: 0,
};

const WATER: ContractorOffice = {
  id: "o-0000000002",
  name: "Example Town Water Office",
  total: 70_000_000,
  count: 38,
  firstYear: 2019,
  lastYear: 2024,
};

const WATER_RECORD: OfficeRecord = {
  ...OFFICE,
  id: WATER.id,
  name: WATER.name,
  years: [yearWith(2024)],
};

const CONTRACTOR: ContractorRecord = {
  id: LUNTIAN.id,
  name: LUNTIAN.name,
  spellings: [{ name: LUNTIAN.name, count: 38 }],
  total: 70_000_000,
  count: 38,
  unknownAmount: 0,
  years: [{ year: 2024, total: 70_000_000, count: 38 }],
  offices: [WATER],
  officeCount: 1,
  largest: [],
  possible: [],
  partners: [],
  jointProjects: null,
  projects: null,
  flags: [],
  flagCount: 0,
};

const FLAG: FlagRecord = {
  id: "contractor-share:a-00-001:c-0000000001:2024",
  rule: "contractor-share",
  officeId: OFFICE_ID,
  officeName: "Department of Example Affairs",
  contractorId: LUNTIAN.id,
  contractorName: LUNTIAN.name,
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
  document.documentElement.scrollTop = 0;

  vi.mocked(loadMeta).mockResolvedValue(META);
  vi.mocked(loadOverview).mockResolvedValue(OVERVIEW);
  vi.mocked(loadOffice).mockImplementation(
    async (id) =>
      [OFFICE, WATER_RECORD].find((record) => record.id === id) ?? null,
  );
  vi.mocked(loadContractor).mockImplementation(async (id) =>
    id === CONTRACTOR.id ? CONTRACTOR : null,
  );
  vi.mocked(loadProject).mockResolvedValue(null);
  vi.mocked(loadOfficeSearch).mockResolvedValue([]);
  vi.mocked(loadContractorIndex).mockResolvedValue({
    stop: [],
    shards: [],
    contractors: 0,
  });
  vi.mocked(loadContractorShard).mockResolvedValue([]);
  vi.mocked(loadCoverage).mockResolvedValue([]);
  vi.mocked(loadFlagIndex).mockResolvedValue([
    { rule: "contractor-share", total: 1 },
  ]);
  vi.mocked(loadFlags).mockImplementation(async (rule) =>
    rule === "contractor-share"
      ? { total: 1, flags: [FLAG] }
      : { total: 0, flags: [] },
  );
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

/** Renders the first page of a visit. `replaceState` sets the address with no `hashchange` and no new entry. */
function visit(hash: string) {
  window.history.replaceState(null, "", hash);
  return render(<App />);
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

function scrollTo(position: number) {
  document.documentElement.scrollTop = position;
}

function scrollPosition(): number {
  return document.documentElement.scrollTop;
}

function panel(): HTMLElement {
  return screen.getByRole("complementary", { name: "Details" });
}

async function follow(link: HTMLElement) {
  fireEvent.click(link);
  await navigationEnds();
}

function panelLink(name: string): HTMLElement {
  return within(panel()).getByRole("link", { name });
}

function listOf(name: string): Promise<HTMLElement> {
  return screen.findByRole("list", { name });
}

function contractorPage(): Promise<HTMLElement> {
  return screen.findByRole("tablist", { name: "More about this contractor" });
}

function officePageOf(year: number): Promise<HTMLElement> {
  return screen.findByRole("heading", {
    level: 1,
    name: `Where did this office's money go in ${year}?`,
  });
}

/** The office graph, after the panel has the record of its contractor. */
async function visitOfficeGraph() {
  visit(OFFICE_GRAPH);
  await listOf(OFFICE_LIST);
  await within(panel()).findByText("Across the government");
}

async function visitContractorGraph() {
  visit(CONTRACTOR_GRAPH);
  await listOf(CONTRACTOR_LIST);
}

/** Picks another year of the office with the year picker of its page. */
async function chooseYear(year: number) {
  fireEvent.change(screen.getByRole("combobox", { name: "Year" }), {
    target: { value: String(year) },
  });
  await navigationEnds();
  await officePageOf(year);
}

describe("the scroll position after a link", () => {
  it.each([
    {
      from: "the office graph",
      to: "the contractor graph",
      open: visitOfficeGraph,
      link: "See its offices as a graph",
      arrived: () => listOf(CONTRACTOR_LIST),
      hash: CONTRACTOR_GRAPH,
    },
    {
      from: "the contractor graph",
      to: "the office graph",
      open: visitContractorGraph,
      link: "See its contractors as a graph",
      arrived: () => listOf(OFFICE_LIST),
      hash: "#/graph/office/o-0000000002/2024",
    },
    {
      from: "the office graph",
      to: "the contractor's page",
      open: visitOfficeGraph,
      link: "Open its page",
      arrived: contractorPage,
      hash: CONTRACTOR_PAGE,
    },
  ])(
    "is at the top after the link from $from to $to",
    async ({ open, link, arrived, hash }) => {
      await open();
      scrollTo(600);

      await follow(panelLink(link));
      await arrived();

      expect(window.location.hash).toBe(hash);
      expect(scrollPosition()).toBe(0);
    },
  );
});

describe("the scroll position that the app keeps", () => {
  it("stays through a change to another year of the same office", async () => {
    visit(OFFICE_PAGE);
    await officePageOf(2024);
    scrollTo(600);

    await chooseYear(2022);

    expect(window.location.hash).toBe("#/office/a-00-001/2022");
    expect(scrollPosition()).toBe(600);
  });

  it("stays on Back from the contractor graph to the office graph", async () => {
    await visitOfficeGraph();
    scrollTo(600);
    await follow(panelLink("See its offices as a graph"));
    await listOf(CONTRACTOR_LIST);
    scrollTo(300);

    act(() => window.history.back());
    await listOf(OFFICE_LIST);
    await navigationEnds();

    expect(window.location.hash).toBe(OFFICE_GRAPH);
    expect(scrollPosition()).toBe(300);
  });

  it("stays on Back to the office page after a change of the year", async () => {
    visit(OFFICE_PAGE);
    await officePageOf(2024);
    await chooseYear(2022);
    const list = await listOf(OFFICE_LIST);
    fireEvent.click(
      within(list).getByRole("button", { name: /Luntian Builders/ }),
    );
    await follow(panelLink("Open its page"));
    await contractorPage();
    scrollTo(300);

    act(() => window.history.back());
    await officePageOf(2022);
    await navigationEnds();

    expect(window.location.hash).toBe("#/office/a-00-001/2022");
    expect(scrollPosition()).toBe(300);
  });

  it("stays on the first page of a visit", async () => {
    scrollTo(250);

    await visitOfficeGraph();
    await navigationEnds();

    expect(scrollPosition()).toBe(250);
  });
});

function ruleListPage(): Promise<HTMLElement> {
  return screen.findByRole("heading", {
    level: 1,
    name: "Which patterns do the rules look for?",
  });
}

/** The page of one rule. Its pickers show at once, so its list of patterns can still be on its way. */
function rulePage(): Promise<HTMLElement> {
  return screen.findByRole("combobox", { name: "Rule" });
}

/** The rule that the picker of a rule's page shows. */
function chosenRule(): string {
  return screen.getByRole<HTMLSelectElement>("combobox", { name: "Rule" })
    .value;
}

/** Opens the list of rules, scrolls down and follows the link of one rule. */
async function followRuleLink() {
  visit(RULE_LIST);
  await ruleListPage();
  scrollTo(600);
  await follow(screen.getByRole("link", { name: SHARE_RULE }));
  await rulePage();
}

describe("the scroll position on the patterns pages", () => {
  it("is at the top after the link from the list of rules to a rule", async () => {
    await followRuleLink();

    expect(window.location.hash).toBe(SHARE_RULE_PAGE);
    expect(chosenRule()).toBe("contractor-share");
    expect(scrollPosition()).toBe(0);
  });

  it("is at the top after the address changes from a rule to the list of rules", async () => {
    visit(SHARE_RULE_PAGE);
    await rulePage();
    scrollTo(600);

    act(() => {
      window.location.hash = RULE_LIST;
    });
    await navigationEnds();
    await ruleListPage();

    expect(window.location.hash).toBe(RULE_LIST);
    expect(scrollPosition()).toBe(0);
  });

  it("stays through a change to another rule with the rule picker", async () => {
    visit(SHARE_RULE_PAGE);
    await rulePage();
    scrollTo(600);

    fireEvent.change(screen.getByRole("combobox", { name: "Rule" }), {
      target: { value: "split-awards" },
    });
    await navigationEnds();
    await rulePage();

    expect(window.location.hash).toBe("#/patterns/split-awards");
    expect(chosenRule()).toBe("split-awards");
    expect(scrollPosition()).toBe(600);
  });

  it("stays on Back from a rule to the list of rules", async () => {
    await followRuleLink();
    scrollTo(300);

    act(() => window.history.back());
    await ruleListPage();
    await navigationEnds();

    expect(window.location.hash).toBe(RULE_LIST);
    expect(scrollPosition()).toBe(300);
  });
});

const SEARCH_BOX = "Name of an office or a contractor";
const BUDGET_HEADING_2024 = "Where does the national budget of 2024 go?";
const THEME_BUTTON = /^Switch to (dark|light) mode$/;

function heading(name: string): Promise<HTMLElement> {
  return screen.findByRole("heading", { level: 1, name });
}

function searchHeading(words: string): Promise<HTMLElement> {
  return heading(`Which offices and contractors match "${words}"?`);
}

/** Gives an element the focus, as a keyboard user does before a press. */
function focusOn(element: HTMLElement) {
  act(() => element.focus());
}

/** Changes the address, as a typed address does. */
async function openAddress(hash: string) {
  act(() => {
    window.location.hash = hash;
  });
  await navigationEnds();
}

function navLink(name: string): HTMLElement {
  const nav = screen.getByRole("navigation", { name: "Main" });
  return within(nav).getByRole("link", { name });
}

function main(): HTMLElement {
  return screen.getByRole("main");
}

describe("the title of the browser tab", () => {
  beforeEach(() => {
    document.title = "";
  });

  it.each([
    {
      page: "an office page",
      hash: OFFICE_PAGE,
      title: "Department of Example Affairs | PH Money Trail",
    },
    {
      page: "a contractor page",
      hash: CONTRACTOR_PAGE,
      title: `${LUNTIAN.name} | PH Money Trail`,
    },
    {
      page: "the list of rules",
      hash: RULE_LIST,
      title: "Which patterns do the rules look for? | PH Money Trail",
    },
    {
      page: "the start page",
      hash: "#/",
      title: `${BUDGET_HEADING_2024} | PH Money Trail`,
    },
    {
      page: "the address of no office",
      hash: "#/office/a-99-999",
      title: "No office has this address | PH Money Trail",
    },
    {
      page: "an unknown address",
      hash: "#/no-such-address",
      title: "No page has this address | PH Money Trail",
    },
  ])("is '$title' on $page", async ({ hash, title }) => {
    visit(hash);

    await waitFor(() => expect(document.title).toBe(title));
  });

  it("follows the page that a link opens", async () => {
    visit(OFFICE_PAGE);
    await officePageOf(2024);

    await follow(navLink("Patterns"));
    await ruleListPage();

    await waitFor(() =>
      expect(document.title).toBe(
        "Which patterns do the rules look for? | PH Money Trail",
      ),
    );
  });

  const OFFICE_TITLE = "Department of Example Affairs | PH Money Trail";

  /** Opens the office page and waits until the tab has its name. */
  async function visitTitledOffice() {
    visit(OFFICE_PAGE);
    await officePageOf(2024);
    await waitFor(() => expect(document.title).toBe(OFFICE_TITLE));
  }

  it("is the site name while the next page loads, then has its name", async () => {
    let arrive: () => void = () => {};
    const later = new Promise<ContractorRecord>((resolve) => {
      arrive = () => resolve(CONTRACTOR);
    });
    vi.mocked(loadContractor).mockImplementation(() => later);
    await visitTitledOffice();

    await openAddress(CONTRACTOR_PAGE);

    expect(document.title).toBe("PH Money Trail");

    await act(async () => arrive());
    await contractorPage();

    await waitFor(() =>
      expect(document.title).toBe(`${LUNTIAN.name} | PH Money Trail`),
    );
  });

  it("is the site name when the data file of the next page fails", async () => {
    vi.mocked(loadContractor).mockRejectedValue(new Error("boom"));
    await visitTitledOffice();

    await openAddress(CONTRACTOR_PAGE);
    await screen.findByRole("alert");

    expect(document.title).toBe("PH Money Trail");
  });

  it("keeps the office name through a change of only the year", async () => {
    await visitTitledOffice();

    await chooseYear(2022);

    expect(document.title).toBe(OFFICE_TITLE);
  });
});

describe("the focus after a change of the page", () => {
  it("goes to the main part after a link of the header", async () => {
    visit(OFFICE_PAGE);
    await officePageOf(2024);
    const link = navLink("Patterns");
    focusOn(link);

    await follow(link);
    await ruleListPage();

    expect(document.activeElement).toBe(main());
    expect(main().getAttribute("tabindex")).toBe("-1");
  });

  it("goes to the main part after a link that goes away with its page", async () => {
    await visitOfficeGraph();
    const link = panelLink("Open its page");
    focusOn(link);

    await follow(link);
    await contractorPage();

    expect(document.activeElement).toBe(main());
  });

  it("goes to the main part when the address changes to another page", async () => {
    visit(OFFICE_PAGE);
    await officePageOf(2024);

    await openAddress(RULE_LIST);
    await ruleListPage();

    expect(document.activeElement).toBe(main());
  });

  it.each([
    {
      by: "the Search button",
      send: () => {
        const button = screen.getByRole("button", { name: "Search" });
        focusOn(button);
        fireEvent.click(button);
      },
    },
    {
      by: "the text field",
      send: () => {
        const field = screen.getByRole("searchbox", { name: SEARCH_BOX });
        fireEvent.submit(field.closest("form") ?? field);
      },
    },
  ])(
    "goes to the main part after a search from the start page with $by",
    async ({ send }) => {
      visit("#/");
      await heading(BUDGET_HEADING_2024);
      const box = screen.getByRole("searchbox", { name: SEARCH_BOX });
      focusOn(box);
      fireEvent.change(box, { target: { value: "luntian" } });

      send();
      await navigationEnds();
      await searchHeading("luntian");

      expect(window.location.hash).toBe("#/search/luntian");
      expect(document.activeElement).toBe(main());
    },
  );

  it.each([
    { hash: "#/", title: BUDGET_HEADING_2024 },
    { hash: RULE_LIST, title: "Which patterns do the rules look for?" },
    {
      hash: OFFICE_PAGE,
      title: "Where did this office's money go in 2024?",
    },
  ])(
    "stays on the body on the first load of $hash",
    async ({ hash, title }) => {
      visit(hash);
      await heading(title);
      await navigationEnds();

      expect(document.activeElement).toBe(document.body);
    },
  );

  it("stays on a control of the header when only the search words change", async () => {
    visit("#/search/water");
    await searchHeading("water");
    const button = screen.getByRole("button", { name: THEME_BUTTON });
    focusOn(button);

    await openAddress("#/search/office");
    await searchHeading("office");

    expect(document.activeElement).toBe(button);
  });

  it("stays on the year picker of the start page after a change of the year", async () => {
    vi.mocked(loadOverview).mockResolvedValue({
      ...OVERVIEW,
      agencies: OVERVIEW.agencies.map((item) => ({
        ...item,
        years: [
          ...item.years,
          [2023, 900_000_000, 800_000_000, 400_000_000, 0, 0],
        ],
      })),
    });
    visit("#/");
    await heading(BUDGET_HEADING_2024);
    const picker = screen.getByRole("combobox", { name: "Year" });
    focusOn(picker);

    fireEvent.change(picker, { target: { value: "2023" } });
    await navigationEnds();
    await heading("Where does the national budget of 2023 go?");

    expect(document.activeElement).toBe(
      screen.getByRole("combobox", { name: "Year" }),
    );
  });
});

describe("a change of the rule with the rule picker", () => {
  const LOADING = "Loading the records…";

  function flagsOf(count: number): Array<FlagRecord> {
    return Array.from({ length: count }, (_, index) => ({
      ...FLAG,
      id: `flag-${index}`,
    }));
  }

  function cards(): Array<HTMLElement> {
    return screen.queryAllByTestId("pattern");
  }

  function yearPicker(): HTMLSelectElement {
    return screen.getByRole<HTMLSelectElement>("combobox", { name: "Year" });
  }

  /** Opens a rule with all of its 25 patterns of 2024 shown, then picks another rule whose list is still on its way. */
  async function pickAnotherRule() {
    let arrive: () => void = () => {};
    const other = new Promise<{ total: number; flags: Array<FlagRecord> }>(
      (resolve) => {
        arrive = () => resolve({ total: 22, flags: flagsOf(22) });
      },
    );
    vi.mocked(loadFlags).mockImplementation((rule) =>
      rule === "contractor-share"
        ? Promise.resolve({ total: 25, flags: flagsOf(25) })
        : other,
    );
    visit(SHARE_RULE_PAGE);
    const picker = await rulePage();
    // The year is an option only after the first list is there. The other rule's list must stay on its way.
    await screen.findByRole("option", { name: "2024" });
    fireEvent.change(yearPicker(), { target: { value: "2024" } });
    fireEvent.click(screen.getByRole("button", { name: "Show more patterns" }));
    expect(cards()).toHaveLength(25);
    focusOn(picker);

    fireEvent.change(picker, { target: { value: "split-awards" } });
    await navigationEnds();

    return { picker, arrive };
  }

  it("keeps the picker and its focus while the new list loads", async () => {
    const { picker } = await pickAnotherRule();

    expect(loadFlags).toHaveBeenCalledWith("split-awards");
    expect(screen.queryByRole("combobox", { name: "Rule" })).toBe(picker);
    expect(chosenRule()).toBe("split-awards");
    expect(document.activeElement).toBe(picker);
  });

  it("keeps the focus on the picker after the new list, which starts again", async () => {
    const { picker, arrive } = await pickAnotherRule();

    await act(async () => arrive());

    expect(screen.queryByText(LOADING)).toBeNull();
    expect(screen.queryByRole("combobox", { name: "Rule" })).toBe(picker);
    expect(document.activeElement).toBe(picker);
    expect(yearPicker().value).toBe("all");
    expect(cards()).toHaveLength(20);
  });

  it.each([
    {
      by: "the rule picker",
      open: async (rule: string) => {
        fireEvent.change(screen.getByRole("combobox", { name: "Rule" }), {
          target: { value: rule },
        });
        await navigationEnds();
      },
    },
    {
      by: "the address",
      open: (rule: string) => openAddress(`#/patterns/${rule}`),
    },
  ])(
    "shows every year again on the way back to a rule by $by",
    async ({ open }) => {
      const flags = [
        ...flagsOf(2),
        { ...FLAG, id: "flag-of-2023", year: 2023 },
      ];
      vi.mocked(loadFlags).mockImplementation(async (rule) =>
        rule === "contractor-share"
          ? { total: 3, flags }
          : { total: 0, flags: [] },
      );
      visit(SHARE_RULE_PAGE);
      await rulePage();
      await screen.findByRole("option", { name: "2024" });
      fireEvent.change(yearPicker(), { target: { value: "2024" } });
      expect(cards()).toHaveLength(2);

      await open("split-awards");
      await open("contractor-share");
      // The picker has the years only after the list of the rule is there again.
      await screen.findByRole("option", { name: "2023" });

      expect(yearPicker().value).toBe("all");
      expect(cards()).toHaveLength(3);
    },
  );
});
