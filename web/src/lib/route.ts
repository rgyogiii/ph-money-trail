/** The screen that an address names. The hash of the address holds it, so a static host needs no rewrite rules. */
import {
  FLAG_RULE_IDS,
  type FlagRuleId,
} from "@ph-money-trail/pipeline/model/records";

/** The office page that a visitor came from. The path of the next page leads back to it. */
export interface RouteOrigin {
  /** The office's id. */
  id: string;
  /** The year that the office page showed, or `null` for the year that it picks. */
  year: number | null;
}

/** What the address points at. */
export type Route =
  /** The start screen. A query shows the search results on it. */
  | { view: "start"; query: string }
  /** The start screen with the budget of one year. */
  | { view: "budget"; year: number }
  /** Every department and group of funds. `null` shows the same year as the start screen. */
  | { view: "departments"; year: number | null }
  /** A department, or a group of funds. `null` shows the same year as the start screen. */
  | { view: "department"; id: string; year: number | null }
  /** The search for one kind of record. */
  | { view: "find"; kind: "office" | "contractor" }
  /** One office, with the year of its trail. `null` shows the newest year. */
  | { view: "office"; id: string; year: number | null }
  /** One contractor. `from` is the office whose page led here, with its year. */
  | { view: "contractor"; id: string; from?: RouteOrigin }
  | { view: "places" }
  | { view: "place"; id: string }
  /** The implementing offices of DPWH. */
  | { view: "projects" }
  /** The projects of one implementing office, by its name. */
  | { view: "project-office"; name: string }
  | { view: "project"; id: string }
  | { view: "no-awards" }
  /** The list of patterns, for one rule or for all. */
  | { view: "flags"; rule: FlagRuleId | null }
  /** The graph around one record. A screen opens it from that record. */
  | {
      view: "graph";
      kind: "office" | "contractor";
      id: string;
      year: number | null;
    }
  | { view: "cases" }
  | { view: "case"; id: string }
  | { view: "sources" }
  /** How to follow the money, with one real example. */
  | { view: "guide" }
  | { view: "not-found" };

const NOT_FOUND: Route = { view: "not-found" };

const YEAR = /^\d{4}$/;

/** The screens whose address is one word. */
const ONE_WORD: ReadonlyMap<string, Route> = new Map<string, Route>([
  ["offices", { view: "find", kind: "office" }],
  ["contractors", { view: "find", kind: "contractor" }],
  ["places", { view: "places" }],
  ["projects", { view: "projects" }],
  ["no-awards", { view: "no-awards" }],
  ["patterns", { view: "flags", rule: null }],
  ["cases", { view: "cases" }],
  ["sources", { view: "sources" }],
  ["departments", { view: "departments", year: null }],
  ["how-to-follow-the-money", { view: "guide" }],
]);

const RULES: ReadonlySet<string> = new Set(FLAG_RULE_IDS);

function isRule(text: string): text is FlagRuleId {
  return RULES.has(text);
}

/** Reads the optional year at the end of an address. `undefined` marks a segment that is not a year. */
function yearOf(segment: string | undefined): number | null | undefined {
  if (segment == null) return null;
  if (!YEAR.test(segment)) return undefined;
  return Number(segment);
}

