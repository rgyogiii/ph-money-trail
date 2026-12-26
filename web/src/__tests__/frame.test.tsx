import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import {
  type BuildMeta,
  type SourceSnapshot,
} from "@ph-money-trail/pipeline/model/files";
import {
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
  loadCoverage,
  loadMeta,
  loadNoAwards,
  loadOfficeSearch,
  loadOverview,
} from "../data/load";

vi.mock("../data/load");

const TO_DARK = "Switch to dark mode";
const TO_LIGHT = "Switch to light mode";
const THEME_BUTTON = /^Switch to (dark|light) mode$/;
const STORAGE_KEY = "ph-money-trail.theme.v1";
const CREDIT =
  "The data comes from public records that the volunteers of BetterGov.ph collected, cleaned and published. BetterGov.ph did not review this project and does not endorse it.";

const PAGES = [
  { hash: "#/" },
  { hash: "#/search/sample" },
  { hash: "#/offices" },
  { hash: "#/sources" },
  { hash: "#/no-such-address" },
];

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
  projectOffice: { id: "a-00-001", name: "Sample Harbor Agency" },
};

/** Puts the page back to the state of a first visit: no mode, no stored choice, a plain address. */
function resetPage() {
  delete document.documentElement.dataset.theme;
  window.localStorage.clear();
  window.history.replaceState(null, "", "/");
}

beforeEach(() => {
  vi.clearAllMocks();
  resetPage();

  vi.mocked(loadMeta).mockResolvedValue(META);
  vi.mocked(loadOverview).mockResolvedValue({
    groups: [],
    agencies: [],
    awards: [],
    topShares: [],
  });
  vi.mocked(loadOfficeSearch).mockResolvedValue([]);
  vi.mocked(loadContractorIndex).mockResolvedValue({
    stop: [],
    shards: [],
    contractors: 0,
  });
  vi.mocked(loadContractorShard).mockResolvedValue([]);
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
  resetPage();
});

async function renderAt(hash: string) {
  window.location.hash = hash;
  render(<App />);
  await screen.findByRole("heading", { level: 1 });
}

/** The header that holds the main navigation. */
function pageHeader(): HTMLElement {
  const header = screen
    .getByRole("navigation", { name: "Main" })
    .closest("header");
  if (header == null) throw new Error("no header");
  return header;
}

function headerButton(name: string): HTMLElement {
  return within(pageHeader()).getByRole("button", { name });
}

