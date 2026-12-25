import {
  type BuildMeta,
  type ContractorSearchRow,
  type OfficeSearchRow,
  type OverviewFile,
  type SourceSnapshot,
} from "@ph-money-trail/pipeline/model/files";
import {
  type ContractorRecord,
  OFFICE_KINDS,
  type OfficeRecord,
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
  loadMeta,
  loadNoAwards,
  loadOffice,
  loadOfficeSearch,
  loadOverview,
  loadPlaces,
  loadProjectOffices,
} from "../data/load";

vi.mock("../data/load");

const AGENCY_NAME = "Department of Example Affairs";
const AGENCY_PAGE = "#/office/a-00-001/2024";
const OFFICE_LIST = "Suggested offices";
const CONTRACTOR_LIST = "Suggested contractors";
const STEP_LIST = "The five steps of the example";
const LOADING = "Loading the records…";
const NO_MATCH = "No office or contractor has these words in its name.";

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
        top: [],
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
  years: [{ year: 2024, total: 88_500_000, count: 42 }],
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

// The rows stand largest first, as in the index files. Their names are not in the order of the alphabet.
const OFFICE_ROWS: Array<OfficeSearchRow> = [
  ["o-1", "Sample Harbor Agency", "national-agency", 3_210_000_000, 1204],
  ["o-2", "Sample Bayan Town", "local-government", 900_000_000, 50],
  ["o-3", "Sample Cedar College", "state-university", 80_000_000, 30],
  ["o-4", "Sample Aster Village", "barangay", 5_000_000, 2],
  ["o-5", "Sample Delta Corporation", "government-corporation", 4_000_000, 4],
  ["o-6", "Sample Elm Office", "unclassified", 3_000_000, 3],
  ["o-7", "Sample Fir Office", "unclassified", 2_000_000, 2],
];

const CONTRACTOR_ROWS: Array<ContractorSearchRow> = [
  ["c-1", "SAMPLE NARRA BUILDERS", 88_500_000, 42],
  ["c-2", "SAMPLE AMIHAN SUPPLY", 70_000_000, 9],
  ["c-3", "SAMPLE TALA WORKS", 60_000_000, 8],
  ["c-4", "SAMPLE BITUIN TRADING", 50_000_000, 7],
  ["c-5", "SAMPLE DALOY ENTERPRISES", 40_000_000, 6],
  ["c-6", "SAMPLE HIGANTE DEPOT", 30_000_000, 5],
];

const IDLE_OFFICE: OfficeSearchRow = [
  "o-8",
  "Sample Idle Office",
  "barangay",
  0,
  0,
];
const UNPRICED_OFFICE: OfficeSearchRow = [
  "o-9",
  "Sample Unpriced Office",
  "barangay",
  0,
  3,
];
const UNPRICED_CONTRACTOR: ContractorSearchRow = [
  "c-9",
  "SAMPLE UNPRICED BUILDERS",
  0,
  3,
];

