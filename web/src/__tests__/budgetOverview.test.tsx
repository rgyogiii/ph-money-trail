import {
  type BuildMeta,
  type OverviewFile,
  type SourceSnapshot,
} from "@ph-money-trail/pipeline/model/files";
import { type OfficeRecord } from "@ph-money-trail/pipeline/model/records";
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
  loadContractorIndex,
  loadContractorShard,
  loadMeta,
  loadOffice,
  loadOfficeSearch,
  loadOverview,
} from "../data/load";

vi.mock("../data/load");

const AGENCY_NAME = "Department of Example Affairs";
const MAP = "Map of the budget";
const FIGURES = "Key figures";
const ALL_GROUPS = "Every department and fund";
const ALL_AGENCIES = "Every agency";
const ALL_FUNDS = "Every fund";
const MAP_HEADING = "The budget as a map";
const MAP_TEXT =
  "A larger box is a larger budget. The bar in a box shows how much of its assigned money was paid out. Click a box to go deeper.";
const SEARCH_HEADING = "Where did the money of a government office go?";
const DEPARTMENT_HEADING = "Where does its budget of 2024 go?";
const FUND_SENTENCE =
  "These are funds and not offices: the budget law files them under the code of another department.";
const BILLION = 1_000_000_000;
/** The width of the window in jsdom. */
const START_WIDTH = window.innerWidth;

function budgetHeading(year: number): string {
  return `Where does the national budget of ${year} go?`;
}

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

const EXAMPLE_OFFICE: OfficeRecord = {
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
      awards: null,
    },
  ],
  undatedAwards: 0,
  flags: [],
  flagCount: 0,
};

type Year = [
  number,
  number | null,
  number | null,
  number | null,
  number,
  number,
];

/** One year of an agency, with the amounts in billions of pesos. */
function yearIn(
  year: number,
  budgetLaw: number | null,
  assigned: number | null = null,
  paid: number | null = null,
): Year {
  const pesos = (value: number | null) =>
    value == null ? null : value * BILLION;
  return [year, pesos(budgetLaw), pesos(assigned), pesos(paid), 0, 0];
}

function group(id: string, name: string, isFund = false) {
  return { id, name, isFund };
}

function agency(id: string, name: string, groupId: string, years: Array<Year>) {
  return { id, name, groupId, years };
}

/** Ten departments of one agency each, to fill the map past its 12 boxes. */
const FILLERS = [
  ["09", 70],
  ["10", 60],
  ["11", 50],
  ["12", 40],
  ["13", 30],
  ["14", 20],
  ["15", 10],
  ["16", 9],
  ["17", 4],
  ["18", 3],
] as const;

function fillerName(id: string): string {
  return `Department of Filler ${id} Affairs`;
}

/**
 * 2024 has 16 parts: 14 with a budget above 0 (the sum is 886 billion), one with an unknown budget and one with a
 * budget of 0. 2023 has two parts, 2025 has one. 2022 has an audit and no budget law.
 */
const OVERVIEW: OverviewFile = {
  groups: [
    group("01-funds", "Special purpose funds", true),
    group("04-funds", "Automatic appropriations", true),
    group("07", "Department of Alpha Affairs"),
    group("08", "Department of Beta Affairs"),
    ...FILLERS.map(([id]) => group(id, fillerName(id))),
    group("20", "Department of Unpriced Affairs"),
    group("21", "Department of Zero Affairs"),
  ],
  agencies: [
    agency("a-01-101", "Example Calamity Fund", "01-funds", [
      yearIn(2024, 200),
    ]),
    agency("a-01-102", "Example Pension Fund", "01-funds", [yearIn(2024, 100)]),
    agency("a-04-101", "Example Debt Fund", "04-funds", [
      yearIn(2024, 80, 100, 90),
    ]),
    agency("a-07-001", "Alpha Office of the Secretary", "07", [
      yearIn(2022, null, 10, 5),
      yearIn(2023, 50, 50, 40),
      yearIn(2024, 60, 80, 60),
      yearIn(2025, 70),
    ]),
    agency("a-07-002", "Alpha Bureau", "07", [yearIn(2024, 40, 20, 3)]),
    agency("a-07-003", "Alpha Commission", "07", [yearIn(2024, 20, 50, null)]),
    agency("a-08-001", "Department of Beta Affairs", "08", [
      yearIn(2023, 45, 50, 25),
      yearIn(2024, 90, 100, 53),
    ]),
    ...FILLERS.map(([id, budget]) =>
      agency(`a-${id}-001`, fillerName(id), id, [yearIn(2024, budget)]),
    ),
    agency("a-20-001", "Department of Unpriced Affairs", "20", [
      yearIn(2024, null, 10, 5),
    ]),
    agency("a-21-001", "Department of Zero Affairs", "21", [yearIn(2024, 0)]),
  ],
  awards: [
    [2023, 0, 3],
    [2024, 22 * BILLION, 1234],
  ],
  topShares: [],
};

