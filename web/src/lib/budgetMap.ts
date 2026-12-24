/** The layout of the budget map: which parts get a box, and where each box stands. */
import { type BudgetPart, totalBudget } from "./overview";
import { type Box, treemap } from "./treemap";

/** The most parts that get a box, and the smallest share of the budget for one. A smaller box has no room for a name. */
const BOX_LIMIT = 12;
const MIN_BOX_SHARE = 0.025;

/** The smallest width of the box for the rest, as a share of the map. It leads to the list, so its words must fit. */
const MIN_REST_WIDTH = 0.07;

/** The width of the map divided by its height, on a wide screen. On a smaller screen the boxes are taller. */
const MAP_RATIO = 2.7;

/** The boxes of a budget map. */
export interface BudgetMapLayout {
  /** The parts with a box of their own, largest first. */
  boxes: ReadonlyArray<{ part: BudgetPart; box: Box }>;
  /** The one box for all smaller parts with a budget, or `null` when there are none. */
  rest: { count: number; total: number; box: Box } | null;
}

/**
 * Places the parts of a budget on a map, with the box for the smaller parts at the right edge.
 * Returns `null` if fewer than two parts are large enough for a box, because one box compares nothing.
 */
export function layOutMap(
  /** The parts, largest budget first. */
  parts: ReadonlyArray<BudgetPart>,
): BudgetMapLayout | null {
  const priced = parts.filter((part) => (part.budget ?? 0) > 0);
  const total = totalBudget(priced) ?? 0;
  const large = priced
    .slice(0, BOX_LIMIT)
    .filter((part) => (part.budget ?? 0) / total >= MIN_BOX_SHARE);
  if (large.length < 2) return null;

  const small = priced.slice(large.length);
  const smallTotal = totalBudget(small) ?? 0;
  let restWidth = 0;
  if (small.length > 0) {
    restWidth = Math.max(smallTotal / total, MIN_REST_WIDTH);
  }
  const width = 1 - restWidth;
  const placed = treemap(
    large.map((part) => part.budget ?? 0),
    MAP_RATIO * width,
  );
  const boxes: Array<{ part: BudgetPart; box: Box }> = [];
  for (const [index, part] of large.entries()) {
    const box = placed[index];
    if (box == null) continue;
    // The map of the large parts shares its width with the box for the rest.
    const left = box.left * width;
    boxes.push({ part, box: { ...box, left, width: box.width * width } });
  }
  if (small.length === 0) return { boxes, rest: null };
  const box = {
    left: width * 100,
    top: 0,
    width: restWidth * 100,
    height: 100,
  };
  return { boxes, rest: { count: small.length, total: smallTotal, box } };
}
