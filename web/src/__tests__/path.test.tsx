import {
  type BuildMeta,
  type OverviewFile,
  type SourceSnapshot,
} from "@ph-money-trail/pipeline/model/files";
import {
  type AwardRow,
  type ContractorRecord,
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
  loadAwards,
  loadCleaning,
  loadContractor,
  loadContractorIndex,
  loadContractorShard,
  loadCoverage,
  loadFlagIndex,
  loadMeta,
  loadOffice,
  loadOfficeSearch,
  loadOverview,
  loadPlaces,
  loadProject,
} from "../data/load";

vi.mock("../data/load");
// An office page with two audit years draws a chart, and jsdom has no canvas.
vi.mock("../echarts", () => ({
  startChart: () => ({ update: () => {}, resize: () => {}, stop: () => {} }),
}));

const ALPHA = "Department of Alpha Affairs";
const BETA = "Department of Beta Affairs";
const GAMMA = "Department of Gamma Affairs";
const SECRETARY_NAME = "Alpha Office of the Secretary";
const CONTRACTOR_LIST = "Contractors with the largest sums";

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
  example: { officeId: "a-07-001", year: 2024 },
  projectOffice: { id: "a-07-001", name: SECRETARY_NAME },
};

const LUNTIAN = {
  id: "c-0000000001",
  name: "Luntian Builders",
  count: 42,
  total: 88_500_000,
};

function officeYear(year: number): OfficeYear {
  return {
    year,
    budgetLaw: null,
    audit: {
      assigned: 12_440_000_000,
      released: 11_000_000_000,
      committed: 10_500_000_000,
      paid: 10_076_400_000,
      page: 12,
      printedName: SECRETARY_NAME,
    },
    awards: {
      total: 3_210_000_000,
      count: 1204,
      contractors: 310,
      unnamed: 0,
      unknownAmount: 0,
      top: [LUNTIAN],
      largest: [],
    },
  };
}

/** An office record. `agency` is the budget agency that the office is, or belongs to. */
function office(
  id: string,
  name: string,
  agency: OfficeRecord["agency"],
): OfficeRecord {
  return {
    id,
    name,
    kind: "national-agency",
    kindLink: { method: "Sample method", score: 1 },
    agency,
    agencyLink: null,
    auditLink: null,
    members: [],
    memberCount: 0,
    place: null,
    hasProjects: false,
    projectYears: [],
    // The years of a record are newest first.
    years: [2024, 2023, 2022, 2020, 2019].map(officeYear),
    undatedAwards: 0,
    flags: [],
    flagCount: 0,
  };
}

const SECRETARY_AGENCY = {
  id: "07-001",
  name: SECRETARY_NAME,
  departmentId: "07",
  departmentName: ALPHA,
};

const BETA_AGENCY = {
  id: "08-001",
  name: BETA,
  departmentId: "08",
  departmentName: BETA,
};

/** The main office carries the name of its department, and the department has a second agency. */
const GAMMA_AGENCY = {
  id: "09-001",
  name: GAMMA,
  departmentId: "09",
  departmentName: GAMMA,
};

const SAMPAGUITA = {
  id: "c-0000000002",
  name: "Sampaguita Supply",
  count: 7,
  total: 12_000_000,
};

type TopContractors = NonNullable<OfficeYear["awards"]>["top"];

/** An office record whose largest contractors differ by year. `null` is a year with no awards. */
function officeNaming(
  id: string,
  name: string,
  agency: OfficeRecord["agency"],
  topOf: (year: number) => TopContractors | null,
): OfficeRecord {
  const record = office(id, name, agency);
  return {
    ...record,
    years: record.years.map((entry) => {
      const top = topOf(entry.year);
      if (top == null || entry.awards == null) {
        return { ...entry, awards: null };
      }
      return { ...entry, awards: { ...entry.awards, top } };
    }),
  };
}