/** One department in 2024 for each budget, in billions of pesos. */
function overviewOf(budgets: ReadonlyArray<number>): OverviewFile {
  const rows = budgets.map((budget, i) => ({ id: String(30 + i), budget }));
  return {
    groups: rows.map(({ id }) => group(id, fillerName(id))),
    agencies: rows.map(({ id, budget }) =>
      agency(`a-${id}-001`, fillerName(id), id, [yearIn(2024, budget)]),
    ),
    awards: [],
    topShares: [],
  };
}

/** `count` budgets of 10 billion each. */
function equalBudgets(count: number): Array<number> {
  return Array.from({ length: count }, () => 10);
}

beforeEach(() => {
  vi.clearAllMocks();
  window.localStorage.clear();
  window.history.replaceState(null, "", "/");

  vi.mocked(loadMeta).mockResolvedValue(META);
  vi.mocked(loadOverview).mockResolvedValue(OVERVIEW);
  vi.mocked(loadOffice).mockImplementation(async (id) =>
    id === EXAMPLE_OFFICE.id ? EXAMPLE_OFFICE : null,
  );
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
  setWidth(START_WIDTH);
});

function setWidth(width: number) {
  Object.defineProperty(window, "innerWidth", {
    configurable: true,
    writable: true,
    value: width,
  });
}

/** Changes the width of the window as a visitor does: the new width, then the `resize` event. */
function resizeTo(width: number) {
  act(() => {
    setWidth(width);
    window.dispatchEvent(new Event("resize"));
  });
}

/** A length of the box that holds a link of the map, in percent of the map. */
function boxLength(
  anchor: HTMLElement,
  property: "left" | "top" | "width" | "height",
): number {
  const item = anchor.closest("li");
  if (item == null) throw new Error("the link is in no box");
  return Number.parseFloat(item.style.getPropertyValue(property));
}

function visit(hash: string) {
  window.history.replaceState(null, "", hash);
  return render(<App />);
}

/** Opens an address on the rendered app. jsdom fires `hashchange` late, so the helper fires it at once. */
function go(hash: string) {
  act(() => {
    window.location.hash = hash;
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  });
}

/** Lets jsdom finish a navigation inside the test that started it. */
async function navigationEnds() {
  await act(async () => {
    await new Promise((resolve) => setImmediate(resolve));
    await new Promise((resolve) => setImmediate(resolve));
  });
}

function heading(name: string): Promise<HTMLElement> {
  return screen.findByRole("heading", { level: 1, name });
}

/** Opens a page and waits for one of its lists. A page with fewer than two large parts has no map. */
async function openList(hash: string, name: string) {
  visit(hash);
  await screen.findByRole("list", { name });
}

/** Opens a page and waits for its map. */
async function openMap(hash: string) {
  await openList(hash, MAP);
}

function list(name: string): HTMLElement {
  return screen.getByRole("list", { name });
}

function linksIn(name: string): Array<HTMLElement> {
  return within(list(name)).getAllByRole("link");
}

function mapLink(name: string): HTMLElement {
  return within(list(MAP)).getByRole("link", { name });
}

/** The row of a list that holds the link with this name. */
function row(listName: string, name: string): HTMLElement {
  const item = within(list(listName)).getByRole("link", { name }).closest("li");
  if (item == null) throw new Error("the link is in no list item");
  return item;
}

/** The item of the key figures that has this label. */
function figure(label: string): HTMLElement {
  const item = within(list(FIGURES))
    .getAllByRole("listitem")
    .find((entry) => entry.textContent?.includes(label));
  if (item == null) throw new Error(`no figure ${label}`);
  return item;
}

function mainText(): string {
  return screen.getByRole("main").textContent ?? "";
}

function yearPicker(): HTMLSelectElement {
  return screen.getByRole<HTMLSelectElement>("combobox", { name: "Year" });
}

function yearOptions(): Array<string> {
  return [...yearPicker().options].map((option) => option.value);
}

