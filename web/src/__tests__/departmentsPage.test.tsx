import {
  type BuildMeta,
  type OverviewFile,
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
  loadCleaning,
  loadContractorIndex,
  loadContractorShard,
  loadMeta,
  loadOffice,
  loadOfficeSearch,
  loadOverview,
} from "../data/load";

vi.mock("../data/load");

const LIST = "Every department and fund";
const HEADING = "How much did each department and fund get in 2024?";
const NAME_FIELD = "Name of a department or a fund";
const NO_MATCH = "No department or fund has these words in its name.";
const LOADING = "Loading the records…";
const BILLION = 1_000_000_000;

function headingOf(year: number): string {
  return `How much did each department and fund get in ${year}?`;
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
  projectOffice: { id: "a-00-001", name: "Department of Example Affairs" },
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

/** Ten departments of one agency each. */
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

/** The names of the parts of 2024, largest budget first. The unknown budget is last. */
const BY_BUDGET = [
  "Special purpose funds",
  "Department of Alpha Affairs",
  "Department of Beta Affairs",
  "Automatic appropriations",
  ...FILLERS.map(([id]) => fillerName(id)),
  "Department of Zero Affairs",
  "Department of Unpriced Affairs",
];

/** The names of the parts of 2024 from A to Z. */
const BY_NAME = [
  "Automatic appropriations",
  "Department of Alpha Affairs",
  "Department of Beta Affairs",
  ...FILLERS.map(([id]) => fillerName(id)),
  "Department of Unpriced Affairs",
  "Department of Zero Affairs",
  "Special purpose funds",
];

/** The parts of 2024 with a known paid share, smallest first: 50%, 53% and 90%. */
const KNOWN_SHARES = [
  "Department of Unpriced Affairs",
  "Department of Beta Affairs",
  "Automatic appropriations",
];

beforeEach(() => {
  vi.clearAllMocks();
  window.localStorage.clear();
  window.history.replaceState(null, "", "/");

  vi.mocked(loadMeta).mockResolvedValue(META);
  vi.mocked(loadOverview).mockResolvedValue(OVERVIEW);
  vi.mocked(loadOffice).mockResolvedValue(null);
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

/** Opens the page and waits for its list. */
async function openPage(hash = "#/departments/2024") {
  visit(hash);
  await screen.findByRole("list", { name: LIST });
}

function list(): HTMLElement {
  return screen.getByRole("list", { name: LIST });
}

function queryList(): HTMLElement | null {
  return screen.queryByRole("list", { name: LIST });
}

function rows(): Array<HTMLElement> {
  return within(list()).getAllByRole("listitem");
}

/** The row that holds the link with this name. */
function row(name: string): HTMLElement {
  const item = within(list()).getByRole("link", { name }).closest("li");
  if (item == null) throw new Error("the link is in no list item");
  return item;
}

/** Asserts that the list holds exactly these links, in this order. */
function expectNames(names: ReadonlyArray<string>) {
  const links = within(list()).getAllByRole("link");
  expect(links).toHaveLength(names.length);
  for (let i = 0, len = names.length; i < len; i++) {
    expect(links[i]).toBe(
      within(list()).getByRole("link", { name: names[i] ?? "" }),
    );
  }
}

function mainText(): string {
  return screen.getByRole("main").textContent ?? "";
}

function nameField(): HTMLInputElement {
  return screen.getByRole<HTMLInputElement>("searchbox", { name: NAME_FIELD });
}

function filterBy(text: string) {
  fireEvent.change(nameField(), { target: { value: text } });
}

function yearPicker(): HTMLSelectElement {
  return screen.getByRole<HTMLSelectElement>("combobox", { name: "Year" });
}

function sortPicker(): HTMLSelectElement {
  return screen.getByRole<HTMLSelectElement>("combobox", { name: "Sort by" });
}

/** The words of the order that the dropdown shows. */
function pickedSort(): string | null {
  return sortPicker().selectedOptions[0]?.textContent ?? null;
}

function sortBy(title: string) {
  const option = [...sortPicker().options].find(
    (item) => item.textContent === title,
  );
  if (option == null) throw new Error(`no order ${title}`);
  fireEvent.change(sortPicker(), { target: { value: option.value } });
}

/** Picks a year and opens its address, as a visitor does. */
async function pickYear(year: number) {
  fireEvent.change(yearPicker(), { target: { value: String(year) } });
  expect(window.location.hash).toBe(`#/departments/${year}`);
  go(window.location.hash);
  await navigationEnds();
  await heading(headingOf(year));
}

describe("the top of the page of every department and fund", () => {
  it("asks its question and states the total of the year", async () => {
    await openPage();

    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(HEADING);
    expect(mainText()).toContain(
      "The budget law of 2024 gives ₱886 billion to 14 departments and groups of funds.",
    );
  });

  it("has a path with one link to the budget of the year", async () => {
    await openPage();

    const path = screen.getByRole("navigation", { name: "Path" });
    const links = within(path).getAllByRole("link");
    expect(links).toHaveLength(1);
    expect(links[0]).toBe(
      within(path).getByRole("link", { name: "National budget 2024" }),
    );
    expect(links[0]?.getAttribute("href")).toBe("#/budget/2024");
  });

  it("offers the years of the budget, newest first", async () => {
    await openPage();

    expect([...yearPicker().options].map((option) => option.value)).toEqual([
      "2025",
      "2024",
      "2023",
    ]);
    expect(yearPicker().value).toBe("2024");
  });

  it("opens the year that the visitor picks", async () => {
    await openPage();

    await pickYear(2023);

    expectNames(["Department of Alpha Affairs", "Department of Beta Affairs"]);
    expect(mainText()).toContain(
      "The budget law of 2023 gives ₱95 billion to 2 departments and groups of funds.",
    );
  });

  it.each([
    { when: "there is an example", example: META.example, year: 2024 },
    { when: "there is no example", example: null, year: 2025 },
  ])(
    "shows the year of the start page with no year in the address when $when",
    async ({ example, year }) => {
      vi.mocked(loadMeta).mockResolvedValue({ ...META, example });
      await openPage("#/departments");

      expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
        headingOf(year),
      );
      expect(yearPicker().value).toBe(String(year));
    },
  );

  it.each(["#/departments/2019", "#/departments/2022"])(
    "shows that no page has the address %s, a year with no budget",
    async (hash) => {
      visit(hash);

      expect(await heading("No page has this address")).toBeTruthy();
      expect(queryList()).toBeNull();
    },
  );

  it("says that the records load while the overview loads", async () => {
    vi.mocked(loadOverview).mockReturnValue(new Promise(() => {}));
    visit("#/departments/2024");
    await act(async () => {});

    expect(
      within(screen.getByRole("main")).getByRole("status").textContent,
    ).toBe(LOADING);
    expect(queryList()).toBeNull();
  });

  it("shows the error when the overview does not load", async () => {
    vi.mocked(loadOverview).mockRejectedValue(
      new Error("The overview did not load."),
    );
    visit("#/departments/2024");

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toBe("The overview did not load.");
    expect(queryList()).toBeNull();
  });
});

describe("the list of every department and fund", () => {
  it("has a row with a link for each part, largest budget first", async () => {
    await openPage();

    expect(rows()).toHaveLength(16);
    expectNames(BY_BUDGET);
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
      await openPage();

      const item = row(name);
      expect(item.textContent).toContain(budget);
      expect(item.textContent).toContain(paid);
      expect(within(item).queryByText("Fund")).toBeNull();
      expect(
        within(item).getByRole("link", { name }).getAttribute("href"),
      ).toBe(href);
    },
  );

  it.each([
    { name: "Special purpose funds", href: "#/department/01-funds/2024" },
    { name: "Automatic appropriations", href: "#/department/04-funds/2024" },
  ])("tags $name as a fund", async ({ name, href }) => {
    await openPage();

    const item = row(name);
    expect(within(item).getByText("Fund")).toBeTruthy();
    expect(within(item).getByRole("link", { name }).getAttribute("href")).toBe(
      href,
    );
  });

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
    await openPage();

    expect(row("Department of Alpha Affairs").textContent).toContain(
      "125% paid out",
    );
  });

  it("lists the one part of a year with one part", async () => {
    await openPage("#/departments/2025");

    expect(rows()).toHaveLength(1);
    expect(
      within(row("Department of Alpha Affairs"))
        .getByRole("link", { name: "Department of Alpha Affairs" })
        .getAttribute("href"),
    ).toBe("#/department/07/2025");
  });
});

