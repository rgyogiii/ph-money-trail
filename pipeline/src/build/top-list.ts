/** A list that keeps only its first items in a given order. */
export interface TopList<T> {
  /** Adds one item. */
  add(item: T): void;
  /** The kept items, in order. */
  items(): Array<T>;
  /** The count of all items added, also those dropped. */
  total(): number;
}

/**
 * Makes a list that keeps the first `limit` items in the order of `compare`.
 * It sorts and cuts when it holds twice the limit, so it never holds every item that was added.
 */
export function createTopList<T>(
  limit: number,
  compare: (left: T, right: T) => number,
): TopList<T> {
  let kept: Array<T> = [];
  let count = 0;

  function trim() {
    kept.sort(compare);
    if (kept.length > limit) kept = kept.slice(0, limit);
  }

  return {
    add(item) {
      count += 1;
      kept.push(item);
      if (kept.length >= limit * 2 + 1) trim();
    },
    items() {
      trim();
      return [...kept];
    },
    total() {
      return count;
    },
  };
}