/** Splits a hash into its decoded segments, or `null` when a segment is not valid percent-encoding. */
function segmentsOf(hash: string): Array<string> | null {
  const path = hash.replace(/^#\/?/, "").replace(/\/$/, "");
  if (path === "") return [];
  const parts = path.split("/");
  const segments: Array<string> = [];
  for (let i = 0, len = parts.length; i < len; i++) {
    try {
      segments.push(decodeURIComponent(parts[i] ?? ""));
    } catch {
      // `decodeURIComponent` throws on a cut percent sequence, which names no screen.
      return null;
    }
  }
  return segments;
}

/** Reads the address of a contractor: its id, and after `from` the office that led to it. */
function contractorRoute(segments: ReadonlyArray<string>): Route {
  const [, id, word, officeId, yearText] = segments;
  if (id == null) return NOT_FOUND;
  if (segments.length === 2) return { view: "contractor", id };
  const year = yearOf(yearText);
  if (word !== "from" || officeId == null) return NOT_FOUND;
  if (segments.length > 5 || year === undefined) return NOT_FOUND;
  return { view: "contractor", id, from: { id: officeId, year } };
}

/**
 * Reads the screen from the hash of the address. An address that names no screen gives `not-found`.
 * @example
 * parseRoute("#/office/a-07-001/2024") // → { view: "office", id: "a-07-001", year: 2024 }
 */
export function parseRoute(hash: string): Route {
  const segments = segmentsOf(hash);
  if (segments == null) return NOT_FOUND;
  const [first, second, third, fourth] = segments;
  const count = segments.length;
  if (first == null) return { view: "start", query: "" };
  if (count === 1) {
    const route = ONE_WORD.get(first);
    if (route != null) return route;
  }

  switch (first) {
    case "search":
      if (count > 2) return NOT_FOUND;
      return { view: "start", query: second ?? "" };
    case "office": {
      const year = yearOf(third);
      if (second == null || count > 3 || year === undefined) return NOT_FOUND;
      return { view: "office", id: second, year };
    }
    case "contractor":
      return contractorRoute(segments);
    case "budget":
    case "departments": {
      const year = yearOf(second);
      if (count !== 2 || year == null) return NOT_FOUND;
      return { view: first, year };
    }
    case "department": {
      const year = yearOf(third);
      if (second == null || count > 3 || year === undefined) return NOT_FOUND;
      return { view: "department", id: second, year };
    }
    case "place":
      if (second == null || count !== 2) return NOT_FOUND;
      return { view: "place", id: second };
    case "projects":
      if (second == null || count !== 2) return NOT_FOUND;
      return { view: "project-office", name: second };
    case "project":
      if (second == null || count !== 2) return NOT_FOUND;
      return { view: "project", id: second };
    case "patterns":
      if (second == null || count !== 2 || !isRule(second)) return NOT_FOUND;
      return { view: "flags", rule: second };
    case "graph": {
      const year = yearOf(fourth);
      if (third == null || count > 4 || year === undefined) return NOT_FOUND;
      if (second !== "office" && second !== "contractor") return NOT_FOUND;
      return { view: "graph", kind: second, id: third, year };
    }
    case "case":
      if (second == null || count !== 2) return NOT_FOUND;
      return { view: "case", id: second };
    default:
      return NOT_FOUND;
  }
}

function withYear(path: string, year: number | null): string {
  return year == null ? path : `${path}/${year}`;
}

/**
 * Writes the address of a screen. It is the inverse of `parseRoute`.
 * @example
 * hrefOf({ view: "project-office", name: "Example 2nd DEO" }) // → "#/projects/Example%202nd%20DEO"
 */
export function hrefOf(route: Route): string {
  switch (route.view) {
    case "start":
      if (route.query === "") return "#/";
      return `#/search/${encodeURIComponent(route.query)}`;
    case "find":
      return route.kind === "office" ? "#/offices" : "#/contractors";
    case "office":
      return withYear(`#/office/${encodeURIComponent(route.id)}`, route.year);
    case "budget":
      return `#/budget/${route.year}`;
    case "departments":
      return withYear("#/departments", route.year);
    case "department":
      return withYear(
        `#/department/${encodeURIComponent(route.id)}`,
        route.year,
      );
    case "contractor": {
      const path = `#/contractor/${encodeURIComponent(route.id)}`;
      if (route.from == null) return path;
      const { id, year } = route.from;
      return withYear(`${path}/from/${encodeURIComponent(id)}`, year);
    }
    case "places":
      return "#/places";
    case "place":
      return `#/place/${encodeURIComponent(route.id)}`;
    case "projects":
      return "#/projects";
    case "project-office":
      return `#/projects/${encodeURIComponent(route.name)}`;
    case "project":
      return `#/project/${encodeURIComponent(route.id)}`;
    case "no-awards":
      return "#/no-awards";
    case "flags":
      return route.rule == null ? "#/patterns" : `#/patterns/${route.rule}`;
    case "graph":
      return withYear(
        `#/graph/${route.kind}/${encodeURIComponent(route.id)}`,
        route.year,
      );
    case "cases":
      return "#/cases";
    case "case":
      return `#/case/${encodeURIComponent(route.id)}`;
    case "sources":
      return "#/sources";
    case "guide":
      return "#/how-to-follow-the-money";
    case "not-found":
      return "#/";
  }
}
