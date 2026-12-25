import { compareText } from "../model/order";

/** The most records one flag lists. `recordCount` still states the count of all of them. */
export const RECORD_LIMIT = 50;

/**
 * Picks the ids of the largest items, at most 50, largest first.
 * A flag lists only these, so an office with thousands of awards keeps a small page.
 */
export function largestRecords<T>(
  items: ReadonlyArray<T>,
  sizeOf: (item: T) => number,
  idOf: (item: T) => string,
): Array<string> {
  const sorted = [...items].sort((left, right) => {
    const difference = sizeOf(right) - sizeOf(left);
    if (difference !== 0) return difference;
    return compareText(idOf(left), idOf(right));
  });
  const ids: Array<string> = [];
  for (let i = 0, len = Math.min(sorted.length, RECORD_LIMIT); i < len; i++) {
    const item = sorted[i];
    if (item != null) ids.push(idOf(item));
  }
  return ids;
}

const DAY_MS = 86_400_000;

/** Counts the days from one `YYYY-MM-DD` date to another. */
export function daysBetween(from: string, to: string): number {
  const start = Date.parse(`${from}T00:00:00Z`);
  const end = Date.parse(`${to}T00:00:00Z`);
  return Math.round((end - start) / DAY_MS);
}
