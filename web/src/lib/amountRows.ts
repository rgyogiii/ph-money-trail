/** The rows of a list page and the orders that a visitor can pick for them. */

/** One record of a list, with the amount that its bar shows. */
export interface AmountRow {
  id: string;
  name: string;
  href: string;
  /** A second line under the name, or `null`. */
  note: string | null;
  /** The amount in pesos, or `null` when it is unknown. */
  amount: number | null;
  /** How many records the amount covers, or `null`. */
  count: number | null;
  /** The region, or `null`. */
  region: string | null;
  /** The year, or `null`. */
  year: number | null;
}

/** The orders of a list. */
export type SortKey = "amount" | "count" | "name" | "region" | "year";

type Compare = (left: AmountRow, right: AmountRow) => number;

/** Orders two values with `compare`, and puts an unknown value last in every order. */
export function nullLast<T>(
  left: T | null,
  right: T | null,
  compare: (left: T, right: T) => number,
): number {
  if (left == null) return right == null ? 0 : 1;
  if (right == null) return -1;
  return compare(left, right);
}

function largestFirst(left: number, right: number): number {
  return right - left;
}

function byName(left: AmountRow, right: AmountRow): number {
  return left.name.localeCompare(right.name) || left.id.localeCompare(right.id);
}

function byAmount(left: AmountRow, right: AmountRow): number {
  return (
    nullLast(left.amount, right.amount, largestFirst) || byName(left, right)
  );
}

const COMPARE: Readonly<Record<SortKey, Compare>> = {
  amount: byAmount,
  count: (left, right) =>
    nullLast(left.count, right.count, largestFirst) || byAmount(left, right),
  name: byName,
  region: (left, right) =>
    nullLast(left.region, right.region, (a, b) => a.localeCompare(b)) ||
    byAmount(left, right),
  year: (left, right) =>
    nullLast(left.year, right.year, largestFirst) || byAmount(left, right),
};

/**
 * Orders the rows of a list in a new array. Amounts, counts and years go from the largest down, names and regions
 * from A to Z. Rows that are equal in the picked order follow the largest amount.
 */
export function sortRows(
  rows: ReadonlyArray<AmountRow>,
  key: SortKey,
): Array<AmountRow> {
  return [...rows].sort(COMPARE[key]);
}

/** The amount of a sum of awards or projects. The build adds 0 for a missing amount, so a sum of 0 is unknown. */
export function knownSum(total: number): number | null {
  return total > 0 ? total : null;
}
