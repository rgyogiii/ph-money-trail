import { describe, expect, it, vi } from "vitest";
import {
  BUDGET_API,
  BUDGET_SITE,
  CACHE_DAYS,
  type CacheStore,
  createBetterGovClient,
  NO_ANSWER,
} from "../bettergov";

const NOW = new Date("2026-03-10T12:00:00Z");
const KEY = "pmt:budget:07-004:2025";

const BODY = {
  meta: { matched: 39, matched_amount: 1589021000 },
  data: [
    {
      name: "Sample records programme",
      years: { "2025": { count: 3, amount: 1_000_000 } },
    },
    {
      name: "General management and supervision",
      years: { "2025": { count: 54, amount: 482414000 } },
    },
    {
      name: "Programme with no entry for the year",
      years: { "2024": { count: 2, amount: 9_000_000 } },
    },
    {
      name: "Programme with an amount of zero",
      years: { "2025": { count: 1, amount: 0 } },
    },
    {
      name: "Sample training programme",
      years: { "2025": { count: 7, amount: 20_000_000 } },
    },
  ],
  next_cursor: null,
};

const DATA = {
  total: 1589021000,
  programCount: 39,
  programs: [
    { name: "General management and supervision", amount: 482414000 },
    { name: "Sample training programme", amount: 20_000_000 },
    { name: "Sample records programme", amount: 1_000_000 },
  ],
};

const OLD_DATA = {
  total: 5,
  programCount: 1,
  programs: [{ name: "Stored programme", amount: 5 }],
};

const FAILURE = {
  ok: false,
  message: "This source did not answer",
  link: "https://budget.bettergov.ph",
};

function answering(body: string, status = 200) {
  return vi.fn<typeof fetch>(async () => new Response(body, { status }));
}

function goodFetch() {
  return answering(JSON.stringify(BODY));
}

function memoryCache(entries: Record<string, string> = {}) {
  const stored = new Map(Object.entries(entries));
  const cache: CacheStore = {
    getItem: (key) => stored.get(key) ?? null,
    setItem: (key, value) => {
      stored.set(key, value);
    },
  };
  return { stored, cache };
}

function client(fetchMock: typeof fetch, cache: CacheStore | null = null) {
  return createBetterGovClient({ fetch: fetchMock, cache, now: () => NOW });
}

describe("constants", () => {
  it("states the addresses, the failure message and the cache age", () => {
    expect(BUDGET_API).toBe("https://budget.bettergov.ph/api/v1");
    expect(BUDGET_SITE).toBe("https://budget.bettergov.ph");
    expect(NO_ANSWER).toBe("This source did not answer");
    expect(CACHE_DAYS).toBe(7);
  });
});

describe("agencyBudget", () => {
  it("sends a GET request for the agency's programmes", async () => {
    const fetchMock = goodFetch();

    await client(fetchMock).agencyBudget("07-004", 2025);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [input, init] = fetchMock.mock.calls[0] ?? [];
    expect(String(input)).toBe(
      "https://budget.bettergov.ph/api/v1/gaa/departments/07/programs?year=2025&agency_id=07-004&limit=50",
    );
    expect(init?.method ?? "GET").toBe("GET");
  });

  it("returns the total and the programmes of the year, largest first", async () => {
    const answer = await client(goodFetch()).agencyBudget("07-004", 2025);

    expect(answer).toEqual({
      ok: true,
      data: DATA,
      fetched: "2026-03-10",
      fromCache: false,
    });
  });

  it.each(["7-4", "../x", "", "07-0045", "007-004", "07004"])(
    "fails for the agency id %j without a request",
    async (agencyId) => {
      const fetchMock = goodFetch();

      const answer = await client(fetchMock).agencyBudget(agencyId, 2025);

      expect(answer).toEqual(FAILURE);
      expect(fetchMock).not.toHaveBeenCalled();
    },
  );

  it("fails when the request is rejected", async () => {
    const fetchMock = vi.fn<typeof fetch>(async () => {
      throw new TypeError("network down");
    });

    await expect(
      client(fetchMock).agencyBudget("07-004", 2025),
    ).resolves.toEqual(FAILURE);
  });

  it.each([500, 404])("fails for the status %i", async (status) => {
    const fetchMock = answering(JSON.stringify(BODY), status);

    await expect(
      client(fetchMock).agencyBudget("07-004", 2025),
    ).resolves.toEqual(FAILURE);
  });

  it.each([
    { name: "is not JSON", body: "<html>busy</html>" },
    { name: "is JSON null", body: "null" },
    { name: "has no meta", body: JSON.stringify({ data: [] }) },
    {
      name: "has a matched amount as text",
      body: JSON.stringify({
        meta: { matched: 1, matched_amount: "5" },
        data: [],
      }),
    },
    {
      name: "has no data",
      body: JSON.stringify({ meta: { matched: 1, matched_amount: 5 } }),
    },
    {
      name: "has data that is not a list",
      body: JSON.stringify({
        meta: { matched: 1, matched_amount: 5 },
        data: {},
      }),
    },
  ])("fails when the body $name", async ({ body }) => {
    await expect(
      client(answering(body)).agencyBudget("07-004", 2025),
    ).resolves.toEqual(FAILURE);
  });
});