const OFFICES: Array<OfficeRecord> = [
  office("a-07-001", SECRETARY_NAME, SECRETARY_AGENCY),
  office("o-0000000007", "Alpha District Office", SECRETARY_AGENCY),
  office("a-08-001", BETA, BETA_AGENCY),
  office("o-0000000008", "Beta District Office", BETA_AGENCY),
  office("a-09-001", GAMMA, GAMMA_AGENCY),
  office("a-01-101", "Example Calamity Fund", {
    id: "01-101",
    name: "Example Calamity Fund",
    departmentId: "01",
    departmentName: "New General Appropriations",
  }),
  office("a-04-101", "Example Debt Fund", {
    id: "04-101",
    name: "Example Debt Fund",
    departmentId: "04",
    departmentName: "Automatic Appropriations",
  }),
  office("o-0000000002", "Example Town Water Office", null),
  officeNaming(
    "o-0000000021",
    "Alpha Records Office",
    SECRETARY_AGENCY,
    (year) => (year === 2024 ? [] : null),
  ),
  officeNaming("o-0000000022", "Alpha Supply Office", SECRETARY_AGENCY, () => [
    SAMPAGUITA,
  ]),
  officeNaming("o-0000000023", "Example Harbor Office", null, () => [
    SAMPAGUITA,
  ]),
  officeNaming(
    "o-0000000024",
    "Alpha Survey Office",
    SECRETARY_AGENCY,
    (year) => (year === 2023 ? [SAMPAGUITA, LUNTIAN] : [SAMPAGUITA]),
  ),
  officeNaming(
    "o-0000000025",
    "Alpha Training Office",
    SECRETARY_AGENCY,
    (year) => (year === 2020 ? [LUNTIAN] : null),
  ),
];

