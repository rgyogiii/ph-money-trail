import { compareText } from "../model/order";
import {
  type PreparedName,
  preparedSimilarity,
  prepareName,
} from "./normalize";

/** The score that merges two spellings into one contractor. Only an equal group key reaches it. */
export const MATCH_LIMIT = 1;

/** The lowest score that the build lists as a possible match. A possible match is shown and never merged. */
export const POSSIBLE_LIMIT = 0.85;

/** A block of names with one first word that is larger than this is split by its first two words. */
const MAX_BLOCK = 400;

/** Two contractors whose names may mean the same company. */
export interface PossiblePair {
  /** The group key that sorts first. */
  a: string;
  /** The group key that sorts second. */
  b: string;
  /** How alike the two names are. */
  score: number;
}

interface Candidate {
  key: string;
  name: PreparedName;
  words: Array<string>;
}

function comparePairs(left: PossiblePair, right: PossiblePair): number {
  if (left.score !== right.score) return right.score - left.score;
  if (left.a !== right.a) return compareText(left.a, right.a);
  return compareText(left.b, right.b);
}

/** Compares every pair of one block and keeps the pairs inside the possible range. */
function compareBlock(
  block: ReadonlyArray<Candidate>,
  pairs: Array<PossiblePair>,
) {
  for (let i = 0, len = block.length; i < len; i++) {
    const left = block[i];
    if (left == null) continue;
    for (let j = i + 1; j < len; j++) {
      const right = block[j];
      if (right == null || left.key === right.key) continue;
      const score = preparedSimilarity(left.name, right.name);
      if (score < POSSIBLE_LIMIT || score >= MATCH_LIMIT) continue;
      // The smaller key goes first, so one pair has one form whatever the order of the block.
      if (left.key < right.key)
        pairs.push({ a: left.key, b: right.key, score });
      else pairs.push({ a: right.key, b: left.key, score });
    }
  }
}

/**
 * Finds the contractors whose names may mean the same company: a score from 0.85 to below 1.
 * It merges nothing. Only names whose comparison keys start with the same word are compared, because comparing
 * every pair of 127,000 names would take hours.
 */
export function findPossibleMatches(
  groups: ReadonlyArray<{ key: string; name: string }>,
): Array<PossiblePair> {
  const blocks = new Map<string, Array<Candidate>>();
  for (let i = 0, len = groups.length; i < len; i++) {
    const group = groups[i];
    if (group == null) continue;
    const name = prepareName(group.name);
    const words = name.comparison.split(" ");
    const first = words[0] ?? "";
    if (first === "") continue;
    let block = blocks.get(first);
    if (block == null) {
      block = [];
      blocks.set(first, block);
    }
    block.push({ key: group.key, name, words });
  }

  const pairs: Array<PossiblePair> = [];
  for (const block of blocks.values()) {
    if (block.length <= MAX_BLOCK) {
      compareBlock(block, pairs);
      continue;
    }
    // A very common first word, such as a place name, gives a block too large to compare pair by pair.
    const smaller = new Map<string, Array<Candidate>>();
    for (let i = 0, len = block.length; i < len; i++) {
      const candidate = block[i];
      if (candidate == null) continue;
      const second = candidate.words[1] ?? "";
      let sub = smaller.get(second);
      if (sub == null) {
        sub = [];
        smaller.set(second, sub);
      }
      sub.push(candidate);
    }
    for (const sub of smaller.values()) compareBlock(sub, pairs);
  }
  pairs.sort(comparePairs);
  return pairs;
}