function isAfter(earlier: Element, later: Element): boolean {
  const position = earlier.compareDocumentPosition(later);
  return (position & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
}

describe("the budget on the start page", () => {
  it.each(["#/", "#/budget/2024"])(
    "asks where the budget of 2024 goes and states its total at %s",
    async (hash) => {
      await openMap(hash);

      expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
        budgetHeading(2024),
      );
      expect(mainText()).toContain(
        "The budget law of 2024 gives ₱886 billion to 14 departments and groups of funds.",
      );
    },
  );

  it.each([
    { when: "there is no example", example: null },
    {
      when: "the year of the example has no budget law",
      example: { officeId: "o-none", year: 2022 },
    },
  ])("shows the newest budget year when $when", async ({ example }) => {
    vi.mocked(loadMeta).mockResolvedValue({ ...META, example });
    await openList("#/", ALL_GROUPS);

    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
      budgetHeading(2025),
    );
    expect(mainText()).toContain(
      "The budget law of 2025 gives ₱70 billion to 1 department or group of funds.",
    );
  });

  it("counts in the sentence only the parts with a budget above 0", async () => {
    vi.mocked(loadOverview).mockResolvedValue(overviewOf([100, 0]));
    await openList("#/", ALL_GROUPS);

    expect(mainText()).toContain(
      "The budget law of 2024 gives ₱100 billion to 1 department or group of funds.",
    );
    expect(linksIn(ALL_GROUPS)).toHaveLength(2);
  });

  it("shows the year of the address", async () => {
    await openMap("#/budget/2023");

    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
      budgetHeading(2023),
    );
    expect(mainText()).toContain(
      "The budget law of 2023 gives ₱95 billion to 2 departments and groups of funds.",
    );
    expect(yearPicker().value).toBe("2023");
  });

  it.each(["#/budget/2019", "#/budget/2022"])(
    "shows that no page has the address %s, a year with no budget",
    async (hash) => {
      visit(hash);

      expect(await heading("No page has this address")).toBeTruthy();
      expect(screen.queryByRole("list", { name: MAP })).toBeNull();
    },
  );

  it("shows the three key figures of the year", async () => {
    await openMap("#/");

    expect(within(list(FIGURES)).getAllByRole("listitem")).toHaveLength(3);
    expect(figure("Budget law").textContent).toContain("₱886 billion");
    const awards = figure("Awards posted on PhilGEPS").textContent;
    expect(awards).toContain("₱22 billion");
    expect(awards).toContain("1,234 awards");
    const patterns = figure("Patterns to look at");
    expect(patterns.textContent).toContain("9,515");
    expect(patterns.textContent).toContain("in every year");
    // The figure has one link, so its label is no link.
    expect(within(patterns).getAllByRole("link")).toHaveLength(1);
    expect(
      within(patterns)
        .getByRole("link", { name: "See patterns" })
        .getAttribute("href"),
    ).toBe("#/patterns");
  });

  it("shows the awards as unknown, with no count, in a year with no awards row", async () => {
    await openList("#/budget/2025", FIGURES);

    const awards = figure("Awards posted on PhilGEPS").textContent;
    expect(awards).toContain("? Unknown");
    expect(awards).not.toContain("₱");
    expect(awards).not.toMatch(/\d awards?/);
  });

  it("shows the awards as unknown, with their count, when they add up to 0", async () => {
    await openMap("#/budget/2023");

    const awards = figure("Awards posted on PhilGEPS").textContent;
    expect(awards).toContain("? Unknown");
    expect(awards).not.toContain("₱");
    expect(awards).toContain("3 awards");
  });

  it("offers the budget years, newest first", async () => {
    await openMap("#/");

    expect(yearOptions()).toEqual(["2025", "2024", "2023"]);
    expect(yearPicker().value).toBe("2024");
  });

  it("opens the address of the year that the visitor picks", async () => {
    await openMap("#/");

    fireEvent.change(yearPicker(), { target: { value: "2023" } });
    expect(window.location.hash).toBe("#/budget/2023");
    go(window.location.hash);
    await navigationEnds();

    expect(await heading(budgetHeading(2023))).toBeTruthy();
  });

  it("keeps the scroll position when the visitor picks a year", async () => {
    await openMap("#/");
    document.documentElement.scrollTop = 600;

    fireEvent.change(yearPicker(), { target: { value: "2023" } });
    await navigationEnds();
    await heading(budgetHeading(2023));

    expect(window.location.hash).toBe("#/budget/2023");
    expect(document.documentElement.scrollTop).toBe(600);
  });

  it("puts the map and the full list before the four ways in and the example", async () => {
    await openMap("#/");
    await screen.findByTestId("example");

    const map = screen.getByRole("heading", { level: 2, name: MAP_HEADING });
    const all = screen.getByRole("heading", { level: 2, name: ALL_GROUPS });
    const ways = screen.getByRole("heading", { name: "Four ways in" });
    const example = screen.getByRole("heading", { name: "One real example" });
    expect(screen.getByText(MAP_TEXT)).toBeTruthy();
    expect(isAfter(map, list(MAP))).toBe(true);
    expect(isAfter(list(MAP), all)).toBe(true);
    expect(isAfter(all, list(ALL_GROUPS))).toBe(true);
    expect(isAfter(list(ALL_GROUPS), ways)).toBe(true);
    expect(isAfter(ways, example)).toBe(true);
  });

  it("asks which records match and shows no budget on a search", async () => {
    visit("#/search/sample");

    expect(
      await heading('Which offices and contractors match "sample"?'),
    ).toBeTruthy();
    await act(async () => {});
    for (const name of [FIGURES, MAP, ALL_GROUPS]) {
      expect(screen.queryByRole("list", { name })).toBeNull();
    }
    expect(screen.queryByRole("combobox", { name: "Year" })).toBeNull();
    expect(screen.queryByRole("heading", { name: MAP_HEADING })).toBeNull();
  });

  it("shows the four ways in while the overview loads", async () => {
    vi.mocked(loadOverview).mockReturnValue(new Promise(() => {}));
    visit("#/");

    expect(
      await screen.findByRole("heading", { name: "Four ways in" }),
    ).toBeTruthy();
    await act(async () => {});
    expect(screen.queryByRole("list", { name: MAP })).toBeNull();
    expect(screen.queryByRole("list", { name: FIGURES })).toBeNull();
  });

  it("shows the error and keeps the four ways in when the overview does not load", async () => {
    vi.mocked(loadOverview).mockRejectedValue(
      new Error("The overview did not load."),
    );
    visit("#/");

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toBe("The overview did not load.");
    expect(screen.getByRole("heading", { name: "Four ways in" })).toBeTruthy();
    expect(screen.queryByRole("list", { name: MAP })).toBeNull();
  });

  it.each([
    {
      holds: "no agency",
      overview: { groups: [], agencies: [], awards: [], topShares: [] },
    },
    {
      holds: "no budget law",
      overview: {
        groups: [group("07", "Department of Alpha Affairs")],
        agencies: [
          agency("a-07-001", "Alpha Office of the Secretary", "07", [
            yearIn(2024, null, 10, 5),
          ]),
        ],
        awards: [],
        topShares: [],
      },
    },
  ])(
    "shows the old heading and no budget when the overview holds $holds",
    async ({ overview }) => {
      vi.mocked(loadOverview).mockResolvedValue(overview);
      visit("#/");
      await screen.findByTestId("example");
      await act(async () => {});

      // The loading note goes away only after the overview has loaded.
      expect(screen.queryByText("Loading the records…")).toBeNull();
      expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
        SEARCH_HEADING,
      );
      expect(
        screen.getByRole("heading", { name: "Four ways in" }),
      ).toBeTruthy();
      expect(screen.queryByRole("list", { name: MAP })).toBeNull();
      expect(screen.queryByRole("list", { name: FIGURES })).toBeNull();
      expect(screen.queryByRole("alert")).toBeNull();
    },
  );
});

