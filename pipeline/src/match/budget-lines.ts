import { type ProjectBudgetLine } from "../model/records";

/** One line of the budget file: one title of one line id in one year. */
export interface BudgetLineRow {
  year: number;
  title: string;
  /** The id of the line: its programme code and its operating unit. */
  line: string;
  /** The amount in pesos. */
  amount: number;
}

/** The budget lines of one year that share a title key. */
interface TitleGroup {
  /** The title of the first row. */
  title: string;
  amount: number;
  lines: Set<string>;
}

/** The budget lines by year and then by title key. Make it with `indexBudgetLines`. */
export type BudgetLineIndex = ReadonlyMap<
  number,
  ReadonlyMap<string, TitleGroup>
>;

/** A shorter key is a generic title such as "Road Works", which many projects end with. */
const SHORTEST_KEY = 20;

/** The score of a budget line whose title is only the end of the project's title. */
const END_OF_TITLE = 0.9;

/**
 * A title in upper case with only letters, digits and single spaces. It compares a project with a budget line.
 * @example
 * titleKey("Lamo Br. (B01256LZ) along Dm Jct-Malasin Rd") // → "LAMO BR B01256LZ ALONG DM JCT MALASIN RD"
 */
export function titleKey(text: string): string {
  return text
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, " ")
    .trim();
}

/** Groups the budget lines by year and title key, with the sum and the distinct lines of each group. */
export function indexBudgetLines(
  rows: ReadonlyArray<BudgetLineRow>,
): BudgetLineIndex {
  const index = new Map<number, Map<string, TitleGroup>>();
  for (let i = 0, len = rows.length; i < len; i++) {
    const row = rows[i];
    if (row == null) continue;
    let year = index.get(row.year);
    if (year == null) {
      year = new Map<string, TitleGroup>();
      index.set(row.year, year);
    }
    const key = titleKey(row.title);
    const group = year.get(key);
    if (group == null) {
      year.set(key, {
        title: row.title,
        amount: row.amount,
        lines: new Set([row.line]),
      });
    } else {
      group.amount += row.amount;
      group.lines.add(row.line);
    }
  }
  return index;
}

/**
 * Finds the budget line of a project's year whose title is the project's title, or the end of it after a " - ".
 * The longest matching part decides. It gives no link when two lines of the year share that title, because the
 * build never picks one of several.
 * @example
 * linkBudgetLine("OO1: BRIDGE PROGRAM - Sample Bridge along Sample Road", 2025, index)
 * // → { title: "Sample Bridge along Sample Road", year: 2025, amount: 5000000, link: { method: "The end of …", score: 0.9 } }
 */
export function linkBudgetLine(
  description: string,
  year: number | null,
  index: BudgetLineIndex,
): ProjectBudgetLine | null {
  if (year == null) return null;
  const groups = index.get(year);
  if (groups == null) return null;
  const parts = description.split(" - ");
  for (let i = 0, len = parts.length; i < len; i++) {
    const key = titleKey(parts.slice(i).join(" - "));
    if (key.length < SHORTEST_KEY) continue;
    const group = groups.get(key);
    if (group == null) continue;
    // The longest part decides, even when a shorter part has a single line.
    if (group.lines.size > 1) return null;
    let link = { method: `Same title as a budget line of ${year}`, score: 1 };
    if (i > 0) {
      link = {
        method: `The end of the project's title is the title of a budget line of ${year}`,
        score: END_OF_TITLE,
      };
    }
    return { title: group.title, year, amount: group.amount, link };
  }
  return null;
}
