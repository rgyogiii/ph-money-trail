import {
  type BuildMeta,
  type OverviewAgency,
  type OverviewFile,
  type OverviewGroup,
  type OverviewYear,
  type SizeSpread,
  type SourceSnapshot,
} from "@ph-money-trail/pipeline/model/files";
import {
  type AuditAmounts,
  type AwardSummary,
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
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "../App";
import {
  loadContractorIndex,
  loadContractorShard,
  loadMeta,
  loadOffice,
  loadOfficeSearch,
  loadOverview,
} from "../data/load";

/** What the pages get back from `startChart`. */
interface Chart {
  update: (option: object) => void;
  resize: () => void;
  stop: () => void;
}

type OnPick = ((index: number) => void) | null;

const echarts = vi.hoisted(() => ({
  startChart:
    vi.fn<(element: HTMLElement, option: object, onPick: OnPick) => unknown>(),
}));

vi.mock("../data/load");
vi.mock("../echarts", () => ({ startChart: echarts.startChart }));

const BILLION = 1_000_000_000;
const MILLION = 1_000_000;

const WHERE = "Where to look first";
const MAP_HEADING = "The budget as a map";
const MOST_UNPAID = "The most money unpaid";
const WORKS = "Department of Sample Works (DSW)";
const HEALTH = "Department of Example Health";
const SILENCE = "Department of Example Silence";
const WORKS_HEADING = `${WORKS} left the most money unpaid in 2024`;
const CAVEAT =
  "Unpaid money is not proof of wrongdoing. It can be paid in a later year.";
const NO_AUDIT =
  "No audit amounts are known for 2024, so this page cannot show what was paid out.";

const STANDS_OUT = "What stands out";
const TRAIL = "The trail of the money";
const TREND_HEADING =
  "Unpaid money rose from ₱1 billion in 2022 to ₱8 billion in 2024";
const TREND_TEXT =
  "The shaded gap is assigned money that was not paid out in its year.";
const TREND_CHART =
  "Line chart of the assigned and the paid money from 2022 to 2024";
const PAID_HEADING = "It paid out 60% of its assigned money in 2024";
const PAID_CHART =
  "Bar chart of 11 agencies by the share of their assigned money that they paid out";
const TOO_FEW_AGENCIES = "There are too few agencies to compare it with.";
const TOP_HEADING =
  "Its five largest contractors hold 75% of the value of its awards in 2024";
const TOP_CHART =
  "Bar chart of 40 offices of its size by the share that their five largest contractors hold";
const TOO_FEW_OFFICES =
  "There are too few offices of its size to compare it with.";
const TOP_LIST = "The five largest contractors";
const LOADING = "Loading the comparison…";
const FAILED = "The comparison did not load.";
const CHART_FAILED = "The chart did not load. The figures are in the text.";

const OFFICE_ID = "a-07-001";

function dotChart(count: number): string {
  return `Dot chart of ${count} departments: the share of its assigned money that each one paid out, and the pesos it did not pay out`;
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
    flags: 1,
  },
  buckets: {
    offices: 1,
    contractors: 1,
    awards: 1,
    projects: 1,
    projectLists: 1,
  },
  example: { officeId: OFFICE_ID, year: 2024 },
  projectOffice: { id: OFFICE_ID, name: WORKS },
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

function group(id: string, name: string, isFund = false): OverviewGroup {
  return { id, name, isFund };
}

function agency(
  id: string,
  groupId: string,
  years: Array<OverviewYear>,
): OverviewAgency {
  return { id, name: `Example Agency ${id}`, groupId, years };
}

/** A department of one or more agencies in 2024. */
interface Department {
  group: OverviewGroup;
  agencies: Array<OverviewAgency>;
}

/** A department with one agency for each row. */
function department(
  id: string,
  name: string,
  rows: Array<OverviewYear>,
  isFund = false,
): Department {
  return {
    group: group(id, name, isFund),
    agencies: rows.map((row, i) => agency(`a-${id}-00${i + 1}`, id, [row])),
  };
}

function budgetOf(departments: ReadonlyArray<Department>): OverviewFile {
  return {
    groups: departments.map((item) => item.group),
    agencies: departments.flatMap((item) => item.agencies),
    awards: [],
    topShares: [],
  };
}

/** Paid out 40%, and 60 billion unpaid. */
const DSW = department("31", WORKS, [yearIn(2024, 100, 100, 40)]);
/** Two agencies: paid out 85%, and 30 billion unpaid. */
const HEALTH_DEPARTMENT = department("32", HEALTH, [
  yearIn(2024, 150, 150, 130),
  yearIn(2024, 50, 50, 40),
]);
/** Paid out 60%, and 20 billion unpaid. */
const SCHOOLS = department("33", "Department of Example Schools", [
  yearIn(2024, 50, 50, 30),
]);
/** Paid out 80%, 70% and 90%, with 8, 6 and 1 billion unpaid. */
const SMALLER = [
  department("34", "Department of Example Farms", [yearIn(2024, 40, 40, 32)]),
  department("35", "Department of Example Roads", [yearIn(2024, 20, 20, 14)]),
  department("36", "Department of Example Parks", [yearIn(2024, 10, 10, 9)]),
];
const FUNDS = department(
  "01-funds",
  "Special purpose funds",
  [yearIn(2024, 300, 300, 100)],
  true,
);
const SILENT = department("37", SILENCE, [yearIn(2024, 70)]);
const ZERO = department("38", "Department of Zero Affairs", [yearIn(2024, 0)]);

/** Six departments with a known share: 125 billion unpaid, and 75% is the typical share. */
const SIX = [DSW, HEALTH_DEPARTMENT, SCHOOLS, ...SMALLER, FUNDS, SILENT, ZERO];
const BUDGET = budgetOf(SIX);

function audit(assigned: number | null, paid: number | null): AuditAmounts {
  return {
    assigned,
    released: null,
    committed: null,
    paid,
    page: 12,
    printedName: WORKS,
  };
}

/** Awards of 100 million pesos. The first five contractors hold 75 million. */
function awards(contractors: number): AwardSummary {
  const top: Array<ContractorShare> = [30, 20, 10, 10, 5, 5]
    .slice(0, contractors)
    .map((value, i) => ({
      id: `c-000000000${i}`,
      name: `Sample Supply ${i}`,
      total: value * MILLION,
      count: 1,
    }));
  return {
    total: 100 * MILLION,
    count: 50,
    contractors,
    unnamed: 0,
    unknownAmount: 0,
    top,
    largest: [],
  };
}

/** 2024 has 8 billion unpaid and the awards of six contractors. */
const YEAR_2024: OfficeYear = {
  year: 2024,
  budgetLaw: null,
  audit: audit(20 * BILLION, 12 * BILLION),
  awards: awards(6),
};

/** 2022 has 1 billion unpaid and no awards. */
const YEAR_2022: OfficeYear = {
  year: 2022,
  budgetLaw: null,
  audit: audit(10 * BILLION, 9 * BILLION),
  awards: null,
};

const OFFICE: OfficeRecord = {
  id: OFFICE_ID,
  name: WORKS,
  kind: "national-agency",
  kindLink: { method: "Sample method", score: 1 },
  agency: {
    id: "07-001",
    name: WORKS,
    departmentId: "07",
    departmentName: WORKS,
  },
  agencyLink: null,
  auditLink: null,
  members: [],
  memberCount: 1,
  place: null,
  hasProjects: false,
  projectYears: [],
  // The years of a record are newest first.
  years: [YEAR_2024, YEAR_2022],
  undatedAwards: 0,
  flags: [],
  flagCount: 0,
};

/** An office with nothing to say in any of the three cards. */
const QUIET_OFFICE: OfficeRecord = {
  ...OFFICE,
  agency: null,
  years: [{ year: 2024, budgetLaw: null, audit: null, awards: awards(2) }],
};

function sizeRow(
  year: number,
  from: number,
  typical: number,
  count: number,
): SizeSpread {
  return {
    year,
    from,
    typical,
    count,
    groups: [0, 0, 0, 0, 0, count, 0, 0, 0, 0],
  };
}

const SIZE_ROWS = [
  sizeRow(2022, 100 * MILLION, 0.35, 33),
  sizeRow(2024, 10 * MILLION, 0.9, 31),
  sizeRow(2024, 100 * MILLION, 0.55, 40),
  sizeRow(2024, 1000 * MILLION, 0.2, 32),
];

/** The paid amounts of the other agencies, each of 100 billion assigned. */
const OTHER_PAID = [30, 50, 65, 70, 75, 80, 85, 90, 95, 100];

/** The overview with the office and `others` other agencies in 2024. In 2022 it holds only the office. */
function comparison(
  others: number = OTHER_PAID.length,
  topShares: Array<SizeSpread> = SIZE_ROWS,
): OverviewFile {
  return {
    groups: [group("07", WORKS)],
    agencies: [
      agency(OFFICE_ID, "07", [
        yearIn(2022, null, 10, 9),
        yearIn(2024, null, 20, 12),
      ]),
      ...OTHER_PAID.slice(0, others).map((paid, i) =>
        agency(`a-07-${100 + i}`, "07", [yearIn(2024, null, 100, paid)]),
      ),
    ],
    awards: [],
    topShares,
  };
}

/** One chart that a page started. */
interface Started {
  element: HTMLElement;
  onPick: OnPick;
  update: ReturnType<typeof vi.fn<Chart["update"]>>;
  resize: ReturnType<typeof vi.fn<Chart["resize"]>>;
  stop: ReturnType<typeof vi.fn<Chart["stop"]>>;
}

const started: Array<Started> = [];

beforeEach(() => {
  vi.clearAllMocks();
  window.localStorage.clear();
  window.history.replaceState(null, "", "/");
  started.length = 0;

  echarts.startChart.mockImplementation((element, _option, onPick) => {
    const chart: Started = {
      element,
      onPick,
      update: vi.fn<Chart["update"]>(),
      resize: vi.fn<Chart["resize"]>(),
      stop: vi.fn<Chart["stop"]>(),
    };
    started.push(chart);
    return chart;
  });
  vi.mocked(loadMeta).mockResolvedValue(META);
  vi.mocked(loadOverview).mockResolvedValue(BUDGET);
  vi.mocked(loadOffice).mockResolvedValue(null);
  vi.mocked(loadOfficeSearch).mockResolvedValue([]);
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

function visit(hash: string) {
  window.history.replaceState(null, "", hash);
  return render(<App />);
}

/** Lets jsdom finish a navigation inside the test that started it. */
async function navigationEnds() {
  await act(async () => {
    await new Promise((resolve) => setImmediate(resolve));
    await new Promise((resolve) => setImmediate(resolve));
  });
}

/** Opens the start page with this budget and waits for its ways to start and its key figures. */
async function openStart(overview: OverviewFile = BUDGET) {
  vi.mocked(loadOverview).mockResolvedValue(overview);
  const view = visit("#/");
  await screen.findByRole("navigation", { name: "Ways to start" });
  // The ways to start show also while the budget loads.
  await screen.findByRole("list", { name: "Key figures" });
  return view;
}

/** Opens an office page and waits for its trail map. */
async function openOffice(
  office: OfficeRecord = OFFICE,
  overview: OverviewFile = comparison(),
  year = 2024,
) {
  vi.mocked(loadOffice).mockResolvedValue(office);
  vi.mocked(loadOverview).mockResolvedValue(overview);
  const view = visit(`#/office/${office.id}/${year}`);
  await screen.findByTestId("step-assigned");
  return view;
}

function level(depth: number, name: string): HTMLElement {
  return screen.getByRole("heading", { level: depth, name });
}

function findCard(name: string): Promise<HTMLElement> {
  return screen.findByRole("heading", { level: 3, name });
}

function queryHeading(name: string | RegExp): HTMLElement | null {
  return screen.queryByRole("heading", { name });
}

function mainText(): string {
  return screen.getByRole("main").textContent ?? "";
}

function isAfter(earlier: Element, later: Element): boolean {
  const position = earlier.compareDocumentPosition(later);
  return (position & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
}

/** The chart that the page started inside the image with this name. */
async function chartIn(name: string): Promise<Started> {
  const image = await screen.findByRole("img", { name });
  return waitFor(() => {
    const chart = started.filter((item) => image.contains(item.element)).at(-1);
    if (chart == null) throw new Error(`no chart started in ${name}`);
    return chart;
  });
}

function pick(chart: Started, index: number) {
  const { onPick } = chart;
  if (onPick == null) throw new Error("the chart takes no pick");
  act(() => onPick(index));
}

function resizeWindow() {
  act(() => {
    window.dispatchEvent(new Event("resize"));
  });
}

function mostUnpaid(): Array<HTMLElement> {
  return within(screen.getByRole("list", { name: MOST_UNPAID })).getAllByRole(
    "listitem",
  );
}

describe("where to look first on the start page", () => {
  it("stands above the map of the budget", async () => {
    await openStart();

    expect(isAfter(level(2, WHERE), level(2, MAP_HEADING))).toBe(true);
  });

  it("names the department with the most unpaid money and puts it in context", async () => {
    await openStart();

    expect(level(3, WORKS_HEADING)).toBeTruthy();
    expect(mainText()).toContain(
      "It paid out 40% of its assigned money. The ₱60 billion it did not pay out is 48% of the unpaid money of the 6 departments shown.",
    );
    expect(mainText()).toContain(
      "The typical department paid out 75%: half of the departments paid out more, and half paid out less.",
    );
    expect(mainText()).toContain(CAVEAT);
  });

  it.each([
    {
      departments: [...SIX],
      note: "1 department is not shown, because the audit data covers too little of its budget.",
    },
    {
      departments: [
        ...SIX,
        department("39", "Department of Example Quiet", [yearIn(2024, 5)]),
      ],
      note: "2 departments are not shown, because the audit data covers too little of their budget.",
    },
  ])("says: $note", async ({ departments, note }) => {
    await openStart(budgetOf(departments));

    expect(mainText()).toContain(note);
  });

  it("says nothing about left out departments when none is left out", async () => {
    await openStart(budgetOf([DSW, HEALTH_DEPARTMENT, SCHOOLS]));

    expect(level(2, WHERE)).toBeTruthy();
    expect(mainText()).not.toContain("not shown");
  });

  it("draws a dot chart of the departments", async () => {
    await openStart();

    expect(await chartIn(dotChart(6))).toBeTruthy();
  });

  it("draws the chart for exactly 3 departments", async () => {
    await openStart(budgetOf([DSW, HEALTH_DEPARTMENT, SCHOOLS]));

    expect(await chartIn(dotChart(3))).toBeTruthy();
  });

  it("lists the five departments with the most unpaid money", async () => {
    await openStart();

    const expected = [
      {
        name: WORKS,
        href: "#/office/a-31-001/2024",
        unpaid: "₱60 billion",
        paid: "40% paid out",
      },
      {
        name: HEALTH,
        href: "#/department/32/2024",
        unpaid: "₱30 billion",
        paid: "85% paid out",
      },
      {
        name: "Department of Example Schools",
        href: "#/office/a-33-001/2024",
        unpaid: "₱20 billion",
        paid: "60% paid out",
      },
      {
        name: "Department of Example Farms",
        href: "#/office/a-34-001/2024",
        unpaid: "₱8 billion",
        paid: "80% paid out",
      },
      {
        name: "Department of Example Roads",
        href: "#/office/a-35-001/2024",
        unpaid: "₱6 billion",
        paid: "70% paid out",
      },
    ];
    const items = mostUnpaid();
    expect(items).toHaveLength(expected.length);
    expected.forEach(({ name, href, unpaid, paid }, i) => {
      const item = items[i];
      if (item == null) throw new Error("no list item");
      const link = within(item).getByRole("link");
      expect(link.textContent).toContain(name);
      expect(link.getAttribute("href")).toBe(href);
      expect(item.textContent).toContain(unpaid);
      expect(item.textContent).toContain(paid);
    });
  });

  it.each([
    { index: 0, href: "#/office/a-31-001/2024" },
    { index: 1, href: "#/department/32/2024" },
    { index: 5, href: "#/office/a-36-001/2024" },
  ])("opens $href when the visitor picks dot $index", async (sample) => {
    await openStart();

    pick(await chartIn(dotChart(6)), sample.index);

    expect(window.location.hash).toBe(sample.href);
    await navigationEnds();
  });

  it("shows no chart and no list for 2 departments", async () => {
    await openStart(budgetOf([DSW, HEALTH_DEPARTMENT]));
    await act(async () => {});

    expect(screen.queryByRole("img", { name: /^Dot chart/ })).toBeNull();
    expect(screen.queryByRole("list", { name: MOST_UNPAID })).toBeNull();
    expect(queryHeading(/left the most money unpaid/)).toBeNull();
    expect(echarts.startChart).not.toHaveBeenCalled();
  });

  it("says that no audit amounts are known in a year with budgets only", async () => {
    const unaudited = [
      department("31", WORKS, [yearIn(2024, 100)]),
      department("32", HEALTH, [yearIn(2024, 80)]),
      department("33", SILENCE, [yearIn(2024, 60)]),
    ];
    await openStart(budgetOf(unaudited));

    expect(level(2, WHERE)).toBeTruthy();
    expect(screen.getByText(NO_AUDIT)).toBeTruthy();
    expect(isAfter(level(2, WHERE), level(2, MAP_HEADING))).toBe(true);
    expect(screen.queryByRole("img", { name: /^Dot chart/ })).toBeNull();
  });

  it("shows nothing for an overview of funds only", async () => {
    await openStart(budgetOf([FUNDS]));
    await act(async () => {});

    expect(queryHeading(WHERE)).toBeNull();
    expect(screen.queryByText(NO_AUDIT)).toBeNull();
  });

  it("resizes the chart with the window and stops it on unmount", async () => {
    const view = await openStart();
    const chart = await chartIn(dotChart(6));

    chart.resize.mockClear();
    resizeWindow();
    await waitFor(() => expect(chart.resize).toHaveBeenCalled());

    view.unmount();
    await waitFor(() => expect(chart.stop).toHaveBeenCalled());
  });

  it("keeps the page and says so when the chart does not load", async () => {
    echarts.startChart.mockImplementation(() => {
      throw new Error("no chart");
    });
    await openStart();

    expect(await screen.findByText(CHART_FAILED)).toBeTruthy();
    expect(level(3, WORKS_HEADING)).toBeTruthy();
    expect(mostUnpaid()).toHaveLength(5);
    expect(level(2, MAP_HEADING)).toBeTruthy();
  });
});

describe("what stands out on an office page", () => {
  it("stands after the key figures and before the trail", async () => {
    await openOffice();
    const top = await findCard(TOP_HEADING);
    const section = level(2, STANDS_OUT);

    expect(
      isAfter(screen.getByRole("list", { name: "Key figures" }), section),
    ).toBe(true);
    for (const name of [TREND_HEADING, PAID_HEADING]) {
      expect(isAfter(section, level(3, name))).toBe(true);
      expect(isAfter(level(3, name), level(2, TRAIL))).toBe(true);
    }
    expect(isAfter(section, top)).toBe(true);
    expect(isAfter(top, level(2, TRAIL))).toBe(true);
  });

  it("is absent when it has no card", async () => {
    await openOffice(QUIET_OFFICE);
    await act(async () => {});

    expect(queryHeading(STANDS_OUT)).toBeNull();
    expect(echarts.startChart).not.toHaveBeenCalled();
  });
});

/** The row of the table of numbers that starts with this year. */
function rowOfYear(table: HTMLElement, year: string): HTMLElement {
  const row = within(table)
    .getAllByRole("row")
    .find((item) => item.querySelector("th, td")?.textContent === year);
  if (row == null) throw new Error(`no row of ${year}`);
  return row;
}

/** Opens the numbers of the trend and returns their table. */
async function openNumbers(): Promise<HTMLElement> {
  const summary = await screen.findByText("Show the numbers", {
    selector: "summary",
  });
  fireEvent.click(summary);
  const details = summary.closest("details");
  if (details == null) throw new Error("the summary is in no details");
  return within(details).findByRole("table");
}

describe("the card of the trend", () => {
  it("has the title as its heading, a text and a line chart", async () => {
    await openOffice();

    expect(await findCard(TREND_HEADING)).toBeTruthy();
    expect(screen.getByText(TREND_TEXT)).toBeTruthy();
    expect(await chartIn(TREND_CHART)).toBeTruthy();
  });

  it("shows the numbers of each year in a table", async () => {
    await openOffice();
    const table = await openNumbers();

    expect(
      within(table)
        .getAllByRole("columnheader")
        .map((cell) => cell.textContent),
    ).toEqual(["Year", "Assigned", "Paid out", "Share paid out"]);
    expect(within(table).getAllByRole("row")).toHaveLength(4);
    for (const { year, cells } of [
      { year: "2022", cells: ["₱10 billion", "₱9 billion", "90%"] },
      { year: "2024", cells: ["₱20 billion", "₱12 billion", "60%"] },
    ]) {
      const row = rowOfYear(table, year);
      for (const text of cells) expect(row.textContent).toContain(text);
      expect(within(row).getByRole("link").getAttribute("href")).toBe(
        `#/office/${OFFICE_ID}/${year}`,
      );
    }
    const unknown = rowOfYear(table, "2023");
    expect(unknown.textContent).toContain("? Unknown");
    expect(unknown.textContent).not.toContain("₱");
    expect(within(unknown).queryByRole("link")).toBeNull();
  });

  it("shows the one known amount of a year, and links each year of the record", async () => {
    const empty = { budgetLaw: null, awards: null };
    await openOffice({
      ...OFFICE,
      years: [
        YEAR_2024,
        { ...empty, year: 2023, audit: audit(15 * BILLION, null) },
        { ...empty, year: 2022, audit: audit(null, 7 * BILLION) },
        { ...empty, year: 2021, audit: null },
        { ...YEAR_2022, year: 2019 },
      ],
    });
    const table = await openNumbers();

    expect(within(table).getAllByRole("row")).toHaveLength(7);
    for (const { year, cells, linked } of [
      {
        year: "2023",
        cells: ["₱15 billion", "? Unknown", "? Unknown"],
        linked: true,
      },
      {
        year: "2022",
        cells: ["? Unknown", "₱7 billion", "? Unknown"],
        linked: true,
      },
      {
        year: "2021",
        cells: ["? Unknown", "? Unknown", "? Unknown"],
        linked: true,
      },
      {
        year: "2020",
        cells: ["? Unknown", "? Unknown", "? Unknown"],
        linked: false,
      },
    ]) {
      const row = rowOfYear(table, year);
      const texts = within(row)
        .getAllByRole("cell")
        .map((cell) => cell.textContent);
      expect(texts).toEqual([year, ...cells]);
      const link = within(row).queryByRole("link");
      expect(link?.getAttribute("href") ?? null).toBe(
        linked ? `#/office/${OFFICE_ID}/${year}` : null,
      );
    }
  });

  it("opens the year of the point that the visitor picks", async () => {
    await openOffice();

    pick(await chartIn(TREND_CHART), 0);

    expect(window.location.hash).toBe(`#/office/${OFFICE_ID}/2022`);
    await navigationEnds();
  });

  it("stays on the page for a year that the record does not have", async () => {
    await openOffice();

    pick(await chartIn(TREND_CHART), 1);

    expect(window.location.hash).toBe(`#/office/${OFFICE_ID}/2024`);
    await navigationEnds();
  });

  it("is absent with one known year", async () => {
    await openOffice({ ...OFFICE, years: [YEAR_2024] });

    expect(await findCard(PAID_HEADING)).toBeTruthy();
    expect(screen.queryByText(TREND_TEXT)).toBeNull();
    expect(screen.queryByRole("img", { name: /^Line chart/ })).toBeNull();
    expect(queryHeading(/^Unpaid money/)).toBeNull();
  });
});

describe("the card of the paid share", () => {
  it("compares the share with the other agencies", async () => {
    await openOffice();

    expect(await findCard(PAID_HEADING)).toBeTruthy();
    await waitFor(() =>
      expect(mainText()).toContain(
        "The typical agency paid out 75%. 8 of the 10 other agencies paid out a larger share.",
      ),
    );
    expect(await chartIn(PAID_CHART)).toBeTruthy();
  });

  it("draws the chart for exactly 10 agencies", async () => {
    await openOffice(OFFICE, comparison(9));

    expect(
      await chartIn(
        "Bar chart of 10 agencies by the share of their assigned money that they paid out",
      ),
    ).toBeTruthy();
    expect(screen.queryByText(TOO_FEW_AGENCIES)).toBeNull();
  });

  it.each([
    { label: "9 agencies", office: OFFICE, overview: comparison(8) },
    {
      label: "an office that is no budget agency",
      office: { ...OFFICE, agency: null },
      overview: comparison(),
    },
  ])("has no chart for $label", async ({ office, overview }) => {
    await openOffice(office, overview);

    expect(await findCard(PAID_HEADING)).toBeTruthy();
    expect(await screen.findByText(TOO_FEW_AGENCIES)).toBeTruthy();
    expect(screen.queryByRole("img", { name: /agencies/ })).toBeNull();
    expect(mainText()).not.toContain("The typical agency");
  });

  it("is about the year that the page shows", async () => {
    await openOffice(OFFICE, comparison(), 2022);

    expect(
      await findCard("It paid out 90% of its assigned money in 2022"),
    ).toBeTruthy();
    expect(await screen.findByText(TOO_FEW_AGENCIES)).toBeTruthy();
  });

  it.each([
    { label: "no paid amount", amounts: audit(20 * BILLION, null) },
    { label: "an assigned amount of 0", amounts: audit(0, 12 * BILLION) },
  ])("is absent with $label", async ({ amounts }) => {
    await openOffice({
      ...OFFICE,
      years: [{ ...YEAR_2024, audit: amounts }],
    });

    expect(await findCard(TOP_HEADING)).toBeTruthy();
    expect(queryHeading(/^It paid out/)).toBeNull();
  });
});

describe("the card of the contractors", () => {
  it("compares the share with the offices of the same size", async () => {
    await openOffice();

    expect(await findCard(TOP_HEADING)).toBeTruthy();
    await waitFor(() =>
      expect(mainText()).toContain(
        "At a typical office of its size, the five largest hold 55%. Its size: ₱100 million to ₱1 billion in awards.",
      ),
    );
    expect(await chartIn(TOP_CHART)).toBeTruthy();
    expect(mainText()).not.toContain("so the share can be higher");
  });

  it("has no chart when its size has no row", async () => {
    const otherSizes = SIZE_ROWS.filter(
      (row) => row.year !== 2024 || row.from !== 100 * MILLION,
    );
    await openOffice(OFFICE, comparison(10, otherSizes));

    expect(await findCard(TOP_HEADING)).toBeTruthy();
    expect(await screen.findByText(TOO_FEW_OFFICES)).toBeTruthy();
    expect(screen.queryByRole("img", { name: /offices/ })).toBeNull();
    expect(mainText()).not.toContain("At a typical office");
  });

  function addsUp(count: string): string {
    return `It adds up the awards of ${count} offices, so it cannot be compared with single offices.`;
  }

  it.each([
    { label: "2 offices", memberCount: 2, count: "2", topShares: SIZE_ROWS },
    {
      label: "392 offices",
      memberCount: 392,
      count: "392",
      topShares: SIZE_ROWS,
    },
    {
      label: "1,392 offices",
      memberCount: 1392,
      count: "1,392",
      topShares: SIZE_ROWS,
    },
    {
      label: "392 offices and has no row of its size",
      memberCount: 392,
      count: "392",
      topShares: [],
    },
  ])(
    "does not compare an agency that adds up $label",
    async ({ memberCount, count, topShares }) => {
      await openOffice(
        { ...OFFICE, memberCount },
        comparison(OTHER_PAID.length, topShares),
      );
      // The overview has arrived once the card beside it shows its chart.
      await chartIn(PAID_CHART);

      expect(await screen.findByText(addsUp(count))).toBeTruthy();
      expect(level(3, TOP_HEADING)).toBeTruthy();
      expect(screen.queryByRole("img", { name: /offices/ })).toBeNull();
      expect(mainText()).not.toContain("At a typical office");
      expect(screen.queryByText(TOO_FEW_OFFICES)).toBeNull();
    },
  );

  it.each([
    {
      label: "an agency with no member office",
      office: { ...OFFICE, memberCount: 0 },
    },
    {
      label: "a single office",
      office: { ...OFFICE, id: "o-0000000001", agency: null },
    },
    {
      label: "an office that is no agency and has 392 members",
      office: {
        ...OFFICE,
        id: "o-0000000001",
        agency: null,
        memberCount: 392,
      },
    },
  ])("still compares $label", async ({ office }) => {
    await openOffice(office);

    expect(await chartIn(TOP_CHART)).toBeTruthy();
    expect(mainText()).toContain(
      "At a typical office of its size, the five largest hold 55%.",
    );
    expect(mainText()).not.toContain("It adds up the awards of");
    expect(screen.queryByRole("list", { name: TOP_LIST })).toBeNull();
  });

  /** Six contractors. The first five hold 75 million of the 100 million pesos. */
  const LISTED: AwardSummary = {
    ...awards(6),
    top: [
      { name: "Sample Supply Alpha", total: 40 * MILLION, count: 3 },
      { name: "Sample Trading Beta", total: 20 * MILLION, count: 2 },
      { name: "Example Builders Gamma", total: 10 * MILLION, count: 7 },
      { name: "Example Foods Delta", total: 5 * MILLION, count: 4 },
      { name: "Sample Print Epsilon", total: 0, count: 5 },
      { name: "Sample Haulers Zeta", total: 0, count: 6 },
    ].map((share, i) => ({ id: `c-000000001${i}`, ...share })),
  };

  it.each([2024, 2022])(
    "lists the five largest contractors of an agency of several offices in %i",
    async (year) => {
      await openOffice(
        {
          ...OFFICE,
          memberCount: 392,
          years: [
            { ...YEAR_2024, awards: LISTED },
            { ...YEAR_2022, awards: LISTED },
          ],
        },
        comparison(),
        year,
      );
      const list = await screen.findByRole("list", { name: TOP_LIST });

      const expected = [
        { name: "Sample Supply Alpha", sum: "₱40 million", count: "3 awards" },
        { name: "Sample Trading Beta", sum: "₱20 million", count: "2 awards" },
        {
          name: "Example Builders Gamma",
          sum: "₱10 million",
          count: "7 awards",
        },
        { name: "Example Foods Delta", sum: "₱5 million", count: "4 awards" },
        { name: "Sample Print Epsilon", sum: "Unknown", count: "5 awards" },
      ];
      const items = within(list).getAllByRole("listitem");
      expect(items).toHaveLength(expected.length);
      expected.forEach(({ name, sum, count }, i) => {
        const item = items[i];
        if (item == null) throw new Error("no list item");
        const link = within(item).getByRole("link");
        expect(link.textContent).toContain(name);
        expect(link.getAttribute("href")).toBe(
          `#/contractor/c-000000001${i}/from/${OFFICE_ID}/${year}`,
        );
        expect(item.textContent).toContain(sum);
        expect(item.textContent).toContain(count);
      });
      expect(list.textContent).not.toContain("Sample Haulers Zeta");
      expect(list.textContent).not.toContain("₱0");
      // The list stands in the last card, below its text.
      expect(isAfter(screen.getByText(addsUp("392")), list)).toBe(true);
      expect(isAfter(list, level(2, TRAIL))).toBe(true);
    },
  );

  /** The office with these awards in 2024, of which some name no contractor. */
  function officeWith(
    count: number,
    unnamed: number,
    memberCount = 1,
  ): OfficeRecord {
    const summary: AwardSummary = { ...awards(6), count, unnamed };
    return {
      ...OFFICE,
      memberCount,
      years: [{ ...YEAR_2024, awards: summary }],
    };
  }

  const TYPICAL =
    "At a typical office of its size, the five largest hold 55%. Its size: ₱100 million to ₱1 billion in awards.";

  it.each([
    {
      count: 50,
      unnamed: 2,
      sentence:
        "2 of its 50 awards name no contractor, so the share can be higher.",
    },
    {
      count: 20,
      unnamed: 1,
      sentence:
        "1 of its 20 awards names no contractor, so the share can be higher.",
    },
    {
      count: 50_000,
      unnamed: 1200,
      sentence:
        "1,200 of its 50,000 awards name no contractor, so the share can be higher.",
    },
  ])(
    "adds to the comparison: $sentence",
    async ({ count, unnamed, sentence }) => {
      await openOffice(officeWith(count, unnamed));
      await chartIn(TOP_CHART);

      expect(mainText()).toContain(`${TYPICAL} ${sentence}`);
    },
  );

  it("adds the sentence about unnamed awards to an agency of several offices", async () => {
    await openOffice(officeWith(50, 2, 392));

    expect(
      await screen.findByText(
        `${addsUp("392")} 2 of its 50 awards name no contractor, so the share can be higher.`,
      ),
    ).toBeTruthy();
  });

  it("adds no sentence when there are too few offices", async () => {
    await openOffice(officeWith(50, 2), comparison(10, []));

    expect(await screen.findByText(TOO_FEW_OFFICES)).toBeTruthy();
    expect(mainText()).not.toContain("so the share can be higher");
  });

  it.each([
    { label: "a single office", memberCount: 1 },
    { label: "an agency of several offices", memberCount: 392 },
  ])(
    "is absent for $label with more than 5% unnamed awards",
    async ({ memberCount }) => {
      await openOffice(officeWith(50, 3, memberCount));

      expect(await findCard(PAID_HEADING)).toBeTruthy();
      expect(queryHeading(/five largest contractors/)).toBeNull();
      expect(screen.queryByRole("list", { name: TOP_LIST })).toBeNull();
    },
  );

  it("is absent with 5 named contractors", async () => {
    await openOffice({
      ...OFFICE,
      years: [{ ...YEAR_2024, awards: awards(5) }],
    });

    expect(await findCard(PAID_HEADING)).toBeTruthy();
    expect(queryHeading(/five largest contractors/)).toBeNull();
  });
});

describe("the cards while the overview does not give a comparison", () => {
  it.each([
    {
      state: "loads",
      note: LOADING,
      set: () => {
        vi.mocked(loadOverview).mockReturnValue(new Promise(() => {}));
      },
    },
    {
      state: "did not load",
      note: FAILED,
      set: () => {
        vi.mocked(loadOverview).mockRejectedValue(
          new Error("The overview did not load."),
        );
      },
    },
  ])("say so when it $state, and the trend does not wait", async (sample) => {
    // Two of the awards name no contractor, which adds nothing to these words.
    const unnamed = { ...awards(6), unnamed: 2 };
    vi.mocked(loadOffice).mockResolvedValue({
      ...OFFICE,
      years: [{ ...YEAR_2024, awards: unnamed }, YEAR_2022],
    });
    sample.set();
    visit(`#/office/${OFFICE_ID}/2024`);
    await screen.findByTestId("step-assigned");

    await waitFor(() =>
      expect(screen.getAllByText(sample.note)).toHaveLength(2),
    );
    expect(level(3, PAID_HEADING)).toBeTruthy();
    expect(level(3, TOP_HEADING)).toBeTruthy();
    expect(level(3, TREND_HEADING)).toBeTruthy();
    expect(await chartIn(TREND_CHART)).toBeTruthy();
    expect(screen.queryByRole("img", { name: /^Bar chart/ })).toBeNull();
  });
});

describe("the charts of an office page", () => {
  const CHARTS = [TREND_CHART, PAID_CHART, TOP_CHART];

  async function allCharts(): Promise<Array<Started>> {
    return Promise.all(CHARTS.map((name) => chartIn(name)));
  }

  it("resize with the window", async () => {
    await openOffice();
    const charts = await allCharts();
    for (const chart of charts) chart.resize.mockClear();

    resizeWindow();

    await waitFor(() => {
      for (const chart of charts) expect(chart.resize).toHaveBeenCalled();
    });
  });

  it("stop when the page goes away", async () => {
    const view = await openOffice();
    await allCharts();

    view.unmount();

    await waitFor(() => {
      for (const chart of started) expect(chart.stop).toHaveBeenCalled();
    });
  });

  it("say so in each card when they do not load, and the page stays", async () => {
    echarts.startChart.mockImplementation(() => {
      throw new Error("no chart");
    });
    await openOffice();

    await waitFor(() =>
      expect(screen.getAllByText(CHART_FAILED)).toHaveLength(3),
    );
    expect(level(3, TREND_HEADING)).toBeTruthy();
    expect(level(3, PAID_HEADING)).toBeTruthy();
    expect(level(3, TOP_HEADING)).toBeTruthy();
    expect(level(2, TRAIL)).toBeTruthy();
  });
});

describe("the paid share of a year that the comparison does not cover", () => {
  /** The office with one audited year, which paid out 90%. */
  function officeOf(year: number): OfficeRecord {
    return {
      ...OFFICE,
      years: [{ ...YEAR_2022, year }],
    };
  }

  function outside(year: number): string {
    return `The comparison covers 2020 to 2026, so it does not hold ${year}.`;
  }

  it.each([2018, 2019, 2027])("says so for %i", async (year) => {
    await openOffice(officeOf(year), comparison(), year);

    expect(
      await findCard(`It paid out 90% of its assigned money in ${year}`),
    ).toBeTruthy();
    expect(await screen.findByText(outside(year))).toBeTruthy();
    expect(screen.queryByText(TOO_FEW_AGENCIES)).toBeNull();
  });

  it.each([2020, 2026])("counts the agencies of %i", async (year) => {
    await openOffice(officeOf(year), comparison(), year);

    expect(await screen.findByText(TOO_FEW_AGENCIES)).toBeTruthy();
    expect(screen.queryByText(outside(year))).toBeNull();
  });
});
