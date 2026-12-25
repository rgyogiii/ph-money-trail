import {
  type BuildMeta,
  type OverviewFile,
  type SourceSnapshot,
} from "@ph-money-trail/pipeline/model/files";
import {
  type AwardRow,
  type ContractorRecord,
  type FlagRecord,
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
  loadAwards,
  loadCleaning,
  loadContractor,
  loadContractorIndex,
  loadContractorShard,
  loadCoverage,
  loadMeta,
  loadOffice,
  loadOfficeSearch,
  loadOverview,
  loadProject,
} from "../data/load";
import { deviceStorage } from "../deviceStorage";
import { type CaseFile } from "../lib/cases";

vi.mock("../data/load");

const AGENCY_NAME = "Department of Example Affairs";
const AGENCY_PAGE = "#/office/a-00-001/2024";
const WATER_PAGE = "#/office/o-0000000002/2023";
const CASES_KEY = "ph-money-trail.cases.v1";
const CURRENT_KEY = "ph-money-trail.current-case.v1";
const CASE_TITLE = "Department of Example Affairs, 2024";
const LIST_NAME = "Contractors with the largest sums";
const ASSIGNED_FACT =
  "Department of Example Affairs was assigned ₱12,440,000,000.00 in 2024.";
const CONTRACTOR_SENTENCE =
  "Luntian Builders received 42 awards worth ₱88.5 million from 5 offices, from 2019 to 2024.";
const LOCATOR = 'Page 12 of the report, row "Department of Example Affairs".';
const STEP_IDS = ["assigned", "released", "spent", "who", "built"];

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

const LUNTIAN = {
  id: "c-0000000001",
  name: "Luntian Builders",
  count: 42,
  total: 88_500_000,
};

