import {
  type BuildMeta,
  type SourceSnapshot,
} from "@ph-money-trail/pipeline/model/files";
import { type OfficeRecord } from "@ph-money-trail/pipeline/model/records";
import { act, cleanup, render, screen, within } from "@testing-library/react";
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
const HEADING = "How do you follow the money?";
const ANSWER =
  "Every office page follows public money in five steps: assigned, released, spent, who got it and what it built. A step with no public record shows as unknown.";
const SECTION = "One real example";
const STEP_LIST = "The five steps of the example";
const FOLLOW = "Follow this money";
const LOADING = "Loading the records…";
const EXAMPLE =
  "In 2024, Department of Example Affairs was assigned ₱12.4 billion and paid out ₱10.1 billion, 81% of it. It posted 1,204 awards worth ₱3.2 billion on PhilGEPS, to 310 contractors.";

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

beforeEach(() => {
  vi.clearAllMocks();
  window.localStorage.clear();
  window.history.replaceState(null, "", "/");

  vi.mocked(loadMeta).mockResolvedValue(META);
  vi.mocked(loadOverview).mockResolvedValue({
    groups: [],
    agencies: [],
    awards: [],
    topShares: [],
  });
  vi.mocked(loadOffice).mockImplementation(async (id) => {
    if (id === AGENCY_OFFICE.id) return AGENCY_OFFICE;
    if (id === WATER_OFFICE.id) return WATER_OFFICE;
    return null;
  });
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

function visit() {
  window.history.replaceState(null, "", "#/how-to-follow-the-money");
  return render(<App />);
}

/** Opens the guide and waits for its example. */
async function openGuide() {
  visit();
  await screen.findByTestId("example");
}

/** Opens the guide, waits for its title and lets the loads of the page end. */
async function openSettled() {
  visit();
  await screen.findByRole("heading", { level: 1, name: HEADING });
  await act(async () => {});
}

async function stepItems(): Promise<Array<HTMLElement>> {
  await openGuide();
  const list = screen.getByRole("list", { name: STEP_LIST });
  return within(list).getAllByRole("listitem");
}

function expectNoSection() {
  expect(screen.queryByRole("heading", { name: SECTION })).toBeNull();
  expect(screen.queryByTestId("example")).toBeNull();
  expect(screen.queryByRole("list", { name: STEP_LIST })).toBeNull();
  expect(screen.queryByRole("link", { name: FOLLOW })).toBeNull();
}

/** Tells whether `later` stands after `earlier` in the document. */
function isAfter(earlier: Element, later: Element): boolean {
  const position = earlier.compareDocumentPosition(later);
  return (position & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
}

describe("the top of the guide", () => {
  it("asks how to follow the money and answers it", async () => {
    await openSettled();

    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(HEADING);
    expect(screen.getByTestId("answer").textContent).toBe(ANSWER);
  });
});

describe("the real example of the guide", () => {
  it("states the two sentences of the office under its heading", async () => {
    await openGuide();

    expect(
      screen.getByRole("heading", { level: 2, name: SECTION }),
    ).toBeTruthy();
    expect(screen.getByTestId("example").textContent).toBe(EXAMPLE);
  });

  it("links to the office page of the example and its year", async () => {
    await openGuide();

    expect(
      screen.getByRole("link", { name: FOLLOW }).getAttribute("href"),
    ).toBe("#/office/a-00-001/2024");
  });

  it("stands between the sentence and the link, under the heading", async () => {
    await openGuide();

    const heading = screen.getByRole("heading", { name: SECTION });
    const sentence = screen.getByTestId("example");
    const list = screen.getByRole("list", { name: STEP_LIST });
    const link = screen.getByRole("link", { name: FOLLOW });

    expect(list.tagName).toBe("OL");
    expect(isAfter(heading, sentence)).toBe(true);
    expect(isAfter(sentence, list)).toBe(true);
    expect(isAfter(list, link)).toBe(true);
  });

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

  it("holds no button, no link and no test id of a step", async () => {
    const items = await stepItems();

    for (const item of items) {
      expect(within(item).queryAllByRole("button")).toHaveLength(0);
      expect(within(item).queryAllByRole("link")).toHaveLength(0);
    }
    expect(document.querySelectorAll('[data-testid^="step-"]')).toHaveLength(0);
  });
});

describe("the guide with no example to show", () => {
  it("says that the records load while the office loads", async () => {
    vi.mocked(loadOffice).mockReturnValue(new Promise(() => {}));
    await openSettled();

    expect(
      within(screen.getByRole("main")).getByRole("status").textContent,
    ).toBe(LOADING);
    expectNoSection();
  });

  it("shows the error when the office does not load", async () => {
    vi.mocked(loadOffice).mockRejectedValue(
      new Error("The office did not load."),
    );
    visit();

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toBe("The office did not load.");
    expect(
      screen.getByRole("heading", { level: 1, name: HEADING }),
    ).toBeTruthy();
    expectNoSection();
  });

  it("has no section and loads no office when the build has no example", async () => {
    vi.mocked(loadMeta).mockResolvedValue({ ...META, example: null });
    await openSettled();

    expectNoSection();
    expect(screen.queryByText(LOADING)).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(loadOffice).not.toHaveBeenCalled();
  });

  it("has no section when the records hold no office of the example", async () => {
    vi.mocked(loadMeta).mockResolvedValue({
      ...META,
      example: { officeId: "a-99-999", year: 2024 },
    });
    await openSettled();

    expectNoSection();
    expect(screen.queryByText(LOADING)).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
  });
});