describe("the map of the budget", () => {
  it.each([
    {
      name: "Special purpose funds: ₱300 billion, amount paid out unknown",
      href: "#/department/01-funds/2024",
    },
    {
      name: "Department of Alpha Affairs: ₱120 billion, amount paid out unknown",
      href: "#/department/07/2024",
    },
    {
      name: "Department of Beta Affairs: ₱90 billion, 53% paid out",
      href: "#/office/a-08-001/2024",
    },
    {
      name: "Automatic appropriations: ₱80 billion, 90% paid out",
      href: "#/department/04-funds/2024",
    },
  ])("has the box '$name' that opens $href", async ({ name, href }) => {
    await openMap("#/");

    expect(mapLink(name).getAttribute("href")).toBe(href);
  });

  it("shows a box for each part of 2.5% or more and one box for the rest", async () => {
    await openMap("#/");

    // The sum is 886 billion, so a box needs at least 22.15 billion.
    expect(linksIn(MAP)).toHaveLength(10);
    expect(mapLink("5 more: ₱46 billion. Go to the full list")).toBeTruthy();
    const map = list(MAP).textContent ?? "";
    expect(map).toContain(fillerName("13"));
    for (const name of [
      fillerName("14"),
      fillerName("15"),
      fillerName("16"),
      fillerName("17"),
      fillerName("18"),
      "Department of Unpriced Affairs",
      "Department of Zero Affairs",
    ]) {
      expect(map).not.toContain(name);
    }
  });

  it.each([
    { count: 12, links: 12, more: null },
    {
      count: 13,
      links: 13,
      more: "1 more: ₱10 billion. Go to the full list",
    },
  ])("has $links links for $count equal parts", async (sample) => {
    const { count, links, more } = sample;
    vi.mocked(loadOverview).mockResolvedValue(overviewOf(equalBudgets(count)));
    await openMap("#/");

    expect(linksIn(MAP)).toHaveLength(links);
    const rest = within(list(MAP)).queryByRole("link", {
      name: / more: /,
    });
    expect(rest == null).toBe(more == null);
    if (more != null) expect(mapLink(more)).toBeTruthy();
  });

  it.each(["#/", "#/budget/2024"])(
    "moves the focus to the full list from the box of the rest at %s",
    async (hash) => {
      await openMap(hash);

      fireEvent.click(mapLink("5 more: ₱46 billion. Go to the full list"));
      await navigationEnds();

      expect(window.location.hash).toBe(hash);
      expect(document.activeElement).toBe(
        screen.getByRole("heading", { level: 2, name: ALL_GROUPS }),
      );
    },
  );

  it.each([
    {
      page: "the start page in a year with one part",
      hash: "#/budget/2025",
      listName: ALL_GROUPS,
      rows: 1,
      overview: OVERVIEW,
    },
    {
      page: "the start page with one part below 2.5% of two",
      hash: "#/",
      listName: ALL_GROUPS,
      rows: 2,
      overview: overviewOf([100, 1]),
    },
    {
      page: "the page of a department with one agency",
      hash: "#/department/08/2024",
      listName: ALL_AGENCIES,
      rows: 1,
      overview: OVERVIEW,
    },
    {
      page: "the page of a group with one fund",
      hash: "#/department/04-funds/2024",
      listName: ALL_FUNDS,
      rows: 1,
      overview: OVERVIEW,
    },
  ])(
    "leaves out the map and keeps the full list on $page",
    async ({ hash, listName, rows, overview }) => {
      vi.mocked(loadOverview).mockResolvedValue(overview);
      await openList(hash, listName);

      expect(linksIn(listName)).toHaveLength(rows);
      expect(screen.queryByRole("list", { name: MAP })).toBeNull();
      expect(screen.queryByRole("heading", { name: MAP_HEADING })).toBeNull();
    },
  );

  it("states the true share of a part that paid out more than assigned", async () => {
    vi.mocked(loadOverview).mockResolvedValue({
      groups: [
        group("07", "Department of Alpha Affairs"),
        group("08", "Department of Beta Affairs"),
      ],
      agencies: [
        agency("a-07-001", "Department of Alpha Affairs", "07", [
          yearIn(2024, 60, 40, 50),
        ]),
        agency("a-08-001", "Department of Beta Affairs", "08", [
          yearIn(2024, 40),
        ]),
      ],
      awards: [],
      topShares: [],
    });
    await openMap("#/");

    expect(
      mapLink("Department of Alpha Affairs: ₱60 billion, 125% paid out"),
    ).toBeTruthy();
    expect(
      row(ALL_GROUPS, "Department of Alpha Affairs").textContent,
    ).toContain("125% paid out");
  });
});

