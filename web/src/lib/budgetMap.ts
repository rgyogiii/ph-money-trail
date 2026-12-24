/** The layout of the budget map: which parts get a box, and where each box stands. */
import { type BudgetPart, totalBudget } from "./overview";
import { type Box, treemap } from "./treemap";

/** The form of a budget map: for a desktop, for a tablet, and for a phone. */
export type MapShape = "wide" | "medium" | "tall";

/** The most parts that get a box. */
const BOX_LIMIT = 12;

/**
 * What differs between the shapes. `ratio` is the width of the map divided by its height. A part with less than
 * `minShare` of the budget gets no box, because its name would not fit. The box for the rest stands at the edge
 * `rest` and takes at least `minRest` of the map, because it leads to the list and its words must fit.
 */
const SHAPES = {
  wide: { ratio: 2.7, minShare: 0.025, rest: "right", minRest: 0.07 },
  medium: { ratio: 1.6, minShare: 0.025, rest: "right", minRest: 0.07 },
  tall: { ratio: 0.6, minShare: 0.04, rest: "bottom", minRest: 0.1 },
} as const satisfies Record<
  MapShape,
  {
    ratio: number;
    minShare: number;
    rest: "right" | "bottom";
    minRest: number;
  }
>;

/** The boxes of a budget map. */
export interface BudgetMapLayout {
  /** The parts with a box of their own, largest first. */
  boxes: ReadonlyArray<{ part: BudgetPart; box: Box }>;
  /** The one box for all smaller parts with a budget, or `null` when there are none. */
  rest: { count: number; total: number; box: Box } | null;
}

/**
 * Places the parts of a budget on a map, with the box for the smaller parts at the right or the bottom edge.
 * Returns `null` if fewer than two parts are large enough for a box, because one box compares nothing.
 */
export function layOutMap(
  /** The parts, largest budget first. */
  parts: ReadonlyArray<BudgetPart>,
  shape: MapShape = "wide",
): BudgetMapLayout | null {
  const { ratio, minShare, rest: edge, minRest } = SHAPES[shape];
  const priced = parts.filter((part) => (part.budget ?? 0) > 0);
  const total = totalBudget(priced) ?? 0;
  const large = priced
    .slice(0, BOX_LIMIT)
    .filter((part) => (part.budget ?? 0) / total >= minShare);
  if (large.length < 2) return null;

  const small = priced.slice(large.length);
  const smallTotal = totalBudget(small) ?? 0;
  let restShare = 0;
  if (small.length > 0) restShare = Math.max(smallTotal / total, minRest);
  // The large parts share the map with the box for the rest, so they fill only this much of its width and height.
  const width = edge === "right" ? 1 - restShare : 1;
  const height = edge === "bottom" ? 1 - restShare : 1;
  const placed = treemap(
    large.map((part) => part.budget ?? 0),
    (ratio * width) / height,
  );
  const boxes: Array<{ part: BudgetPart; box: Box }> = [];
  for (const [index, part] of large.entries()) {
    const box = placed[index];
    if (box == null) continue;
    boxes.push({
      part,
      box: {
        left: box.left * width,
        top: box.top * height,
        width: box.width * width,
        height: box.height * height,
      },
    });
  }
  if (small.length === 0) return { boxes, rest: null };
  const start = (1 - restShare) * 100;
  const size = restShare * 100;
  let box: Box = { left: start, top: 0, width: size, height: 100 };
  if (edge === "bottom")
    box = { left: 0, top: start, width: 100, height: size };
  return { boxes, rest: { count: small.length, total: smallTotal, box } };
}
