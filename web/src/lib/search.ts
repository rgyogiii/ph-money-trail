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

/** Collects the rows that match. They keep their order, which is largest first in the index files. */
function collect<T>(
  rows: ReadonlyArray<T>,
  limit: number,
  matches: (index: number) => boolean,
): Found<T> {
  const found: Array<T> = [];
  let total = 0;
  for (let i = 0, len = rows.length; i < len; i++) {
    const row = rows[i];
    if (row == null || !matches(i)) continue;
    total += 1;
    if (found.length < limit) found.push(row);
  }
  return { rows: found, total };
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
    matchesQuery(names[index] ?? [], words),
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
]);

/** The fewest letters that count as initials. Two letters start the names of too many offices. */
const MIN_INITIALS = 3;

/** The short names in common use whose letters are not the initials of the long name. */
const LONG_NAMES: ReadonlyMap<string, string> = new Map([
  ["DEPED", "DEPARTMENT OF EDUCATION"],
  ["DOTR", "DEPARTMENT OF TRANSPORTATION"],
  ["CHED", "COMMISSION ON HIGHER EDUCATION"],
  ["UP", "UNIVERSITY OF THE PHILIPPINES"],
]);

/** The name of an office in the forms that a query is compared with. */
interface OfficeName {
  /** Every word in order, with one space between two words and one at the end. */
  text: string;
  /** The first letter of every word: `DOH`. */
  initials: string;
  /** The first letter of every word that is not a small one: `DPWH`. */
  mainInitials: string;
}

/** The names of each index file of offices, for the same reason as `splitNames`. */
const officeNames = new WeakMap<
  ReadonlyArray<OfficeSearchRow>,
  Array<OfficeName>
>();

function officeNameOf(row: OfficeSearchRow): OfficeName {
  const words = wordsOf(row[1]);
  let initials = "";
  let mainInitials = "";
  for (const word of words) {
    initials += word.charAt(0);
    if (!SMALL_WORDS.has(word)) mainInitials += word.charAt(0);
  }
  return { text: `${words.join(" ")} `, initials, mainInitials };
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

/** Tells whether a word of the query is the short form of the start of a name. */
function isShortFor(word: string, name: OfficeName): boolean {
  const long = LONG_NAMES.get(word);
  if (long != null && name.text.startsWith(`${long} `)) return true;
  if (word.length < MIN_INITIALS) return false;
  return name.initials.startsWith(word) || name.mainInitials.startsWith(word);
}

/**
 * Finds offices as `findRows` does, and also by a short name. Most offices spell the name of their department out,
 * so "dpwh cebu" must find "Department of Public Works and Highways - Cebu City".
 */
export function findOffices(
  rows: ReadonlyArray<OfficeSearchRow>,
  query: string,
  limit: number,
): Found<OfficeSearchRow> {
  if (query.trim().length < MIN_QUERY) return { rows: [], total: 0 };
  // Each word is a query of its own, because a query can mix short names and words.
  const words = searchWords(query).map((word) => [word] as const);
  if (words.length === 0) return { rows: [], total: 0 };
  const splits = namesOf(rows);
  const names = officeNamesOf(rows);
  return collect(rows, limit, (index) => {
    const split = splits[index];
    const name = names[index];
    if (split == null || name == null) return false;
    return words.every(
      (word) => matchesQuery(split, word) || isShortFor(word[0], name),
    );
  });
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
  for (let i = 0, len = words.length; i < len; i++) {
    const word = words[i];
    if (word == null) continue;
    let common = false;
    for (let j = 0, count = stop.length; j < count; j++) {
      if (stop[j]?.startsWith(word) === true) {
        common = true;
        break;
      }
    }
    if (!common) return shardOf(word);
  }
  // Every word is common: the build files a name of only common words under its first word.
  return shardOf(first);
}
