/** The orders that a visitor can pick for the departments and funds of a budget. */
import { nullLast } from "./amountRows";
import { type BudgetPart } from "./overview";

/** The orders to offer. The first one is the order that `groupParts` gives, and the default. */
export const PART_ORDERS = [
  { id: "budget", title: "Largest budget" },
  { id: "name", title: "Name" },
  { id: "paid", title: "Smallest share paid out" },
] as const;

/** The id of one order. */
export type PartOrder = (typeof PART_ORDERS)[number]["id"];

/** Orders parts in a new array. Parts that are equal in the picked order keep their order, and unknown shares are last. */
export function sortParts(
  /** The parts, largest budget first. */
  parts: ReadonlyArray<BudgetPart>,
  order: PartOrder,
): Array<BudgetPart> {
  const sorted = [...parts];
  if (order === "name") {
    sorted.sort((left, right) => left.name.localeCompare(right.name));
  }
  if (order === "paid") {
    sorted.sort((left, right) =>
      nullLast(left.spent, right.spent, (a, b) => a - b),
    );
  }
  return sorted;
}
