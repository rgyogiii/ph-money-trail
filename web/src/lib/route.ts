/** The screen that an address names. The hash of the address holds it, so a static host needs no rewrite rules. */
import {
  FLAG_RULE_IDS,
  type FlagRuleId,
} from "@ph-money-trail/pipeline/model/records";

/** What the address points at. */
export type Route =
  /** The start screen. A query shows the search results on it. */
  | { view: "start"; query: string }
  /** The search for one kind of record. */
  | { view: "find"; kind: "office" | "contractor" }
  /** One office, with the year of its trail. `null` shows the newest year. */
  | { view: "office"; id: string; year: number | null }
  | { view: "contractor"; id: string }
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
  | { view: "not-found" };

const NOT_FOUND: Route = { view: "not-found" };

const YEAR = /^\d{4}$/;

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

  switch (first) {
    case "search":
      if (count > 2) return NOT_FOUND;
      return { view: "start", query: second ?? "" };
    case "offices":
      return count === 1 ? { view: "find", kind: "office" } : NOT_FOUND;
    case "contractors":
      return count === 1 ? { view: "find", kind: "contractor" } : NOT_FOUND;
    case "office": {
      const year = yearOf(third);
      if (second == null || count > 3 || year === undefined) return NOT_FOUND;
      return { view: "office", id: second, year };
    }
    case "contractor":
      if (second == null || count !== 2) return NOT_FOUND;
      return { view: "contractor", id: second };
    case "places":
      return count === 1 ? { view: "places" } : NOT_FOUND;
    case "place":
      if (second == null || count !== 2) return NOT_FOUND;
      return { view: "place", id: second };
    case "projects":
      if (count === 1) return { view: "projects" };
      if (second == null || count !== 2) return NOT_FOUND;
      return { view: "project-office", name: second };
    case "project":
      if (second == null || count !== 2) return NOT_FOUND;
      return { view: "project", id: second };
    case "no-awards":
      return count === 1 ? { view: "no-awards" } : NOT_FOUND;
    case "patterns":
      if (count === 1) return { view: "flags", rule: null };
      if (second == null || count !== 2 || !isRule(second)) return NOT_FOUND;
      return { view: "flags", rule: second };
    case "graph": {
      const year = yearOf(fourth);
      if (third == null || count > 4 || year === undefined) return NOT_FOUND;
      if (second !== "office" && second !== "contractor") return NOT_FOUND;
      return { view: "graph", kind: second, id: third, year };
    }
    case "cases":
      return count === 1 ? { view: "cases" } : NOT_FOUND;
    case "case":
      if (second == null || count !== 2) return NOT_FOUND;
      return { view: "case", id: second };
    case "sources":
      return count === 1 ? { view: "sources" } : NOT_FOUND;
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
    case "contractor":
      return `#/contractor/${encodeURIComponent(route.id)}`;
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
    case "not-found":
      return "#/";
  }
}