const CONTRACTOR: ContractorRecord = {
  id: LUNTIAN.id,
  name: LUNTIAN.name,
  spellings: [{ name: LUNTIAN.name, count: 42 }],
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

/** One award of 5 million pesos. */
function awardRow(
  ref: string,
  contractorId: string | null,
  contractorName: string | null,
): AwardRow {
  return [
    ref,
    `Supply of sample item ${ref}`,
    contractorId,
    contractorName,
    5_000_000,
    null,
    "2024-03-01",
    null,
    null,
    null,
  ];
}

const LUNTIAN_AWARD = awardRow("9000001", LUNTIAN.id, LUNTIAN.name);
const SAMPAGUITA_AWARD = awardRow("9000002", SAMPAGUITA.id, SAMPAGUITA.name);

/** The record with these largest awards by year, and with a count of 3 awards in each year. */
function withLargest(
  record: OfficeRecord,
  largestOf: (year: number) => Array<AwardRow>,
): OfficeRecord {
  return {
    ...record,
    years: record.years.map((entry) => {
      if (entry.awards == null) return entry;
      const largest = largestOf(entry.year);
      return { ...entry, awards: { ...entry.awards, count: 3, largest } };
    }),
  };
}

/** A contractor record that lists these offices as ones that awarded to it. */
function contractorListing(
  ...officeIds: ReadonlyArray<string>
): ContractorRecord {
  return {
    ...CONTRACTOR,
    offices: officeIds.map((id) => ({
      id,
      name: `Sample office ${id}`,
      total: 5_000_000,
      count: 1,
      firstYear: 2024,
      lastYear: 2024,
    })),
  };
}

type Year = OverviewFile["agencies"][number]["years"][number];

/** The budget years are 2024, 2023 and 2020. 2022 and 2019 have no budget law. */
const BUDGET: Array<Year> = [
  [2020, 1_000_000_000, null, null, 0, 0],
  [2023, 2_000_000_000, null, null, 0, 0],
  [2024, 3_000_000_000, null, null, 0, 0],
];

const OVERVIEW: OverviewFile = {
  groups: [
    { id: "01-funds", name: "Special purpose funds", isFund: true },
    { id: "04-funds", name: "Automatic appropriations", isFund: true },
    { id: "07", name: ALPHA, isFund: false },
    { id: "08", name: BETA, isFund: false },
    { id: "09", name: GAMMA, isFund: false },
  ],
  agencies: [
    {
      id: "a-01-101",
      name: "Example Calamity Fund",
      groupId: "01-funds",
      years: BUDGET,
    },
    {
      id: "a-04-101",
      name: "Example Debt Fund",
      groupId: "04-funds",
      years: BUDGET,
    },
    { id: "a-07-001", name: SECRETARY_NAME, groupId: "07", years: BUDGET },
    { id: "a-07-002", name: "Alpha Bureau", groupId: "07", years: BUDGET },
    { id: "a-08-001", name: BETA, groupId: "08", years: BUDGET },
    { id: "a-09-001", name: GAMMA, groupId: "09", years: BUDGET },
    { id: "a-09-002", name: "Gamma Bureau", groupId: "09", years: BUDGET },
  ],
  awards: [],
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
    async (id) => OFFICES.find((record) => record.id === id) ?? null,
  );
  vi.mocked(loadContractor).mockImplementation(async (id) =>
    id === CONTRACTOR.id ? CONTRACTOR : null,
  );
  vi.mocked(loadProject).mockResolvedValue(null);
  vi.mocked(loadAwards).mockResolvedValue([]);
  vi.mocked(loadOfficeSearch).mockResolvedValue([]);
  vi.mocked(loadContractorIndex).mockResolvedValue({
    stop: [],
    shards: [],
    contractors: 0,
  });
  vi.mocked(loadContractorShard).mockResolvedValue([]);
  vi.mocked(loadFlagIndex).mockResolvedValue([]);
  vi.mocked(loadPlaces).mockResolvedValue([]);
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

/** Lets jsdom finish a navigation inside the test that started it. */
async function navigationEnds() {
  await act(async () => {
    await new Promise((resolve) => setImmediate(resolve));
    await new Promise((resolve) => setImmediate(resolve));
  });
}

function findPath(): Promise<HTMLElement> {
  return screen.findByRole("navigation", { name: "Path" });
}

function queryPath(): HTMLElement | null {
  return screen.queryByRole("navigation", { name: "Path" });
}

/** The items of the path, in their order: the words, the address of a link, and the mark of the current page. */
async function crumbs() {
  const items = within(await findPath()).getAllByRole("listitem");
  return items.map((item) => {
    const anchor = item.querySelector("a");
    const current = item.matches('[aria-current="page"]')
      ? item
      : item.querySelector('[aria-current="page"]');
    const words = (anchor ?? current ?? item).textContent ?? "";
    return {
      text: words.replaceAll("›", "").trim(),
      href: anchor?.getAttribute("href") ?? null,
      current: current != null,
    };
  });
}

function link(text: string, href: string) {
  return { text, href, current: false };
}

function here(text: string) {
  return { text, href: null, current: true };
}

const BUDGET_2024 = link("National budget 2024", "#/budget/2024");
const ALPHA_2024 = link(ALPHA, "#/department/07/2024");

function contractorPage(): Promise<HTMLElement> {
  return screen.findByRole("tablist", { name: "More about this contractor" });
}

function officePage(): Promise<HTMLElement> {
  return screen.findByTestId("step-assigned");
}

describe("the path of a department page", () => {
  it.each([
    { hash: "#/department/07/2024", name: ALPHA },
    { hash: "#/department/07", name: ALPHA },
    { hash: "#/department/01-funds/2024", name: "Special purpose funds" },
  ])("leads from the budget to the group at $hash", async ({ hash, name }) => {
    visit(hash);

    expect(await crumbs()).toEqual([BUDGET_2024, here(name)]);
  });

  it("is an ordered list above the question", async () => {
    visit("#/department/07/2024");

    const path = await findPath();
    expect(within(path).getByRole("list").tagName).toBe("OL");
    const heading = screen.getByRole("heading", { level: 1 });
    const position = path.compareDocumentPosition(heading);
    expect(position & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});

describe("the path of an office page", () => {
  it.each([
    {
      page: "an agency of a department",
      hash: "#/office/a-07-001/2024",
      items: [BUDGET_2024, ALPHA_2024, here(SECRETARY_NAME)],
    },
    {
      page: "an agency with no year in the address",
      hash: "#/office/a-07-001",
      items: [BUDGET_2024, ALPHA_2024, here(SECRETARY_NAME)],
    },
    {
      page: "an office of an agency",
      hash: "#/office/o-0000000007/2024",
      items: [
        BUDGET_2024,
        ALPHA_2024,
        link(SECRETARY_NAME, "#/office/a-07-001/2024"),
        here("Alpha District Office"),
      ],
    },
    {
      page: "a main office with the name of its department of two agencies",
      hash: "#/office/a-09-001/2024",
      items: [BUDGET_2024, link(GAMMA, "#/department/09/2024"), here(GAMMA)],
    },
    {
      page: "the one agency of a department",
      hash: "#/office/a-08-001/2024",
      items: [BUDGET_2024, here(BETA)],
    },
    {
      page: "an office of the one agency of a department",
      hash: "#/office/o-0000000008/2024",
      items: [
        BUDGET_2024,
        link(BETA, "#/office/a-08-001/2024"),
        here("Beta District Office"),
      ],
    },
    {
      page: "the one fund of the special purpose funds",
      hash: "#/office/a-01-101/2024",
      items: [
        BUDGET_2024,
        link("Special purpose funds", "#/department/01-funds/2024"),
        here("Example Calamity Fund"),
      ],
    },
    {
      page: "the one fund of the automatic appropriations",
      hash: "#/office/a-04-101/2024",
      items: [
        BUDGET_2024,
        link("Automatic appropriations", "#/department/04-funds/2024"),
        here("Example Debt Fund"),
      ],
    },
  ])("leads to $page", async ({ hash, items }) => {
    visit(hash);

    expect(await crumbs()).toEqual(items);
  });

  it.each([2023, 2020])("uses the year %d of the page", async (year) => {
    visit(`#/office/a-07-001/${year}`);

    expect(await crumbs()).toEqual([
      link(`National budget ${year}`, `#/budget/${year}`),
      link(ALPHA, `#/department/07/${year}`),
      here(SECRETARY_NAME),
    ]);
  });

  it.each([2022, 2019])(
    "names no year in %d, a year with no budget",
    async (year) => {
      visit(`#/office/a-07-001/${year}`);

      expect(await crumbs()).toEqual([
        link("National budget", "#/"),
        link(ALPHA, "#/department/07"),
        here(SECRETARY_NAME),
      ]);
    },
  );

  it("keeps the year of the page in the agency link of a year with no budget", async () => {
    visit("#/office/o-0000000007/2022");

    expect(await crumbs()).toEqual([
      link("National budget", "#/"),
      link(ALPHA, "#/department/07"),
      link(SECRETARY_NAME, "#/office/a-07-001/2022"),
      here("Alpha District Office"),
    ]);
  });

  it("is absent on an office with no agency", async () => {
    visit("#/office/o-0000000002/2024");
    await officePage();
    await act(async () => {});

    expect(queryPath()).toBeNull();
  });

  it.each([
    {
      when: "the overview loads",
      overview: () => new Promise<OverviewFile>(() => {}),
    },
    {
      when: "the overview does not load",
      overview: () =>
        Promise.reject<OverviewFile>(new Error("The overview did not load.")),
    },
  ])(
    "is absent while the page shows everything else when $when",
    async ({ overview }) => {
      vi.mocked(loadOverview).mockImplementation(overview);
      visit("#/office/a-07-001/2024");
      await officePage();
      await act(async () => {});

      expect(loadOverview).toHaveBeenCalled();
      expect(queryPath()).toBeNull();
      expect(screen.queryByRole("alert")).toBeNull();
      expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
        "Where did this office's money go in 2024?",
      );
      expect(screen.getByRole("list", { name: CONTRACTOR_LIST })).toBeTruthy();
    },
  );
});

describe("the path of a contractor page", () => {
  it("leads through the office that the visitor came from", async () => {
    visit("#/contractor/c-0000000001/from/a-07-001/2024");

    expect(await crumbs()).toEqual([
      BUDGET_2024,
      ALPHA_2024,
      link(SECRETARY_NAME, "#/office/a-07-001/2024"),
      here("Luntian Builders"),
    ]);
  });

  it("holds the agency of an office below an agency", async () => {
    visit("#/contractor/c-0000000001/from/o-0000000007/2024");

    expect(await crumbs()).toEqual([
      BUDGET_2024,
      ALPHA_2024,
      link(SECRETARY_NAME, "#/office/a-07-001/2024"),
      link("Alpha District Office", "#/office/o-0000000007/2024"),
      here("Luntian Builders"),
    ]);
  });

  it("uses the year that the office page picks when the address has none", async () => {
    visit("#/contractor/c-0000000001/from/a-07-001");

    const items = await crumbs();
    expect(items).toHaveLength(4);
    expect(items[0]).toEqual(BUDGET_2024);
    expect(items[2]?.text).toBe(SECRETARY_NAME);
    expect(items[2]?.href).toMatch(/^#\/office\/a-07-001(\/2024)?$/);
    expect(items[3]).toEqual(here("Luntian Builders"));
  });

  it.each([
    {
      address: "with a year",
      from: "o-0000000002/2023",
      href: "#/office/o-0000000002/2023",
    },
    {
      address: "with no year",
      from: "o-0000000002",
      href: "#/office/o-0000000002",
    },
  ])(
    "leads through an office with no agency, from an address $address",
    async ({ from, href }) => {
      visit(`#/contractor/c-0000000001/from/${from}`);

      expect(await crumbs()).toEqual([
        link("Example Town Water Office", href),
        here("Luntian Builders"),
      ]);
    },
  );

  it.each([
    { when: "with no office", hash: "#/contractor/c-0000000001" },
    {
      when: "from an office that does not exist",
      hash: "#/contractor/c-0000000001/from/o-none/2024",
    },
  ])("is absent $when", async ({ hash }) => {
    visit(hash);
    await contractorPage();
    await act(async () => {});

    expect(queryPath()).toBeNull();
  });

  it.each([
    { when: "no year of the office names a contractor", from: "o-0000000021" },
    { when: "the office names other contractors only", from: "o-0000000022" },
    {
      when: "an office with no agency names other contractors only",
      from: "o-0000000023",
    },
  ])("is absent, with no error, when $when", async ({ from }) => {
    visit(`#/contractor/c-0000000001/from/${from}/2024`);
    await contractorPage();
    await act(async () => {});

    expect(loadOffice).toHaveBeenCalledWith(from);
    expect(queryPath()).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
      "What did this contractor receive from the government?",
    );
  });

  it.each([
    {
      when: "another year than the one in the address",
      from: "o-0000000024",
      name: "Alpha Survey Office",
    },
    {
      when: "an older year, and newer years have no awards",
      from: "o-0000000025",
      name: "Alpha Training Office",
    },
  ])(
    "shows when the office names the contractor in $when",
    async ({ from, name }) => {
      visit(`#/contractor/c-0000000001/from/${from}/2024`);

      expect(await crumbs()).toEqual([
        BUDGET_2024,
        ALPHA_2024,
        link(SECRETARY_NAME, "#/office/a-07-001/2024"),
        link(name, `#/office/${from}/2024`),
        here("Luntian Builders"),
      ]);
    },
  );

  it.each([
    { when: "in the year of the address", year: 2024 },
    { when: "in another year than the one in the address", year: 2020 },
  ])(
    "shows when a largest award of the office names the contractor $when",
    async ({ year }) => {
      vi.mocked(loadOffice).mockResolvedValue(
        withLargest(
          officeNaming(
            "o-0000000022",
            "Alpha Supply Office",
            SECRETARY_AGENCY,
            () => [SAMPAGUITA],
          ),
          (entry) =>
            entry === year
              ? [SAMPAGUITA_AWARD, LUNTIAN_AWARD]
              : [SAMPAGUITA_AWARD],
        ),
      );
      visit("#/contractor/c-0000000001/from/o-0000000022/2024");

      expect(await crumbs()).toEqual([
        BUDGET_2024,
        ALPHA_2024,
        link(SECRETARY_NAME, "#/office/a-07-001/2024"),
        link("Alpha Supply Office", "#/office/o-0000000022/2024"),
        here("Luntian Builders"),
      ]);
    },
  );

  it.each([
    { when: "names other contractors", row: SAMPAGUITA_AWARD },
    {
      when: "has the contractor's name and no contractor id",
      row: awardRow("9000003", null, LUNTIAN.name),
    },
  ])(
    "is absent when the only largest award of the office $when",
    async ({ row }) => {
      vi.mocked(loadOffice).mockResolvedValue(
        withLargest(
          officeNaming(
            "o-0000000022",
            "Alpha Supply Office",
            SECRETARY_AGENCY,
            () => [SAMPAGUITA],
          ),
          () => [row],
        ),
      );
      visit("#/contractor/c-0000000001/from/o-0000000022/2024");
      await contractorPage();
      await act(async () => {});

      expect(queryPath()).toBeNull();
    },
  );

  it.each([
    {
      office: "names other contractors only",
      from: "o-0000000022",
      name: "Alpha Supply Office",
    },
    {
      office: "names no contractor in any year",
      from: "o-0000000021",
      name: "Alpha Records Office",
    },
  ])(
    "shows when the contractor's record lists an office that $office",
    async ({ from, name }) => {
      vi.mocked(loadContractor).mockResolvedValue(
        contractorListing("a-08-001", from),
      );
      visit(`#/contractor/c-0000000001/from/${from}/2024`);

      expect(await crumbs()).toEqual([
        BUDGET_2024,
        ALPHA_2024,
        link(SECRETARY_NAME, "#/office/a-07-001/2024"),
        link(name, `#/office/${from}/2024`),
        here("Luntian Builders"),
      ]);
    },
  );

  it("shows for an office with no agency that the contractor's record lists", async () => {
    vi.mocked(loadContractor).mockResolvedValue(
      contractorListing("o-0000000023"),
    );
    visit("#/contractor/c-0000000001/from/o-0000000023/2024");

    expect(await crumbs()).toEqual([
      link("Example Harbor Office", "#/office/o-0000000023/2024"),
      here("Luntian Builders"),
    ]);
  });

  it("is absent when the contractor's record lists other offices only", async () => {
    vi.mocked(loadContractor).mockResolvedValue(
      contractorListing("a-07-001", "o-0000000021"),
    );
    visit("#/contractor/c-0000000001/from/o-0000000022/2024");
    await contractorPage();
    await act(async () => {});

    expect(queryPath()).toBeNull();
  });

  it("is absent from the page when the overview does not load", async () => {
    vi.mocked(loadOverview).mockRejectedValue(
      new Error("The overview did not load."),
    );
    visit("#/contractor/c-0000000001/from/a-07-001/2024");
    await contractorPage();
    await act(async () => {});

    expect(queryPath()).toBeNull();
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
      "What did this contractor receive from the government?",
    );
  });
});

describe("the pages with no path", () => {
  it.each([
    "#/",
    "#/budget/2024",
    "#/offices",
    "#/contractors",
    "#/places",
    "#/patterns",
    "#/sources",
  ])("has none at %s", async (hash) => {
    visit(hash);
    await screen.findByRole("heading", { level: 1 });
    await act(async () => {});

    expect(screen.getByRole("heading", { level: 1 }).textContent).not.toBe(
      "No page has this address",
    );
    expect(queryPath()).toBeNull();
  });
});

describe("the link to a contractor in the panel of an office page", () => {
  async function pickContractor(hash: string): Promise<HTMLElement> {
    visit(hash);
    await officePage();
    const list = screen.getByRole("list", { name: CONTRACTOR_LIST });
    fireEvent.click(
      within(list).getByRole("button", { name: /Luntian Builders/ }),
    );
    const panel = screen.getByRole("complementary", { name: "Details" });
    return within(panel).getByRole("link", { name: "Open its page" });
  }

  it.each([
    { hash: "#/office/a-07-001/2024", year: 2024 },
    { hash: "#/office/a-07-001/2023", year: 2023 },
    { hash: "#/office/a-07-001", year: 2024 },
  ])("names the office and year of $hash", async ({ hash, year }) => {
    const open = await pickContractor(hash);

    expect(open.getAttribute("href")).toBe(
      `#/contractor/c-0000000001/from/a-07-001/${year}`,
    );
  });

  it("opens the contractor page with the path of the office", async () => {
    const open = await pickContractor("#/office/a-07-001/2024");

    fireEvent.click(open);
    await navigationEnds();
    await contractorPage();

    const items = await crumbs();
    expect(items.map((item) => item.text)).toEqual([
      "National budget 2024",
      ALPHA,
      SECRETARY_NAME,
      "Luntian Builders",
    ]);
  });
});

/** The address that the link with this name opens, in the tab that shows. */
function hrefInTab(name: string): string | null {
  const panel = screen.getByRole("tabpanel");
  return within(panel).getByRole("link", { name }).getAttribute("href");
}

describe("the contractor links in the awards tab of an office page", () => {
  it.each([
    { hash: "#/office/a-07-001/2024", id: "a-07-001", year: 2024 },
    { hash: "#/office/a-07-001/2023", id: "a-07-001", year: 2023 },
    { hash: "#/office/o-0000000007", id: "o-0000000007", year: 2024 },
  ])(
    "name the office and year in the largest awards of $hash",
    async ({ hash, id, year }) => {
      vi.mocked(loadOffice).mockResolvedValue(
        withLargest(office(id, "Alpha Sample Office", SECRETARY_AGENCY), () => [
          LUNTIAN_AWARD,
          SAMPAGUITA_AWARD,
        ]),
      );
      visit(hash);
      await officePage();

      expect(hrefInTab("Luntian Builders")).toBe(
        `#/contractor/c-0000000001/from/${id}/${year}`,
      );
      expect(hrefInTab("Sampaguita Supply")).toBe(
        `#/contractor/c-0000000002/from/${id}/${year}`,
      );
    },
  );

  it("name the office and year after all awards of the year load", async () => {
    vi.mocked(loadOffice).mockResolvedValue(
      withLargest(
        office("o-0000000007", "Alpha District Office", SECRETARY_AGENCY),
        () => [LUNTIAN_AWARD],
      ),
    );
    vi.mocked(loadAwards).mockResolvedValue([
      LUNTIAN_AWARD,
      SAMPAGUITA_AWARD,
      awardRow("9000004", null, null),
    ]);
    visit("#/office/o-0000000007/2023");
    await officePage();

    fireEvent.click(
      screen.getByRole("button", { name: "Show the 3 awards of 2023" }),
    );
    await screen.findByRole("link", { name: "Sampaguita Supply" });

    expect(loadAwards).toHaveBeenCalledWith("o-0000000007", 2023);
    expect(hrefInTab("Luntian Builders")).toBe(
      "#/contractor/c-0000000001/from/o-0000000007/2023",
    );
    expect(hrefInTab("Sampaguita Supply")).toBe(
      "#/contractor/c-0000000002/from/o-0000000007/2023",
    );
  });
});

describe("the links in the awards tab of a contractor page", () => {
  it.each([
    "#/contractor/c-0000000001",
    "#/contractor/c-0000000001/from/a-07-001/2024",
  ])("name no origin at %s", async (hash) => {
    vi.mocked(loadContractor).mockResolvedValue({
      ...CONTRACTOR,
      largest: [
        {
          officeId: "a-07-001",
          officeName: SECRETARY_NAME,
          award: LUNTIAN_AWARD,
        },
      ],
    });
    visit(hash);
    await contractorPage();

    expect(hrefInTab(SECRETARY_NAME)).toBe("#/office/a-07-001");
    expect(hrefInTab("Luntian Builders")).toBe("#/contractor/c-0000000001");
  });
});

describe("the scroll position on a contractor page", () => {
  const PLAIN = "#/contractor/c-0000000001";
  const FROM_ALPHA = `${PLAIN}/from/a-07-001/2024`;
  const FROM_BETA = `${PLAIN}/from/a-08-001/2024`;

  it.each([
    { change: "gains an office", start: PLAIN, next: FROM_ALPHA },
    { change: "changes its office", start: FROM_ALPHA, next: FROM_BETA },
    { change: "loses its office", start: FROM_ALPHA, next: PLAIN },
  ])("stays when the address $change", async ({ start, next }) => {
    visit(start);
    await contractorPage();
    document.documentElement.scrollTop = 600;

    act(() => {
      window.location.hash = next;
    });
    await navigationEnds();
    await contractorPage();

    expect(window.location.hash).toBe(next);
    expect(document.documentElement.scrollTop).toBe(600);
  });
});
