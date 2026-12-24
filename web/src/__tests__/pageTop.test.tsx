import {
  type BuildMeta,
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
  projects: null,
  flags: [],
  flagCount: 0,
};

beforeEach(() => {
  vi.clearAllMocks();
  window.localStorage.clear();
  window.history.replaceState(null, "", "/");
  document.documentElement.scrollTop = 0;

  vi.mocked(loadMeta).mockResolvedValue(META);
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