const BUGHAW = {
  id: "c-0000000003",
  name: "Bughaw Trading",
  count: 7,
  total: 12_000_000,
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
        top: [LUNTIAN],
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

const FLAGGED_OFFICE: OfficeRecord = {
  ...AGENCY_OFFICE,
  flags: [FLAG],
  flagCount: 1,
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
  vi.mocked(loadProject).mockResolvedValue(null);
  vi.mocked(loadAwards).mockResolvedValue([]);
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

/** Renders an office page and waits for its trail map. */
async function openPage(hash: string) {
  renderAt(hash);
  await screen.findByTestId("step-assigned");
}

function panel(): HTMLElement {
  return screen.getByRole("complementary", { name: "Details" });
}

function step(id: string): HTMLElement {
  return screen.getByTestId(`step-${id}`);
}

function panelHeading(name: string): HTMLElement {
  return within(panel()).getByRole("heading", { level: 2, name });
}

function contractorButton(name: string): HTMLElement {
  const list = screen.getByRole("list", { name: LIST_NAME });
  const button = within(list)
    .getAllByRole("button")
    .find((item) => item.textContent?.includes(name));
  if (button == null) throw new Error(`no button of ${name}`);
  return button;
}

function pin() {
  fireEvent.click(within(panel()).getByRole("button", { name: "Pin to case" }));
}

function pinButtons(): Array<HTMLElement> {
  return screen.queryAllByRole("button", { name: "Pin to case" });
}

function storedCases(): Array<CaseFile> {
  const text = window.localStorage.getItem(CASES_KEY);
  return JSON.parse(text ?? "[]") as Array<CaseFile>;
}

/** The one stored case file. */
function onlyCase(): CaseFile {
  const files = storedCases();
  expect(files).toHaveLength(1);
  const [file] = files;
  if (file == null) throw new Error("no case file");
  return file;
}

function factsOf(file: CaseFile): Array<string> {
  return file.facts.map((fact) => fact.text);
}

function emptyCase(id: string, title: string): CaseFile {
  return {
    id,
    title,
    created: "2026-12-01",
    updated: "2026-12-01",
    subject: {
      kind: "office",
      id: "o-0000000002",
      name: "Example Town Water Office",
      href: "#/office/o-0000000002",
    },
    facts: [],
    cautions: [],
    questions: [],
    additions: [],
    notes: "",
  };
}

describe("the search form in the header", () => {
  it("opens the search of the typed name from an office page", async () => {
    await openPage(AGENCY_PAGE);
    const box = screen.getByRole("searchbox", {
      name: "Name of an office or a contractor",
    });
    expect(box.closest("header")).not.toBeNull();
    expect(box.closest("main")).toBeNull();

    fireEvent.change(box, { target: { value: "luntian" } });
    // jsdom does not submit a form on a key press, so the test sends the submit that Enter causes.
    fireEvent.submit(box.closest("form") ?? box);

    expect(window.location.hash).toBe("#/search/luntian");
  });

  it.each([
    { hash: "#/sources", heading: "Where do the records come from?" },
    { hash: "#/cases", heading: /./ },
  ])("is on $hash", async ({ hash, heading }) => {
    renderAt(hash);
    await screen.findByRole("heading", { level: 1, name: heading });

    const box = screen.getByRole("searchbox", {
      name: "Name of an office or a contractor",
    });
    expect(box.closest("header")).not.toBeNull();
    expect(box.closest("main")).toBeNull();
    expect(screen.getAllByRole("searchbox")).toHaveLength(1);
    expect(screen.queryByRole("button", { name: "Search" })).toBeNull();
  });

  it("is the one search box of the start screen", async () => {
    renderAt("#/");
    await screen.findByRole("navigation", { name: "Ways to start" });

    expect(screen.getAllByRole("searchbox")).toHaveLength(1);
    expect(screen.getByRole("searchbox").closest("header")).not.toBeNull();
    expect(screen.queryByRole("button", { name: "Search" })).toBeNull();
  });
});

describe("the trail map", () => {
  it.each([
    { id: "assigned", title: "Assigned", amount: "₱12.4 billion" },
    { id: "released", title: "Released", amount: "₱11 billion" },
    { id: "spent", title: "Spent", amount: "₱10.1 billion" },
    { id: "who", title: "Who got it", amount: "₱3.2 billion" },
    { id: "built", title: "What it built", amount: "? Unknown" },
  ])(
    "shows the $id step as a button with its title and amount",
    async ({ id, title, amount }) => {
      await openPage(AGENCY_PAGE);
      const station = step(id);

      expect(station.tagName).toBe("BUTTON");
      expect(station.textContent).toContain(title);
      expect(station.textContent).toContain(amount);
    },
  );

  it("shows the released and spent amounts as a share of the assigned one", async () => {
    await openPage(AGENCY_PAGE);

    expect(step("released").textContent).toContain("88% of assigned");
    expect(step("spent").textContent).toContain("81% of assigned");
    for (const id of ["assigned", "who", "built"]) {
      expect(step(id).textContent).not.toContain("of assigned");
    }
  });

  it("marks the unknown steps and shows no share for them", async () => {
    await openPage(WATER_PAGE);

    for (const id of ["assigned", "released", "spent", "built"]) {
      expect(step(id).textContent).toContain("? Unknown");
    }
    for (const id of STEP_IDS) {
      expect(step(id).textContent).not.toContain("of assigned");
    }
  });

  it("selects the assigned step first, then the step the visitor clicks", async () => {
    await openPage(AGENCY_PAGE);
    const pressed = () =>
      STEP_IDS.map((id) => step(id).getAttribute("aria-pressed"));

    expect(pressed()).toEqual(["true", "false", "false", "false", "false"]);

    fireEvent.click(step("spent"));

    expect(pressed()).toEqual(["false", "false", "true", "false", "false"]);
  });

  it("no longer has the chart of the amounts side by side", async () => {
    await openPage(AGENCY_PAGE);

    expect(screen.queryByText("The amounts side by side")).toBeNull();
  });

  it("keeps one Open a case button and the year picker", async () => {
    await openPage(AGENCY_PAGE);

    expect(screen.getAllByRole("button", { name: "Open a case" })).toHaveLength(
      1,
    );
    expect(screen.getByRole("combobox", { name: "Year" })).toBeTruthy();
  });
});

describe("the details panel of a step", () => {
  it("shows the assigned step with its source open at first", async () => {
    await openPage(AGENCY_PAGE);

    expect(panelHeading("Assigned")).toBeTruthy();
    expect(panel().textContent).toContain("Exact figure: ₱12,440,000,000.00");
    const summary = within(panel()).getByText("Source", {
      selector: "summary",
    });
    expect(summary.closest("details")?.open).toBe(true);
  });

  it.each([
    {
      id: "released",
      title: "Released",
      question: "How much of it was released to the office?",
      amount: "₱11 billion",
      exact: "Exact figure: ₱11,000,000,000.00",
    },
    {
      id: "spent",
      title: "Spent",
      question: "How much did the office pay out?",
      amount: "₱10.1 billion",
      exact: "Exact figure: ₱10,076,400,000.00",
    },
  ])(
    "reaches the source of the $id step in one click",
    async ({ id, title, question, amount, exact }) => {
      await openPage(AGENCY_PAGE);
      fireEvent.click(step(id));

      expect(panelHeading(title)).toBeTruthy();
      const inside = within(panel());
      expect(inside.getByText(question)).toBeTruthy();
      expect(panel().textContent).toContain(amount);
      expect(panel().textContent).toContain(exact);
      const details = inside
        .getByText("Source", { selector: "summary" })
        .closest("details");
      expect(details?.open).toBe(true);
      expect(inside.getByText("Retrieved on December 1, 2026.")).toBeTruthy();
      expect(inside.getByText(LOCATOR)).toBeTruthy();
      const link = inside.getByRole("link", { name: "Open the source" });
      expect(link.getAttribute("href")?.startsWith("https://")).toBe(true);
    },
  );

  it("shows one unknown note for a step with no amount", async () => {
    await openPage(AGENCY_PAGE);
    fireEvent.click(step("built"));

    expect(panelHeading("What it built")).toBeTruthy();
    expect(within(panel()).getByText("What did the money build?")).toBeTruthy();
    expect(within(panel()).getAllByTestId("unknown")).toHaveLength(1);
  });

  it("never shows a missing amount as zero", async () => {
    await openPage(WATER_PAGE);

    for (const id of STEP_IDS) {
      fireEvent.click(step(id));
      expect(panel().textContent).not.toContain("₱0");
    }
  });
});

describe("the contractors on the map", () => {
  it("has one button for each contractor with the name, sum and awards", async () => {
    vi.mocked(loadOffice).mockResolvedValue({
      ...AGENCY_OFFICE,
      years: AGENCY_OFFICE.years.map((entry) =>
        entry.awards == null
          ? entry
          : { ...entry, awards: { ...entry.awards, top: [LUNTIAN, BUGHAW] } },
      ),
    });
    await openPage(AGENCY_PAGE);

    const list = screen.getByRole("list", { name: LIST_NAME });
    expect(within(list).getAllByRole("button")).toHaveLength(2);
    const first = contractorButton("Luntian Builders").textContent;
    expect(first).toContain("₱88.5 million");
    expect(first).toContain("42 awards");
    const second = contractorButton("Bughaw Trading").textContent;
    expect(second).toContain("₱12 million");
    expect(second).toContain("7 awards");
  });

  it("shows the clicked contractor in the panel and stays on the office page", async () => {
    await openPage(AGENCY_PAGE);
    fireEvent.click(contractorButton("Luntian Builders"));

    expect(await within(panel()).findByText(CONTRACTOR_SENTENCE)).toBeTruthy();
    expect(panelHeading("Luntian Builders")).toBeTruthy();
    expect(panel().textContent).toContain("₱88.5 million");
    const link = within(panel()).getByRole("link", { name: "Open its page" });
    expect(link.getAttribute("href")).toBe(
      "#/contractor/c-0000000001/from/a-00-001/2024",
    );
    expect(window.location.hash).toBe(AGENCY_PAGE);
  });

  it("goes back to a step when the visitor clicks one", async () => {
    await openPage(AGENCY_PAGE);
    fireEvent.click(contractorButton("Luntian Builders"));

    fireEvent.click(step("spent"));

    expect(panelHeading("Spent")).toBeTruthy();
    expect(
      within(panel()).queryByRole("link", { name: "Open its page" }),
    ).toBeNull();
  });

  it("shows the name and the sum from this office when the contractor gives no record", async () => {
    vi.mocked(loadContractor).mockResolvedValue(null);
    await openPage(AGENCY_PAGE);
    fireEvent.click(contractorButton("Luntian Builders"));
    await waitFor(() => {
      expect(loadContractor).toHaveBeenCalledWith("c-0000000001");
    });
    await act(async () => {});

    expect(panelHeading("Luntian Builders")).toBeTruthy();
    expect(panel().textContent).toContain("₱88.5 million");
  });

  it("has no list when the record names no contractor", async () => {
    await openPage(WATER_PAGE);

    expect(screen.queryByRole("list", { name: LIST_NAME })).toBeNull();
  });
});

describe("pinning to a case", () => {
  it("makes a case of the step when there is no current case", async () => {
    await openPage(AGENCY_PAGE);
    pin();

    const file = onlyCase();
    expect(file.title).toBe(CASE_TITLE);
    expect(factsOf(file)).toEqual([ASSIGNED_FACT]);
    expect(file.questions).toEqual([]);
    expect(window.localStorage.getItem(CURRENT_KEY)).toBe(file.id);
    expect(window.location.hash).toBe(AGENCY_PAGE);
    expect(pinButtons()).toHaveLength(0);
    expect(panel().textContent).toContain(`Pinned to "${CASE_TITLE}"`);
    const link = within(panel()).getByRole("link", { name: "Open the case" });
    expect(link.getAttribute("href")).toBe(`#/case/${file.id}`);
  });

  it("offers the pin again for another step", async () => {
    await openPage(AGENCY_PAGE);
    pin();

    fireEvent.click(step("spent"));

    expect(pinButtons()).toHaveLength(1);
    expect(panel().textContent).not.toContain("Pinned to");
  });

  it("pins an unknown step as an open question", async () => {
    await openPage(AGENCY_PAGE);
    fireEvent.click(step("built"));
    pin();

    const file = onlyCase();
    expect(file.facts).toEqual([]);
    expect(file.questions.map((item) => item.text)).toEqual([
      "Department of Example Affairs, 2024: What did the money build?",
    ]);
  });

  it("adds the contractor to the case of the pinned step", async () => {
    await openPage(AGENCY_PAGE);
    pin();

    fireEvent.click(contractorButton("Luntian Builders"));
    await within(panel()).findByText(CONTRACTOR_SENTENCE);
    pin();

    const file = onlyCase();
    expect(factsOf(file)).toContain(ASSIGNED_FACT);
    expect(factsOf(file)).toContain(CONTRACTOR_SENTENCE);
    expect(file.title).toBe(CASE_TITLE);
    expect(panel().textContent).toContain(`Pinned to "${CASE_TITLE}"`);
  });

  it("adds to the case that Open a case made", async () => {
    await openPage(WATER_PAGE);
    fireEvent.click(screen.getByRole("button", { name: "Open a case" }));
    go(window.location.hash);
    go(AGENCY_PAGE);
    await screen.findByText(/^In 2024, Department of Example Affairs/);
    pin();

    const file = onlyCase();
    expect(file.title).toBe("Example Town Water Office, 2023");
    expect(factsOf(file)).toContain(ASSIGNED_FACT);
    expect(panel().textContent).toContain(
      'Pinned to "Example Town Water Office, 2023"',
    );
  });

  it("adds to the case that the visitor visited last", async () => {
    window.localStorage.setItem(
      CASES_KEY,
      JSON.stringify([
        emptyCase("case-a", "First sample case"),
        emptyCase("case-b", "Second sample case"),
      ]),
    );
    window.localStorage.setItem(CURRENT_KEY, "case-a");
    renderAt("#/case/case-b");
    await screen.findByRole("textbox", { name: "What you found" });
    go(AGENCY_PAGE);
    await screen.findByTestId("step-assigned");
    pin();

    const files = storedCases();
    expect(files).toHaveLength(2);
    const first = files.find((file) => file.id === "case-a");
    const second = files.find((file) => file.id === "case-b");
    expect(first?.facts).toEqual([]);
    expect(second?.facts.map((fact) => fact.text)).toEqual([ASSIGNED_FACT]);
    expect(panel().textContent).toContain('Pinned to "Second sample case"');
  });

  it("makes a new case when the current one no longer exists", async () => {
    window.localStorage.setItem(CURRENT_KEY, "case-gone");
    await openPage(AGENCY_PAGE);
    pin();

    const file = onlyCase();
    expect(file.id).not.toBe("case-gone");
    expect(file.title).toBe(CASE_TITLE);
    expect(factsOf(file)).toEqual([ASSIGNED_FACT]);
    expect(window.localStorage.getItem(CURRENT_KEY)).toBe(file.id);
  });
});

/** Renders the page of one office record in its year and returns its tabs. */
async function tabsOf(office: OfficeRecord): Promise<Array<HTMLElement>> {
  vi.mocked(loadOffice).mockResolvedValue(office);
  await openPage(`#/office/${office.id}/${office.years[0]?.year}`);
  const list = screen.getByRole("tablist", { name: "More about this office" });
  return within(list).getAllByRole("tab");
}

function selected(tabs: ReadonlyArray<HTMLElement>): Array<string | null> {
  return tabs.map((tab) => tab.getAttribute("aria-selected"));
}

function tabPanels(): NodeListOf<Element> {
  return document.querySelectorAll('[role="tabpanel"]');
}

describe("the tabs below the map", () => {
  const about = /^About this record$/;

  it.each([
    {
      label: "an agency with awards and member offices",
      office: AGENCY_OFFICE,
      names: [about, /^Awards/, /^Offices/, /^Budget lines/],
    },
    {
      label: "an agency with a pattern",
      office: FLAGGED_OFFICE,
      names: [about, /^Patterns/, /^Awards/, /^Offices/, /^Budget lines/],
    },
    {
      label: "a PhilGEPS office with awards",
      office: WATER_OFFICE,
      names: [about, /^Awards/],
    },
    {
      label: "a year with no awards",
      office: {
        ...WATER_OFFICE,
        years: [{ year: 2023, budgetLaw: null, audit: null, awards: null }],
      },
      names: [about],
    },
    {
      label: "an agency id with no agency",
      office: { ...AGENCY_OFFICE, agency: null },
      names: [about, /^Awards/, /^Offices/],
    },
  ])("has only the tabs of $label", async ({ office, names }) => {
    const tabs = await tabsOf(office);

    expect(tabs).toHaveLength(names.length);
    for (const name of names) {
      expect(screen.getByRole("tab", { name })).toBeTruthy();
    }
  });

  it("selects the first tab and holds only its panel", async () => {
    const tabs = await tabsOf(AGENCY_OFFICE);

    expect(selected(tabs)).toEqual(["true", "false", "false", "false"]);
    expect(tabPanels()).toHaveLength(1);
  });

  it("moves to the next tab with ArrowRight, and from the last to the first", async () => {
    const tabs = await tabsOf(AGENCY_OFFICE);
    const [first] = tabs;
    if (first == null) throw new Error("no tab");
    act(() => first.focus());

    for (let i = 1; i <= tabs.length; i++) {
      const from = tabs[i - 1];
      const to = tabs[i % tabs.length];
      if (from == null || to == null) throw new Error("no tab");

      fireEvent.keyDown(from, { key: "ArrowRight" });

      expect(to.getAttribute("aria-selected")).toBe("true");
      expect(selected(tabs).filter((value) => value === "true")).toHaveLength(
        1,
      );
      expect(document.activeElement).toBe(to);
      expect(tabPanels()).toHaveLength(1);
    }
  });

  it.each([
    { name: about, text: "Kind of office" },
    { name: /^Patterns/, text: "This pattern does not show wrongdoing." },
    { name: /^Budget lines/, text: "Show the budget lines of 2024" },
  ])("shows the section of the $name tab", async ({ name, text }) => {
    await tabsOf(FLAGGED_OFFICE);
    fireEvent.click(screen.getByRole("tab", { name }));

    expect(
      screen.getByRole("tab", { name }).getAttribute("aria-selected"),
    ).toBe("true");
    expect(tabPanels()).toHaveLength(1);
    expect(screen.getByRole("tabpanel").textContent).toContain(text);
  });
});

describe("the step that the page opens with", () => {
  const spentOnly: OfficeRecord = {
    ...AGENCY_OFFICE,
    years: [
      {
        year: 2024,
        budgetLaw: null,
        audit: {
          assigned: null,
          released: null,
          committed: null,
          paid: 10_076_400_000,
          page: 12,
          printedName: AGENCY_NAME,
        },
        awards: null,
      },
    ],
  };
  const nothingKnown: OfficeRecord = {
    ...WATER_OFFICE,
    years: [{ year: 2023, budgetLaw: null, audit: null, awards: null }],
  };

  it.each([
    {
      label: "every amount but built is known",
      office: AGENCY_OFFICE,
      id: "assigned",
      title: "Assigned",
    },
    {
      label: "only the spent amount is known",
      office: spentOnly,
      id: "spent",
      title: "Spent",
    },
    {
      label: "only the awards are known",
      office: WATER_OFFICE,
      id: "who",
      title: "Who got it",
    },
    {
      label: "no amount is known",
      office: nothingKnown,
      id: "assigned",
      title: "Assigned",
    },
  ])("is $id when $label", async ({ office, id, title }) => {
    vi.mocked(loadOffice).mockResolvedValue(office);
    await openPage(`#/office/${office.id}/${office.years[0]?.year}`);

    expect(
      STEP_IDS.filter(
        (item) => step(item).getAttribute("aria-pressed") === "true",
      ),
    ).toEqual([id]);
    expect(panelHeading(title)).toBeTruthy();
  });
});

describe("what the panel says about the pin", () => {
  const NEW_FILE_NOTE = "Starts a new case file in this browser.";

  it("says a new case file starts when there is no current case", async () => {
    await openPage(AGENCY_PAGE);

    expect(panel().textContent).toContain(NEW_FILE_NOTE);
    expect(panel().textContent).not.toContain("Goes to your case");
  });

  it("names the current case before the pin", async () => {
    window.localStorage.setItem(
      CASES_KEY,
      JSON.stringify([emptyCase("case-a", "First sample case")]),
    );
    window.localStorage.setItem(CURRENT_KEY, "case-a");
    await openPage(AGENCY_PAGE);

    expect(panel().textContent).toContain(
      'Goes to your case "First sample case".',
    );
    expect(panel().textContent).not.toContain(NEW_FILE_NOTE);
    expect(onlyCase().facts).toEqual([]);
  });

  it("shows a pinned step as pinned when the visitor comes back to it", async () => {
    await openPage(AGENCY_PAGE);
    pin();

    fireEvent.click(step("spent"));
    expect(panel().textContent).toContain(`Goes to your case "${CASE_TITLE}".`);
    pin();
    fireEvent.click(step("assigned"));

    expect(panel().textContent).toContain(`Pinned to "${CASE_TITLE}"`);
    expect(pinButtons()).toHaveLength(0);
    expect(factsOf(onlyCase())).toEqual([
      ASSIGNED_FACT,
      "Department of Example Affairs paid out ₱10,076,400,000.00 in 2024.",
    ]);
  });
});

describe("the panel of a contractor that does not load", () => {
  it("offers its page and no pin when there is no record", async () => {
    vi.mocked(loadContractor).mockResolvedValue(null);
    await openPage(AGENCY_PAGE);
    fireEvent.click(contractorButton("Luntian Builders"));
    await waitFor(() => {
      expect(loadContractor).toHaveBeenCalledWith("c-0000000001");
    });
    await act(async () => {});

    expect(pinButtons()).toHaveLength(0);
    const link = within(panel()).getByRole("link", { name: "Open its page" });
    expect(link.getAttribute("href")).toBe(
      "#/contractor/c-0000000001/from/a-00-001/2024",
    );
  });

  it("shows an alert and keeps the name when the load fails", async () => {
    vi.mocked(loadContractor).mockRejectedValue(new Error("boom"));
    await openPage(AGENCY_PAGE);
    fireEvent.click(contractorButton("Luntian Builders"));

    expect(await within(panel()).findByRole("alert")).toBeTruthy();
    expect(panelHeading("Luntian Builders")).toBeTruthy();
  });
});

describe("the selection on the map", () => {
  it("is the contractor's button and no step while a contractor shows", async () => {
    vi.mocked(loadOffice).mockResolvedValue({
      ...AGENCY_OFFICE,
      years: AGENCY_OFFICE.years.map((entry) =>
        entry.awards == null
          ? entry
          : { ...entry, awards: { ...entry.awards, top: [LUNTIAN, BUGHAW] } },
      ),
    });
    await openPage(AGENCY_PAGE);

    fireEvent.click(contractorButton("Luntian Builders"));
    await within(panel()).findByText(CONTRACTOR_SENTENCE);

    for (const id of STEP_IDS) {
      expect(step(id).getAttribute("aria-pressed")).toBe("false");
    }
    expect(
      contractorButton("Luntian Builders").getAttribute("aria-pressed"),
    ).toBe("true");
    expect(
      contractorButton("Bughaw Trading").getAttribute("aria-pressed"),
    ).toBe("false");
  });

  it.each([
    { label: "step", button: () => step("spent") },
    {
      label: "contractor",
      button: () => contractorButton("Luntian Builders"),
    },
  ])(
    "takes the focus back from the panel on Escape for a $label",
    async ({ button }) => {
      await openPage(AGENCY_PAGE);
      fireEvent.click(button());
      const [inside] = within(panel()).getAllByRole("link");
      if (inside == null) throw new Error("no link in the panel");
      act(() => inside.focus());
      expect(document.activeElement).toBe(inside);

      fireEvent.keyDown(inside, { key: "Escape" });

      expect(document.activeElement).toBe(button());
    },
  );
});

describe("the other keys of the tabs", () => {
  it.each([
    { key: "ArrowLeft", from: 0, to: 3 },
    { key: "Home", from: 2, to: 0 },
    { key: "End", from: 0, to: 3 },
  ])("moves with $key from tab $from to tab $to", async ({ key, from, to }) => {
    const tabs = await tabsOf(AGENCY_OFFICE);
    const start = tabs[from];
    const target = tabs[to];
    if (start == null || target == null) throw new Error("no tab");
    fireEvent.click(start);
    act(() => start.focus());

    fireEvent.keyDown(start, { key });

    expect(target.getAttribute("aria-selected")).toBe("true");
    expect(selected(tabs).filter((value) => value === "true")).toHaveLength(1);
    expect(document.activeElement).toBe(target);
    expect(tabPanels()).toHaveLength(1);
  });
});

describe("the awards tab", () => {
  const SHOW_AWARDS = /^Show the [\d,]+ awards? of/;

  function openAwards() {
    fireEvent.click(screen.getByRole("tab", { name: /^Awards/ }));
  }

  it("is absent when the year has a count of 0 awards", async () => {
    await tabsOf({
      ...WATER_OFFICE,
      years: WATER_OFFICE.years.map((entry) =>
        entry.awards == null
          ? entry
          : {
              ...entry,
              awards: {
                ...entry.awards,
                total: 0,
                count: 0,
                contractors: 0,
              },
            },
      ),
    });

    expect(screen.queryByRole("tab", { name: /^Awards/ })).toBeNull();
  });

  it("loads the awards of a PhilGEPS office when the visitor asks", async () => {
    await tabsOf(WATER_OFFICE);
    openAwards();
    expect(loadAwards).not.toHaveBeenCalled();

    fireEvent.click(
      screen.getByRole("button", { name: "Show the 3 awards of 2023" }),
    );

    await waitFor(() => {
      expect(loadAwards).toHaveBeenCalledWith("o-0000000002", 2023);
    });
    await act(async () => {});
  });

  it("has no button for all awards on an agency", async () => {
    await tabsOf(AGENCY_OFFICE);
    openAwards();

    expect(screen.queryByRole("button", { name: SHOW_AWARDS })).toBeNull();
  });
});

describe("closing the details", () => {
  it.each([
    { label: "step", button: () => step("spent") },
    {
      label: "contractor",
      button: () => contractorButton("Luntian Builders"),
    },
  ])(
    "returns the focus to the selected $label button on the map",
    async ({ button }) => {
      await openPage(AGENCY_PAGE);
      fireEvent.click(button());

      fireEvent.click(
        within(panel()).getByRole("button", { name: "Close the details" }),
      );

      expect(document.activeElement).toBe(button());
    },
  );
});

describe("what a contractor received across the government", () => {
  const PATTERN_SENTENCE =
    "Its page shows 1 pattern. A pattern is not a finding.";

  /** Picks the contractor on the map and waits for the part of its own record. */
  async function openContractor(record: ContractorRecord) {
    vi.mocked(loadContractor).mockResolvedValue(record);
    await openPage(AGENCY_PAGE);
    fireEvent.click(contractorButton("Luntian Builders"));
    await within(panel()).findByRole("heading", {
      name: "Across the government",
    });
  }

  it("counts the patterns that its page shows", async () => {
    await openContractor({ ...CONTRACTOR, flags: [FLAG], flagCount: 1 });

    expect(panel().textContent).toContain(PATTERN_SENTENCE);
  });

  it("says nothing about patterns when it has none", async () => {
    await openContractor(CONTRACTOR);

    expect(panel().textContent).not.toContain("Its page shows");
    expect(panel().textContent).not.toContain("A pattern is not a finding.");
  });
});

/** Tells whether `later` stands after `earlier` in the document. */
function isAfter(earlier: Element, later: Element): boolean {
  const position = earlier.compareDocumentPosition(later);
  return (position & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
}

describe("the order of the page", () => {
  it("puts the details after the map and before the tabs", async () => {
    await openPage(AGENCY_PAGE);
    const details = panel();
    const tabs = screen.getByRole("tablist", {
      name: "More about this office",
    });

    expect(isAfter(step("built"), details)).toBe(true);
    expect(
      isAfter(screen.getByRole("list", { name: LIST_NAME }), details),
    ).toBe(true);
    expect(isAfter(details, tabs)).toBe(true);
  });
});

function statusOfPanel(): HTMLElement {
  return within(panel()).getByRole("status");
}

/** Presses `Pin to case` as a keyboard user does, with the focus on the button. */
function pinWithFocus() {
  const button = within(panel()).getByRole("button", { name: "Pin to case" });
  act(() => button.focus());
  fireEvent.click(button);
}

/** Selects the step or the contractor of the map, and waits until the panel can pin it. */
async function selectToPin(
  button: () => HTMLElement,
  sentence: string | null,
): Promise<void> {
  await openPage(AGENCY_PAGE);
  fireEvent.click(button());
  if (sentence != null) await within(panel()).findByText(sentence);
}

const PINNABLE = [
  { label: "step", button: () => step("spent"), sentence: null },
  {
    label: "contractor",
    button: () => contractorButton("Luntian Builders"),
    sentence: CONTRACTOR_SENTENCE,
  },
];

describe("the status of the pin", () => {
  it.each([
    {
      label: "no current case",
      current: null,
      note: "Starts a new case file in this browser.",
      title: CASE_TITLE,
    },
    {
      label: "a current case",
      current: emptyCase("case-a", "First sample case"),
      note: 'Goes to your case "First sample case".',
      title: "First sample case",
    },
  ])(
    "is one element before and after the pin with $label",
    async ({ current, note, title }) => {
      if (current != null) {
        window.localStorage.setItem(CASES_KEY, JSON.stringify([current]));
        window.localStorage.setItem(CURRENT_KEY, current.id);
      }
      await openPage(AGENCY_PAGE);
      const before = statusOfPanel();
      expect(before.textContent).toContain(note);

      pin();

      const after = statusOfPanel();
      expect(after).toBe(before);
      expect(after.textContent).toContain(`Pinned to "${title}".`);
      expect(after.textContent).not.toContain(note);
      expect(
        within(after).getByRole("link", { name: "Open the case" }),
      ).toBeTruthy();
    },
  );

  it.each(PINNABLE)(
    "has the focus after the pin of a $label",
    async ({ button, sentence }) => {
      await selectToPin(button, sentence);
      pinWithFocus();

      expect(document.activeElement).not.toBe(document.body);
      expect(document.activeElement).toBe(statusOfPanel());
    },
  );

  it.each(PINNABLE)(
    "leaves Escape able to close the details after the pin of a $label",
    async ({ button, sentence }) => {
      await selectToPin(button, sentence);
      pinWithFocus();
      const focused = document.activeElement;
      if (focused == null) throw new Error("nothing has the focus");

      fireEvent.keyDown(focused, { key: "Escape" });

      expect(document.activeElement).toBe(button());
    },
  );
});

describe("an edit on an open case page", () => {
  const FIRST_QUESTION = "A first sample question?";
  const first: CaseFile = {
    ...emptyCase("case-a", "First sample case"),
    facts: [
      {
        text: "A first sample fact.",
        source: "coa",
        retrieved: "2026-12-01",
        locator: null,
      },
    ],
    questions: [
      {
        id: "q-1",
        text: FIRST_QUESTION,
        reason: "Sample reason.",
        whereToGet: "Sample place.",
        answer: null,
      },
    ],
  };

  /** Writes to the storage what a pin from another tab writes, and fires the event that the browser then sends. */
  function pinFromAnotherTab() {
    const changed: CaseFile = {
      ...first,
      facts: [
        ...first.facts,
        {
          text: "A second sample fact.",
          source: "philgeps",
          retrieved: "2026-12-01",
          locator: null,
        },
      ],
      questions: [
        ...first.questions,
        {
          id: "q-2",
          text: "A second sample question?",
          reason: "Another reason.",
          whereToGet: "Another place.",
          answer: null,
        },
      ],
    };
    act(() => {
      window.localStorage.setItem(CASES_KEY, JSON.stringify([changed]));
      window.dispatchEvent(new StorageEvent("storage", { key: CASES_KEY }));
    });
  }

  /** Renders the page of the case, then lets another tab add to the same case file. */
  async function openCasePage() {
    window.localStorage.setItem(CASES_KEY, JSON.stringify([first]));
    renderAt("#/case/case-a");
    await screen.findByRole("textbox", { name: "What you found" });
    pinFromAnotherTab();
  }

  /** The stored case file, after checking that it keeps what the other tab added. */
  function storedWithBothPins(): CaseFile {
    const file = onlyCase();
    expect(factsOf(file)).toEqual([
      "A first sample fact.",
      "A second sample fact.",
    ]);
    expect(file.questions.map((item) => item.text)).toEqual([
      FIRST_QUESTION,
      "A second sample question?",
    ]);
    return file;
  }

  it("keeps what another tab added when the visitor types a note", async () => {
    await openCasePage();

    fireEvent.change(
      screen.getByRole("textbox", {
        name: "Your notes. The export marks them as yours.",
      }),
      { target: { value: "Ask next week" } },
    );

    expect(storedWithBothPins().notes).toBe("Ask next week");
  });

  it("keeps what another tab added when the visitor saves an answer", async () => {
    await openCasePage();
    const item = screen.getByText(FIRST_QUESTION).closest("li");
    if (item == null) throw new Error("no item of the question");

    fireEvent.change(
      within(item).getByRole("textbox", { name: "Your answer" }),
      { target: { value: "Three" } },
    );
    fireEvent.click(
      within(item).getByRole("button", { name: "Save the answer" }),
    );

    expect(storedWithBothPins().questions[0]?.answer).toBe("Three");
  });

  it("keeps what another tab added when the visitor adds a finding", async () => {
    await openCasePage();

    fireEvent.change(screen.getByRole("textbox", { name: "What you found" }), {
      target: { value: "Checked the notice of award" },
    });
    fireEvent.change(
      screen.getByRole("textbox", {
        name: "Its source: a document, a page or an address",
      }),
      { target: { value: "Notice of award, page 2" } },
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Add to the case file" }),
    );

    const { additions } = storedWithBothPins();
    expect(additions).toHaveLength(1);
    expect(additions[0]?.text).toBe("Checked the notice of award");
    expect(additions[0]?.citation).toBe("Notice of award, page 2");
  });
});

describe("the panel at a new selection", () => {
  it.each([
    {
      label: "contractor",
      from: () => contractorButton("Luntian Builders"),
      to: () => contractorButton("Bughaw Trading"),
    },
    { label: "step", from: () => step("released"), to: () => step("spent") },
  ])("starts at its top for another $label", async ({ from, to }) => {
    vi.mocked(loadOffice).mockResolvedValue({
      ...AGENCY_OFFICE,
      years: AGENCY_OFFICE.years.map((entry) =>
        entry.awards == null
          ? entry
          : { ...entry, awards: { ...entry.awards, top: [LUNTIAN, BUGHAW] } },
      ),
    });
    await openPage(AGENCY_PAGE);
    fireEvent.click(from());
    await act(async () => {});
    panel().scrollTop = 300;
    expect(panel().scrollTop).toBe(300);

    fireEvent.click(to());

    expect(panel().scrollTop).toBe(0);
  });
});

describe("a contractor with no amount from this office", () => {
  const SHARE = /That is .* of the value of the year's awards\./;

  /** Opens an office whose year has one contractor with a sum and one without. */
  async function openWithZeroSum() {
    vi.mocked(loadOffice).mockResolvedValue({
      ...AGENCY_OFFICE,
      years: AGENCY_OFFICE.years.map((entry) =>
        entry.awards == null
          ? entry
          : {
              ...entry,
              awards: {
                ...entry.awards,
                total: 24_000_000,
                top: [BUGHAW, { ...LUNTIAN, total: 0 }],
              },
            },
      ),
    });
    await openPage(AGENCY_PAGE);
  }

  it("shows the sum as unknown in the list and in the panel", async () => {
    await openWithZeroSum();
    const button = contractorButton("Luntian Builders");
    expect(button.textContent).toContain("? Unknown");
    expect(button.textContent).not.toContain("₱0");

    fireEvent.click(button);
    await within(panel()).findByText(CONTRACTOR_SENTENCE);

    expect(panel().textContent).toContain("? Unknown");
    expect(panel().textContent).not.toContain("₱0");
    expect(panel().textContent).not.toMatch(SHARE);
  });

  it("keeps the sum and the share of a contractor with a sum", async () => {
    await openWithZeroSum();
    expect(contractorButton("Bughaw Trading").textContent).toContain(
      "₱12 million",
    );

    fireEvent.click(contractorButton("Bughaw Trading"));
    await act(async () => {});

    expect(panel().textContent).toContain("₱12 million");
    expect(panel().textContent).toContain(
      "That is 50% of the value of the year's awards.",
    );
  });
});

describe("a change of the year with the year picker", () => {
  const TWO_YEARS: OfficeRecord = {
    ...AGENCY_OFFICE,
    years: AGENCY_OFFICE.years.flatMap((entry) => [
      entry,
      { ...entry, year: 2023 },
    ]),
  };

  it("keeps the focus on the picker, and starts the panel and the tabs again", async () => {
    vi.mocked(loadOffice).mockResolvedValue(TWO_YEARS);
    await openPage(AGENCY_PAGE);
    fireEvent.click(step("spent"));
    fireEvent.click(screen.getByRole("tab", { name: "About this record" }));
    const picker = screen.getByRole("combobox", { name: "Year" });
    act(() => picker.focus());

    fireEvent.change(picker, { target: { value: "2023" } });
    await screen.findByRole("heading", {
      level: 1,
      name: "Where did this office's money go in 2023?",
    });

    await waitFor(() => {
      const shown = screen.getByRole<HTMLSelectElement>("combobox", {
        name: "Year",
      });
      expect(shown.value).toBe("2023");
      expect(document.activeElement).toBe(shown);
    });
    expect(step("assigned").getAttribute("aria-pressed")).toBe("true");
    expect(panelHeading("Assigned")).toBeTruthy();
    const list = screen.getByRole("tablist", {
      name: "More about this office",
    });
    expect(
      within(list).getAllByRole("tab")[0]?.getAttribute("aria-selected"),
    ).toBe("true");
  });
});

/** One award of the water office. An award with no contractor has no link to one. */
function awardOf(index: number, named: boolean): AwardRow {
  return [
    `REF-${index}`,
    `Sample award ${index}`,
    named ? `c-${index}` : null,
    named ? `Sample Supply ${index}` : null,
    1_000_000,
    null,
    "2023-03-01",
    null,
    null,
    null,
  ];
}

describe("Show more on the awards tab", () => {
  it.each([
    { label: "the link of its contractor", named: true },
    { label: "its details, with no contractor", named: false },
  ])("puts the focus on $label in the first new award", async ({ named }) => {
    vi.mocked(loadAwards).mockResolvedValue(
      Array.from({ length: 130 }, (_, index) => awardOf(index, named)),
    );
    await tabsOf({
      ...WATER_OFFICE,
      years: WATER_OFFICE.years.map((entry) =>
        entry.awards == null
          ? entry
          : { ...entry, awards: { ...entry.awards, count: 130 } },
      ),
    });
    fireEvent.click(screen.getByRole("tab", { name: /^Awards/ }));
    fireEvent.click(
      screen.getByRole("button", { name: "Show the 130 awards of 2023" }),
    );
    const more = await screen.findByRole("button", {
      name: "Show more of the 130 awards",
    });
    act(() => more.focus());

    fireEvent.click(more);

    const rows = within(screen.getByRole("tabpanel")).getAllByRole("listitem");
    const first = rows[25]?.querySelector("a, button, summary");
    expect(first?.textContent).toBe(named ? "Sample Supply 25" : "Details");
    expect(document.activeElement).toBe(first);
  });
});

describe("the awards tab of a year with no listed award", () => {
  const NO_KNOWN_AMOUNT = "No award of this year has a known amount.";

  it.each([
    { label: "an agency", office: AGENCY_OFFICE },
    { label: "a PhilGEPS office", office: WATER_OFFICE },
  ])("says why the list is empty for $label", async ({ office }) => {
    await tabsOf(office);

    fireEvent.click(screen.getByRole("tab", { name: /^Awards/ }));

    expect(screen.getByRole("tabpanel").textContent).toContain(NO_KNOWN_AMOUNT);
  });

  it("says nothing of it when the list has an award", async () => {
    await tabsOf({
      ...WATER_OFFICE,
      years: WATER_OFFICE.years.map((entry) =>
        entry.awards == null
          ? entry
          : {
              ...entry,
              awards: { ...entry.awards, largest: [awardOf(1, true)] },
            },
      ),
    });

    fireEvent.click(screen.getByRole("tab", { name: /^Awards/ }));

    expect(screen.queryByText(NO_KNOWN_AMOUNT)).toBeNull();
  });
});

describe("the budget lines", () => {
  const FAILURE = /This source did not answer/;
  const PROGRAMME = "Sample Programme";

  /** An answer of the Budget API with one programme. */
  function goodAnswer(): Response {
    return new Response(
      JSON.stringify({
        meta: { matched_amount: 5_000_000, matched: 1 },
        data: [{ name: PROGRAMME, years: { 2024: { amount: 5_000_000 } } }],
      }),
    );
  }

  function failedAnswer(): Response {
    return new Response("", { status: 500 });
  }

  const request = vi.fn<typeof fetch>();

  beforeEach(() => {
    request.mockReset();
    vi.stubGlobal("fetch", request);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  /** Opens the tab and asks the API, as a keyboard user does. */
  async function ask() {
    await tabsOf(AGENCY_OFFICE);
    fireEvent.click(screen.getByRole("tab", { name: /^Budget lines/ }));
    const button = screen.getByRole("button", {
      name: "Show the budget lines of 2024",
    });
    act(() => button.focus());
    fireEvent.click(button);
  }

  /** The box of the answer that holds the focus, or `null` when the focus is in no such box of the tab. */
  function focusedBox(): Element | null {
    const box = document.activeElement?.closest('[tabindex="-1"]') ?? null;
    return screen.getByRole("tabpanel").contains(box) ? box : null;
  }

  it("asks again with the button under the failure, and then shows the answer", async () => {
    request.mockResolvedValueOnce(failedAnswer());
    request.mockResolvedValueOnce(goodAnswer());
    await ask();
    const message = await screen.findByText(FAILURE);
    const again = screen.getByRole("button", { name: "Ask again" });
    expect(isAfter(message, again)).toBe(true);
    act(() => again.focus());

    fireEvent.click(again);

    expect(await screen.findByText(PROGRAMME)).toBeTruthy();
    expect(screen.queryByText(FAILURE)).toBeNull();
    expect(screen.queryByRole("button", { name: "Ask again" })).toBeNull();
    expect(request).toHaveBeenCalledTimes(2);
    await waitFor(() => expect(focusedBox()?.textContent).toContain(PROGRAMME));
  });

  it.each([
    { label: "a good answer", answer: goodAnswer, text: PROGRAMME },
    {
      label: "a failure",
      answer: failedAnswer,
      text: "This source did not answer",
    },
  ])("has the focus in its box after $label", async ({ answer, text }) => {
    request.mockResolvedValue(answer());

    await ask();

    await waitFor(() => expect(focusedBox()?.textContent).toContain(text));
  });
});

describe("a case file that the browser refuses to store", () => {
  const NOT_STORED =
    "This browser did not store the case file. Export it before you close this tab.";

  // A save that the browser refused stays in the memory of the application, so a good save clears it.
  afterEach(() => {
    vi.restoreAllMocks();
    deviceStorage.setItem(CASES_KEY, "[]");
    deviceStorage.setItem(CURRENT_KEY, "");
    window.localStorage.clear();
  });

  it("says so in the pin box of the details panel", async () => {
    await openPage(AGENCY_PAGE);
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("The storage is full.", "QuotaExceededError");
    });

    pin();

    expect(panel().textContent).toContain(NOT_STORED);
  });

  it("says nothing of it after a pin that the browser stores", async () => {
    await openPage(AGENCY_PAGE);

    pin();

    expect(panel().textContent).toContain(`Pinned to "${CASE_TITLE}"`);
    expect(panel().textContent).not.toContain(NOT_STORED);
  });
});
