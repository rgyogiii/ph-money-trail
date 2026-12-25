import {
  type BuildMeta,
  type ContractorSearchRow,
  type OfficeSearchRow,
  type OverviewFile,
  type SourceSnapshot,
} from "@ph-money-trail/pipeline/model/files";
import { type OfficeRecord } from "@ph-money-trail/pipeline/model/records";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const NO_DATA =
  "The data did not load. Check your connection and load the page again.";
const BUDGET_HEADING = "Where does the national budget of 2024 go?";
const OFFICE_LIST = "Suggested offices";
const OFFICE_NAME = "Luntian Water Office";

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
    awards: 3,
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
  example: { officeId: "o-0000000001", year: 2024 },
  projectOffice: { id: "a-99-001", name: "Department of Overview Affairs" },
};

const OFFICE: OfficeRecord = {
  id: "o-0000000001",
  name: OFFICE_NAME,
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
      year: 2024,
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

const OFFICE_ROWS: Array<OfficeSearchRow> = [
  [OFFICE.id, OFFICE_NAME, "unclassified", 1_500_000, 3],
];

const CONTRACTOR_ROWS: Array<ContractorSearchRow> = [
  ["c-0000000001", "LUNTIAN BUILDERS", 88_500_000, 42],
];

/** The answer to one request of a file. */
type Reply = () => Response | Promise<Response>;

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

/** Every file that the start page and the search read. */
function files(changes: Record<string, Reply> = {}): Record<string, Reply> {
  return {
    "meta.json": () => json(META),
    "overview.json": () => json(OVERVIEW),
    "offices/0.json": () => json({ [OFFICE.id]: OFFICE }),
    "search/offices.json": () => json(OFFICE_ROWS),
    "search/contractors/index.json": () =>
      json({ stop: [], shards: ["l"], contractors: 1 }),
    "search/contractors/l.json": () => json(CONTRACTOR_ROWS),
    ...changes,
  };
}

/** Replaces `fetch`. It returns the paths below `data/` of the requests, in the order of the requests. */
function serve(replies: Record<string, Reply>): Array<string> {
  const asked: Array<string> = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL) => {
      const path = String(input).split("data/")[1] ?? "";
      asked.push(path);
      const reply = replies[path];
      return reply == null ? json(null, 404) : reply();
    }),
  );
  return asked;
}

function requestsFor(asked: ReadonlyArray<string>, path: string): number {
  return asked.filter((item) => item === path).length;
}

/** An answer that stays pending until the test releases it. */
function held(data: unknown) {
  let release: () => void = () => {};
  const promise = new Promise<Response>((resolve) => {
    release = () => resolve(json(data));
  });
  return { reply: () => promise, release };
}

/**
 * Lets the started requests settle. Node reports an unhandled rejection after the microtasks, so it is in the list
 * after these two turns.
 */
async function flush() {
  await act(async () => {
    await new Promise((resolve) => setImmediate(resolve));
    await new Promise((resolve) => setImmediate(resolve));
  });
}

const unhandled: Array<unknown> = [];

function recordUnhandled(reason: unknown) {
  unhandled.push(reason);
}

/** Renders the application with an empty request cache, which the modules of the last test do not share. */
async function renderAt(hash: string) {
  window.location.hash = hash;
  const { App } = await import("../App");
  render(<App />);
  await flush();
}

async function renderSearchBox() {
  const { SearchBox } = await import("../components/SearchBox");
  render(<SearchBox query="" />);
  await flush();
}

function box(): HTMLInputElement {
  return screen.getByRole<HTMLInputElement>("searchbox", {
    name: "Name of an office or a contractor",
  });
}

async function focusBox() {
  act(() => box().focus());
  await flush();
}

beforeEach(() => {
  vi.resetModules();
  window.localStorage.clear();
  window.history.replaceState(null, "", "/");
  unhandled.length = 0;
  process.on("unhandledRejection", recordUnhandled);
});

afterEach(() => {
  cleanup();
  process.off("unhandledRejection", recordUnhandled);
  vi.unstubAllGlobals();
});

