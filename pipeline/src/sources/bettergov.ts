/**
 * The one module through which the application calls a BetterGov.ph API.
 * Every call goes through here, so a failure always reads the same and one place holds the addresses.
 */

/** The address of the Budget API. */
export const BUDGET_API = "https://budget.bettergov.ph/api/v1";

/** The page a person can open when the Budget API does not answer. */
export const BUDGET_SITE = "https://budget.bettergov.ph";

/** The words a screen shows when a source fails. */
export const NO_ANSWER = "This source did not answer";

/** How many days a stored answer stays valid. */
export const CACHE_DAYS = 7;

/** One programme of an agency with its amount for the asked year. */
export interface BudgetProgram {
  /** The programme's name. */
  name: string;
  /** The amount in pesos. */
  amount: number;
}

/** The budget of one agency for one year, from the Budget API. */
export interface AgencyBudget {
  /** The agency's amount for the year, in pesos. */
  total: number;
  /** The programmes with an amount in the year, largest first. The API sends 50 at most. */
  programs: Array<BudgetProgram>;
  /** The count of all programmes of the agency in the year. */
  programCount: number;
}

/** What a source call gives: the data with the day it was fetched, or the fixed failure. */
export type SourceAnswer<T> =
  | { ok: true; data: T; fetched: string; fromCache: boolean }
  | { ok: false; message: typeof NO_ANSWER; link: string };

/** The part of browser storage that the client uses. */
export interface CacheStore {
  /** Reads a stored text. */
  getItem(key: string): string | null;
  /** Stores a text. It can throw when the storage is full. */
  setItem(key: string, value: string): void;
}

/** What the client needs from its surroundings. Tests pass their own. */
export interface BetterGovOptions {
  /** The function that makes the request. */
  fetch: typeof fetch;
  /** Where good answers are kept, or `null` to keep none. */
  cache: CacheStore | null;
  /** The clock. */
  now: () => Date;
}

/** The calls the application makes to BetterGov.ph. */
export interface BetterGovClient {
  /** Asks the Budget API for the budget of one agency in one year. It never throws. */
  agencyBudget(
    agencyId: string,
    year: number,
  ): Promise<SourceAnswer<AgencyBudget>>;
}

/** An agency id of the Budget API: two digits, a hyphen and three digits. */
const AGENCY_ID = /^\d\d-\d\d\d$/;

/** A day as `YYYY-MM-DD`. */
const DAY = /^\d{4}-\d{2}-\d{2}$/;

const DAY_MS = 86_400_000;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isBudgetProgram(value: unknown): value is BudgetProgram {
  return (
    isRecord(value) &&
    typeof value.name === "string" &&
    typeof value.amount === "number"
  );
}

/** Checks that a value has the shape of an `AgencyBudget`, so a damaged cache entry is ignored. */
function isAgencyBudget(value: unknown): value is AgencyBudget {
  if (!isRecord(value)) return false;
  return (
    typeof value.total === "number" &&
    typeof value.programCount === "number" &&
    Array.isArray(value.programs) &&
    value.programs.every(isBudgetProgram)
  );
}

/** Reads the answer of the programmes endpoint. It returns `null` when the body lacks a field. */
function readBudget(body: unknown, year: number): AgencyBudget | null {
  if (!isRecord(body) || !isRecord(body.meta) || !Array.isArray(body.data)) {
    return null;
  }
  const total = body.meta.matched_amount;
  const matched = body.meta.matched;
  if (typeof total !== "number") return null;
  const programs: Array<BudgetProgram> = [];
  const items: ReadonlyArray<unknown> = body.data;
  for (let i = 0, len = items.length; i < len; i++) {
    const item = items[i];
    if (!isRecord(item) || typeof item.name !== "string") continue;
    if (!isRecord(item.years)) continue;
    const entry = item.years[String(year)];
    if (!isRecord(entry) || typeof entry.amount !== "number") continue;
    if (entry.amount === 0) continue;
    programs.push({ name: item.name, amount: entry.amount });
  }
  programs.sort((left, right) => right.amount - left.amount);
  let programCount = programs.length;
  if (typeof matched === "number") programCount = matched;
  return { total, programs, programCount };
}

/** Reads a stored answer. It returns `null` when there is none, when it is damaged or when it is too old. */
function readCache(
  cache: CacheStore | null,
  key: string,
  today: string,
): { fetched: string; data: AgencyBudget } | null {
  if (cache == null) return null;
  const text = cache.getItem(key);
  if (text == null) return null;
  let stored: unknown;
  try {
    stored = JSON.parse(text);
  } catch {
    // A damaged entry is the same as no entry: the client asks the API again.
    return null;
  }
  if (!isRecord(stored) || typeof stored.fetched !== "string") return null;
  if (!DAY.test(stored.fetched) || !isAgencyBudget(stored.data)) return null;
  const age = (Date.parse(today) - Date.parse(stored.fetched)) / DAY_MS;
  if (age < 0 || age > CACHE_DAYS) return null;
  return { fetched: stored.fetched, data: stored.data };
}

/** Makes the client. The application makes one with the browser's `fetch` and `localStorage`. */
export function createBetterGovClient(
  options: BetterGovOptions,
): BetterGovClient {
  async function requestBudget(
    agencyId: string,
    year: number,
  ): Promise<AgencyBudget | null> {
    const department = agencyId.slice(0, 2);
    const query = new URLSearchParams({
      year: String(year),
      agency_id: agencyId,
      limit: "50",
    });
    const url = `${BUDGET_API}/gaa/departments/${department}/programs?${query.toString()}`;
    try {
      const response = await options.fetch(url, { method: "GET" });
      if (!response.ok) return null;
      const body: unknown = await response.json();
      return readBudget(body, year);
    } catch {
      // A network error and a body that is not JSON both mean that the source did not answer.
      return null;
    }
  }

  async function agencyBudget(
    agencyId: string,
    year: number,
  ): Promise<SourceAnswer<AgencyBudget>> {
    // The id goes into the address, so only the published form of an id is let through.
    if (!AGENCY_ID.test(agencyId) || !Number.isInteger(year)) {
      return { ok: false, message: NO_ANSWER, link: BUDGET_SITE };
    }
    const key = `pmt:budget:${agencyId}:${year}`;
    const today = options.now().toISOString().slice(0, 10);
    const stored = readCache(options.cache, key, today);
    if (stored != null) {
      return {
        ok: true,
        data: stored.data,
        fetched: stored.fetched,
        fromCache: true,
      };
    }
    const data = await requestBudget(agencyId, year);
    if (data == null) {
      return { ok: false, message: NO_ANSWER, link: BUDGET_SITE };
    }
    if (options.cache != null) {
      try {
        options.cache.setItem(key, JSON.stringify({ fetched: today, data }));
      } catch {
        // A full storage only loses the stored copy. The answer is still good.
      }
    }
    return { ok: true, data, fetched: today, fromCache: false };
  }

  return { agencyBudget };
}
