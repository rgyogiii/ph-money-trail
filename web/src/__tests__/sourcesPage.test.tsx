import {
  type BuildMeta,
  type SourceSnapshot,
} from "@ph-money-trail/pipeline/model/files";
import { SOURCES } from "@ph-money-trail/pipeline/model/sources";
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "../App";
import { SourceNote } from "../components/facts";
import { loadCleaning, loadCoverage, loadMeta } from "../data/load";

vi.mock("../data/load");

const CHECKSUM_SUMMARY = "Checksum of the copy";

function snapshot(
  file: string,
  bytes: number,
  sha256: string,
  retrieved = "2026-12-24",
): SourceSnapshot {
  return { file, retrieved, sha256, bytes };
}

const META: BuildMeta = {
  built: "2026-12-24",
  sources: {
    gaa: snapshot("budget.parquet", 79_707_700, "hash-gaa"),
    coa: snapshot("audit.parquet", 369_215, "hash-coa", "2026-01-05"),
    philgeps: snapshot("awards.parquet", 1_224_062_358, "hash-philgeps"),
    dpwh: snapshot("projects.parquet", 10, "hash-dpwh"),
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
  projectOffice: { id: "a-00-001", name: "Sample Harbor Agency" },
};

const CARD_NAMES = [
  "National budget (GAA)",
  "Audit commission's annual financial reports",
  "Budget API of BetterGov.ph",
  "PhilGEPS awards",
  "DPWH projects",
  "Added by you",
];

const WITH_COPY = [
  "Origin",
  "Published by",
  "Licence",
  "Credit",
  "How the site reads it",
  "Copy used",
];

beforeEach(() => {
  vi.clearAllMocks();
  window.localStorage.clear();
  window.history.replaceState(null, "", "/");

  vi.mocked(loadMeta).mockResolvedValue(META);
  vi.mocked(loadCoverage).mockResolvedValue([]);
  vi.mocked(loadCleaning).mockResolvedValue({
    read: 10,
    kept: 9,
    withheld: 1,
    rules: [
      {
        rule: "sample-one",
        description: "A sample rule that changed one award.",
        awards: 1,
      },
      {
        rule: "sample-two",
        description: "A sample rule that changed two awards.",
        awards: 2,
      },
      {
        rule: "sample-many",
        description: "A sample rule that changed many awards.",
        awards: 1204,
      },
    ],
  });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

async function openSources() {
  window.location.hash = "#/sources";
  render(<App />);
  await screen.findByRole("heading", { level: 1 });
}

/** The part of the page below the heading of level 2. */
function sectionOf(name: string): HTMLElement {
  const section = screen
    .getByRole("heading", { level: 2, name })
    .closest("section");
  if (section == null) throw new Error(`no section of ${name}`);
  return section;
}

function cardOf(name: string): HTMLElement {
  const card = screen
    .getByRole("heading", { level: 3, name })
    .closest<HTMLElement>("li");
  if (card == null) throw new Error(`no card of ${name}`);
  return card;
}

function textOf(element: Element): string {
  return (element.textContent ?? "").replace(/\s+/g, " ").trim();
}

function termsOf(card: HTMLElement): Array<string> {
  return [...card.querySelectorAll("dl dt")].map(textOf);
}

/** The description of a term of the list of a card. */
function descriptionOf(card: HTMLElement, term: string): HTMLElement {
  const title = [...card.querySelectorAll("dl dt")].find(
    (item) => textOf(item) === term,
  );
  const value = title?.nextElementSibling;
  if (!(value instanceof HTMLElement)) throw new Error(`no value of ${term}`);
  return value;
}

function checksumOf(card: HTMLElement): HTMLDetailsElement | undefined {
  return [...card.querySelectorAll("details")].find((details) => {
    const summary = details.querySelector("summary");
    return summary != null && textOf(summary) === CHECKSUM_SUMMARY;
  });
}

describe("the cards of the sources", () => {
  it("stand in the order of the trail with the budget service third", async () => {
    await openSources();

    const names = within(sectionOf("The sources"))
      .getAllByRole("heading", { level: 3 })
      .map(textOf);

    expect(names).toEqual(CARD_NAMES);
  });

  it.each([
    { name: "National budget (GAA)", terms: WITH_COPY },
    { name: "Audit commission's annual financial reports", terms: WITH_COPY },
    { name: "PhilGEPS awards", terms: WITH_COPY },
    { name: "DPWH projects", terms: WITH_COPY },
    {
      name: "Budget API of BetterGov.ph",
      terms: [
        "Origin",
        "Published by",
        "Licence",
        "Credit",
        "How the site reads it",
      ],
    },
    {
      name: "Added by you",
      terms: ["Origin", "Published by", "Licence", "How the site reads it"],
    },
  ])("lists the terms of $name in their order", async ({ name, terms }) => {
    await openSources();

    expect(termsOf(cardOf(name))).toEqual(terms);
  });

  it.each([
    { id: "gaa" as const },
    { id: "coa" as const },
    { id: "budget-api" as const },
    { id: "philgeps" as const },
    { id: "dpwh" as const },
    { id: "person" as const },
  ])(
    "states the origin and the publisher of $id with no added period",
    async ({ id }) => {
      await openSources();
      const info = SOURCES[id];
      const card = cardOf(info.name);

      expect(textOf(descriptionOf(card, "Origin"))).toBe(info.origin);
      expect(textOf(descriptionOf(card, "Published by"))).toBe(info.publisher);
    },
  );

  it.each([
    {
      name: "National budget (GAA)",
      copy: "budget.parquet (79.7 MB), downloaded on December 24, 2026",
    },
    {
      name: "Audit commission's annual financial reports",
      copy: "audit.parquet (369.2 KB), downloaded on January 5, 2026",
    },
    {
      name: "PhilGEPS awards",
      copy: "awards.parquet (1.2 GB), downloaded on December 24, 2026",
    },
    {
      name: "DPWH projects",
      copy: "projects.parquet (0 KB), downloaded on December 24, 2026",
    },
  ])("states the copy used for $name", async ({ name, copy }) => {
    await openSources();

    expect(textOf(descriptionOf(cardOf(name), "Copy used"))).toContain(copy);
  });

  it.each([
    { bytes: 1000, size: "1 KB" },
    { bytes: 999_000, size: "999 KB" },
    { bytes: 1_000_000, size: "1 MB" },
    { bytes: 999_000_000, size: "999 MB" },
    { bytes: 1_000_000_000, size: "1 GB" },
  ])("writes $bytes bytes as $size", async ({ bytes, size }) => {
    vi.mocked(loadMeta).mockResolvedValue({
      ...META,
      sources: {
        ...META.sources,
        gaa: snapshot("budget.parquet", bytes, "hash-gaa"),
      },
    });
    await openSources();

    const copy = descriptionOf(cardOf("National budget (GAA)"), "Copy used");

    expect(textOf(copy)).toContain(
      `budget.parquet (${size}), downloaded on December 24, 2026`,
    );
  });

  it.each([
    { name: "National budget (GAA)", hash: "hash-gaa" },
    { name: "Audit commission's annual financial reports", hash: "hash-coa" },
    { name: "PhilGEPS awards", hash: "hash-philgeps" },
    { name: "DPWH projects", hash: "hash-dpwh" },
  ])("keeps the checksum of $name in a closed part", async ({ name, hash }) => {
    await openSources();

    const details = checksumOf(cardOf(name));

    expect(details).toBeDefined();
    expect(details?.open).toBe(false);
    expect(details?.textContent).toContain(`SHA-256 ${hash}`);
  });

  it.each(["Budget API of BetterGov.ph", "Added by you"])(
    "states no checksum for %s, which has no downloaded copy",
    async (name) => {
      await openSources();

      const card = cardOf(name);

      expect(checksumOf(card)).toBeUndefined();
      expect(card.textContent).not.toContain("SHA-256");
    },
  );

  it("keeps the known problems and the link to the source", async () => {
    await openSources();
    const card = within(cardOf("National budget (GAA)"));

    expect(card.getByRole("heading", { name: "Known problems" })).toBeTruthy();
    expect(
      card.getByRole("link", { name: "Open the source" }).getAttribute("href"),
    ).toBe(SOURCES.gaa.url);
  });
});

describe("the words of the sources page", () => {
  it("end the answer with the day of the build in words", async () => {
    await openSources();

    const answer = screen.getByTestId("answer");

    expect(
      textOf(answer).endsWith(
        "The site was built from these files on December 24, 2026.",
      ),
    ).toBe(true);
  });

  it("say how many awards the build read, kept and withholds a name of", async () => {
    await openSources();
    await screen.findByText(/The build read 10 awards/);

    expect(textOf(sectionOf("What the build changed"))).toContain(
      "The build read 10 awards and kept 9. It withholds the contractor name of 1 award, because the name reads like a person's name or holds one.",
    );
  });

  it("count the awards with a withheld name in the plural", async () => {
    vi.mocked(loadCleaning).mockResolvedValue({
      read: 10,
      kept: 9,
      withheld: 2,
      rules: [],
    });
    await openSources();
    await screen.findByText(/The build read 10 awards/);

    expect(textOf(sectionOf("What the build changed"))).toContain(
      "It withholds the contractor name of 2 awards, because the name reads like a person's name or holds one.",
    );
  });

  it.each([
    { description: "A sample rule that changed one award.", count: "1 award" },
    {
      description: "A sample rule that changed two awards.",
      count: "2 awards",
    },
    {
      description: "A sample rule that changed many awards.",
      count: "1,204 awards",
    },
  ])("count $count for a rule", async ({ description, count }) => {
    await openSources();
    const row = (await screen.findByText(description)).closest("li");
    if (row == null) throw new Error("the rule stands in no row");

    expect(within(row).getByText(count)).toBeTruthy();
  });

  it("say what the site does about a private person", async () => {
    await openSources();

    const text = textOf(sectionOf("What the site does not do"));

    expect(text).toContain(
      "It has no page about a private person. It hides a contractor name that reads like a person's name, but a business named after its owner keeps its page. The rules can miss a name.",
    );
    expect(text).not.toContain(
      "It names no natural person, and it has no page about a person.",
    );
  });
});

describe("the note of a source", () => {
  it("states the day of retrieval in words", () => {
    render(<SourceNote source="coa" date="2026-12-24" />);

    expect(screen.getByText("Retrieved on December 24, 2026.")).toBeTruthy();
  });
});
