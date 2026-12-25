/**
 * The keys that compare names. PhilGEPS has no official id for an office or a contractor, so a name is the only link.
 * Each key removes one more kind of difference: case and spacing, then punctuation, then legal forms, then abbreviations.
 */

/** The legal forms that a contractor's name spells in two ways. */
const LEGAL_FORMS: Readonly<Record<string, string>> = {
  INCORPORATED: "INC",
  CORPORATION: "CORP",
  COMPANY: "CO",
  LIMITED: "LTD",
};

/** The abbreviations that a contractor's name often uses, each with its full word. */
const ABBREVIATIONS: Readonly<Record<string, string>> = {
  CONST: "CONSTRUCTION",
  CONSTN: "CONSTRUCTION",
  ENT: "ENTERPRISES",
  ENTERPRISE: "ENTERPRISES",
  GEN: "GENERAL",
  MDSE: "MERCHANDISE",
  TRDG: "TRADING",
  DEVT: "DEVELOPMENT",
  DEV: "DEVELOPMENT",
  SVCS: "SERVICES",
  SERVICE: "SERVICES",
  BLDRS: "BUILDERS",
  BUILDER: "BUILDERS",
  PHILS: "PHILIPPINES",
  PHIL: "PHILIPPINES",
  SUPPLIES: "SUPPLY",
  INTL: "INTERNATIONAL",
  MFG: "MANUFACTURING",
  MKTG: "MARKETING",
};

/** The words that say nothing about which contractor a name means. */
const DROPPED_WORDS: ReadonlySet<string> = new Set([
  "INC",
  "CORP",
  "CO",
  "LTD",
  "AND",
  "THE",
  "OF",
]);

/** The highest score of two names whose comparison keys differ. */
const DICE_CAP = 0.94;

/** The score of two names that differ only by abbreviations, legal forms and filler words. */
const SAME_COMPARISON_KEY = 0.95;

/**
 * A name in upper case with single spaces. It groups the rows of one office.
 * @example
 * nameKey("  Luntian   Builders ") // → "LUNTIAN BUILDERS"
 */
export function nameKey(name: string): string {
  return name.normalize("NFKC").toUpperCase().replace(/\s+/g, " ").trim();
}

/**
 * A name without punctuation, with `&` written as AND. It compares the names of offices.
 * @example
 * looseKey("Department of Education - Division of Albay") // → "DEPARTMENT OF EDUCATION DIVISION OF ALBAY"
 */
export function looseKey(name: string): string {
  return nameKey(name)
    .replace(/&/g, " AND ")
    .replace(/[.,'"`’]/g, "")
    .replace(/[^A-Z0-9Ñ ]/g, " ")
    .replace(/ +/g, " ")
    .trim();
}

/**
 * The key that groups the spellings of one contractor: the loose key with each legal form in its short spelling.
 * Two spellings with the same key are one contractor. No weaker likeness merges two names.
 * @example
 * contractorGroupKey("M.H.T. Trading & Supply, Inc.") // → "MHT TRADING AND SUPPLY INC"
 */
export function contractorGroupKey(name: string): string {
  const loose = looseKey(name);
  if (loose === "") return "";
  const words = loose.split(" ");
  for (let i = 0, len = words.length; i < len; i++) {
    const word = words[i] ?? "";
    words[i] = LEGAL_FORMS[word] ?? word;
  }
  return words.join(" ");
}

/**
 * The key that finds names which may be the same contractor: abbreviations are written out, legal forms and filler
 * words are dropped, and single letters next to each other become one word.
 * @example
 * comparisonKey("M H T Const. & Supply") // → "MHT CONSTRUCTION SUPPLY"
 */
export function comparisonKey(name: string): string {
  const groupKey = contractorGroupKey(name);
  if (groupKey === "") return "";
  const words = groupKey.split(" ");
  const kept: Array<string> = [];
  let previousWasLetter = false;
  for (let i = 0, len = words.length; i < len; i++) {
    const raw = words[i] ?? "";
    const word = ABBREVIATIONS[raw] ?? raw;
    if (DROPPED_WORDS.has(word)) continue;
    const isLetter = word.length === 1;
    // "M H T" is one name written with spaces, so the letters join into "MHT".
    if (isLetter && previousWasLetter) kept[kept.length - 1] += word;
    else kept.push(word);
    previousWasLetter = isLetter;
  }
  return kept.join(" ");
}

/** Counts the two-character pieces of a text. */
function bigrams(text: string): Map<string, number> {
  const counts = new Map<string, number>();
  for (let i = 0, len = text.length - 1; i < len; i++) {
    const pair = text.slice(i, i + 2);
    counts.set(pair, (counts.get(pair) ?? 0) + 1);
  }
  return counts;
}

/** A contractor name with the keys and pieces that a comparison needs, so a name in many pairs is read once. */
export interface PreparedName {
  /** The group key of the name. */
  group: string;
  /** The comparison key of the name. */
  comparison: string;
  /** The two-character pieces of the comparison key without spaces, with their counts. */
  pieces: ReadonlyMap<string, number>;
  /** The count of all pieces. */
  pieceCount: number;
}

/** Prepares a name for `preparedSimilarity`. */
export function prepareName(name: string): PreparedName {
  const comparison = comparisonKey(name);
  const text = comparison.replace(/ /g, "");
  return {
    group: contractorGroupKey(name),
    comparison,
    pieces: bigrams(text),
    pieceCount: Math.max(0, text.length - 1),
  };
}

/** The Dice coefficient of the pieces of two names: twice the shared count over the sum of both counts. */
function dice(left: PreparedName, right: PreparedName): number {
  if (left.pieceCount === 0 || right.pieceCount === 0) return 0;
  let shared = 0;
  for (const [pair, count] of left.pieces) {
    shared += Math.min(count, right.pieces.get(pair) ?? 0);
  }
  return (2 * shared) / (left.pieceCount + right.pieceCount);
}

/** How alike two prepared names are, by the rules of `nameSimilarity`. */
export function preparedSimilarity(
  left: PreparedName,
  right: PreparedName,
): number {
  if (left.group === "" || right.group === "") return 0;
  if (left.group === right.group) return 1;
  if (left.comparison !== "" && left.comparison === right.comparison) {
    return SAME_COMPARISON_KEY;
  }
  return Math.min(DICE_CAP, dice(left, right));
}

/**
 * How alike two contractor names are, from 0 to 1. Equal group keys give 1, and only that score merges two names.
 * Equal comparison keys give 0.95. Any other pair gets the Dice coefficient of its bigrams, at most 0.94.
 * @example
 * nameSimilarity("NIGHT", "NACHT") // → 0.25
 */
export function nameSimilarity(a: string, b: string): number {
  return preparedSimilarity(prepareName(a), prepareName(b));
}
