/** The search of the start screen. It runs in the browser over small index files. */
import {
  matchesQuery,
  searchWords,
  shardOf,
} from "@ph-money-trail/pipeline/model/search";

/** The shortest query that searches. One letter would match almost every name. */
export const MIN_QUERY = 2;

/**
 * Finds the rows whose name has a word that starts with each word of the query.
 * The rows keep their order, which is largest first in the index files.
 */
export function findRows<
  T extends readonly [string, string, ...Array<unknown>],
>(
  rows: ReadonlyArray<T>,
  query: string,
  limit: number,
): { rows: Array<T>; total: number } {
  const found: Array<T> = [];
  if (query.trim().length < MIN_QUERY) return { rows: found, total: 0 };
  const words = searchWords(query);
  let total = 0;
  for (let i = 0, len = rows.length; i < len; i++) {
    const row = rows[i];
    if (row == null || !matchesQuery(searchWords(row[1]), words)) continue;
    total += 1;
    if (found.length < limit) found.push(row);
  }
  return { rows: found, total };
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
