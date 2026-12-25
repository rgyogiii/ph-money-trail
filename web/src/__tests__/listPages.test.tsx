import {
  type BuildMeta,
  type NoAwardsRow,
  type OfficeSearchRow,
  type PlaceOfficeRow,
  type PlaceRecord,
  type ProjectListRow,
  type ProjectOffice,
  type SourceSnapshot,
} from "@ph-money-trail/pipeline/model/files";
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
  loadContractorIndex,
  loadContractorShard,
  loadMeta,
  loadNoAwards,
  loadOfficeSearch,
  loadPlaceOffices,
  loadPlaces,
  loadProjectList,
  loadProjectOffices,
} from "../data/load";

vi.mock("../data/load");

const AGENCY_NAME = "Department of Example Affairs";
const UNKNOWN = "? Unknown";
const SORT = "Sort by";
const MILLION = 1_000_000;
const BILLION = 1_000_000_000;
const MATCHED = "An office on PhilGEPS matches it, with no dated award";
const UNMATCHED = "No office name on PhilGEPS matches it";
const PROJECT_FILTER = "Name of an implementing office or a region";
const PLACE_FILTER = "Name of a place or a region";
const PLAIN_CAPTION =
  "The amounts are sums of awards. A longer bar is a larger amount.";
const NO_PLACE_MATCH = "No place or region has these words in its name.";
const MATCHES = "Matching places";
const LARGEST_PLACES = "Largest places";
const GLANCE = "At a glance";
const LOCAL = "Province, city or municipality";

interface Page {
  hash: string;
  heading: string;
}

const PLACES_PAGE: Page = {
  hash: "#/places",
  heading: "Which place do you want to look at?",
};
const PLACE_PAGE: Page = {
  hash: "#/place/p-a",
  heading: "Which offices in this place posted awards?",
};
const PROJECTS_PAGE: Page = {
  hash: "#/projects",
  heading: "Which office of the public works department built what?",
};
const PROJECT_OFFICE_PAGE: Page = {
  hash: "#/projects/Example%201st%20DEO",
  heading: "What did this office of the public works department build?",
};
const NO_AWARDS_PAGE: Page = {
  hash: "#/no-awards",
  heading: "Which agencies have a budget and no award on PhilGEPS?",
};
const OFFICES_PAGE: Page = {
  hash: "#/offices",
  heading: "Which office do you want to follow?",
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
  projectOffice: { id: "a-00-001", name: AGENCY_NAME },
};

function place(
  id: string,
  province: string,
  region: string,
  offices: number,
  total: number,
): PlaceRecord {
  return { id, province, region, offices, total };
}

const PLACES: Array<PlaceRecord> = [
  place("p-a", "Sample Norte", "Region B", 8, 5 * BILLION),
  place("p-b", "Example Sur", "Region C", 1, 9 * BILLION),
  place("p-c", "Sample Oriental", "Region A", 3, 0),
  place("p-d", "Example Centro", "Region B", 20, 7 * BILLION),
];

const PLACE_OFFICES: Array<PlaceOfficeRow> = [
  [
    "a-00-001",
    "Example Water Office",
    "national-agency",
    "Example City",
    3 * BILLION,
    2,
  ],
  [
    "o-1",
    "Example Bayan Office",
    "local-government",
    "Sample City",
    2 * BILLION,
    5,
  ],
  ["o-2", "Sample Barangay Uno", "barangay", null, 0, 9],
  ["o-4", "Example Alpha Town", "local-government", null, BILLION, 7],
];

const PROJECT_OFFICES: Array<ProjectOffice> = [
  {
    name: "Example 1st DEO",
    region: "Region C",
    count: 1754,
    total: 2 * BILLION,
  },
  { name: "Sample Norte DEO", region: null, count: 12, total: 9 * BILLION },
  { name: "Example 2nd DEO", region: "Region A", count: 300, total: 0 },
  {
    name: "Sample City DEO",
    region: "Region A",
    count: 5,
    total: 4 * BILLION,
  },
];

const PROJECTS: Array<ProjectListRow> = [
  ["P1", "Bridge of Example", 2022, "Completed", 5 * MILLION],
  ["P2", "Canal of Example", null, null, null],
  ["P3", "Dike of Example", 2024, null, 0],
  ["P4", "Alley of Example", 2019, "On-Going", 9 * MILLION],
  ["P5", "Embankment of Example", 2024, "On-Going", 2 * MILLION],
];

function agencyRow(
  id: string,
  name: string,
  departmentName: string,
  budgetLaw: number | null,
  matched: boolean,
): NoAwardsRow {
  return { id, name, departmentName, budgetLaw, matched };
}

const AGENCIES: Array<NoAwardsRow> = [
  agencyRow(
    "a-01-003",
    "Example Bureau of Samples",
    AGENCY_NAME,
    2 * BILLION,
    true,
  ),
  agencyRow(
    "a-02-001",
    "Sample Commission",
    "Department of Sample Works",
    0,
    false,
  ),
  agencyRow("a-03-001", "Example Council", AGENCY_NAME, null, false),
  agencyRow("a-04-001", "Sample Authority", AGENCY_NAME, 5 * BILLION, false),
];

const SEARCH_ROWS: Array<OfficeSearchRow> = [
  ["a-00-001", AGENCY_NAME, "national-agency", 3_210_000_000, 1204],
  ["o-unpriced", "Sample Unpriced Office", "barangay", 0, 3],
];