/** Tells whether `later` stands after `earlier` in the document. */
function isAfter(earlier: Element, later: Element): boolean {
  const position = earlier.compareDocumentPosition(later);
  return (position & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
}

function mode(): string | undefined {
  return document.documentElement.dataset.theme;
}

describe("the header", () => {
  it.each(PAGES)(
    "holds the name, the search, the theme switch and the navigation in this order on $hash",
    async ({ hash }) => {
      await renderAt(hash);
      const header = within(pageHeader());
      const name = header.getByRole("link", { name: "PH Money Trail" });
      const nav = header.getByRole("navigation", { name: "Main" });
      const search = header.getByRole("searchbox", {
        name: "Name of an office or a contractor",
      });

      expect(isAfter(name, search)).toBe(true);
      expect(isAfter(search, headerButton(TO_DARK))).toBe(true);
      expect(isAfter(headerButton(TO_DARK), nav)).toBe(true);
    },
  );

  it("shows the decorative logo for the active mode and switches with the theme", async () => {
    await renderAt("#/sources");
    const header = within(pageHeader());
    const name = header.getByRole("link", { name: "PH Money Trail" });
    const logo = () => name.querySelector("img");

    expect(logo()?.getAttribute("src")).toBe("./logo-light.png");
    expect(logo()?.getAttribute("alt")).toBe("");
    expect(logo()?.getAttribute("aria-hidden")).toBe("true");

    fireEvent.click(headerButton(TO_DARK));
    await header.findByRole("button", { name: TO_LIGHT });
    expect(logo()?.getAttribute("src")).toBe("./logo-dark.png");

    fireEvent.click(headerButton(TO_LIGHT));
    await header.findByRole("button", { name: TO_DARK });
    expect(logo()?.getAttribute("src")).toBe("./logo-light.png");
  });

  it("links light and dark favicons in index.html and keeps both files in public/", () => {
    const web = join(import.meta.dirname, "..", "..");
    const page = new DOMParser().parseFromString(
      readFileSync(join(web, "index.html"), "utf8"),
      "text/html",
    );
    const icons = [...page.querySelectorAll('link[rel="icon"]')];
    const light = icons.find(
      (el) => el.getAttribute("media") === "(prefers-color-scheme: light)",
    );
    const dark = icons.find(
      (el) => el.getAttribute("media") === "(prefers-color-scheme: dark)",
    );

    expect(light?.getAttribute("type")).toBe("image/png");
    expect(light?.getAttribute("href")).toBe("./logo-light.png");
    expect(dark?.getAttribute("type")).toBe("image/png");
    expect(dark?.getAttribute("href")).toBe("./logo-dark.png");
    expect(existsSync(join(web, "public", "logo-light.png"))).toBe(true);
    expect(existsSync(join(web, "public", "logo-dark.png"))).toBe(true);
  });
});

describe("the theme switch", () => {
  it.each(PAGES)("is one button in the header of $hash", async ({ hash }) => {
    await renderAt(hash);

    expect(screen.getAllByRole("button", { name: THEME_BUTTON })).toHaveLength(
      1,
    );
    expect(headerButton(TO_DARK)).toBeTruthy();
  });

  it.each([
    { start: "light", name: TO_DARK },
    { start: "dark", name: TO_LIGHT },
  ])("is named '$name' in $start mode", async ({ start, name }) => {
    document.documentElement.dataset.theme = start;

    await renderAt("#/sources");

    expect(headerButton(name)).toBeTruthy();
  });

  it.each([
    { start: undefined, next: "dark", name: TO_DARK, nextName: TO_LIGHT },
    { start: "light", next: "dark", name: TO_DARK, nextName: TO_LIGHT },
    { start: "dark", next: "light", name: TO_LIGHT, nextName: TO_DARK },
  ])(
    "sets and stores $next mode on a click from the mode '$start'",
    async ({ start, next, name, nextName }) => {
      if (start != null) document.documentElement.dataset.theme = start;
      await renderAt("#/sources");

      fireEvent.click(headerButton(name));

      expect(mode()).toBe(next);
      expect(window.localStorage.getItem(STORAGE_KEY)).toBe(next);
      expect(
        await within(pageHeader()).findByRole("button", { name: nextName }),
      ).toBeTruthy();
    },
  );

  it("goes back to light mode on a second click", async () => {
    await renderAt("#/sources");
    fireEvent.click(headerButton(TO_DARK));

    fireEvent.click(
      await within(pageHeader()).findByRole("button", { name: TO_LIGHT }),
    );

    expect(mode()).toBe("light");
    expect(window.localStorage.getItem(STORAGE_KEY)).toBe("light");
    expect(
      await within(pageHeader()).findByRole("button", { name: TO_DARK }),
    ).toBeTruthy();
  });

  it.each([
    {
      change: "another part of the page sets light mode",
      apply: () => {
        document.documentElement.dataset.theme = "light";
      },
    },
    {
      change: "the mode is removed",
      apply: () => {
        delete document.documentElement.dataset.theme;
      },
    },
  ])("follows a change from outside, then when $change", async ({ apply }) => {
    await renderAt("#/sources");
    const header = within(pageHeader());

    document.documentElement.dataset.theme = "dark";
    expect(await header.findByRole("button", { name: TO_LIGHT })).toBeTruthy();

    apply();
    expect(await header.findByRole("button", { name: TO_DARK })).toBeTruthy();
  });

  it("changes the mode when the browser storage refuses the choice", async () => {
    const setItem = vi
      .spyOn(Storage.prototype, "setItem")
      .mockImplementation(() => {
        throw new DOMException("The storage is full.", "QuotaExceededError");
      });
    await renderAt("#/sources");

    fireEvent.click(headerButton(TO_DARK));

    expect(setItem).toHaveBeenCalledWith(STORAGE_KEY, "dark");
    expect(mode()).toBe("dark");
    expect(
      await within(pageHeader()).findByRole("button", { name: TO_LIGHT }),
    ).toBeTruthy();
  });
});

describe("the credit in the footer", () => {
  it.each(PAGES)(
    "credits BetterGov.ph with a link that opens a new tab on $hash",
    async ({ hash }) => {
      await renderAt(hash);
      const footer = screen.getByRole("contentinfo");

      expect(footer.textContent).toContain(CREDIT);
      const link = within(footer).getByRole("link", { name: "BetterGov.ph" });
      expect(link.getAttribute("href")).toBe("https://bettergov.ph");
      expect(link.getAttribute("target")).toBe("_blank");
      // The link is the first mention of the name, not the second.
      const before = document.createRange();
      before.setStart(footer, 0);
      before.setEndBefore(link);
      expect(before.toString().endsWith("the volunteers of ")).toBe(true);
    },
  );
});