describe("agencyBudget cache", () => {
  it("stores a good answer under the agency and year", async () => {
    const { stored, cache } = memoryCache();

    await client(goodFetch(), cache).agencyBudget("07-004", 2025);

    expect(JSON.parse(stored.get(KEY) ?? "null")).toEqual({
      fetched: "2026-03-10",
      data: DATA,
    });
  });

  it.each(["2026-03-10", "2026-03-03"])(
    "returns the entry stored on %s without a request",
    async (fetched) => {
      const fetchMock = goodFetch();
      const { cache } = memoryCache({
        [KEY]: JSON.stringify({ fetched, data: OLD_DATA }),
      });

      const answer = await client(fetchMock, cache).agencyBudget(
        "07-004",
        2025,
      );

      expect(answer).toEqual({
        ok: true,
        data: OLD_DATA,
        fetched,
        fromCache: true,
      });
      expect(fetchMock).not.toHaveBeenCalled();
    },
  );

  it.each([
    {
      name: "is 8 days old",
      entry: JSON.stringify({ fetched: "2026-03-02", data: OLD_DATA }),
    },
    { name: "is not valid JSON", entry: "{not json" },
    ...[
      { name: "holds a null programme", program: null },
      { name: "holds a text as a programme", program: "Stored programme" },
      { name: "holds a programme with no name", program: { amount: 5 } },
      {
        name: "holds a programme with a number as name",
        program: { name: 5, amount: 5 },
      },
      {
        name: "holds a programme with no amount",
        program: { name: "Stored programme" },
      },
      {
        name: "holds a programme with a text as amount",
        program: { name: "Stored programme", amount: "5" },
      },
    ].map(({ name, program }) => ({
      name,
      // The good programme stands first, so a check of the first one alone is not enough.
      entry: JSON.stringify({
        fetched: "2026-03-10",
        data: { ...OLD_DATA, programs: [...OLD_DATA.programs, program] },
      }),
    })),
  ])("requests again and overwrites an entry that $name", async ({ entry }) => {
    const fetchMock = goodFetch();
    const { stored, cache } = memoryCache({ [KEY]: entry });

    const answer = await client(fetchMock, cache).agencyBudget("07-004", 2025);

    expect(answer).toEqual({
      ok: true,
      data: DATA,
      fetched: "2026-03-10",
      fromCache: false,
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(JSON.parse(stored.get(KEY) ?? "null")).toEqual({
      fetched: "2026-03-10",
      data: DATA,
    });
  });

  it("does not use the entry of another year", async () => {
    const fetchMock = goodFetch();
    const { cache } = memoryCache({
      "pmt:budget:07-004:2024": JSON.stringify({
        fetched: "2026-03-10",
        data: OLD_DATA,
      }),
    });

    await client(fetchMock, cache).agencyBudget("07-004", 2025);

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("never stores a failure", async () => {
    const fetchMock = answering("", 500);
    const { stored, cache } = memoryCache();
    const betterGov = client(fetchMock, cache);

    await betterGov.agencyBudget("07-004", 2025);
    await betterGov.agencyBudget("07-004", 2025);

    expect(stored.size).toBe(0);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("makes a request for every call without a cache", async () => {
    const fetchMock = goodFetch();
    const betterGov = client(fetchMock, null);

    await betterGov.agencyBudget("07-004", 2025);
    const second = await betterGov.agencyBudget("07-004", 2025);

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(second).toMatchObject({ ok: true, fromCache: false });
  });

  it("returns the good answer when the storage is full", async () => {
    const cache: CacheStore = {
      getItem: () => null,
      setItem: () => {
        throw new Error("QuotaExceededError");
      },
    };

    await expect(
      client(goodFetch(), cache).agencyBudget("07-004", 2025),
    ).resolves.toEqual({
      ok: true,
      data: DATA,
      fetched: "2026-03-10",
      fromCache: false,
    });
  });
});