beforeEach(() => {
  vi.clearAllMocks();
  window.localStorage.clear();
  window.history.replaceState(null, "", "/");

  vi.mocked(loadMeta).mockResolvedValue(META);
  vi.mocked(loadPlaces).mockResolvedValue(PLACES);
  vi.mocked(loadPlaceOffices).mockResolvedValue(PLACE_OFFICES);
  vi.mocked(loadProjectOffices).mockResolvedValue(PROJECT_OFFICES);
  vi.mocked(loadProjectList).mockResolvedValue(PROJECTS);
  vi.mocked(loadNoAwards).mockResolvedValue(AGENCIES);
  vi.mocked(loadOfficeSearch).mockResolvedValue(SEARCH_ROWS);
  vi.mocked(loadContractorIndex).mockResolvedValue({
    stop: [],
    shards: [],
    contractors: 0,
  });
  vi.mocked(loadContractorShard).mockResolvedValue([]);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

async function openPage({ hash, heading }: Page) {
  window.history.replaceState(null, "", hash);
  render(<App />);
  await screen.findByRole("heading", { level: 1, name: heading });
}

function rowsOf(listName: string): Array<HTMLElement> {
  const list = screen.getByRole("list", { name: listName });
  return within(list).getAllByRole("listitem");
}

function namesOf(listName: string): Array<string | null> {
  return rowsOf(listName).map(
    (item) => within(item).getByRole("link").textContent,
  );
}

function rowOf(listName: string, name: string): HTMLElement {
  const list = screen.getByRole("list", { name: listName });
  const item = within(list).getByRole("link", { name }).closest("li");
  if (item == null) throw new Error("the link is in no list item");
  return item;
}

function sortPicker(): HTMLSelectElement {
  return screen.getByRole<HTMLSelectElement>("combobox", { name: SORT });
}

function pick(label: string, title: string) {
  const select = screen.getByRole<HTMLSelectElement>("combobox", {
    name: label,
  });
  const option = [...select.options].find((item) => item.textContent === title);
  if (option == null) throw new Error(`no option ${title}`);
  fireEvent.change(select, { target: { value: option.value } });
}

function squash(text: string): string {
  return text.replace(/\s+/g, "");
}

/** Asserts that the row holds these texts and no other text. The decorative bar does not count. */
function expectParts(item: Element, parts: ReadonlyArray<string>) {
  const copy = document.createElement("div");
  copy.innerHTML = item.innerHTML;
  for (const hidden of copy.querySelectorAll('[aria-hidden="true"]')) {
    hidden.remove();
  }
  let rest = squash(copy.textContent ?? "");
  // The longest part goes first, so a short text is not taken out of a longer one.
  const longestFirst = parts.map(squash).sort((a, b) => b.length - a.length);
  for (const part of longestFirst) {
    expect(rest).toContain(part);
    rest = rest.replace(part, "");
  }
  expect(rest).toBe("");
}

/** The button of the page of the places that opens the list of every place. */
function showAllPlaces(total: number): HTMLElement {
  return screen.getByRole("button", { name: `Show all ${total} places` });
}

function queryShowAllPlaces(): HTMLElement | null {
  return screen.queryByRole("button", { name: /^Show all \d+ places$/ });
}

/** Opens a page. The page of the places shows its full list only after a click, so the helper clicks there. */
async function openWithList(page: Page) {
  await openPage(page);
  if (page === PLACES_PAGE) fireEvent.click(showAllPlaces(PLACES.length));
}

const SORTED_PAGES = [
  {
    open: () => openWithList(PLACES_PAGE),
    list: "Places",
    orders: {
      "Largest amount": [
        "Example Sur",
        "Example Centro",
        "Sample Norte",
        "Sample Oriental",
      ],
      "Most offices": [
        "Example Centro",
        "Sample Norte",
        "Sample Oriental",
        "Example Sur",
      ],
      Name: [
        "Example Centro",
        "Example Sur",
        "Sample Norte",
        "Sample Oriental",
      ],
      Region: [
        "Sample Oriental",
        "Example Centro",
        "Sample Norte",
        "Example Sur",
      ],
    },
  },
  {
    open: () => openPage(PLACE_PAGE),
    list: "Offices",
    orders: {
      "Largest amount": [
        "Example Water Office",
        "Example Bayan Office",
        "Example Alpha Town",
        "Sample Barangay Uno",
      ],
      "Most awards": [
        "Sample Barangay Uno",
        "Example Alpha Town",
        "Example Bayan Office",
        "Example Water Office",
      ],
      Name: [
        "Example Alpha Town",
        "Example Bayan Office",
        "Example Water Office",
        "Sample Barangay Uno",
      ],
    },
  },
  {
    open: () => openPage(PROJECTS_PAGE),
    list: "Implementing offices",
    orders: {
      "Largest amount": [
        "Sample Norte DEO",
        "Sample City DEO",
        "Example 1st DEO",
        "Example 2nd DEO",
      ],
      "Most projects": [
        "Example 1st DEO",
        "Example 2nd DEO",
        "Sample Norte DEO",
        "Sample City DEO",
      ],
      Name: [
        "Example 1st DEO",
        "Example 2nd DEO",
        "Sample City DEO",
        "Sample Norte DEO",
      ],
      Region: [
        "Sample City DEO",
        "Example 2nd DEO",
        "Example 1st DEO",
        "Sample Norte DEO",
      ],
    },
  },
  {
    open: () => openPage(PROJECT_OFFICE_PAGE),
    list: "Projects",
    orders: {
      "Largest amount": [
        "Alley of Example",
        "Bridge of Example",
        "Embankment of Example",
        "Dike of Example",
        "Canal of Example",
      ],
      "Newest year": [
        "Embankment of Example",
        "Dike of Example",
        "Bridge of Example",
        "Alley of Example",
        "Canal of Example",
      ],
      Name: [
        "Alley of Example",
        "Bridge of Example",
        "Canal of Example",
        "Dike of Example",
        "Embankment of Example",
      ],
    },
  },
  {
    open: () => openPage(NO_AWARDS_PAGE),
    list: "Agencies",
    orders: {
      "Largest amount": [
        "Sample Authority",
        "Example Bureau of Samples",
        "Sample Commission",
        "Example Council",
      ],
      Name: [
        "Example Bureau of Samples",
        "Example Council",
        "Sample Authority",
        "Sample Commission",
      ],
    },
  },
];

describe("the picker of a list", () => {
  it.each(SORTED_PAGES)(
    "offers the sort orders of the list '$list', the first one picked",
    async ({ open, orders }) => {
      await open();

      const select = sortPicker();
      expect([...select.options].map((option) => option.textContent)).toEqual(
        Object.keys(orders),
      );
      expect(select.selectedIndex).toBe(0);
    },
  );

  it.each(SORTED_PAGES)(
    "shows the list '$list' with the largest amount first",
    async ({ open, list, orders }) => {
      await open();

      expect(namesOf(list)).toEqual(orders["Largest amount"]);
    },
  );

  it.each(
    SORTED_PAGES.flatMap(({ open, list, orders }) =>
      Object.entries(orders)
        .slice(1)
        .map(([option, names]) => ({
          open,
          list,
          option,
          names,
          largest: orders["Largest amount"],
        })),
    ),
  )(
    "reorders the list '$list' by '$option'",
    async ({ open, list, option, names, largest }) => {
      await open();

      pick(SORT, option);
      expect(namesOf(list)).toEqual(names);

      pick(SORT, "Largest amount");
      expect(namesOf(list)).toEqual(largest);
    },
  );
});

describe("a row of a list", () => {
  it.each([
    {
      page: PLACES_PAGE,
      list: "Places",
      name: "Example Sur",
      href: "#/place/p-b",
      texts: ["₱9 billion", "Region C", "1 office"],
    },
    {
      page: PLACES_PAGE,
      list: "Places",
      name: "Sample Oriental",
      href: "#/place/p-c",
      texts: [UNKNOWN, "Region A", "3 offices"],
    },
    {
      page: PLACE_PAGE,
      list: "Offices",
      name: "Example Bayan Office",
      href: "#/office/o-1",
      texts: ["₱2 billion", `${LOCAL} · Sample City`, "5 awards"],
    },
    {
      page: PLACE_PAGE,
      list: "Offices",
      name: "Sample Barangay Uno",
      href: "#/office/o-2",
      texts: [UNKNOWN, "Barangay", "9 awards"],
    },
    {
      page: PROJECTS_PAGE,
      list: "Implementing offices",
      name: "Example 1st DEO",
      href: "#/projects/Example%201st%20DEO",
      texts: ["₱2 billion", "Region C", "1,754 projects"],
    },
    {
      page: PROJECTS_PAGE,
      list: "Implementing offices",
      name: "Sample Norte DEO",
      href: "#/projects/Sample%20Norte%20DEO",
      texts: ["₱9 billion", "? No region stated", "12 projects"],
    },
    {
      page: PROJECTS_PAGE,
      list: "Implementing offices",
      name: "Example 2nd DEO",
      href: "#/projects/Example%202nd%20DEO",
      texts: [UNKNOWN, "Region A", "300 projects"],
    },
    {
      page: PROJECT_OFFICE_PAGE,
      list: "Projects",
      name: "Bridge of Example",
      href: "#/project/P1",
      texts: ["₱5 million", "2022 · Completed"],
    },
    {
      page: PROJECT_OFFICE_PAGE,
      list: "Projects",
      name: "Dike of Example",
      href: "#/project/P3",
      texts: ["₱0", "2024"],
    },
    {
      page: PROJECT_OFFICE_PAGE,
      list: "Projects",
      name: "Canal of Example",
      href: "#/project/P2",
      texts: [UNKNOWN],
    },
    {
      page: NO_AWARDS_PAGE,
      list: "Agencies",
      name: "Example Bureau of Samples",
      href: "#/office/a-01-003",
      texts: ["₱2 billion", `${AGENCY_NAME} · ${MATCHED}`],
    },
    {
      page: NO_AWARDS_PAGE,
      list: "Agencies",
      name: "Sample Commission",
      href: "#/office/a-02-001",
      texts: ["₱0", `Department of Sample Works · ${UNMATCHED}`],
    },
    {
      page: NO_AWARDS_PAGE,
      list: "Agencies",
      name: "Example Council",
      href: "#/office/a-03-001",
      texts: [UNKNOWN, `${AGENCY_NAME} · ${UNMATCHED}`],
    },
  ])(
    "of the list '$list' links $name and states its facts",
    async ({ page, list, name, href, texts }) => {
      await openWithList(page);

      const item = rowOf(list, name);
      expect(
        within(item).getByRole("link", { name }).getAttribute("href"),
      ).toBe(href);
      expectParts(item, [name, ...texts]);
    },
  );

  it("shows a status with no year as the whole note of a project", async () => {
    vi.mocked(loadProjectList).mockResolvedValue([
      ["P6", "Footbridge of Example", null, "On-Going", 3 * MILLION],
    ]);
    await openPage(PROJECT_OFFICE_PAGE);

    expectParts(rowOf("Projects", "Footbridge of Example"), [
      "Footbridge of Example",
      "₱3 million",
      "On-Going",
    ]);
  });
});

describe("an agency with no award", () => {
  it.each([
    { name: "Example Bureau of Samples", href: "#/office/a-01-003" },
    { name: "Sample Authority", href: "#/office/a-04-001" },
  ])("links $name to its office page at $href", async ({ name, href }) => {
    await openPage(NO_AWARDS_PAGE);

    const link = screen.getByRole("link", { name });
    expect(link.getAttribute("href")).toBe(href);
  });
});

describe("the list of places", () => {
  it("holds every place in one list, with no heading for a region", async () => {
    await openWithList(PLACES_PAGE);

    expect(rowsOf("Places")).toHaveLength(4);
    for (const name of ["Region A", "Region B", "Region C"]) {
      expect(screen.queryByRole("heading", { name })).toBeNull();
    }
  });
});

describe("a filter of a list", () => {
  it("keeps the picked sort order when the kind of office changes", async () => {
    await openPage(PLACE_PAGE);

    pick(SORT, "Name");
    pick("Kind of office", LOCAL);

    expect(namesOf("Offices")).toEqual([
      "Example Alpha Town",
      "Example Bayan Office",
    ]);
    expect(sortPicker().selectedOptions[0]?.textContent).toBe("Name");
  });

  it("keeps the picked sort order when the visitor types a region", async () => {
    await openPage(PROJECTS_PAGE);

    pick(SORT, "Name");
    fireEvent.change(screen.getByRole("searchbox", { name: PROJECT_FILTER }), {
      target: { value: "region a" },
    });

    expect(namesOf("Implementing offices")).toEqual([
      "Example 2nd DEO",
      "Sample City DEO",
    ]);
    expect(sortPicker().selectedOptions[0]?.textContent).toBe("Name");
  });
});

/** Names that sort in the order of their numbers. Each amount is larger than the one before it. */
function numbered(count: number) {
  return Array.from({ length: count }, (_, index) => ({
    number: String(index + 1).padStart(3, "0"),
    name: `Example Row ${String(index + 1).padStart(3, "0")}`,
    amount: (index + 1) * MILLION,
  }));
}

function manyPlaces(count: number) {
  vi.mocked(loadPlaces).mockResolvedValue(
    numbered(count).map(({ number, name, amount }) =>
      place(`p-${number}`, name, "Region A", 1, amount),
    ),
  );
}

/** `total` places. The first `matching` of them, with the smallest amounts, stand in "Region North". */
function northPlaces(matching: number, total: number) {
  vi.mocked(loadPlaces).mockResolvedValue(
    numbered(total).map(({ number, name, amount }, index) =>
      place(
        `p-${number}`,
        name,
        index < matching ? "Region North" : "Region South",
        1,
        amount,
      ),
    ),
  );
}

function manyAgencies(count: number) {
  vi.mocked(loadNoAwards).mockResolvedValue(
    numbered(count).map(({ number, name, amount }) =>
      agencyRow(`a-05-${number}`, name, AGENCY_NAME, amount, false),
    ),
  );
}

/** Presses a button as a keyboard user does, with the focus on it. */
function press(button: HTMLElement) {
  act(() => button.focus());
  fireEvent.click(button);
}

function linkOfRow(listName: string, index: number): HTMLElement {
  const row = rowsOf(listName)[index];
  if (row == null) throw new Error(`no row ${index}`);
  return within(row).getByRole("link");
}

function placeField(): HTMLInputElement {
  return screen.getByRole<HTMLInputElement>("searchbox", {
    name: PLACE_FILTER,
  });
}

function typePlace(text: string) {
  fireEvent.change(placeField(), { target: { value: text } });
}

/** Five places, and no typed text below matches more than 3 of them. */
const SEARCHED_PLACES: Array<PlaceRecord> = [
  place("m-1", "Sample Norte", "Region B", 1, 5 * BILLION),
  place("m-2", "Example Sur", "Region C", 1, 9 * BILLION),
  place("m-3", "Sample Oriental", "Region A", 1, 3 * BILLION),
  place("m-4", "Example Centro", "Region B", 1, 7 * BILLION),
  place("m-5", "Parañaque", "Region D", 1, BILLION),
];

/** The names in the list of matches. No list of matches gives no name. */
function matchNames(): Array<string | null> {
  if (screen.queryByRole("list", { name: MATCHES }) == null) return [];
  return namesOf(MATCHES);
}

/** The words of the status that counts the matches. */
function matchStatus(): string | null {
  return within(screen.getByRole("main")).getByRole("status").textContent;
}

/** The button below the list of matches that shows every match. */
function showAllMatches(total: number): HTMLElement {
  return screen.getByRole("button", { name: `Show all ${total} matches` });
}

function queryShowAllMatches(): HTMLElement | null {
  return screen.queryByRole("button", { name: /^Show all \d+ matches$/ });
}

function isBefore(earlier: Element, later: Element): boolean {
  const position = earlier.compareDocumentPosition(later);
  return (position & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
}

describe("the search of the places", () => {
  it("puts its field between the title and the list of matches", async () => {
    await openPage(PLACES_PAGE);

    typePlace("sample");

    const title = screen.getByRole("heading", { level: 1 });
    const list = screen.getByRole("list", { name: MATCHES });
    expect(isBefore(title, placeField())).toBe(true);
    expect(isBefore(placeField(), list)).toBe(true);
  });

  it.each([
    { text: "norte", names: ["Sample Norte"] },
    { text: "NORTE", names: ["Sample Norte"] },
    { text: "exam", names: ["Example Sur", "Example Centro"] },
    { text: "region b", names: ["Example Centro", "Sample Norte"] },
    { text: "centro b", names: ["Example Centro"] },
    { text: "norte sample", names: ["Sample Norte"] },
    { text: "paranaque", names: ["Parañaque"] },
    { text: "PARAÑAQUE", names: ["Parañaque"] },
    { text: "sámple nórte", names: ["Sample Norte"] },
  ])(
    "shows $names for '$text', which starts words of a name or a region",
    async ({ text, names }) => {
      vi.mocked(loadPlaces).mockResolvedValue(SEARCHED_PLACES);
      await openPage(PLACES_PAGE);

      typePlace(text);

      expect(namesOf(MATCHES)).toEqual(names);
      expect(screen.queryByText(NO_PLACE_MATCH)).toBeNull();
    },
  );

  it.each([
    { text: "orte", reason: "stands in the middle of a word of a name" },
    { text: "egion", reason: "stands in the middle of a word of a region" },
    { text: "sample zzz", reason: "has one word that starts no word" },
    { text: "norte c", reason: "has words of two different places" },
  ])("says that no place matches '$text', which $reason", async ({ text }) => {
    vi.mocked(loadPlaces).mockResolvedValue(SEARCHED_PLACES);
    await openPage(PLACES_PAGE);

    typePlace(text);

    expect(matchStatus()).toBe(NO_PLACE_MATCH);
    expect(matchNames()).toEqual([]);
    expect(queryShowAllMatches()).toBeNull();
  });

  it.each([
    { kind: "an empty field", text: "" },
    { kind: "only spaces", text: "   " },
    { kind: "only punctuation", text: ".,-()" },
  ])(
    "shows no list of matches and an empty status with $kind",
    async ({ text }) => {
      northPlaces(18, 95);
      await openPage(PLACES_PAGE);

      typePlace("north");
      typePlace(text);

      expect(screen.queryByRole("list", { name: MATCHES })).toBeNull();
      expect(matchStatus()).toBe("");
      expect(queryShowAllMatches()).toBeNull();
    },
  );

  it.each([
    {
      name: "Example Sur",
      text: "sur",
      href: "#/place/p-b",
      texts: ["Region C · 1 office", "₱9 billion"],
    },
    {
      name: "Sample Oriental",
      text: "oriental",
      href: "#/place/p-c",
      texts: ["Region A · 3 offices", UNKNOWN],
    },
  ])(
    "links the match $name and states its facts",
    async ({ name, text, href, texts }) => {
      await openPage(PLACES_PAGE);

      typePlace(text);

      const item = rowOf(MATCHES, name);
      expect(
        within(item).getByRole("link", { name }).getAttribute("href"),
      ).toBe(href);
      expectParts(item, [name, ...texts]);
    },
  );

  it.each(["001", "zzz"])(
    "keeps the count of every place in the title for '%s'",
    async (text) => {
      manyPlaces(95);
      await openPage(PLACES_PAGE);

      typePlace(text);

      expect(screen.getByText(/the offices of 95 places\./)).toBeTruthy();
    },
  );
});

describe("the order of the matches", () => {
  it.each([
    {
      text: "region b",
      rule: "a whole region word before the start of one",
      places: [
        place("w-1", "Sample Uno", "Region B", 1, BILLION),
        place("w-2", "Example Grande", "Region Bravo", 1, 9 * BILLION),
      ],
      names: ["Sample Uno", "Example Grande"],
    },
    {
      text: "sur",
      rule: "a whole name word before the start of one",
      places: [
        place("w-1", "Sample Surville", "Region A", 1, 9 * BILLION),
        place("w-2", "Example Sur", "Region A", 1, BILLION),
      ],
      names: ["Example Sur", "Sample Surville"],
    },
    {
      text: "example region b",
      rule: "a place with every typed word whole before one with only some",
      places: [
        place("w-1", "Exampleville Dos", "Region B", 1, 9 * BILLION),
        place("w-2", "Example Uno", "Region B", 1, BILLION),
      ],
      names: ["Example Uno", "Exampleville Dos"],
    },
    {
      text: "paranaque",
      rule: "a whole word with an accent as a whole word",
      places: [
        place("w-1", "Sample Paranaqueville", "Region A", 1, 9 * BILLION),
        place("w-2", "Parañaque", "Region D", 1, BILLION),
      ],
      names: ["Parañaque", "Sample Paranaqueville"],
    },
  ])("puts $rule for '$text'", async ({ text, places, names }) => {
    vi.mocked(loadPlaces).mockResolvedValue(places);
    await openPage(PLACES_PAGE);

    typePlace(text);

    expect(namesOf(MATCHES)).toEqual(names);
  });

  it("takes the first 3 matches after it orders them", async () => {
    vi.mocked(loadPlaces).mockResolvedValue([
      place("w-1", "Example Large", "Region Bravo", 1, 9 * BILLION),
      place("w-2", "Example Medium", "Region Bravo", 1, 8 * BILLION),
      place("w-3", "Example Small", "Region Bravo", 1, 7 * BILLION),
      place("w-4", "Sample Uno", "Region B", 1, BILLION),
    ]);
    await openPage(PLACES_PAGE);

    typePlace("region b");

    expect(namesOf(MATCHES)).toEqual([
      "Sample Uno",
      "Example Large",
      "Example Medium",
    ]);
  });

  it("puts the largest amount first and an unknown amount last in each group", async () => {
    vi.mocked(loadPlaces).mockResolvedValue([
      place("w-1", "Example Unstated Prefix", "Region Bravo", 1, 0),
      place("w-2", "Sample Whole Unstated", "Region B", 1, 0),
      place("w-3", "Example Large Prefix", "Region Bravo", 1, 9 * BILLION),
      place("w-4", "Sample Whole Known", "Region B", 1, 2 * BILLION),
    ]);
    await openPage(PLACES_PAGE);

    typePlace("region b");
    fireEvent.click(showAllMatches(4));

    expect(namesOf(MATCHES)).toEqual([
      "Sample Whole Known",
      "Sample Whole Unstated",
      "Example Large Prefix",
      "Example Unstated Prefix",
    ]);
  });
});

describe("the count of the matches", () => {
  it.each([
    { matching: 1, status: "1 place", rows: 1, button: null },
    { matching: 2, status: "2 places", rows: 2, button: null },
    { matching: 3, status: "3 places", rows: 3, button: null },
    {
      matching: 4,
      status: "3 of 4 places",
      rows: 3,
      button: "Show all 4 matches",
    },
    {
      matching: 18,
      status: "3 of 18 places",
      rows: 3,
      button: "Show all 18 matches",
    },
  ])(
    "says '$status' and shows $rows rows for $matching matches",
    async ({ matching, status, rows, button }) => {
      northPlaces(matching, 20);
      await openPage(PLACES_PAGE);

      typePlace("north");

      expect(matchStatus()).toBe(status);
      expect(rowsOf(MATCHES)).toHaveLength(rows);
      expect(queryShowAllMatches()?.textContent ?? null).toBe(button);
    },
  );

  it("shows the 3 largest matches, with the button below them", async () => {
    northPlaces(18, 95);
    await openPage(PLACES_PAGE);

    typePlace("north");

    expect(namesOf(MATCHES)).toEqual([
      "Example Row 018",
      "Example Row 017",
      "Example Row 016",
    ]);
    const list = screen.getByRole("list", { name: MATCHES });
    expect(isBefore(list, showAllMatches(18))).toBe(true);
  });
});

describe("the button that shows all matches", () => {
  it.each([
    { matching: 4, fourth: "Example Row 001" },
    { matching: 18, fourth: "Example Row 015" },
  ])(
    "shows all $matching matches in the same list and moves the focus to the fourth",
    async ({ matching, fourth }) => {
      northPlaces(matching, 95);
      await openPage(PLACES_PAGE);
      typePlace("north");
      const list = screen.getByRole("list", { name: MATCHES });

      press(showAllMatches(matching));

      expect(screen.getByRole("list", { name: MATCHES })).toBe(list);
      expect(rowsOf(MATCHES)).toHaveLength(matching);
      expect(queryShowAllMatches()).toBeNull();
      expect(matchStatus()).toBe(`${matching} places`);
      expect(screen.queryByRole("list", { name: "Places" })).toBeNull();
      const link = linkOfRow(MATCHES, 3);
      expect(link.textContent).toBe(fourth);
      expect(document.activeElement).toBe(link);
    },
  );

  it.each([
    { change: "other words", texts: ["nort"] },
    { change: "an empty field and the same words", texts: ["", "north"] },
  ])("shortens the list to 3 again after $change", async ({ texts }) => {
    northPlaces(18, 95);
    await openPage(PLACES_PAGE);
    typePlace("north");
    fireEvent.click(showAllMatches(18));

    for (const text of texts) typePlace(text);

    expect(rowsOf(MATCHES)).toHaveLength(3);
    expect(matchStatus()).toBe("3 of 18 places");
    expect(showAllMatches(18)).toBeTruthy();
  });
});

/** The right part of the page of the places. */
function glance(): HTMLElement {
  return screen.getByRole("region", { name: GLANCE });
}

/** The value of one figure at a glance, with no spaces: the `dd` after the `dt` of the label. */
function figureOf(label: string): string {
  const term = within(glance()).getByText(label, { selector: "dt" });
  const value = term.nextElementSibling;
  if (value == null || value.tagName !== "DD") {
    throw new Error(`no value of ${label}`);
  }
  return squash(value.textContent ?? "");
}

describe("the figures at a glance", () => {
  it("stand below a heading, as three terms of a description list", async () => {
    await openPage(PLACES_PAGE);

    expect(
      within(glance()).getByRole("heading", { level: 2, name: GLANCE }),
    ).toBeTruthy();
    const terms = [...glance().querySelectorAll("dl dt")];
    expect(terms.map((term) => term.textContent)).toEqual([
      "Awards",
      "Offices",
      "Largest share",
    ]);
  });

  it.each([
    {
      kind: "known amounts",
      places: [
        place("f-1", "Sample Norte", "Region B", 9000, 3_372_800_000),
        place("f-2", "Example Sur", "Region C", 8000, 5_654_400_000),
        place("f-3", "Sample Oriental", "Region A", 644, 3_372_800_000),
      ],
      awards: "₱12.4 billion",
      offices: "17,644",
      share: "46% Example Sur",
    },
    {
      kind: "one place with almost the whole sum",
      places: [
        place("f-1", "Sample Norte", "Region B", 1, 4 * MILLION),
        place("f-2", "Example Sur", "Region C", 1, 996 * MILLION),
      ],
      awards: "₱1 billion",
      offices: "2",
      share: "over 99% Example Sur",
    },
    {
      kind: "one unknown amount",
      places: [
        place("f-1", "Sample Norte", "Region B", 1, 0),
        place("f-2", "Example Sur", "Region C", 3, 12 * BILLION),
      ],
      awards: "₱12 billion",
      offices: "4",
      share: "100% Example Sur",
    },
    {
      kind: "no known amount",
      places: [
        place("f-1", "Sample Norte", "Region B", 1, 0),
        place("f-2", "Example Sur", "Region C", 3, 0),
      ],
      awards: UNKNOWN,
      offices: "4",
      share: UNKNOWN,
    },
  ])(
    "state the awards, the offices and the largest share of places with $kind",
    async ({ places, awards, offices, share }) => {
      vi.mocked(loadPlaces).mockResolvedValue(places);
      await openPage(PLACES_PAGE);

      expect(figureOf("Awards")).toBe(squash(awards));
      expect(figureOf("Offices")).toBe(squash(offices));
      expect(figureOf("Largest share")).toBe(squash(share));
    },
  );

  const COVERAGE =
    "These figures cover only the offices whose province PhilGEPS states. The main offices of many departments, such as DPWH, state none, so their awards are not counted here.";

  /** The words of each paragraph of the card. */
  function paragraphs(): Array<string | null> {
    return [...glance().querySelectorAll("p")].map((item) => item.textContent);
  }

  it("say that they leave out the offices with no stated province", async () => {
    await openPage(PLACES_PAGE);

    expect(paragraphs()).toContain(COVERAGE);
  });

  it("still say what they leave out after the full list opens", async () => {
    manyPlaces(95);
    await openPage(PLACES_PAGE);

    fireEvent.click(showAllPlaces(95));

    expect(rowsOf("Places")).toHaveLength(95);
    expect(paragraphs()).toContain(COVERAGE);
  });
});

describe("the largest places at a glance", () => {
  it("lists the 3 places with the largest amounts and their facts", async () => {
    await openPage(PLACES_PAGE);

    const list = within(glance()).getByRole("list", { name: LARGEST_PLACES });
    const rows = within(list)
      .getAllByRole("listitem")
      .map((item) => squash(item.textContent ?? ""));
    const expected = [
      ["Example Sur", "Region C", "₱9 billion", "1 office"],
      ["Example Centro", "Region B", "₱7 billion", "20 offices"],
      ["Sample Norte", "Region B", "₱5 billion", "8 offices"],
    ];
    expect(rows).toHaveLength(expected.length);
    for (const [index, parts] of expected.entries()) {
      for (const part of parts) expect(rows[index]).toContain(squash(part));
    }
  });

  it("puts a place with an unknown amount after every known amount", async () => {
    vi.mocked(loadPlaces).mockResolvedValue([
      place("u-1", "Sample Unstated", "Region A", 1, 0),
      place("u-2", "Sample Norte", "Region B", 1, BILLION),
      place("u-3", "Example Sur", "Region C", 1, 2 * BILLION),
    ]);
    await openPage(PLACES_PAGE);

    const last = rowsOf(LARGEST_PLACES)[2];
    expect(last?.textContent).toContain("Sample Unstated");
    expect(last?.textContent).toContain(UNKNOWN);
  });

  it.each([
    { total: 3, button: null },
    { total: 4, button: "Show all 4 places" },
  ])(
    "has the button $button below 3 rows of $total places",
    async ({ total, button }) => {
      manyPlaces(total);
      await openPage(PLACES_PAGE);

      expect(rowsOf(LARGEST_PLACES)).toHaveLength(3);
      const found = within(glance()).queryByRole("button", {
        name: /^Show all/,
      });
      expect(found?.textContent ?? null).toBe(button);
      expect(queryShowAllPlaces()).toBe(found);
      const list = screen.getByRole("list", { name: LARGEST_PLACES });
      expect(found == null || isBefore(list, found)).toBe(true);
    },
  );

  it.each(["north", "001", "zzz"])(
    "does not change when the visitor types '%s'",
    async (text) => {
      northPlaces(18, 95);
      await openPage(PLACES_PAGE);
      const before = glance().textContent;

      typePlace(text);

      expect(glance().textContent).toBe(before);
    },
  );
});

describe("the full list of places", () => {
  it("is closed at first", async () => {
    manyPlaces(95);
    await openPage(PLACES_PAGE);

    expect(showAllPlaces(95)).toBeTruthy();
    expect(screen.queryByRole("list", { name: MATCHES })).toBeNull();
    expect(screen.queryByRole("list", { name: "Places" })).toBeNull();
    expect(screen.queryByRole("combobox", { name: SORT })).toBeNull();
    expect(screen.queryByRole("heading", { name: "All 95 places" })).toBeNull();
    expect(screen.queryByText(PLAIN_CAPTION)).toBeNull();
  });

  it.each([
    { total: 95, first: "Example Row 095" },
    { total: 251, first: "Example Row 251" },
  ])(
    "shows all $total places with one click, and moves the focus to the first",
    async ({ total, first }) => {
      manyPlaces(total);
      await openPage(PLACES_PAGE);

      press(showAllPlaces(total));

      expect(
        screen.getByRole("heading", {
          level: 2,
          name: `All ${total} places`,
        }),
      ).toBeTruthy();
      expect(rowsOf("Places")).toHaveLength(total);
      expect(queryShowAllPlaces()).toBeNull();
      expect(queryShowMore()).toBeNull();
      expect(sortPicker()).toBeTruthy();
      expect(screen.getByText(PLAIN_CAPTION)).toBeTruthy();
      expect(glance()).toBeTruthy();
      expect(placeField()).toBeTruthy();
      const link = linkOfRow("Places", 0);
      expect(link.textContent).toBe(first);
      expect(document.activeElement).toBe(link);
    },
  );

  it.each(["north", "001", "zzz"])(
    "keeps every place when the visitor types '%s' after the click",
    async (text) => {
      northPlaces(60, 95);
      await openPage(PLACES_PAGE);
      fireEvent.click(showAllPlaces(95));

      typePlace(text);

      expect(rowsOf("Places")).toHaveLength(95);
    },
  );

  it("holds every place when the visitor types before the click", async () => {
    northPlaces(18, 95);
    await openPage(PLACES_PAGE);
    typePlace("north");

    fireEvent.click(showAllPlaces(95));

    expect(rowsOf("Places")).toHaveLength(95);
    expect(rowsOf(MATCHES)).toHaveLength(3);
    expect(rowsOf(LARGEST_PLACES)).toHaveLength(3);
  });

  it("keeps the picked order when the visitor types", async () => {
    northPlaces(60, 95);
    await openPage(PLACES_PAGE);
    fireEvent.click(showAllPlaces(95));

    pick(SORT, "Name");
    typePlace("south");

    expect(firstName("Places")).toBe("Example Row 001");
    expect(sortPicker().selectedOptions[0]?.textContent).toBe("Name");
  });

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

  /** Waits until the address has finished its change and the page has its heading. */
  async function arriveAt({ heading }: Page) {
    await navigationEnds();
    await screen.findByRole("heading", { level: 1, name: heading });
  }

  /** Opens the page of 95 places and shows the full list. */
  async function openFullList() {
    manyPlaces(95);
    await openPage(PLACES_PAGE);
    fireEvent.click(showAllPlaces(95));
  }

  /** Follows the link of the first row of the full list to the page of that place. */
  async function followFirstPlace() {
    fireEvent.click(linkOfRow("Places", 0));
    await arriveAt(PLACE_PAGE);
  }

  /** Changes the hash, which adds a new entry to the history as a link does. */
  async function goToHash(page: Page) {
    act(() => {
      window.location.hash = page.hash;
    });
    await arriveAt(page);
  }

  it.each([
    { by: "its link", leave: followFirstPlace },
    {
      by: "a change of the hash",
      leave: () => goToHash({ ...PLACE_PAGE, hash: "#/place/p-095" }),
    },
  ])(
    "is open again on Back from a place that the visitor opened by $by",
    async ({ leave }) => {
      await openFullList();
      await leave();
      expect(window.location.hash).toBe("#/place/p-095");

      act(() => window.history.back());
      await arriveAt(PLACES_PAGE);

      expect(window.location.hash).toBe(PLACES_PAGE.hash);
      expect(rowsOf("Places")).toHaveLength(95);
      expect(queryShowAllPlaces()).toBeNull();
    },
  );

  it("stays open through a reload", async () => {
    await openFullList();

    cleanup();
    render(<App />);
    await arriveAt(PLACES_PAGE);

    expect(rowsOf("Places")).toHaveLength(95);
    expect(queryShowAllPlaces()).toBeNull();
  });

  it("is closed on a new visit after another page", async () => {
    await openFullList();
    await followFirstPlace();

    await goToHash(PLACES_PAGE);

    expect(showAllPlaces(95)).toBeTruthy();
    expect(screen.queryByRole("list", { name: "Places" })).toBeNull();
    expect(screen.queryByRole("heading", { name: "All 95 places" })).toBeNull();
  });

  it("opens with a click that keeps what the history state holds", async () => {
    manyPlaces(95);
    await openPage(PLACES_PAGE);
    // The app has set its mark of the visit. The second value stands for any other one in the same state.
    expect(window.history.state).not.toBeNull();
    window.history.replaceState(
      { ...window.history.state, example: "Sample value" },
      "",
    );
    const before = { ...window.history.state };

    fireEvent.click(showAllPlaces(95));

    expect(rowsOf("Places")).toHaveLength(95);
    expect(window.history.state).toMatchObject(before);
  });
});

describe("the page of the places with no place", () => {
  it("states 0 places and unknown figures, with no list and no button", async () => {
    vi.mocked(loadPlaces).mockResolvedValue([]);
    await openPage(PLACES_PAGE);

    expect(screen.getByText(/the offices of 0 places\./)).toBeTruthy();
    expect(figureOf("Awards")).toBe(squash(UNKNOWN));
    expect(figureOf("Offices")).toBe("0");
    expect(figureOf("Largest share")).toBe(squash(UNKNOWN));
    for (const name of [MATCHES, LARGEST_PLACES, "Places"]) {
      expect(screen.queryByRole("list", { name })).toBeNull();
    }
    expect(
      within(screen.getByRole("main")).queryByRole("button", {
        name: /^Show/,
      }),
    ).toBeNull();
  });
});

const PAGED = [
  {
    noun: "offices",
    page: PLACE_PAGE,
    list: "Offices",
    load: (count: number) => {
      vi.mocked(loadPlaceOffices).mockResolvedValue(
        numbered(count).map(
          ({ number, name, amount }): PlaceOfficeRow => [
            `o-${number}`,
            name,
            "barangay",
            null,
            amount,
            1,
          ],
        ),
      );
    },
  },
  {
    noun: "implementing offices",
    page: PROJECTS_PAGE,
    list: "Implementing offices",
    load: (count: number) => {
      vi.mocked(loadProjectOffices).mockResolvedValue(
        numbered(count).map(({ name, amount }) => ({
          name,
          region: "Region A",
          count: 1,
          total: amount,
        })),
      );
    },
  },
  {
    noun: "projects",
    page: PROJECT_OFFICE_PAGE,
    list: "Projects",
    load: (count: number) => {
      vi.mocked(loadProjectList).mockResolvedValue(
        numbered(count).map(
          ({ number, name, amount }): ProjectListRow => [
            `P${number}`,
            name,
            2024,
            null,
            amount,
          ],
        ),
      );
    },
  },
  {
    noun: "agencies",
    page: NO_AWARDS_PAGE,
    list: "Agencies",
    load: manyAgencies,
  },
];

function showMore(total: number, noun: string): HTMLElement {
  return screen.getByRole("button", {
    name: `Show more of the ${total} ${noun}`,
  });
}

function queryShowMore(): HTMLElement | null {
  return screen.queryByRole("button", { name: /^Show more/ });
}

function firstName(listName: string): string | null {
  const [first] = rowsOf(listName);
  if (first == null) throw new Error("no row");
  return within(first).getByRole("link").textContent;
}

describe("a long list", () => {
  it.each(PAGED)(
    "shows the 50 largest of 95 $noun, then all of them",
    async ({ noun, page, list, load }) => {
      load(95);
      await openPage(page);

      expect(rowsOf(list)).toHaveLength(50);
      expect(firstName(list)).toBe("Example Row 095");

      fireEvent.click(showMore(95, noun));

      expect(rowsOf(list)).toHaveLength(95);
      expect(queryShowMore()).toBeNull();
    },
  );

  it.each([
    { count: 50, shown: 50, button: false },
    { count: 51, shown: 50, button: true },
  ])(
    "shows $shown rows of $count, with the button: $button",
    async ({ count, shown, button }) => {
      manyAgencies(count);
      await openPage(NO_AWARDS_PAGE);

      expect(rowsOf("Agencies")).toHaveLength(shown);
      expect(queryShowMore() != null).toBe(button);
    },
  );

  it("adds 200 rows with each press of the button", async () => {
    manyAgencies(251);
    await openPage(NO_AWARDS_PAGE);

    fireEvent.click(showMore(251, "agencies"));
    expect(rowsOf("Agencies")).toHaveLength(250);

    fireEvent.click(showMore(251, "agencies"));
    expect(rowsOf("Agencies")).toHaveLength(251);
    expect(queryShowMore()).toBeNull();
  });

  it("sorts every row before it takes the first 50", async () => {
    manyAgencies(95);
    await openPage(NO_AWARDS_PAGE);

    pick(SORT, "Name");

    expect(rowsOf("Agencies")).toHaveLength(50);
    expect(firstName("Agencies")).toBe("Example Row 001");
  });

  it("counts in the button only the implementing offices of the filter", async () => {
    vi.mocked(loadProjectOffices).mockResolvedValue(
      numbered(120).map(({ name, amount }, index) => ({
        name,
        region: index < 60 ? "Region North" : "Region South",
        count: 1,
        total: amount,
      })),
    );
    await openPage(PROJECTS_PAGE);

    fireEvent.change(screen.getByRole("searchbox", { name: PROJECT_FILTER }), {
      target: { value: "north" },
    });

    expect(rowsOf("Implementing offices")).toHaveLength(50);
    expect(showMore(60, "implementing offices")).toBeTruthy();
  });
});

describe("a list with no rows", () => {
  it.each([
    {
      page: PLACE_PAGE,
      text: "No office of this kind.",
      load: () => {
        vi.mocked(loadPlaceOffices).mockResolvedValue([]);
      },
    },
    {
      page: PROJECTS_PAGE,
      text: "No implementing office has these words in its name.",
      load: () => {
        vi.mocked(loadProjectOffices).mockResolvedValue([]);
      },
    },
    {
      page: PROJECT_OFFICE_PAGE,
      text: "No project.",
      load: () => {
        vi.mocked(loadProjectList).mockResolvedValue([]);
      },
    },
    {
      page: NO_AWARDS_PAGE,
      text: "Every agency of the budget has an award.",
      load: () => {
        vi.mocked(loadNoAwards).mockResolvedValue([]);
      },
    },
    {
      page: OFFICES_PAGE,
      text: "The data holds no office.",
      load: () => {
        vi.mocked(loadOfficeSearch).mockResolvedValue([]);
      },
    },
  ])("says '$text'", async ({ page, text, load }) => {
    load();
    await openPage(page);

    expect(await screen.findByText(text)).toBeTruthy();
  });
});

const LARGEST_TITLE = "The 20 offices with the largest sums of awards";
const LARGEST_LIST = "Largest offices";

async function openLargest() {
  await openPage(OFFICES_PAGE);
  await screen.findByRole("heading", { level: 2, name: LARGEST_TITLE });
}

describe("the largest offices", () => {
  it.each([
    {
      name: AGENCY_NAME,
      href: "#/office/a-00-001",
      texts: ["₱3.2 billion", "National agency", "1,204 awards"],
    },
    {
      name: "Sample Unpriced Office",
      href: "#/office/o-unpriced",
      texts: [UNKNOWN, "Barangay", "3 awards"],
    },
  ])("states the facts of $name", async ({ name, href, texts }) => {
    await openLargest();

    const item = rowOf(LARGEST_LIST, name);
    expect(within(item).getByRole("link", { name }).getAttribute("href")).toBe(
      href,
    );
    expectParts(item, [name, ...texts]);
  });

  it("lists 20 offices, with no picker of the order and no button for more", async () => {
    vi.mocked(loadOfficeSearch).mockResolvedValue(
      numbered(22)
        .reverse()
        .map(
          ({ number, name, amount }): OfficeSearchRow => [
            `o-${number}`,
            name,
            "barangay",
            amount,
            1,
          ],
        ),
    );
    await openLargest();

    expect(rowsOf(LARGEST_LIST)).toHaveLength(20);
    expect(screen.queryByRole("combobox", { name: SORT })).toBeNull();
    expect(queryShowMore()).toBeNull();
  });
});

describe("an implementing office with the name of its region", () => {
  const OFFICES: Array<ProjectOffice> = [
    { name: "Region X", region: "Region X", count: 3, total: BILLION },
    {
      name: "Example Upper DEO",
      region: "Region Y",
      count: 1,
      total: 5 * BILLION,
    },
    {
      name: "Sample Lower DEO",
      region: "Region A",
      count: 1,
      total: 2 * BILLION,
    },
    {
      name: "Sample Unstated DEO",
      region: null,
      count: 1,
      total: 9 * BILLION,
    },
  ];

  beforeEach(() => {
    vi.mocked(loadProjectOffices).mockResolvedValue(OFFICES);
  });

  it("states the name once, with no note", async () => {
    await openPage(PROJECTS_PAGE);

    expectParts(rowOf("Implementing offices", "Region X"), [
      "Region X",
      "₱1 billion",
      "3 projects",
    ]);
  });

  it("stands at its region in the order 'Region'", async () => {
    await openPage(PROJECTS_PAGE);

    pick(SORT, "Region");

    expect(namesOf("Implementing offices")).toEqual([
      "Sample Lower DEO",
      "Region X",
      "Example Upper DEO",
      "Sample Unstated DEO",
    ]);
  });
});

/** The filled part of the bar of a row, or `null` when the bar is empty. */
function fillOf(listName: string, name: string): HTMLElement | null {
  // The icon after the name of a row is decorative too, so the bar is the hidden span with no drawing in it.
  const bar = [
    ...rowOf(listName, name).querySelectorAll('span[aria-hidden="true"]'),
  ].find((span) => span.querySelector("svg") == null);
  if (bar == null) throw new Error(`no bar of ${name}`);
  return bar.querySelector<HTMLElement>(":scope > *");
}

describe("the bar of a row", () => {
  it.each([
    { page: PLACES_PAGE, list: "Places", name: "Sample Norte", filled: true },
    {
      page: PLACES_PAGE,
      list: "Places",
      name: "Sample Oriental",
      filled: false,
    },
    {
      page: PROJECT_OFFICE_PAGE,
      list: "Projects",
      name: "Bridge of Example",
      filled: true,
    },
    {
      page: PROJECT_OFFICE_PAGE,
      list: "Projects",
      name: "Dike of Example",
      filled: false,
    },
    {
      page: PROJECT_OFFICE_PAGE,
      list: "Projects",
      name: "Canal of Example",
      filled: false,
    },
  ])(
    "of $name in the list '$list' has a filled part: $filled",
    async ({ page, list, name, filled }) => {
      await openWithList(page);

      expect(fillOf(list, name) != null).toBe(filled);
    },
  );

  it.each([
    { page: PLACES_PAGE, list: "Places", name: "Example Sur" },
    { page: PLACE_PAGE, list: "Offices", name: "Example Water Office" },
    {
      page: PROJECTS_PAGE,
      list: "Implementing offices",
      name: "Sample Norte DEO",
    },
    {
      page: PROJECT_OFFICE_PAGE,
      list: "Projects",
      name: "Alley of Example",
    },
    { page: NO_AWARDS_PAGE, list: "Agencies", name: "Sample Authority" },
  ])(
    "fills the whole width for $name, the largest of the list '$list'",
    async ({ page, list, name }) => {
      await openWithList(page);

      expect(fillOf(list, name)?.style.width).toBe("100%");
    },
  );

  it("fills the whole width for the largest office that a filter leaves", async () => {
    await openPage(PLACE_PAGE);
    expect(fillOf("Offices", "Example Bayan Office")?.style.width).not.toBe(
      "100%",
    );

    pick("Kind of office", LOCAL);

    expect(fillOf("Offices", "Example Bayan Office")?.style.width).toBe("100%");
  });

  it.each([
    { name: AGENCY_NAME, width: "100%" },
    { name: "Sample Unpriced Office", width: null },
  ])(
    "of $name in the largest offices has the width $width",
    async ({ name, width }) => {
      await openLargest();

      expect(fillOf(LARGEST_LIST, name)?.style.width ?? null).toBe(width);
    },
  );
});

describe("the focus after Show more of a list", () => {
  it.each([
    { order: "Largest amount", name: "Example Row 045" },
    { order: "Name", name: "Example Row 051" },
  ])(
    "goes to the first new row in the order $order",
    async ({ order, name }) => {
      manyAgencies(95);
      await openPage(NO_AWARDS_PAGE);
      pick(SORT, order);

      press(showMore(95, "agencies"));

      const link = linkOfRow("Agencies", 50);
      expect(link.textContent).toContain(name);
      expect(document.activeElement).toBe(link);
    },
  );

  it("goes to the first new row of each press", async () => {
    manyAgencies(251);
    await openPage(NO_AWARDS_PAGE);

    press(showMore(251, "agencies"));
    expect(document.activeElement).toBe(linkOfRow("Agencies", 50));

    press(showMore(251, "agencies"));
    expect(document.activeElement).toBe(linkOfRow("Agencies", 250));
  });
});

describe("the results on the find page while a visitor types", () => {
  const LOADING = "Loading the records…";
  const OFFICES: Array<OfficeSearchRow> = Array.from(
    { length: 12 },
    (_, index) => [
      `o-${index}`,
      `Sample Office ${String(index + 1).padStart(2, "0")}`,
      "barangay",
      (12 - index) * MILLION,
      1,
    ],
  );

  function typeName(text: string) {
    fireEvent.change(
      screen.getByRole("searchbox", { name: "Name of an office" }),
      { target: { value: text } },
    );
  }

  function results(): Array<HTMLElement> {
    const section = screen
      .getByRole("heading", { level: 2, name: /^Offices \(/ })
      .closest("section");
    if (section == null) throw new Error("the heading is in no section");
    return within(section).getAllByRole("listitem");
  }

  beforeEach(() => {
    vi.mocked(loadOfficeSearch).mockResolvedValue(OFFICES);
  });

  /** Opens the list of offices and waits for the results of the first words. */
  async function search(text: string) {
    await openPage(OFFICES_PAGE);
    typeName(text);
    await screen.findByRole("heading", { name: "Offices (12 results)" });
  }

  it("never shows the loading words again for one more letter", async () => {
    await search("sampl");

    typeName("sample");

    expect(screen.queryByText(LOADING)).toBeNull();
    expect(results()).toHaveLength(8);
  });

  it("shows the results of the new letters at once", async () => {
    await openPage(OFFICES_PAGE);
    typeName("sample office 0");
    await screen.findByRole("link", { name: "Sample Office 06" });

    typeName("sample office 07");

    expect(screen.queryByText(LOADING)).toBeNull();
    expect(screen.getByRole("link", { name: "Sample Office 07" })).toBeTruthy();
    expect(screen.queryByRole("link", { name: "Sample Office 06" })).toBeNull();
  });

  it("starts again at 8 rows for a new query", async () => {
    await search("sampl");
    fireEvent.click(screen.getByRole("button", { name: "Show more offices" }));
    expect(results()).toHaveLength(12);

    typeName("sample");

    await screen.findByRole("button", { name: "Show more offices" });
    expect(results()).toHaveLength(8);
  });
});