describe("the map of the budget by the width of the window", () => {
  // The sum is 886 billion. A tall map needs 35.44 billion for a box, so the part of 30 billion joins the rest.
  const NARROW_REST = "6 more: ₱76 billion. Go to the full list";
  const BROAD_REST = "5 more: ₱46 billion. Go to the full list";

  it("shows the heading and only the parts of 4% or more at 375 pixels", async () => {
    setWidth(375);
    await openMap("#/");

    expect(
      screen.getByRole("heading", { level: 2, name: MAP_HEADING }),
    ).toBeTruthy();
    expect(linksIn(MAP)).toHaveLength(9);
    const map = list(MAP).textContent ?? "";
    expect(map).toContain(fillerName("12"));
    expect(map).not.toContain(fillerName("13"));
    const rest = mapLink(NARROW_REST);
    expect(boxLength(rest, "left")).toBeCloseTo(0, 6);
    expect(boxLength(rest, "width")).toBeCloseTo(100, 6);
    expect(boxLength(rest, "height")).toBeCloseTo(10, 6);
    expect(boxLength(rest, "top")).toBeCloseTo(90, 6);
  });

  it.each([
    { width: 639, links: 9, rest: NARROW_REST },
    { width: 640, links: 10, rest: BROAD_REST },
    { width: 1023, links: 10, rest: BROAD_REST },
    { width: 1024, links: 10, rest: BROAD_REST },
  ])("has $links links at $width pixels", async ({ width, links, rest }) => {
    setWidth(width);
    await openMap("#/");

    expect(linksIn(MAP)).toHaveLength(links);
    expect(mapLink(rest)).toBeTruthy();
  });

  // Four equal parts stand in a row on a wide map, and in two rows of two on a medium map.
  it.each([
    { width: 640, height: 50 },
    { width: 1023, height: 50 },
    { width: 1024, height: 100 },
  ])(
    "gives four equal parts boxes of $height% of the height at $width pixels",
    async ({ width, height }) => {
      setWidth(width);
      vi.mocked(loadOverview).mockResolvedValue(overviewOf(equalBudgets(4)));
      await openMap("#/");

      for (const anchor of linksIn(MAP)) {
        expect(boxLength(anchor, "height")).toBeCloseTo(height, 6);
      }
    },
  );

  it("follows the window when its width changes", async () => {
    await openMap("#/");
    expect(linksIn(MAP)).toHaveLength(10);

    resizeTo(375);

    // The hook can subscribe to `resize` after the map appears. It then reads the width as it subscribes, so wait.
    await waitFor(() => expect(linksIn(MAP)).toHaveLength(9));
    expect(mapLink(NARROW_REST)).toBeTruthy();

    resizeTo(1024);

    await waitFor(() => expect(linksIn(MAP)).toHaveLength(10));
    expect(mapLink(BROAD_REST)).toBeTruthy();
  });

  it("leaves out the map at 375 pixels when only one part reaches 4%", async () => {
    setWidth(375);
    vi.mocked(loadOverview).mockResolvedValue(overviewOf([97, 3]));
    await openList("#/", ALL_GROUPS);

    expect(screen.queryByRole("list", { name: MAP })).toBeNull();
    expect(screen.queryByRole("heading", { name: MAP_HEADING })).toBeNull();
    expect(linksIn(ALL_GROUPS)).toHaveLength(2);
  });

  it.each([375, 800, 1024])(
    "keeps every part in the list below the map at %d pixels",
    async (width) => {
      setWidth(width);
      await openMap("#/");

      expect(linksIn(ALL_GROUPS)).toHaveLength(16);
    },
  );

  it("does not hide the map on a small screen", async () => {
    setWidth(375);
    await openMap("#/");

    expect(list(MAP).closest('[class~="max-lg:hidden"]')).toBeNull();
  });
});

