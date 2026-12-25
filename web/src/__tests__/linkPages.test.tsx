import { FLAG_RULES } from "@ph-money-trail/pipeline/flags/definitions";
import {
  type BuildMeta,
  type OverviewFile,
  type SourceSnapshot,
} from "@ph-money-trail/pipeline/model/files";
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "../App";
import {
  loadFlagIndex,
  loadMeta,
  loadOfficeSearch,
  loadOverview,
  loadProjectOffices,
} from "../data/load";
import { type CaseFile } from "../lib/cases";

vi.mock("../data/load");

const AGENCY_NAME = "Department of Example Affairs";
const CASES_KEY = "ph-money-trail.cases.v1";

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
    awards: 1,
    offices: 1,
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

const OVERVIEW: OverviewFile = {
  groups: [{ id: "99", name: "Department of Overview Affairs", isFund: false }],
  agencies: [
    {
      id: "a-99-001",
      name: "Sample Agency One",
      groupId: "99",
      years: [[2024, 1_000_000_000, 900_000_000, 450_000_000, 0, 0]],
    },
    {
      id: "a-99-002",
      name: "Sample Agency Two",
      groupId: "99",
      years: [[2024, 500_000_000, 400_000_000, 200_000_000, 0, 0]],
    },
  ],
  awards: [[2024, 100_000_000, 5]],
  topShares: [],
};

const STORED_CASE: CaseFile = {
  id: "case-stored",
  title: "Sample stored case",
  created: "2026-12-01",
  updated: "2026-12-01",
  subject: {
    kind: "office",
    id: "a-00-001",
    name: AGENCY_NAME,
    href: "#/office/a-00-001",
  },
  facts: [],
  cautions: [],
  questions: [],
  additions: [],
  notes: "",
};

beforeEach(() => {
  vi.clearAllMocks();
  window.localStorage.clear();
  window.history.replaceState(null, "", "/");

  vi.mocked(loadMeta).mockResolvedValue(META);
  vi.mocked(loadOverview).mockResolvedValue(OVERVIEW);
  vi.mocked(loadOfficeSearch).mockResolvedValue([
    ["a-00-001", AGENCY_NAME, "national-agency", 3_210_000_000, 1204],
  ]);
  vi.mocked(loadFlagIndex).mockResolvedValue([
    { rule: "contractor-share", total: 1 },
  ]);
  vi.mocked(loadProjectOffices).mockResolvedValue([]);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

async function renderAt(hash: string) {
  window.location.hash = hash;
  render(<App />);
  await screen.findByRole("heading", { level: 1 });
}

/** Asserts that the link of a record is a name with a decorative icon at its end and no underline. */
function expectNameLink(link: HTMLElement, href: string) {
  expect(link.getAttribute("href")).toBe(href);
  const last = link.lastElementChild;
  expect(last?.tagName.toLowerCase()).toBe("svg");
  expect(last?.getAttribute("aria-hidden")).toBe("true");
  expect(link.classList.contains("underline")).toBe(false);
}

describe("the name of a record in a list", () => {
  it("is a name link in a list of amounts", async () => {
    await renderAt("#/offices");
    const list = await screen.findByRole("list", { name: "Largest offices" });

    const link = within(list).getByRole("link", { name: AGENCY_NAME });

    expectNameLink(link, "#/office/a-00-001");
  });

  it("is a name link in a list of records", async () => {
    window.localStorage.setItem(CASES_KEY, JSON.stringify([STORED_CASE]));
    await renderAt("#/cases");

    const link = screen.getByRole("link", { name: STORED_CASE.title });

    expectNameLink(link, "#/case/case-stored");
  });

  it("is a name link for the title of a rule", async () => {
    await renderAt("#/patterns");
    const main = within(screen.getByRole("main"));

    const link = await main.findByRole("link", {
      name: FLAG_RULES["contractor-share"].title,
    });

    expectNameLink(link, "#/patterns/contractor-share");
  });
});

describe("the path at the top of a page", () => {
  it("has links with no icon", async () => {
    await renderAt("#/department/99/2024");
    const path = within(
      await screen.findByRole("navigation", { name: "Path" }),
    );

    const link = path.getByRole("link", { name: "National budget 2024" });

    expect(link.getAttribute("href")).toBe("#/budget/2024");
    expect(link.querySelector("svg")).toBeNull();
  });
});

describe("the filter of a list", () => {
  it.each([
    { hash: "#/offices", name: "Name of an office" },
    { hash: "#/contractors", name: "Name of a contractor" },
    {
      hash: "#/projects",
      name: "Name of an implementing office or a region",
    },
  ])("has a visible label '$name' on $hash", async ({ hash, name }) => {
    await renderAt(hash);

    const field = screen.getByRole<HTMLInputElement>("searchbox", { name });
    const labels = [...(field.labels ?? [])];

    expect(labels).not.toHaveLength(0);
    for (const label of labels) {
      expect(label.classList.contains("sr-only")).toBe(false);
    }
  });
});