describe("the order of the departments and funds", () => {
  it("offers three orders, with the largest budget picked", async () => {
    await openPage();

    expect(
      [...sortPicker().options].map((option) => option.textContent),
    ).toEqual(["Largest budget", "Name", "Smallest share paid out"]);
    expect(pickedSort()).toBe("Largest budget");
  });

  it("orders by name from A to Z", async () => {
    await openPage();

    sortBy("Name");

    expectNames(BY_NAME);
  });

  it("orders by the smallest share paid out, with the unknown shares last", async () => {
    await openPage();

    sortBy("Smallest share paid out");

    const items = rows();
    expect(items).toHaveLength(16);
    for (let i = 0, len = KNOWN_SHARES.length; i < len; i++) {
      expect(items[i]).toBe(row(KNOWN_SHARES[i] ?? ""));
    }
    for (const item of items.slice(KNOWN_SHARES.length)) {
      expect(item.textContent).toContain("paid out: unknown");
    }
  });

  it("goes back to the largest budget first", async () => {
    await openPage();
    sortBy("Name");

    sortBy("Largest budget");

    expectNames(BY_BUDGET);
  });

  it("keeps the order when the year changes", async () => {
    await openPage();
    sortBy("Smallest share paid out");

    await pickYear(2023);

    // In 2023, Beta paid out 50% and Alpha 80%. By budget, Alpha is first.
    expect(pickedSort()).toBe("Smallest share paid out");
    expectNames(["Department of Beta Affairs", "Department of Alpha Affairs"]);
  });
});