describe("the list of every department and fund", () => {
  it("has a row with a link for each part", async () => {
    await openMap("#/");

    expect(within(list(ALL_GROUPS)).getAllByRole("listitem")).toHaveLength(16);
    expect(linksIn(ALL_GROUPS)).toHaveLength(16);
  });

  it.each([
    {
      name: "Department of Alpha Affairs",
      href: "#/department/07/2024",
      budget: "₱120 billion",
      paid: "paid out: unknown",
    },
    {
      name: "Department of Beta Affairs",
      href: "#/office/a-08-001/2024",
      budget: "₱90 billion",
      paid: "53% paid out",
    },
    {
      name: "Department of Unpriced Affairs",
      href: "#/office/a-20-001/2024",
      budget: "? Unknown",
      paid: "50% paid out",
    },
    {
      name: fillerName("18"),
      href: "#/office/a-18-001/2024",
      budget: "₱3 billion",
      paid: "paid out: unknown",
    },
  ])(
    "shows the budget and the paid share of $name",
    async ({ name, href, budget, paid }) => {
      await openMap("#/");

      const item = row(ALL_GROUPS, name);
      expect(item.textContent).toContain(budget);
      expect(item.textContent).toContain(paid);
      expect(within(item).queryByText("Fund")).toBeNull();
      expect(
        within(item).getByRole("link", { name }).getAttribute("href"),
      ).toBe(href);
    },
  );

  it.each([
    {
      name: "Special purpose funds",
      href: "#/department/01-funds/2024",
    },
    {
      name: "Automatic appropriations",
      href: "#/department/04-funds/2024",
    },
  ])("tags $name as a fund", async ({ name, href }) => {
    await openMap("#/");

    const item = row(ALL_GROUPS, name);
    expect(within(item).getByText("Fund")).toBeTruthy();
    expect(within(item).getByRole("link", { name }).getAttribute("href")).toBe(
      href,
    );
  });
});

