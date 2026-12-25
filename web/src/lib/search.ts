/** The search for offices and contractors. It runs in the browser over small index files. */
import { type OfficeSearchRow } from "@ph-money-trail/pipeline/model/files";
import {
  matchesQuery,
  searchWords,
  shardOf,
  wordsOf,
} from "@ph-money-trail/pipeline/model/search";

/** The shortest query that searches. One letter would match almost every name. */
export const MIN_QUERY = 2;

/** A row of an index file: its id, its name, then what the list shows. */
type SearchRow = readonly [string, string, ...Array<unknown>];

/**
 * The search words of each index file. The search runs on every typed letter, and splitting thousands of names
 * takes most of its time. An entry goes away with its file.
 */
const splitNames = new WeakMap<
  ReadonlyArray<SearchRow>,
  Array<Array<string>>
>();

function namesOf(rows: ReadonlyArray<SearchRow>): Array<Array<string>> {
  const known = splitNames.get(rows);
  if (known != null) return known;
  const names = rows.map((row) => searchWords(row[1]));
  splitNames.set(rows, names);
  return names;
}

/** The rows that a search shows, and the count of all rows that match. */
interface Found<T> {
  rows: Array<T>;
  total: number;
}

/** How close a name is to the query: 0 is its own short name, 1 a full match and 2 a partial one. */
type Closeness = 0 | 1 | 2;

/**
 * Collects the rows that match, the closest first. Rows that are equally close keep their order, which is largest
 * first in the index files.
 */
function collect<T>(
  rows: ReadonlyArray<T>,
  limit: number,
  /** Tells how close a row is, or `null` for a row that does not match. */
  closenessOf: (index: number) => Closeness | null,
): Found<T> {
  const groups: [Array<T>, Array<T>, Array<T>] = [[], [], []];
  let total = 0;
  for (let i = 0, len = rows.length; i < len; i++) {
    const row = rows[i];
    const closeness = closenessOf(i);
    if (row == null || closeness == null) continue;
    total += 1;
    const group = groups[closeness];
    if (group.length < limit) group.push(row);
  }
  return { rows: groups.flat().slice(0, limit), total };
}

/** Finds the rows whose name has a word that starts with each word of the query. */
export function findRows<T extends SearchRow>(
  rows: ReadonlyArray<T>,
  query: string,
  limit: number,
): Found<T> {
  if (query.trim().length < MIN_QUERY) return { rows: [], total: 0 };
  const words = searchWords(query);
  const names = namesOf(rows);
  return collect(rows, limit, (index) =>
    matchesQuery(names[index] ?? [], words) ? 1 : null,
  );
}

/** The words that a short name can skip: DPWH stands for "Department OF Public Works AND Highways". */
const SMALL_WORDS: ReadonlySet<string> = new Set([
  "OF",
  "AND",
  "THE",
  "ON",
  "FOR",
  "IN",
  "TO",
  "A",
  "NG",
]);

/** The fewest letters that count as initials. Two letters start the names of too many offices. */
const MIN_INITIALS = 3;

/** The short names in common use whose letters are not the initials of the long name. */
const LONG_NAMES: ReadonlyMap<string, string> = new Map([
  ["DEPED", "DEPARTMENT OF EDUCATION"],
  ["DOTR", "DEPARTMENT OF TRANSPORTATION"],
  ["CHED", "COMMISSION ON HIGHER EDUCATION"],
  ["UP", "UNIVERSITY OF THE PHILIPPINES"],
  ["DOLE", "DEPARTMENT OF LABOR AND EMPLOYMENT"],
  ["DOST", "DEPARTMENT OF SCIENCE AND TECHNOLOGY"],
  ["PHILHEALTH", "PHILIPPINE HEALTH INSURANCE"],
  ["COMELEC", "COMMISSION ON ELECTIONS"],
  ["PAGCOR", "PHILIPPINE AMUSEMENT AND GAMING"],
  ["PHIVOLCS", "PHILIPPINE INSTITUTE OF VOLCANOLOGY"],
  ["NAPOCOR", "NATIONAL POWER CORPORATION"],
  ["PAGIBIG", "HOME DEVELOPMENT MUTUAL FUND"],
]);

/** The name of an office in the forms that a query is compared with. */
interface OfficeName {
  words: ReadonlyArray<string>;
  /** Every word in order, with one space between two words and one at the end. */
  text: string;
  /** The first letter of every word before the first " - " or bracket: `DOH`. */
  initials: string;
  /** The same, without the small words: `DPWH`. */
  mainInitials: string;
  /** The short name that the office itself has in brackets at the end: `DOE`. */
  ownShortName: string | null;
}

/** The names of each index file of offices, for the same reason as `splitNames`. */
const officeNames = new WeakMap<
  ReadonlyArray<OfficeSearchRow>,
  Array<OfficeName>
>();