/** Sets the rows of both index files. The contractor rows stand in the file of the letter `s`. */
function useRows(
  offices: Array<OfficeSearchRow>,
  contractors: Array<ContractorSearchRow>,
) {
  vi.mocked(loadOfficeSearch).mockResolvedValue(offices);
  vi.mocked(loadContractorIndex).mockResolvedValue({
    stop: [],
    shards: ["s"],
    contractors: contractors.length,
  });
  vi.mocked(loadContractorShard).mockImplementation(async (name) =>
    name === "s" ? contractors : [],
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
  vi.mocked(loadOffice).mockImplementation(async (id) => {
    if (id === AGENCY_OFFICE.id) return AGENCY_OFFICE;
    if (id === WATER_OFFICE.id) return WATER_OFFICE;
    return null;
  });
  vi.mocked(loadContractor).mockImplementation(async (id) =>
    id === CONTRACTOR.id ? CONTRACTOR : null,
  );
  useRows(OFFICE_ROWS, CONTRACTOR_ROWS.slice(0, 1));
  vi.mocked(loadFlagIndex).mockResolvedValue([]);
  vi.mocked(loadPlaces).mockResolvedValue([]);
  vi.mocked(loadProjectOffices).mockResolvedValue([]);
  vi.mocked(loadNoAwards).mockResolvedValue([]);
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

/** A load that stays pending until the test resolves it. */
function deferred<T>() {
  let resolve: (value: T) => void = () => {};
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

async function openStart() {
  renderAt("#/");
  await screen.findByTestId("example");
}

function box(): HTMLInputElement {
  return screen.getByRole<HTMLInputElement>("searchbox", {
    name: "Name of an office or a contractor",
  });
}

function searchButton(): HTMLElement {
  return screen.getByRole("button", { name: "Search" });
}

/** Puts the focus in the box and types the words. */
function type(text: string) {
  act(() => box().focus());
  fireEvent.change(box(), { target: { value: text } });
}

function officeList(): HTMLElement | null {
  return screen.queryByRole("list", { name: OFFICE_LIST });
}

function contractorList(): HTMLElement | null {
  return screen.queryByRole("list", { name: CONTRACTOR_LIST });
}

/** Waits until the status of the suggestions no longer says that the lists load. */
async function settled() {
  await waitFor(() => {
    const text = screen.getByRole("status").textContent;
    expect(text).not.toBe("");
    expect(text).not.toContain(LOADING);
  });
}

/** Opens the start page, types the words and waits for both lists. */
async function suggest(query: string) {
  await openStart();
  type(query);
  await settled();
}

function linkIn(listName: string, name: string): HTMLElement {
  const list = screen.getByRole("list", { name: listName });
  return within(list).getByRole("link", { name });
}

/** Asserts that the list holds exactly these links, in this order. */
function expectLinks(listName: string, names: Array<string>) {
  const list = screen.getByRole("list", { name: listName });
  const links = within(list).getAllByRole("link");
  expect(links).toHaveLength(names.length);
  for (let i = 0, len = names.length; i < len; i++) {
    expect(links[i]).toBe(
      within(list).getByRole("link", { name: names[i] ?? "" }),
    );
  }
}

/** The words of a list item that stand outside its link. */
function secondLine(link: HTMLElement): string {
  const item = link.closest("li");
  if (item == null) throw new Error("the link is in no list item");
  const text = item.textContent ?? "";
  return text.replace(link.textContent ?? "", "").trim();
}

function focused(): Element {
  const element = document.activeElement;
  if (element == null) throw new Error("nothing has the focus");
  return element;
}

/** Presses a key on the element that has the focus. */
function press(key: string) {
  fireEvent.keyDown(focused(), { key });
}

/** Tells whether `later` stands after `earlier` in the document. */
function isAfter(earlier: Element, later: Element): boolean {
  const position = earlier.compareDocumentPosition(later);
  return (position & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
}

function expectClosed() {
  expect(officeList()).toBeNull();
  expect(contractorList()).toBeNull();
}

describe("the suggestions under the search box", () => {
  it("shows the first five offices and contractors in the order of the index files", async () => {
    useRows(OFFICE_ROWS, CONTRACTOR_ROWS);
    await suggest("sample");

    expectLinks(OFFICE_LIST, [
      "Sample Harbor Agency",
      "Sample Bayan Town",
      "Sample Cedar College",
      "Sample Aster Village",
      "Sample Delta Corporation",
    ]);
    expectLinks(CONTRACTOR_LIST, [
      "SAMPLE NARRA BUILDERS",
      "SAMPLE AMIHAN SUPPLY",
      "SAMPLE TALA WORKS",
      "SAMPLE BITUIN TRADING",
      "SAMPLE DALOY ENTERPRISES",
    ]);
  });

  it("opens with two letters", async () => {
    await suggest("sa");

    expect(officeList()).not.toBeNull();
    expect(contractorList()).not.toBeNull();
  });

  it.each([
    {
      list: OFFICE_LIST,
      name: "Sample Harbor Agency",
      href: "#/office/o-1",
    },
    {
      list: CONTRACTOR_LIST,
      name: "SAMPLE NARRA BUILDERS",
      href: "#/contractor/c-1",
    },
  ])("links $name to its page", async ({ list, name, href }) => {
    await suggest("sample");

    expect(linkIn(list, name).getAttribute("href")).toBe(href);
  });

  it.each(["", "s", " s "])(
    "closes when the words are cut to '%s'",
    async (text) => {
      await suggest("sample");
      expect(officeList()).not.toBeNull();

      type(text);

      expectClosed();
    },
  );

  it("keeps the four ways in on the page", async () => {
    await suggest("sample");

    expect(officeList()).not.toBeNull();
    for (const name of [
      /^Start with an office/,
      /^Start with a place/,
      /^Start with a contractor/,
      /^Start with a project/,
    ]) {
      expect(screen.getByRole("link", { name })).toBeTruthy();
    }
  });

  it("follows the words as they change", async () => {
    vi.mocked(loadContractorIndex).mockResolvedValue({
      stop: [],
      shards: ["s", "t"],
      contractors: 2,
    });
    vi.mocked(loadContractorShard).mockImplementation(async (name) => {
      if (name === "s") return CONTRACTOR_ROWS.slice(0, 1);
      if (name === "t") return [["c-7", "TANGLAW BUILDERS", 1_000_000, 1]];
      return [];
    });
    await suggest("sample");

    type("tanglaw");

    expect(
      await screen.findByRole("link", { name: "TANGLAW BUILDERS" }),
    ).toBeTruthy();
    expect(
      screen.queryByRole("link", { name: "SAMPLE NARRA BUILDERS" }),
    ).toBeNull();
    expect(officeList()).toBeNull();
  });

  it.each([
    {
      only: "offices",
      offices: OFFICE_ROWS,
      contractors: [],
      shown: OFFICE_LIST,
      absent: CONTRACTOR_LIST,
    },
    {
      only: "contractors",
      offices: [],
      contractors: CONTRACTOR_ROWS,
      shown: CONTRACTOR_LIST,
      absent: OFFICE_LIST,
    },
  ])(
    "leaves out the empty list when only $only match",
    async ({ offices, contractors, shown, absent }) => {
      useRows(offices, contractors);
      await suggest("sample");

      expect(screen.getByRole("list", { name: shown })).toBeTruthy();
      expect(screen.queryByRole("list", { name: absent })).toBeNull();
    },
  );

  it.each([
    {
      pending: "contractor file",
      hold: () => {
        const file = deferred<Array<ContractorSearchRow>>();
        vi.mocked(loadContractorShard).mockReturnValue(file.promise);
        return () => file.resolve(CONTRACTOR_ROWS.slice(0, 1));
      },
    },
    {
      pending: "contractor index",
      hold: () => {
        const index =
          deferred<Awaited<ReturnType<typeof loadContractorIndex>>>();
        vi.mocked(loadContractorIndex).mockReturnValue(index.promise);
        return () => index.resolve({ stop: [], shards: ["s"], contractors: 1 });
      },
    },
    {
      pending: "office index",
      hold: () => {
        const index = deferred<Array<OfficeSearchRow>>();
        vi.mocked(loadOfficeSearch).mockReturnValue(index.promise);
        return () => index.resolve(OFFICE_ROWS);
      },
    },
  ])(
    "shows neither list while the $pending loads, then both at once",
    async ({ hold }) => {
      const finish = hold();
      await openStart();
      type("sample");
      await act(async () => {});

      expectClosed();
      expect(screen.getByRole("status").textContent).toBe(LOADING);
      expect(screen.queryByRole("link", { name: /^See all/ })).toBeNull();

      await act(async () => finish());
      await settled();

      expect(officeList()).not.toBeNull();
      expect(contractorList()).not.toBeNull();
      expect(
        screen.getByRole("link", {
          name: "See all 7 offices and 1 contractor",
        }),
      ).toBeTruthy();
    },
  );

  it("shows neither list while the file of a new word loads", async () => {
    const file = deferred<Array<ContractorSearchRow>>();
    vi.mocked(loadContractorIndex).mockResolvedValue({
      stop: [],
      shards: ["s", "t"],
      contractors: 2,
    });
    vi.mocked(loadContractorShard).mockImplementation(async (name) =>
      name === "t" ? file.promise : CONTRACTOR_ROWS.slice(0, 1),
    );
    await suggest("sample");

    type("town");
    await act(async () => {});

    expectClosed();
    expect(screen.getByRole("status").textContent).toBe(LOADING);
    expect(screen.queryByRole("link", { name: /^See all/ })).toBeNull();

    await act(async () =>
      file.resolve([["c-8", "TOWN BUILDERS", 1_000_000, 1]]),
    );
    await settled();

    expect(linkIn(OFFICE_LIST, "Sample Bayan Town")).toBeTruthy();
    expect(linkIn(CONTRACTOR_LIST, "TOWN BUILDERS")).toBeTruthy();
  });
});

describe("the second line of a suggestion", () => {
  it.each([
    {
      list: OFFICE_LIST,
      name: "Sample Harbor Agency",
      line: `${OFFICE_KINDS["national-agency"]}, 1,204 awards worth ₱3.2 billion`,
    },
    {
      list: OFFICE_LIST,
      name: "Sample Idle Office",
      line: OFFICE_KINDS.barangay,
    },
    {
      list: OFFICE_LIST,
      name: "Sample Unpriced Office",
      line: `${OFFICE_KINDS.barangay}, 3 awards with no known amount`,
    },
    {
      list: CONTRACTOR_LIST,
      name: "SAMPLE NARRA BUILDERS",
      line: "42 awards worth ₱88.5 million",
    },
    {
      list: CONTRACTOR_LIST,
      name: "SAMPLE UNPRICED BUILDERS",
      line: "3 awards with no known amount",
    },
  ])(
    "reads '$line' outside the link of $name",
    async ({ list, name, line }) => {
      const [first] = OFFICE_ROWS;
      const [builders] = CONTRACTOR_ROWS;
      if (first == null || builders == null) throw new Error("no sample row");
      useRows(
        [first, IDLE_OFFICE, UNPRICED_OFFICE],
        [builders, UNPRICED_CONTRACTOR],
      );
      await suggest("sample");

      expect(secondLine(linkIn(list, name))).toBe(line);
    },
  );
});

describe("the link to all results", () => {
  it.each([
    {
      offices: 7,
      contractors: 1,
      text: "See all 7 offices and 1 contractor",
    },
    { offices: 7, contractors: 0, text: "See all 7 offices" },
    { offices: 0, contractors: 6, text: "See all 6 contractors" },
  ])(
    "reads '$text' with $offices offices and $contractors contractors",
    async ({ offices, contractors, text }) => {
      useRows(
        OFFICE_ROWS.slice(0, offices),
        CONTRACTOR_ROWS.slice(0, contractors),
      );
      await suggest("sample");

      const link = screen.getByRole("link", { name: text });
      expect(link.getAttribute("href")).toBe("#/search/sample");
    },
  );

  it("is absent when each list shows all its five matches", async () => {
    useRows(OFFICE_ROWS.slice(0, 5), CONTRACTOR_ROWS.slice(0, 5));
    await suggest("sample");

    expect(officeList()).not.toBeNull();
    expect(screen.queryByRole("link", { name: /^See all/ })).toBeNull();
  });

  it("points to the address that the button Search opens", async () => {
    // Every row matches both words, so there are more than five matches.
    const offices = OFFICE_ROWS.map(
      ([id, name, kind, total, count]): OfficeSearchRow => [
        id,
        `${name} Office`,
        kind,
        total,
        count,
      ],
    );
    useRows(offices, CONTRACTOR_ROWS.slice(0, 1));
    await suggest("  sample office ");
    const link = screen.getByRole("link", { name: /^See all/ });
    const href = link.getAttribute("href");

    fireEvent.click(searchButton());
    await navigationEnds();

    expect(href).toBe("#/search/sample%20office");
    expect(window.location.hash).toBe(href);
  });
});

describe("the status of the suggestions", () => {
  it.each(["office", "contractor"])(
    "says the records load while the %s list loads",
    async (kind) => {
      if (kind === "office") {
        vi.mocked(loadOfficeSearch).mockReturnValue(new Promise(() => {}));
      } else {
        vi.mocked(loadContractorShard).mockReturnValue(new Promise(() => {}));
      }
      await openStart();

      type("sample");
      await act(async () => {});

      expect(screen.getByRole("status").textContent).toBe(LOADING);
    },
  );

  it("counts every match and names the down arrow", async () => {
    await suggest("sample");

    expect(screen.getByRole("status").textContent).toBe(
      "7 offices and 1 contractor found. Press the down arrow to go to the suggestions.",
    );
  });

  it("says in visible words that nothing matches", async () => {
    await suggest("zzz");

    expect(screen.getByRole("status").textContent).toContain(NO_MATCH);
    const copies = screen.getAllByText(NO_MATCH);
    expect(copies.some((copy) => copy.closest(".sr-only") == null)).toBe(true);
    expectClosed();
  });

  it.each([
    {
      offices: 7,
      contractors: 0,
      text: "7 offices found. Press the down arrow to go to the suggestions.",
    },
    {
      offices: 0,
      contractors: 1,
      text: "1 contractor found. Press the down arrow to go to the suggestions.",
    },
  ])(
    "counts one kind alone with $offices offices and $contractors contractors",
    async ({ offices, contractors, text }) => {
      useRows(
        OFFICE_ROWS.slice(0, offices),
        CONTRACTOR_ROWS.slice(0, contractors),
      );
      await suggest("sample");

      expect(screen.getByRole("status").textContent).toBe(text);
    },
  );

  it("does not say the records load again for one more letter of a word", async () => {
    await suggest("sampl");

    fireEvent.change(box(), { target: { value: "sample" } });

    // No wait stands here: the loading words would show right after the change.
    expect(screen.queryByText(LOADING)).toBeNull();
    expect(contractorList()).not.toBeNull();
  });
});

describe("the keyboard in the suggestions", () => {
  async function openBoth() {
    useRows(OFFICE_ROWS, CONTRACTOR_ROWS.slice(0, 2));
    await suggest("sample");
  }

  function linksInOrder(): Array<HTMLElement> {
    return [
      linkIn(OFFICE_LIST, "Sample Harbor Agency"),
      linkIn(OFFICE_LIST, "Sample Bayan Town"),
      linkIn(OFFICE_LIST, "Sample Cedar College"),
      linkIn(OFFICE_LIST, "Sample Aster Village"),
      linkIn(OFFICE_LIST, "Sample Delta Corporation"),
      linkIn(CONTRACTOR_LIST, "SAMPLE NARRA BUILDERS"),
      linkIn(CONTRACTOR_LIST, "SAMPLE AMIHAN SUPPLY"),
      screen.getByRole("link", {
        name: "See all 7 offices and 2 contractors",
      }),
    ];
  }

  it("goes down through every link and stays on the last one", async () => {
    await openBoth();
    const links = linksInOrder();

    for (const link of links) {
      press("ArrowDown");
      expect(document.activeElement).toBe(link);
    }
    press("ArrowDown");

    expect(document.activeElement).toBe(links.at(-1));
  });

  it("goes up one link at a time and from the first link to the box", async () => {
    await openBoth();
    const links = linksInOrder();
    for (let i = 0, len = links.length; i < len; i++) press("ArrowDown");

    for (let i = links.length - 2; i >= 0; i--) {
      press("ArrowUp");
      expect(document.activeElement).toBe(links[i]);
    }
    press("ArrowUp");

    expect(document.activeElement).toBe(box());
    expect(officeList()).not.toBeNull();
  });

  it("goes to the first contractor when no office matches", async () => {
    useRows([], CONTRACTOR_ROWS.slice(0, 1));
    await suggest("sample");

    press("ArrowDown");

    expect(document.activeElement).toBe(
      linkIn(CONTRACTOR_LIST, "SAMPLE NARRA BUILDERS"),
    );
  });

  it.each([
    { from: "the box", downs: 0 },
    { from: "a suggestion", downs: 2 },
  ])(
    "closes on Escape from $from, keeps the words and focuses the box",
    async ({ downs }) => {
      await suggest("sample");
      for (let i = 0; i < downs; i++) press("ArrowDown");

      press("Escape");

      expectClosed();
      expect(box().value).toBe("sample");
      expect(document.activeElement).toBe(box());
    },
  );

  it.each([
    {
      action: "typing",
      reopen: () => fireEvent.change(box(), { target: { value: "sampl" } }),
    },
    { action: "ArrowDown in the box", reopen: () => press("ArrowDown") },
  ])("opens again after Escape by $action", async ({ reopen }) => {
    await suggest("sample");
    press("Escape");
    expectClosed();

    reopen();

    expect(await screen.findByRole("list", { name: OFFICE_LIST })).toBeTruthy();
  });

  it.each(["ArrowDown", "ArrowUp"])(
    "moves nothing on %s from the button Search",
    async (key) => {
      await suggest("sample");
      act(() => searchButton().focus());

      press(key);

      expect(document.activeElement).toBe(searchButton());
      expect(officeList()).not.toBeNull();
    },
  );

  it("keeps the focus in the box on ArrowUp there", async () => {
    await suggest("sample");

    press("ArrowUp");

    expect(document.activeElement).toBe(box());
    expect(officeList()).not.toBeNull();
  });
});

describe("closing the suggestions", () => {
  it.each([
    {
      where: "a link outside the search",
      leave: () => {
        const nav = screen.getByRole("navigation", { name: "Main" });
        within(nav).getByRole("link", { name: "Patterns" }).focus();
      },
    },
    { where: "no element", leave: () => box().blur() },
  ])("happens when the focus goes to $where", async ({ leave }) => {
    await suggest("sample");
    expect(officeList()).not.toBeNull();

    act(leave);

    expectClosed();
  });

  it.each([
    {
      where: "a suggestion",
      target: () => linkIn(OFFICE_LIST, "Sample Harbor Agency"),
    },
    { where: "the button Search", target: searchButton },
  ])("does not happen when the focus goes to $where", async ({ target }) => {
    await suggest("sample");
    const element = target();

    act(() => element.focus());

    expect(document.activeElement).toBe(element);
    expect(officeList()).not.toBeNull();
  });

  it("happens on a search for new words", async () => {
    await suggest("sample");

    fireEvent.click(searchButton());
    await navigationEnds();

    expect(
      await screen.findByRole("heading", { name: "Offices (7 results)" }),
    ).toBeTruthy();
    expectClosed();
  });

  it("happens on a search for the words of the address", async () => {
    renderAt("#/search/sample");
    await screen.findByRole("heading", { name: "Offices (7 results)" });
    type("sampl");
    type("sample");
    await screen.findByRole("list", { name: OFFICE_LIST });

    fireEvent.click(searchButton());

    expectClosed();
  });

  it.each([
    { list: OFFICE_LIST, name: "Sample Harbor Agency" },
    { list: CONTRACTOR_LIST, name: "SAMPLE NARRA BUILDERS" },
  ])(
    "keeps the focus in the box on a mouse press on $name",
    async ({ list, name }) => {
      await suggest("sample");

      const allowed = fireEvent.mouseDown(linkIn(list, name));

      // `false` tells that the default action, which moves the focus, was prevented.
      expect(allowed).toBe(false);
    },
  );

  it("starts closed at the address of a search, with the words in the box", async () => {
    renderAt("#/search/sample");
    await screen.findByRole("heading", { name: "Offices (7 results)" });
    await screen.findByRole("heading", { name: "Contractors (1 result)" });

    expect(box().value).toBe("sample");
    expectClosed();
  });

  it("happens on the link to all results for the words of the address", async () => {
    renderAt("#/search/sample");
    await screen.findByRole("heading", { name: "Offices (7 results)" });
    type("sampl");
    type("sample");
    const link = await screen.findByRole("link", {
      name: "See all 7 offices and 1 contractor",
    });

    fireEvent.click(link);
    await navigationEnds();

    expectClosed();
    expect(window.location.hash).toBe("#/search/sample");
  });

  it("happens on the suggestion of the contractor whose page already shows", async () => {
    useRows(OFFICE_ROWS, [
      ["c-0000000001", "SAMPLE NARRA BUILDERS", 88_500_000, 42],
    ]);
    renderAt("#/contractor/c-0000000001");
    await screen.findByTestId("answer");
    type("sample");
    await screen.findByRole("list", { name: CONTRACTOR_LIST });
    const link = linkIn(CONTRACTOR_LIST, "SAMPLE NARRA BUILDERS");
    expect(link.getAttribute("href")).toBe("#/contractor/c-0000000001");

    fireEvent.click(link);
    await navigationEnds();

    expectClosed();
    expect(window.location.hash).toBe("#/contractor/c-0000000001");
  });

  it("happens on the suggestion of the shown contractor when the address ends with a slash", async () => {
    useRows(OFFICE_ROWS, [
      ["c-0000000001", "SAMPLE NARRA BUILDERS", 88_500_000, 42],
    ]);
    renderAt("#/contractor/c-0000000001/");
    await screen.findByTestId("answer");
    type("sample");
    await screen.findByRole("list", { name: CONTRACTOR_LIST });
    const link = linkIn(CONTRACTOR_LIST, "SAMPLE NARRA BUILDERS");

    fireEvent.click(link);
    go("#/contractor/c-0000000001");
    await navigationEnds();

    expectClosed();
  });

  it("puts the focus in the box after a click on the focused suggestion of the contractor whose page shows", async () => {
    useRows([], [["c-0000000001", "SAMPLE NARRA BUILDERS", 88_500_000, 42]]);
    renderAt("#/contractor/c-0000000001");
    await screen.findByTestId("answer");
    type("sample");
    await screen.findByRole("list", { name: CONTRACTOR_LIST });
    const link = linkIn(CONTRACTOR_LIST, "SAMPLE NARRA BUILDERS");
    press("ArrowDown");
    expect(document.activeElement).toBe(link);

    fireEvent.click(link);
    await navigationEnds();

    expectClosed();
    expect(document.activeElement).toBe(box());
  });

  it("keeps the focus in the box on a mouse press on the link to all results", async () => {
    await suggest("sample");

    const allowed = fireEvent.mouseDown(
      screen.getByRole("link", { name: /^See all/ }),
    );

    expect(allowed).toBe(false);
  });

  it.each([
    { from: "the box", focus: () => box() },
    {
      from: "a suggestion",
      focus: () => {
        const link = linkIn(OFFICE_LIST, "Sample Harbor Agency");
        act(() => link.focus());
        return link;
      },
    },
  ])(
    "does not happen when the page loses the focus from $from",
    async ({ focus }) => {
      await suggest("sample");
      const element = focus();
      expect(document.activeElement).toBe(element);

      // Another window or tab: the element gets a blur with no next element and stays the active one.
      vi.spyOn(document, "hasFocus").mockReturnValue(false);
      fireEvent.blur(element, { relatedTarget: null });

      expect(officeList()).not.toBeNull();
      expect(contractorList()).not.toBeNull();
      expect(document.activeElement).toBe(element);
      expect(element.isConnected).toBe(true);
    },
  );

  /** Switches to another window with the suggestions open, then comes back to the page. */
  function leaveWindowAndReturn() {
    const hasFocus = vi.spyOn(document, "hasFocus").mockReturnValue(false);
    fireEvent.blur(box(), { relatedTarget: null });
    hasFocus.mockRestore();
  }

  it("happens when the visitor comes back to the page on an element outside the search", async () => {
    await suggest("sample");
    leaveWindowAndReturn();
    const nav = screen.getByRole("navigation", { name: "Main" });

    // The browser sends no second blur to the box: only the focus arrives.
    fireEvent.focusIn(within(nav).getByRole("link", { name: "Patterns" }));

    expectClosed();
  });

  it.each([
    { where: "the box", target: () => box() },
    {
      where: "the first suggestion",
      target: () => linkIn(OFFICE_LIST, "Sample Harbor Agency"),
    },
  ])(
    "does not happen when the visitor comes back to the page on $where",
    async ({ target }) => {
      await suggest("sample");
      leaveWindowAndReturn();

      fireEvent.focusIn(target());

      expect(officeList()).not.toBeNull();
      expect(contractorList()).not.toBeNull();
    },
  );
});

const START_HEADING = "Where did the money of a government office go?";
const BUDGET_HEADING = "Where does the national budget of 2024 go?";

/** The title of the results of the words of an address. */
function searchHeading(words: string): string {
  return `Which offices and contractors match "${words}"?`;
}

/** The pages other than the start page, each with the heading that shows when it is ready. */
const OTHER_PAGES = [
  {
    page: "office page",
    hash: AGENCY_PAGE,
    heading: "Where did this office's money go in 2024?",
  },
  { page: "contractor page", hash: "#/contractor/c-0000000001", heading: /./ },
  {
    page: "list of offices",
    hash: "#/offices",
    heading: "Which office do you want to follow?",
  },
  {
    page: "list of contractors",
    hash: "#/contractors",
    heading: "Which contractor do you want to look up?",
  },
  {
    page: "patterns page",
    hash: "#/patterns",
    heading: "Which patterns do the rules look for?",
  },
  {
    page: "places page",
    hash: "#/places",
    heading: "Which place do you want to look at?",
  },
  {
    page: "projects page",
    hash: "#/projects",
    heading: "Which office of the public works department built what?",
  },
  {
    page: "page of agencies with no award",
    hash: "#/no-awards",
    heading: "Which agencies have a budget and no award on PhilGEPS?",
  },
  {
    page: "list of case files",
    hash: "#/cases",
    heading: "Which case files do you have?",
  },
  {
    page: "sources page",
    hash: "#/sources",
    heading: "Where do the records come from?",
  },
  {
    page: "page of an unknown address",
    hash: "#/no-such-address",
    heading: "No page has this address",
  },
];

async function openHeading(hash: string, heading: string | RegExp) {
  renderAt(hash);
  await screen.findByRole("heading", { level: 1, name: heading });
}

/** Types the words in the box and waits for the suggested offices. */
async function typeAndWait(query: string) {
  type(query);
  await screen.findByRole("list", { name: OFFICE_LIST });
}

/** Opens an address on the rendered app. jsdom fires `hashchange` late, so the helper fires it at once. */
function go(hash: string) {
  act(() => {
    window.location.hash = hash;
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  });
}

describe("the suggestions on every page", () => {
  it.each(OTHER_PAGES)(
    "shows five offices, five contractors and the link to all results on the $page",
    async ({ hash, heading }) => {
      useRows(OFFICE_ROWS, CONTRACTOR_ROWS);
      await openHeading(hash, heading);

      await typeAndWait("sample");

      expectLinks(OFFICE_LIST, [
        "Sample Harbor Agency",
        "Sample Bayan Town",
        "Sample Cedar College",
        "Sample Aster Village",
        "Sample Delta Corporation",
      ]);
      expectLinks(CONTRACTOR_LIST, [
        "SAMPLE NARRA BUILDERS",
        "SAMPLE AMIHAN SUPPLY",
        "SAMPLE TALA WORKS",
        "SAMPLE BITUIN TRADING",
        "SAMPLE DALOY ENTERPRISES",
      ]);
      const all = screen.getByRole("link", {
        name: "See all 7 offices and 6 contractors",
      });
      expect(all.getAttribute("href")).toBe("#/search/sample");
    },
  );

  it.each(OTHER_PAGES)(
    "follows the arrow keys and Escape on the $page",
    async ({ hash, heading }) => {
      await openHeading(hash, heading);
      await typeAndWait("sample");

      press("ArrowDown");
      expect(document.activeElement).toBe(
        linkIn(OFFICE_LIST, "Sample Harbor Agency"),
      );
      press("ArrowUp");
      expect(document.activeElement).toBe(box());
      press("Escape");

      expectClosed();
      expect(box().value).toBe("sample");
      expect(document.activeElement).toBe(box());
    },
  );
});

describe("the header box after a suggestion", () => {
  const OFFICES: Array<OfficeSearchRow> = [
    [
      "a-00-001",
      "Sample Harbor Agency",
      "national-agency",
      3_210_000_000,
      1204,
    ],
    ["o-0000000002", "Sample Bayan Town", "local-government", 900_000_000, 50],
  ];
  const CONTRACTORS: Array<ContractorSearchRow> = [
    ["c-0000000001", "SAMPLE NARRA BUILDERS", 88_500_000, 42],
  ];

  it.each([
    {
      from: "the start page",
      hash: "#/",
      heading: BUDGET_HEADING,
      list: CONTRACTOR_LIST,
      name: "SAMPLE NARRA BUILDERS",
      href: "#/contractor/c-0000000001",
      ready: "answer",
    },
    {
      from: "the results of other words",
      hash: "#/search/town",
      heading: searchHeading("town"),
      list: OFFICE_LIST,
      name: "Sample Harbor Agency",
      href: "#/office/a-00-001",
      ready: "step-assigned",
    },
    {
      from: "an office page to a contractor",
      hash: AGENCY_PAGE,
      heading: "Where did this office's money go in 2024?",
      list: CONTRACTOR_LIST,
      name: "SAMPLE NARRA BUILDERS",
      href: "#/contractor/c-0000000001",
      ready: "answer",
    },
    {
      from: "an office page to another office",
      hash: AGENCY_PAGE,
      heading: "Where did this office's money go in 2024?",
      list: OFFICE_LIST,
      name: "Sample Bayan Town",
      href: "#/office/o-0000000002",
      ready: "step-assigned",
    },
    {
      from: "a contractor page",
      hash: "#/contractor/c-0000000001",
      heading: /./,
      list: OFFICE_LIST,
      name: "Sample Harbor Agency",
      href: "#/office/a-00-001",
      ready: "step-assigned",
    },
    {
      from: "the list of offices",
      hash: "#/offices",
      heading: "Which office do you want to follow?",
      list: CONTRACTOR_LIST,
      name: "SAMPLE NARRA BUILDERS",
      href: "#/contractor/c-0000000001",
      ready: "answer",
    },
    {
      from: "the sources page",
      hash: "#/sources",
      heading: "Where do the records come from?",
      list: OFFICE_LIST,
      name: "Sample Harbor Agency",
      href: "#/office/a-00-001",
      ready: "step-assigned",
    },
  ])(
    "is empty and closed after a suggestion from $from",
    async ({ hash, heading, list, name, href, ready }) => {
      useRows(OFFICES, CONTRACTORS);
      await openHeading(hash, heading);
      await typeAndWait("sample");
      const link = linkIn(list, name);
      expect(link.getAttribute("href")).toBe(href);

      fireEvent.click(link);
      go(href);
      await navigationEnds();

      await screen.findByTestId(ready);
      expect(box().closest("header")).not.toBeNull();
      expect(box().value).toBe("");
      expectClosed();
    },
  );

  it("holds the words and is closed after the link to all results", async () => {
    useRows(OFFICE_ROWS, CONTRACTOR_ROWS);
    await openHeading("#/sources", "Where do the records come from?");
    await typeAndWait("sample");

    fireEvent.click(
      screen.getByRole("link", {
        name: "See all 7 offices and 6 contractors",
      }),
    );
    go("#/search/sample");
    await navigationEnds();

    await screen.findByRole("heading", { name: "Offices (7 results)" });
    expect(box().closest("header")).not.toBeNull();
    expect(box().value).toBe("sample");
    expectClosed();
  });
});

describe("the header box at the address of a search", () => {
  it.each([
    { hash: "#/search/sample", words: "sample" },
    { hash: "#/search/sample%20office", words: "sample office" },
  ])("holds '$words' at $hash", async ({ hash, words }) => {
    await openHeading(hash, searchHeading(words));

    expect(box().closest("header")).not.toBeNull();
    expect(box().value).toBe(words);
    expectClosed();
  });

  it("takes the words of each new address and stays closed until the visitor types", async () => {
    await openHeading("#/sources", "Where do the records come from?");

    go("#/search/sample");
    await screen.findByRole("heading", { name: "Offices (7 results)" });
    expect(box().closest("header")).not.toBeNull();
    expect(box().value).toBe("sample");
    expectClosed();

    go("#/search/town");
    await screen.findByRole("heading", { name: "Offices (1 result)" });
    expect(box().value).toBe("town");
    expectClosed();

    await typeAndWait("sample");
    expect(officeList()).not.toBeNull();
  });
});

describe.each([
  { action: "the button Search", send: () => fireEvent.click(searchButton()) },
  {
    // jsdom does not submit a form on a key press, so the test sends the submit that Enter causes.
    action: "Enter",
    send: () => {
      const { form } = box();
      if (form == null) throw new Error("the box is in no form");
      fireEvent.submit(form);
    },
  },
])("a search from the header box with $action", ({ send }) => {
  it.each([
    { page: "start page", hash: "#/", heading: BUDGET_HEADING },
    {
      page: "results of other words",
      hash: "#/search/town",
      heading: searchHeading("town"),
    },
    ...OTHER_PAGES,
  ])(
    "opens the results of the typed words from the $page",
    async ({ hash, heading }) => {
      await openHeading(hash, heading);
      expect(box().closest("header")).not.toBeNull();
      await typeAndWait("sample");

      send();

      expect(window.location.hash).toBe("#/search/sample");
      expectClosed();
      await navigationEnds();
      await screen.findByRole("heading", { name: "Offices (7 results)" });
      expect(box().closest("header")).not.toBeNull();
      expect(box().value).toBe("sample");
      expectClosed();
    },
  );
});

describe("the search box in the header", () => {
  it("stays the one search box, with closed suggestions, after a change of the year on an office page", async () => {
    vi.mocked(loadOffice).mockResolvedValue({
      ...AGENCY_OFFICE,
      years: [
        ...AGENCY_OFFICE.years,
        { year: 2023, budgetLaw: null, audit: null, awards: null },
      ],
    });
    await openHeading(AGENCY_PAGE, "Where did this office's money go in 2024?");
    await typeAndWait("sample");
    const picker = screen.getByRole("combobox", { name: "Year" });
    act(() => picker.focus());

    fireEvent.change(picker, { target: { value: "2023" } });
    expect(window.location.hash).toBe("#/office/a-00-001/2023");
    go(window.location.hash);
    await navigationEnds();
    await screen.findByRole("heading", {
      level: 1,
      name: "Where did this office's money go in 2023?",
    });

    expectClosed();
    expect(screen.getAllByRole("searchbox")).toHaveLength(1);
    expect(box().closest("header")).not.toBeNull();
  });

  it("is the one search box of the start page, and not in the main part", async () => {
    await openStart();

    const header = screen
      .getByRole("navigation", { name: "Main" })
      .closest("header");
    if (header == null) throw new Error("no header");
    expect(within(header).getByRole("searchbox")).toBe(box());
    expect(box().closest("main")).toBeNull();
    expect(screen.getAllByRole("searchbox")).toHaveLength(1);
  });

  it.each([
    {
      page: "start page",
      hash: "#/",
      ready: "example",
      placeholder: "Office or contractor",
    },
    {
      page: "office page",
      hash: AGENCY_PAGE,
      ready: "step-assigned",
      placeholder: "Office or contractor",
    },
  ])(
    "has the placeholder '$placeholder' on the $page",
    async ({ hash, ready, placeholder }) => {
      renderAt(hash);
      await screen.findByTestId(ready);

      // `box()` finds it by its name, which is the same on both pages.
      expect(box().getAttribute("placeholder")).toBe(placeholder);
    },
  );
});

describe("a sum of 0 in the search results", () => {
  it.each(["Sample Unpriced Office", "SAMPLE UNPRICED BUILDERS"])(
    "reads as no known amount for %s",
    async (name) => {
      useRows([UNPRICED_OFFICE], [UNPRICED_CONTRACTOR]);
      renderAt("#/search/sample");

      const link = await screen.findByRole("link", { name });
      const item = link.closest("li");

      expect(item?.textContent).toContain("3 awards with no known amount");
      expect(item?.textContent).not.toContain("₱0");
    },
  );

  it.each([
    {
      hash: "#/offices",
      filter: "Name of an office",
      name: "Sample Unpriced Office",
    },
    {
      hash: "#/contractors",
      filter: "Name of a contractor",
      name: "SAMPLE UNPRICED BUILDERS",
    },
  ])("reads as no known amount at $hash", async ({ hash, filter, name }) => {
    useRows([UNPRICED_OFFICE], [UNPRICED_CONTRACTOR]);
    renderAt(hash);

    fireEvent.change(await screen.findByRole("searchbox", { name: filter }), {
      target: { value: "sample" },
    });
    const link = await screen.findByRole("link", { name });
    const item = link.closest("li");

    expect(item?.textContent).toContain("3 awards with no known amount");
    expect(item?.textContent).not.toContain("₱0");
  });
});

describe("one list that does not load", () => {
  const OFFICE_ERROR = "The office list did not load.";
  const CONTRACTOR_ERROR = "The contractor list did not load.";

  it.each([
    {
      source: "office index",
      fail: () =>
        vi.mocked(loadOfficeSearch).mockRejectedValue(new Error(OFFICE_ERROR)),
      message: OFFICE_ERROR,
      shown: CONTRACTOR_LIST,
    },
    {
      source: "contractor index",
      fail: () =>
        vi
          .mocked(loadContractorIndex)
          .mockRejectedValue(new Error(CONTRACTOR_ERROR)),
      message: CONTRACTOR_ERROR,
      shown: OFFICE_LIST,
    },
    {
      source: "contractor file",
      fail: () =>
        vi
          .mocked(loadContractorShard)
          .mockRejectedValue(new Error(CONTRACTOR_ERROR)),
      message: CONTRACTOR_ERROR,
      shown: OFFICE_LIST,
    },
  ])(
    "shows one alert and the other list when the $source fails",
    async ({ fail, message, shown }) => {
      fail();
      await openStart();

      type("sample");

      expect(await screen.findByRole("list", { name: shown })).toBeTruthy();
      const alerts = await screen.findAllByRole("alert");
      expect(alerts).toHaveLength(1);
      expect(alerts[0]?.textContent).toContain(message);
    },
  );

  it("shows one alert when both lists fail", async () => {
    vi.mocked(loadOfficeSearch).mockRejectedValue(new Error(OFFICE_ERROR));
    vi.mocked(loadContractorIndex).mockRejectedValue(
      new Error(CONTRACTOR_ERROR),
    );
    await openStart();

    type("sample");
    await screen.findAllByRole("alert");
    await act(async () => {});

    expect(screen.getAllByRole("alert")).toHaveLength(1);
  });

  it.each([
    {
      source: "office index",
      fail: () =>
        vi.mocked(loadOfficeSearch).mockRejectedValue(new Error(OFFICE_ERROR)),
    },
    {
      source: "contractor index",
      fail: () =>
        vi
          .mocked(loadContractorIndex)
          .mockRejectedValue(new Error(CONTRACTOR_ERROR)),
    },
  ])(
    "leaves the status empty when the $source fails and the other list has no match",
    async ({ fail }) => {
      fail();
      await openStart();

      type("zzz");
      await screen.findByRole("alert");
      await waitFor(() => {
        expect(screen.getByRole("status").textContent).not.toBe(LOADING);
      });

      expect(screen.getByRole("status").textContent).toBe("");
      expect(screen.queryByText(NO_MATCH)).toBeNull();
      expect(screen.getAllByRole("alert")).toHaveLength(1);
      expectClosed();
    },
  );
});

describe("the map of the example", () => {
  async function stepItems(): Promise<Array<HTMLElement>> {
    await openStart();
    const list = screen.getByRole("list", { name: STEP_LIST });
    return within(list).getAllByRole("listitem");
  }

  it("lists the five steps in order, each with its amount", async () => {
    const items = await stepItems();
    const expected = [
      ["Assigned", "₱12.4 billion"],
      ["Released", "₱11 billion"],
      ["Spent", "₱10.1 billion"],
      ["Who got it", "₱3.2 billion"],
      ["What it built", "? Unknown"],
    ] as const;

    expect(items).toHaveLength(expected.length);
    for (let i = 0, len = expected.length; i < len; i++) {
      const [title, amount] = expected[i] ?? ["", ""];
      expect(items[i]?.textContent).toContain(title);
      expect(items[i]?.textContent).toContain(amount);
    }
  });

  it("states the share of the assigned amount for Released and Spent only", async () => {
    const items = await stepItems();

    expect(items[1]?.textContent).toContain("88% of assigned");
    expect(items[2]?.textContent).toContain("81% of assigned");
    for (const index of [0, 3, 4]) {
      expect(items[index]?.textContent).not.toContain("of assigned");
    }
  });

  it("states no share when the assigned amount is unknown", async () => {
    vi.mocked(loadOffice).mockResolvedValue({
      ...AGENCY_OFFICE,
      years: AGENCY_OFFICE.years.map((entry) =>
        entry.audit == null
          ? entry
          : { ...entry, audit: { ...entry.audit, assigned: null } },
      ),
    });
    const items = await stepItems();

    expect(items[0]?.textContent).toContain("? Unknown");
    expect(items[1]?.textContent).toContain("₱11 billion");
    expect(items[2]?.textContent).toContain("₱10.1 billion");
    for (const item of items) {
      expect(item.textContent).not.toContain("of assigned");
    }
  });

  it("shows each step with no value as unknown", async () => {
    vi.mocked(loadMeta).mockResolvedValue({
      ...META,
      example: { officeId: WATER_OFFICE.id, year: 2023 },
    });
    const items = await stepItems();

    expect(items).toHaveLength(5);
    for (const index of [0, 1, 2, 4]) {
      expect(items[index]?.textContent).toContain("? Unknown");
    }
    expect(items[3]?.textContent).toContain("₱1.5 million");
    expect(items[3]?.textContent).not.toContain("? Unknown");
  });

  it("stands between the sentence and the link, under the heading", async () => {
    await openStart();

    const heading = screen.getByRole("heading", { name: "One real example" });
    const sentence = screen.getByTestId("example");
    const list = screen.getByRole("list", { name: STEP_LIST });
    const link = screen.getByRole("link", { name: "Follow this money" });

    expect(list.tagName).toBe("OL");
    expect(isAfter(heading, sentence)).toBe(true);
    expect(isAfter(sentence, list)).toBe(true);
    expect(isAfter(list, link)).toBe(true);
  });

  it("holds no button, no link and no test id of a step", async () => {
    const items = await stepItems();

    for (const item of items) {
      expect(within(item).queryAllByRole("button")).toHaveLength(0);
      expect(within(item).queryAllByRole("link")).toHaveLength(0);
    }
    expect(document.querySelectorAll('[data-testid^="step-"]')).toHaveLength(0);
  });

  it("is not on the page while search results show", async () => {
    renderAt("#/search/sample");
    await screen.findByRole("heading", { name: "Offices (7 results)" });
    await act(async () => {});

    expect(screen.queryByRole("list", { name: STEP_LIST })).toBeNull();
    expect(
      screen.queryByRole("heading", { name: "One real example" }),
    ).toBeNull();
  });
});

describe("the title of the results of a search", () => {
  it.each([
    { hash: "#/search/sample", words: "sample" },
    { hash: "#/search/%20%20sample%20office%20%20", words: "sample office" },
  ])("asks which records match '$words' at $hash", async ({ hash, words }) => {
    renderAt(hash);
    await screen.findByRole("heading", { name: /^Offices \(/ });

    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
      searchHeading(words),
    );
    expect(
      screen.getByText(
        "The closest office names come first. After that, each list starts with the largest sum of awards.",
      ),
    ).toBeTruthy();
  });

  it.each([
    {
      state: "loads",
      set: () => {
        vi.mocked(loadOverview).mockReturnValue(new Promise(() => {}));
      },
    },
    {
      state: "does not load",
      set: () => {
        vi.mocked(loadOverview).mockRejectedValue(
          new Error("The overview did not load."),
        );
      },
    },
  ])(
    "stays the question about an office on the start page while the budget $state",
    async ({ set }) => {
      set();
      renderAt("#/");
      await screen.findByRole("heading", { name: "Four ways in" });
      await act(async () => {});

      expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
        START_HEADING,
      );
    },
  );
});

describe("a short name of an office and a place", () => {
  const CEBU = "DEPARTMENT OF PUBLIC WORKS AND HIGHWAYS - CEBU CITY DEO";
  const ILOILO = "DEPARTMENT OF PUBLIC WORKS AND HIGHWAYS - ILOILO CITY DEO";

  beforeEach(() => {
    useRows(
      [
        ["o-21", CEBU, "national-agency", 5_000_000, 5],
        ["o-22", ILOILO, "national-agency", 4_000_000, 4],
      ],
      [],
    );
  });

  it("suggests the office under the box in the header", async () => {
    await suggest("dpwh cebu");

    expect(linkIn(OFFICE_LIST, CEBU)).toBeTruthy();
    expect(screen.queryByRole("link", { name: ILOILO })).toBeNull();
  });

  it("shows the office in the results of the search", async () => {
    renderAt("#/search/dpwh%20cebu");

    await screen.findByRole("heading", { name: "Offices (1 result)" });
    expect(screen.getByRole("link", { name: CEBU })).toBeTruthy();
    expect(screen.queryByRole("link", { name: ILOILO })).toBeNull();
  });

  it("shows the office on the list of offices", async () => {
    renderAt("#/offices");

    fireEvent.change(
      await screen.findByRole("searchbox", { name: "Name of an office" }),
      { target: { value: "dpwh cebu" } },
    );

    await screen.findByRole("heading", { name: "Offices (1 result)" });
    expect(screen.getByRole("link", { name: CEBU })).toBeTruthy();
    expect(screen.queryByRole("link", { name: ILOILO })).toBeNull();
  });
});

describe("a search for a very common word alone", () => {
  const INCOMPLETE =
    "These words are too common to search alone, so this list is not complete. Add another word of the name.";
  const NONE =
    "No contractor has these words in its name. A very common word, such as TRADING, finds a name only together with another word.";
  const ADD_WORD = "Add another word to find more contractors.";
  const DOWN = "Press the down arrow to go to the suggestions.";

  const OFFICES: Array<OfficeSearchRow> = OFFICE_ROWS.map(
    ([id, name, kind, total, count]): OfficeSearchRow => [
      id,
      `${name} Trading`,
      kind,
      total,
      count,
    ],
  );
  const CONTRACTORS: Array<ContractorSearchRow> = CONTRACTOR_ROWS.map(
    ([id, name, total, count]): ContractorSearchRow => [
      id,
      `${name} TRADING SAMPLE`,
      total,
      count,
    ],
  );

  /** Serves both index files, with "TRADING" as a very common word of the contractor search. */
  function useCommonRows(
    offices: Array<OfficeSearchRow>,
    contractors: Array<ContractorSearchRow>,
  ) {
    vi.mocked(loadOfficeSearch).mockResolvedValue(offices);
    vi.mocked(loadContractorIndex).mockResolvedValue({
      stop: ["TRADING"],
      shards: ["s", "t"],
      contractors: contractors.length,
    });
    vi.mocked(loadContractorShard).mockResolvedValue(contractors);
  }

  it.each([
    { label: "some contractors", contractors: CONTRACTORS.slice(0, 2) },
    { label: "no contractor", contractors: [] },
  ])(
    "gives no count and says that the list is not complete with $label",
    async ({ contractors }) => {
      useCommonRows(OFFICES, contractors);
      renderAt("#/search/trading");

      expect(
        await screen.findByRole("heading", { name: "Contractors" }),
      ).toBeTruthy();
      expect(
        screen.queryByRole("heading", { name: /^Contractors \(/ }),
      ).toBeNull();
      expect(screen.getByText(INCOMPLETE)).toBeTruthy();
    },
  );

  it("keeps the words of an empty list", async () => {
    useCommonRows(OFFICES, []);
    renderAt("#/search/trading");

    expect(await screen.findByText(NONE)).toBeTruthy();
    expect(screen.getByText(INCOMPLETE)).toBeTruthy();
  });

  it("keeps the count of a query with one more word", async () => {
    useCommonRows(OFFICES, CONTRACTORS.slice(0, 2));
    renderAt("#/search/sample%20trading");

    expect(
      await screen.findByRole("heading", { name: "Contractors (2 results)" }),
    ).toBeTruthy();
    expect(screen.queryByText(INCOMPLETE)).toBeNull();
  });

  it.each([
    {
      offices: 7,
      contractors: 1,
      text: `7 offices and some contractors found. ${DOWN}`,
    },
    {
      offices: 0,
      contractors: 6,
      text: `Some contractors found. ${DOWN}`,
    },
  ])(
    "suggests with no count of contractors beside $offices offices",
    async ({ offices, contractors, text }) => {
      useCommonRows(
        OFFICES.slice(0, offices),
        CONTRACTORS.slice(0, contractors),
      );
      await suggest("trading");

      expect(screen.getByRole("status").textContent).toBe(text);
      expect(screen.getByText(ADD_WORD).closest(".sr-only")).toBeNull();
      const all = screen.getByRole("link", { name: "See all results" });
      expect(all.getAttribute("href")).toBe("#/search/trading");
    },
  );

  it.each([
    {
      label: "one more word",
      query: "sample trading",
      contractors: CONTRACTORS.slice(0, 1),
      status: `7 offices and 1 contractor found. ${DOWN}`,
      link: "See all 7 offices and 1 contractor",
    },
    {
      label: "no contractor found",
      query: "trading",
      contractors: [],
      status: `7 offices found. ${DOWN}`,
      link: "See all 7 offices",
    },
  ])(
    "suggests as before with $label",
    async ({ query, contractors, status, link }) => {
      useCommonRows(OFFICES, contractors);
      await suggest(query);

      expect(screen.getByRole("status").textContent).toBe(status);
      expect(screen.queryByText(ADD_WORD)).toBeNull();
      expect(screen.getByRole("link", { name: link })).toBeTruthy();
    },
  );
});

describe("a search with one letter", () => {
  const HINT = "Type 2 letters or more of a name.";

  it.each(["#/search/a", "#/search/%20a%20"])(
    "says above the budget at %s how many letters to type",
    async (hash) => {
      renderAt(hash);
      const budget = await screen.findByRole("heading", {
        level: 1,
        name: BUDGET_HEADING,
      });

      expect(isAfter(screen.getByText(HINT), budget)).toBe(true);
    },
  );

  it("says nothing of it with no query", async () => {
    await openHeading("#/", BUDGET_HEADING);

    expect(screen.queryByText(HINT)).toBeNull();
  });

  it("says nothing of it with 2 letters", async () => {
    await openHeading("#/search/sa", searchHeading("sa"));

    expect(screen.queryByText(HINT)).toBeNull();
  });
});

describe("the focus after Show more of the search results", () => {
  const offices: Array<OfficeSearchRow> = Array.from(
    { length: 10 },
    (_, index) => [
      `o-${index}`,
      `Sample Office ${String(index + 1).padStart(2, "0")}`,
      "barangay",
      (10 - index) * 1_000_000,
      1,
    ],
  );
  const contractors: Array<ContractorSearchRow> = Array.from(
    { length: 10 },
    (_, index) => [
      `c-${index}`,
      `SAMPLE BUILDER ${String(index + 1).padStart(2, "0")}`,
      (10 - index) * 1_000_000,
      1,
    ],
  );

  it.each([
    {
      button: "Show more offices",
      title: /^Offices \(/,
      name: "Sample Office 09",
    },
    {
      button: "Show more contractors",
      title: /^Contractors \(/,
      name: "SAMPLE BUILDER 09",
    },
  ])(
    "goes to the first new row with '$button'",
    async ({ button, title, name }) => {
      useRows(offices, contractors);
      renderAt("#/search/sample");
      const more = await screen.findByRole("button", { name: button });
      act(() => more.focus());

      fireEvent.click(more);

      const section = screen
        .getByRole("heading", { level: 2, name: title })
        .closest("section");
      if (section == null) throw new Error("the heading is in no section");
      const row = within(section).getAllByRole("listitem")[8];
      const link = row?.querySelector("a");
      expect(link?.textContent).toBe(name);
      expect(document.activeElement).toBe(link);
    },
  );
});