describe("the page of a department", () => {
  it("names the department, asks the question and states the total", async () => {
    await openMap("#/department/07/2024");

    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
      DEPARTMENT_HEADING,
    );
    expect(
      screen.getAllByText("Department of Alpha Affairs", { selector: "p" })
        .length,
    ).toBeGreaterThanOrEqual(1);
    expect(mainText()).toContain(
      "The budget law of 2024 gives ₱120 billion to its 3 agencies.",
    );
    expect(mainText()).not.toContain(FUND_SENTENCE);
  });

  it.each([
    {
      name: "Alpha Office of the Secretary: ₱60 billion, 75% paid out",
      href: "#/office/a-07-001/2024",
    },
    {
      name: "Alpha Bureau: ₱40 billion, 15% paid out",
      href: "#/office/a-07-002/2024",
    },
    {
      name: "Alpha Commission: ₱20 billion, amount paid out unknown",
      href: "#/office/a-07-003/2024",
    },
  ])("maps the agency box '$name'", async ({ name, href }) => {
    await openMap("#/department/07/2024");

    expect(linksIn(MAP)).toHaveLength(3);
    expect(mapLink(name).getAttribute("href")).toBe(href);
  });

  it("lists every agency under the map", async () => {
    await openMap("#/department/07/2024");

    const map = screen.getByRole("heading", { level: 2, name: MAP_HEADING });
    const all = screen.getByRole("heading", { level: 2, name: ALL_AGENCIES });
    expect(isAfter(map, all)).toBe(true);
    expect(linksIn(ALL_AGENCIES)).toHaveLength(3);
    const item = row(ALL_AGENCIES, "Alpha Commission");
    expect(item.textContent).toContain("₱20 billion");
    expect(item.textContent).toContain("paid out: unknown");
  });

  it("counts one agency in the singular", async () => {
    await openList("#/department/08/2024", ALL_AGENCIES);

    expect(mainText()).toContain(
      "The budget law of 2024 gives ₱90 billion to its 1 agency.",
    );
  });

  it.each([
    {
      kind: "agencies",
      id: "07",
      isFund: false,
      budgets: [60, 39, 0, null],
      listName: ALL_AGENCIES,
      sentence:
        "The budget law of 2024 gives ₱99 billion to 2 of its 4 agencies.",
    },
    {
      kind: "funds",
      id: "01-funds",
      isFund: true,
      budgets: [80, 0],
      listName: ALL_FUNDS,
      sentence: "The budget law of 2024 gives ₱80 billion to 1 of its 2 funds.",
    },
  ])(
    "says how many of the $kind get money when some get none",
    async ({ id, isFund, budgets, listName, sentence }) => {
      vi.mocked(loadOverview).mockResolvedValue({
        groups: [group(id, "Department of Alpha Affairs", isFund)],
        agencies: budgets.map((budget, i) =>
          agency(`a-${id}-${i}`, `Example Body ${i}`, id, [
            yearIn(2024, budget),
          ]),
        ),
        awards: [],
        topShares: [],
      });
      await openList(`#/department/${id}/2024`, listName);

      expect(mainText()).toContain(sentence);
      expect(linksIn(listName)).toHaveLength(budgets.length);
    },
  );

  it("says that the amount is unknown when no agency has a budget law", async () => {
    visit("#/department/20/2024");

    expect(await heading(DEPARTMENT_HEADING)).toBeTruthy();
    expect(mainText()).toContain(
      "The amount of the budget law for 2024 is unknown.",
    );
    expect(mainText()).not.toContain("gives ₱");
  });

  it("says that a group of funds is not an office and lists every fund", async () => {
    await openMap("#/department/01-funds/2024");

    expect(mainText()).toContain(
      "The budget law of 2024 gives ₱300 billion to its 2 funds.",
    );
    expect(mainText()).toContain(FUND_SENTENCE);
    expect(
      screen.getByRole("heading", { level: 2, name: ALL_FUNDS }),
    ).toBeTruthy();
    expect(linksIn(ALL_FUNDS)).toHaveLength(2);
    expect(within(list(ALL_FUNDS)).queryByText("Fund")).toBeNull();
    expect(screen.queryByRole("heading", { name: ALL_AGENCIES })).toBeNull();
  });

  it("counts one fund in the singular", async () => {
    await openList("#/department/04-funds/2024", ALL_FUNDS);

    expect(mainText()).toContain(
      "The budget law of 2024 gives ₱80 billion to its 1 fund.",
    );
  });

  it("says that the records load while the overview loads", async () => {
    vi.mocked(loadOverview).mockReturnValue(new Promise(() => {}));
    visit("#/department/07/2024");
    await act(async () => {});

    expect(
      within(screen.getByRole("main")).getByRole("status").textContent,
    ).toBe("Loading the records…");
  });

  it("shows the error when the overview does not load", async () => {
    vi.mocked(loadOverview).mockRejectedValue(
      new Error("The overview did not load."),
    );
    visit("#/department/07/2024");

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toBe("The overview did not load.");
    expect(screen.queryByRole("list", { name: MAP })).toBeNull();
  });

  it.each([
    { when: "there is an example", example: META.example, year: 2024 },
    { when: "there is no example", example: null, year: 2025 },
  ])(
    "shows the year of the start page with no year in the address when $when",
    async ({ example, year }) => {
      vi.mocked(loadMeta).mockResolvedValue({ ...META, example });
      visit("#/department/07");

      expect(
        await heading(`Where does its budget of ${year} go?`),
      ).toBeTruthy();
    },
  );

  it("shows the newest budget year of a group that has none in the year of the start page", async () => {
    // With no example, the start page opens 2025. Group 08 has a budget in 2023 and 2024.
    vi.mocked(loadMeta).mockResolvedValue({ ...META, example: null });
    await openList("#/department/08", ALL_AGENCIES);

    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
      DEPARTMENT_HEADING,
    );
    expect(yearPicker().value).toBe("2024");
  });

  it("skips the year of the start page when the group has data but no budget in it", async () => {
    vi.mocked(loadOverview).mockResolvedValue({
      groups: [
        group("07", "Department of Alpha Affairs"),
        group("08", "Department of Beta Affairs"),
      ],
      agencies: [
        agency("a-07-001", "Alpha Office of the Secretary", "07", [
          yearIn(2023, 50),
          yearIn(2024, null, 10, 5),
        ]),
        agency("a-08-001", "Department of Beta Affairs", "08", [
          yearIn(2024, 90),
        ]),
      ],
      awards: [],
      topShares: [],
    });
    await openList("#/department/07", ALL_AGENCIES);

    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
      "Where does its budget of 2023 go?",
    );
  });

  it("moves the focus to the list of agencies from the box of the rest", async () => {
    vi.mocked(loadOverview).mockResolvedValue({
      groups: [group("07", "Department of Alpha Affairs")],
      agencies: [
        agency("a-07-001", "Alpha Office of the Secretary", "07", [
          yearIn(2024, 60),
        ]),
        agency("a-07-002", "Alpha Bureau", "07", [yearIn(2024, 39)]),
        agency("a-07-003", "Alpha Commission", "07", [yearIn(2024, 1)]),
      ],
      awards: [],
      topShares: [],
    });
    await openMap("#/department/07/2024");

    fireEvent.click(mapLink("1 more: ₱1 billion. Go to the full list"));
    await navigationEnds();

    expect(window.location.hash).toBe("#/department/07/2024");
    expect(document.activeElement).toBe(
      screen.getByRole("heading", { level: 2, name: ALL_AGENCIES }),
    );
  });

  it.each([
    { what: "an unknown id", hash: "#/department/55/2024" },
    { what: "an unknown id with no year", hash: "#/department/55" },
    { what: "a year before the budget data", hash: "#/department/07/2019" },
    {
      what: "a year with no agency of the group",
      hash: "#/department/08/2025",
    },
  ])("shows that no department has the address for $what", async ({ hash }) => {
    visit(hash);

    expect(await heading("No department has this address")).toBeTruthy();
    expect(screen.queryByRole("list", { name: MAP })).toBeNull();
  });

  it.each([
    { id: "07", years: ["2023", "2024", "2025"] },
    { id: "08", years: ["2023", "2024"] },
  ])("offers the budget years of group $id", async ({ id, years }) => {
    await openList(`#/department/${id}/2024`, ALL_AGENCIES);

    expect(yearOptions().sort()).toEqual(years);
    expect(yearPicker().value).toBe("2024");
  });

  it("shows a year of the address that has no budget law as the picked year", async () => {
    visit("#/department/07/2022");

    expect(await heading("Where does its budget of 2022 go?")).toBeTruthy();
    expect(mainText()).toContain(
      "The amount of the budget law for 2022 is unknown.",
    );
    expect(yearPicker().value).toBe("2022");
  });

  it("opens the year that the visitor picks", async () => {
    await openMap("#/department/07/2024");

    fireEvent.change(yearPicker(), { target: { value: "2023" } });
    expect(window.location.hash).toBe("#/department/07/2023");
    go(window.location.hash);
    await navigationEnds();

    expect(await heading("Where does its budget of 2023 go?")).toBeTruthy();
    expect(mainText()).toContain(
      "The budget law of 2023 gives ₱50 billion to its 1 agency.",
    );
  });
});