/**
 * Reads the short name in brackets at the end of a name, or `null` when there is none.
 * A name can also end with a place, as "Burgos High School (Rizal)" does. A short name starts with the first letter
 * of the long one, so most places do not count.
 */
function ownShortNameOf(name: string, first: string): string | null {
  const bracket = /\(([^()]+)\)\s*$/.exec(name)?.[1];
  if (bracket == null || name.includes(" - ")) return null;
  const [short, ...more] = wordsOf(bracket);
  if (short == null || more.length > 0) return null;
  return short.charAt(0) === first ? short : null;
}

function officeNameOf(row: OfficeSearchRow): OfficeName {
  const words = wordsOf(row[1]);
  // What follows is a region or a branch: "Department of Agriculture - Region III" is not a "DAR".
  const [head = ""] = row[1].split(/ - |\(/, 1);
  let initials = "";
  let mainInitials = "";
  for (const word of wordsOf(head)) {
    initials += word.charAt(0);
    if (!SMALL_WORDS.has(word)) mainInitials += word.charAt(0);
  }
  return {
    words,
    text: `${words.join(" ")} `,
    initials,
    mainInitials,
    ownShortName: ownShortNameOf(row[1], initials.charAt(0)),
  };
}

function officeNamesOf(
  rows: ReadonlyArray<OfficeSearchRow>,
): Array<OfficeName> {
  const known = officeNames.get(rows);
  if (known != null) return known;
  const names = rows.map(officeNameOf);
  officeNames.set(rows, names);
  return names;
}

/** Tells how close one word of the query is to a name, or gives `null` when the word does not match. */
function closenessOfWord(word: string, name: OfficeName): Closeness | null {
  const { words, initials, mainInitials } = name;
  if (word === name.ownShortName) return 0;
  const long = LONG_NAMES.get(word);
  if (long != null && name.text.startsWith(`${long} `)) return 1;
  if (words.includes(word)) return 1;
  if (word.length >= MIN_INITIALS) {
    if (word === initials || word === mainInitials) return 1;
    if (initials.startsWith(word) || mainInitials.startsWith(word)) return 2;
  }
  return words.some((part) => part.startsWith(word)) ? 2 : null;
}

/** The closeness of the word that is the least close, or `null` when a word does not match. */
function closenessOfAll(
  words: ReadonlyArray<string>,
  name: OfficeName,
): Closeness | null {
  let least: Closeness = 0;
  for (const word of words) {
    const closeness = closenessOfWord(word, name);
    if (closeness == null) return null;
    if (closeness > least) least = closeness;
  }
  return least;
}

/**
 * Finds offices as `findRows` does, and also by a short name. Most offices spell the name of their department out,
 * so "dpwh cebu" must find "Department of Public Works and Highways - Cebu City". The closest names come first,
 * because "doe" also starts the initials of each office of the Department of Environment.
 */
export function findOffices(
  rows: ReadonlyArray<OfficeSearchRow>,
  query: string,
  limit: number,
): Found<OfficeSearchRow> {
  if (query.trim().length < MIN_QUERY) return { rows: [], total: 0 };
  const words = searchWords(query);
  if (words.length === 0) return { rows: [], total: 0 };
  const names = officeNamesOf(rows);
  return collect(rows, limit, (index) => {
    const name = names[index];
    return name == null ? null : closenessOfAll(words, name);
  });
}

/** Tells whether a typed word can stand for a very common word: `TRAD` can be the start of `TRADING`. */
function startsCommon(word: string, stop: ReadonlyArray<string>): boolean {
  return stop.some((common) => common.startsWith(word));
}

/**
 * Tells whether every word of a query can stand for a very common word. The build files a name under its common
 * words only when it has no other word, so the search then finds a part of the names that match.
 * @example
 * isTooCommon("trading", ["TRADING"]) // → true
 * isTooCommon("luntian trading", ["TRADING"]) // → false
 */
export function isTooCommon(
  query: string,
  stop: ReadonlyArray<string>,
): boolean {
  if (query.trim().length < MIN_QUERY) return false;
  const words = searchWords(query);
  return words.length > 0 && words.every((word) => startsCommon(word, stop));
}

/**
 * Names the file of the contractor search to load for a query.
 * The build files a contractor under each of its words except the very common ones, so the word that picks the
 * file must not be common. `TRAD` counts as common because it can stand for `TRADING`.
 * @example
 * pickShard("luntian trading", ["TRADING"]) // → "l"
 */
export function pickShard(
  query: string,
  stop: ReadonlyArray<string>,
): string | null {
  if (query.trim().length < MIN_QUERY) return null;
  const words = searchWords(query);
  const first = words[0];
  if (first == null) return null;
  // If every word is common, the first one picks the file: the build files a name of only common words under it.
  return shardOf(words.find((word) => !startsCommon(word, stop)) ?? first);
}