describe("the budget file when the application starts", () => {
  it.each(["", "#/", "#/budget/2024"])(
    "is requested once, before meta.json answers, at the address '%s'",
    async (hash) => {
      const meta = held(META);
      const asked = serve(files({ "meta.json": meta.reply }));

      await renderAt(hash);

      expect(requestsFor(asked, "meta.json")).toBe(1);
      expect(requestsFor(asked, "overview.json")).toBe(1);

      await act(async () => meta.release());

      expect(
        await screen.findByRole("heading", { name: BUDGET_HEADING }),
      ).toBeTruthy();
      expect(
        await screen.findByRole("navigation", { name: "Ways to start" }),
      ).toBeTruthy();
      await flush();
      expect(requestsFor(asked, "overview.json")).toBe(1);
      // The start page shows no example, so it reads no file of offices.
      expect(requestsFor(asked, "offices/0.json")).toBe(0);
    },
  );

  it.each(["#/departments", "#/departments/2024"])(
    "is requested once, before meta.json answers, for the list of departments at %s",
    async (hash) => {
      const meta = held(META);
      const asked = serve(files({ "meta.json": meta.reply }));

      await renderAt(hash);

      expect(requestsFor(asked, "meta.json")).toBe(1);
      expect(requestsFor(asked, "overview.json")).toBe(1);

      await act(async () => meta.release());

      expect(
        await screen.findByRole("list", { name: "Every department and fund" }),
      ).toBeTruthy();
      await flush();
      expect(requestsFor(asked, "overview.json")).toBe(1);
      expect(asked.filter((path) => path.startsWith("offices/"))).toEqual([]);
    },
  );

  it.each(["#/sources", "#/contractor/c-0000000001"])(
    "is not requested while meta.json is pending at %s",
    async (hash) => {
      const meta = held(META);
      const asked = serve(files({ "meta.json": meta.reply }));

      await renderAt(hash);

      expect(requestsFor(asked, "meta.json")).toBe(1);
      expect(requestsFor(asked, "overview.json")).toBe(0);
    },
  );

  it("is not requested at a start address with a search, which shows the results", async () => {
    const meta = held(META);
    const asked = serve(files({ "meta.json": meta.reply }));

    await renderAt("#/search/luntian");

    expect(requestsFor(asked, "overview.json")).toBe(0);

    await act(async () => meta.release());

    expect(
      await screen.findByRole("heading", { name: "Offices (1 result)" }),
    ).toBeTruthy();
    expect(requestsFor(asked, "overview.json")).toBe(0);
  });

  it.each<{ failure: string; reply: Reply }>([
    { failure: "a status 500", reply: () => json(null, 500) },
    {
      failure: "no answer",
      reply: () => Promise.reject(new TypeError("Failed to fetch")),
    },
  ])(
    "shows the usual error after $failure to the early request, with no unhandled rejection",
    async ({ reply }) => {
      const meta = held(META);
      const asked = serve(
        files({ "meta.json": meta.reply, "overview.json": reply }),
      );

      await renderAt("#/");

      expect(requestsFor(asked, "overview.json")).toBe(1);
      expect(unhandled).toEqual([]);

      await act(async () => meta.release());

      const alert = await screen.findByRole("alert");
      expect(alert.textContent).toContain(NO_DATA);
      await flush();
      expect(unhandled).toEqual([]);
    },
  );
});

describe("the office list of the search when the text field gets the focus", () => {
  it("is requested at the focus, and typing does not request it again", async () => {
    const asked = serve(files());
    await renderSearchBox();
    expect(requestsFor(asked, "search/offices.json")).toBe(0);

    await focusBox();

    expect(requestsFor(asked, "search/offices.json")).toBe(1);

    fireEvent.change(box(), { target: { value: "luntian" } });

    expect(await screen.findByRole("list", { name: OFFICE_LIST })).toBeTruthy();
    expect(requestsFor(asked, "search/offices.json")).toBe(1);
  });

  it("is requested only once after the focus leaves and comes back", async () => {
    const asked = serve(files());
    await renderSearchBox();

    await focusBox();
    act(() => box().blur());
    await focusBox();

    expect(requestsFor(asked, "search/offices.json")).toBe(1);
  });

  it("opens no list of suggestions at the focus alone", async () => {
    serve(files());
    await renderSearchBox();

    await focusBox();

    expect(screen.queryByRole("list")).toBeNull();
    expect(screen.queryByRole("status")).toBeNull();
  });

  it.each<{ failure: string; reply: Reply }>([
    { failure: "a status 500", reply: () => json(null, 500) },
    {
      failure: "no answer",
      reply: () => Promise.reject(new TypeError("Failed to fetch")),
    },
  ])(
    "is requested again by typing after $failure, with no unhandled rejection",
    async ({ reply }) => {
      const queue: Array<Reply> = [reply];
      const offices = () => queue.shift()?.() ?? json(OFFICE_ROWS);
      const asked = serve(files({ "search/offices.json": offices }));
      await renderSearchBox();

      await focusBox();

      expect(requestsFor(asked, "search/offices.json")).toBe(1);
      expect(unhandled).toEqual([]);

      fireEvent.change(box(), { target: { value: "luntian" } });

      const list = await screen.findByRole("list", { name: OFFICE_LIST });
      expect(list.textContent).toContain(OFFICE_NAME);
      expect(requestsFor(asked, "search/offices.json")).toBe(2);
      expect(unhandled).toEqual([]);
    },
  );
});
