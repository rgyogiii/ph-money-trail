/** How the shares of many offices spread out. The build and the pages use the same groups, so their charts agree. */

/** The count of groups. Each one is ten percent wide. */
export const SHARE_GROUPS = 10;

/** How many offices have a share in each group, and the typical share. */
export interface ShareSpread {
  /** The median share, from 0 to 1. */
  typical: number;
  /** The count of shares. */
  count: number;
  /** The count of shares in each group, from 0% up. The last group also holds 100% and more. */
  groups: Array<number>;
}

/** Gives the index of the group that holds a share: `0.53` → `5`. */
export function groupOfShare(share: number): number {
  const index = Math.floor(share * SHARE_GROUPS);
  return Math.min(Math.max(index, 0), SHARE_GROUPS - 1);
}

/** Finds the median of numbers in ascending order. */
function medianOf(sorted: ReadonlyArray<number>): number {
  const middle = Math.floor(sorted.length / 2);
  const upper = sorted[middle] ?? 0;
  if (sorted.length % 2 === 1) return upper;
  return ((sorted[middle - 1] ?? 0) + upper) / 2;
}

/** Counts the shares in each group and finds the typical one. An empty list has no spread, so it gives `null`. */
export function spreadOf(shares: ReadonlyArray<number>): ShareSpread | null {
  if (shares.length === 0) return null;
  const sorted = [...shares].sort((left, right) => left - right);
  const groups = new Array<number>(SHARE_GROUPS).fill(0);
  for (const share of sorted) {
    const index = groupOfShare(share);
    groups[index] = (groups[index] ?? 0) + 1;
  }
  return { typical: medianOf(sorted), count: sorted.length, groups };
}