describe("the filter of the departments and funds by name", () => {
  it.each([
    { text: "Beta", names: ["Department of Beta Affairs"] },
    { text: "  bEtA  ", names: ["Department of Beta Affairs"] },
    { text: "FUNDS", names: ["Special purpose funds"] },
    {
      text: "filler 1",
      names: FILLERS.filter(([id]) => id.startsWith("1")).map(([id]) =>
        fillerName(id),
      ),
    },
    { text: "   ", names: BY_BUDGET },
  ])("shows the matches of '$text'", async ({ text, names }) => {
    await openPage();

    filterBy(text);

    expectNames(names);
    expect(screen.queryByText(NO_MATCH)).toBeNull();
  });

  it("says that nothing matches and shows no list", async () => {
    await openPage();

    filterBy("zzz");

    expect(screen.getByText(NO_MATCH)).toBeTruthy();
    expect(queryList()).toBeNull();
  });

  it("shows every part again when the field is cleared", async () => {
    await openPage();
    filterBy("zzz");

    filterBy("");

    expectNames(BY_BUDGET);
    expect(screen.queryByText(NO_MATCH)).toBeNull();
  });

  it("orders the matches as picked", async () => {
    await openPage();

    // The two funds do not have "of" in their name.
    filterBy("of");
    sortBy("Name");

    expectNames(BY_NAME.filter((name) => name.includes(" of ")));
  });

  it("keeps the words when the year changes", async () => {
    await openPage();
    filterBy("beta");

    await pickYear(2023);

    expect(nameField().value).toBe("beta");
    expectNames(["Department of Beta Affairs"]);
  });
});
