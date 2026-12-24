import { looseKey } from "../match/normalize";

/**
 * Splits a name or a query into its search words: upper case, no punctuation, each word once.
 * @example
 * searchWords("Luntian Builders & Luntian Supply, Inc.") // → ["LUNTIAN", "BUILDERS", "AND", "SUPPLY", "INC"]
 */
export function searchWords(text: string): Array<string> {
  const key = looseKey(text);
  if (key === "") return [];
  const seen = new Set<string>();
  const parts = key.split(" ");
  for (let i = 0, len = parts.length; i < len; i++) {
    const part = parts[i];
    if (part != null && part !== "") seen.add(part);
  }
  return [...seen];
}

/** Tells whether every word of the query starts a word of the name. An empty query matches nothing. */
export function matchesQuery(
  nameWords: ReadonlyArray<string>,
  queryWords: ReadonlyArray<string>,
): boolean {
  if (queryWords.length === 0) return false;
  for (let i = 0, len = queryWords.length; i < len; i++) {
    const query = queryWords[i];
    if (query == null) continue;
    let found = false;
    for (let j = 0, count = nameWords.length; j < count; j++) {
      if (nameWords[j]?.startsWith(query) === true) {
        found = true;
        break;
      }
    }
    if (!found) return false;
  }
  return true;
}

/** A letter or a digit that can name a shard file. */
const SHARD_CHARACTER = /^[a-z0-9]$/;

/**
 * Names the shard of the contractor search index that holds a word: its first character.
 * The index is split by first character, so a search loads one small file and not every contractor.
 */
export function shardOf(word: string): string {
  const first = word.charAt(0).toLowerCase();
  if (first === "ñ") return "n";
  if (SHARD_CHARACTER.test(first)) return first;
  return "_";
}
