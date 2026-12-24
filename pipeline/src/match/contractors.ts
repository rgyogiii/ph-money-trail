import { comparisonKey, contractorGroupKey, nameSimilarity } from "./normalize";

/** The score that merges two spellings into one contractor. Only an equal group key reaches it. */
export const MATCH_LIMIT = 1;

/** The lowest score that the build lists as a possible match. A possible match is shown and never merged. */
export const POSSIBLE_LIMIT = 0.85;

/** A block of names with one first word that is larger than this is split by its first two words. */
const MAX_BLOCK = 400;

/** One spelling of a contractor's name, with the count of awards under it. */
export interface Spelling {
  /** The name as PhilGEPS prints it. */
  name: string;
  /** The count of awards under the spelling. */
  count: number;
}

/** The spellings that the build treats as one contractor. */
export interface ContractorGroup {
  /** The group key that the spellings share. */
  key: string;
  /** The spelling with the highest count. */
  name: string;
  /** Every spelling, most frequent first. */
  spellings: Array<Spelling>;
  /** The sum of the counts. */
  count: number;
}

/** Two contractors whose names may mean the same company. */
export interface PossiblePair {
  /** The group key that sorts first. */
  a: string;
  /** The group key that sorts second. */
  b: string;
  /** How alike the two names are. */
  score: number;
}

function bySpelling(left: Spelling, right: Spelling): number {
  if (left.count !== right.count) return right.count - left.count;
  if (left.name < right.name) return -1;
  return left.name > right.name ? 1 : 0;
}

/**
 * Groups the spellings of each contractor by their group key. A spelling with an empty key is left out.
 * @example
 * groupContractors([{ name: "Luntian Builders Corp.", count: 2 }, { name: "LUNTIAN BUILDERS CORPORATION", count: 5 }])
 * // → [{ key: "LUNTIAN BUILDERS CORP", name: "LUNTIAN BUILDERS CORPORATION", count: 7, spellings: [...] }]
 */
export function groupContractors(
  names: ReadonlyArray<Spelling>,
): Array<ContractorGroup> {
  const byKey = new Map<string, Map<string, number>>();
  for (let i = 0, len = names.length; i < len; i++) {
    const spelling = names[i];
    if (spelling == null) continue;
    const key = contractorGroupKey(spelling.name);
    if (key === "") continue;
    let counts = byKey.get(key);
    if (counts == null) {
      counts = new Map();
      byKey.set(key, counts);
    }
    counts.set(
      spelling.name,
      (counts.get(spelling.name) ?? 0) + spelling.count,
    );
  }

  const groups: Array<ContractorGroup> = [];
  for (const [key, counts] of byKey) {
    const spellings: Array<Spelling> = [];
    let count = 0;
    for (const [name, spellingCount] of counts) {
      spellings.push({ name, count: spellingCount });
      count += spellingCount;
    }
    spellings.sort(bySpelling);
    groups.push({ key, name: spellings[0]?.name ?? key, spellings, count });
  }
  groups.sort((left, right) => {
    if (left.key < right.key) return -1;
    return left.key > right.key ? 1 : 0;
  });
  return groups;
}

interface Candidate {
  key: string;
  name: string;
  words: Array<string>;
}

function comparePairs(left: PossiblePair, right: PossiblePair): number {
  if (left.score !== right.score) return right.score - left.score;
  if (left.a !== right.a) return left.a < right.a ? -1 : 1;
  if (left.b === right.b) return 0;
  return left.b < right.b ? -1 : 1;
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
      const score = nameSimilarity(left.name, right.name);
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
    const words = comparisonKey(group.name).split(" ");
    const first = words[0] ?? "";
    if (first === "") continue;
    let block = blocks.get(first);
    if (block == null) {
      block = [];
      blocks.set(first, block);
    }
    block.push({ key: group.key, name: group.name, words });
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
