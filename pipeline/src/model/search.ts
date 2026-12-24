import { looseKey } from "../match/normalize";

/**
 * Lists every word of a name in its order: upper case, no punctuation, no accents.
 * A person types "paranaque" for a name with "Parañaque", so both give the same word.
 */
export function wordsOf(text: string): Array<string> {
  // The long form of an accented letter is the letter and then its mark, so the mark can go.
  const key = looseKey(text.normalize("NFD").replace(/\p{M}/gu, ""));
  return key === "" ? [] : key.split(" ");
}

/**
 * Splits a name or a query into its search words: the words of `wordsOf`, each one once.
 * @example
 * searchWords("Luntian Builders & Luntian Supply, Inc.") // → ["LUNTIAN", "BUILDERS", "AND", "SUPPLY", "INC"]
 */
export function searchWords(text: string): Array<string> {
  return [...new Set(wordsOf(text))];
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
