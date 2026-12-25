import { describe, expect, it } from "vitest";
import { layOutMap, type MapShape } from "../budgetMap";
import { type BudgetPart } from "../overview";
import { type Box } from "../treemap";

const BILLION = 1_000_000_000;

/** Room for the rounding of a floating point sum. */
const ROUNDING = 1e-6;

/** Parts in the order of the budgets, which are in billions of pesos. */
function partsOf(budgets: ReadonlyArray<number | null>): Array<BudgetPart> {
  return budgets.map((budget, i) => ({
    id: `p-${i}`,
    name: `Department of Example ${i} Affairs`,
    href: `#/department/${i}/2024`,
    budget: budget == null ? null : budget * BILLION,
    spent: null,
    unpaid: null,
    isFund: false,
  }));
}

/** `count` budgets of 1 billion each. */
function equalBudgets(count: number): Array<number> {
  return Array.from({ length: count }, () => 1);
}

function layoutOf(
  budgets: ReadonlyArray<number | null>,
  shape: MapShape = "wide",
) {
  const layout = layOutMap(partsOf(budgets), shape);
  if (layout == null) throw new Error("there is no map");
  return layout;
}

function areaOf(box: Box): number {
  return box.width * box.height;
}

/** The area that two boxes share. */
function overlapOf(first: Box, second: Box): number {
  const width =
    Math.min(first.left + first.width, second.left + second.width) -
    Math.max(first.left, second.left);
  const height =
    Math.min(first.top + first.height, second.top + second.height) -
    Math.max(first.top, second.top);
  return Math.max(0, width) * Math.max(0, height);
}

const SHAPES = [
  "wide",
  "medium",
  "tall",
] as const satisfies ReadonlyArray<MapShape>;

/** The shapes with the box of the rest at the right edge. They give a box to the same parts. */
const SIDE_SHAPES = [
  "wide",
  "medium",
] as const satisfies ReadonlyArray<MapShape>;

/** Budgets with a map, and the width that the box of the rest then has, or `null` for none. */
const LAYOUTS: Array<{
  label: string;
  budgets: Array<number>;
  restWidth: number | null;
}> = [
  { label: "no rest", budgets: [50, 30, 20], restWidth: null },
  {
    // The rest holds 46 of 886, which is less than 7%.
    label: "a rest below the smallest width",
    budgets: [300, 120, 90, 80, 70, 60, 50, 40, 30, 20, 10, 9, 4, 3],
    restWidth: 7,
  },
  { label: "a very small rest", budgets: [500, 400, 1], restWidth: 7 },
  {
    label: "a rest of a tenth",
    budgets: [50, 40, 2, 2, 2, 2, 2],
    restWidth: 10,
  },
  {
    // 28 of the 40 equal parts have no box.
    label: "a rest larger than the boxes",
    budgets: equalBudgets(40),
    restWidth: 70,
  },
];

/** Budgets with a tall map, and the height that the box of the rest then has, or `null` for none. */
const TALL_LAYOUTS: Array<{
  label: string;
  budgets: Array<number>;
  restHeight: number | null;
}> = [
  { label: "no rest", budgets: [50, 30, 20], restHeight: null },
  { label: "a very small rest", budgets: [500, 400, 1], restHeight: 10 },
  {
    label: "a rest of exactly a tenth",
    budgets: [50, 40, 2, 2, 2, 2, 2],
    restHeight: 10,
  },
  {
    label: "a rest of 14%",
    budgets: [50, 36, 2, 2, 2, 2, 2, 2, 2],
    restHeight: 14,
  },
  {
    // 13 of the 25 equal parts have no box.
    label: "a rest larger than the boxes",
    budgets: equalBudgets(25),
    restHeight: 52,
  },
];

/** Every layout above with the shape that it is for. */
const SHAPED_LAYOUTS: Array<{
  shape: MapShape;
  label: string;
  budgets: Array<number>;
}> = [
  ...SIDE_SHAPES.flatMap((shape) =>
    LAYOUTS.map(({ label, budgets }) => ({ shape, label, budgets })),
  ),
  ...TALL_LAYOUTS.map(({ label, budgets }) => ({
    shape: "tall" as const,
    label,
    budgets,
  })),
];

describe("layOutMap", () => {
  describe.each(SIDE_SHAPES)("on a %s map", (shape) => {
    it.each([
      {
        label: "a part of exactly 2.5%",
        budgets: [39, 1],
        boxes: 2,
        rest: null,
      },
      {
        label: "a part just below 2.5%",
        budgets: [80, 39, 3],
        boxes: 2,
        rest: { count: 1, total: 3 * BILLION },
      },
      {
        label: "twelve equal parts",
        budgets: equalBudgets(12),
        boxes: 12,
        rest: null,
      },
      {
        label: "thirteen equal parts",
        budgets: equalBudgets(13),
        boxes: 12,
        rest: { count: 1, total: 1 * BILLION },
      },
      {
        label: "forty equal parts of 2.5% each",
        budgets: equalBudgets(40),
        boxes: 12,
        rest: { count: 28, total: 28 * BILLION },
      },
      {
        label: "parts with a budget of 0 or unknown and no other small part",
        budgets: [60, 40, 0, null],
        boxes: 2,
        rest: null,
      },
      {
        label: "parts with a budget of 0 or unknown beside a small part",
        budgets: [60, 39, 1, 0, null],
        boxes: 2,
        rest: { count: 1, total: 1 * BILLION },
      },
    ])(
      "gives the largest parts a box, in order, with $label",
      ({ budgets, boxes, rest }) => {
        const layout = layoutOf(budgets, shape);

        expect(layout.boxes.map(({ part }) => part.id)).toEqual(
          Array.from({ length: boxes }, (_, i) => `p-${i}`),
        );
        if (rest == null) expect(layout.rest).toBeNull();
        else expect(layout.rest).toMatchObject(rest);
      },
    );
  });

  describe("on a tall map", () => {
    it.each([
      { label: "a part of exactly 4%", budgets: [96, 4], boxes: 2, rest: null },
      {
        label: "a part just below 4%",
        budgets: [60, 37, 3],
        boxes: 2,
        rest: { count: 1, total: 3 * BILLION },
      },
      {
        label: "twelve equal parts",
        budgets: equalBudgets(12),
        boxes: 12,
        rest: null,
      },
      {
        label: "thirteen equal parts",
        budgets: equalBudgets(13),
        boxes: 12,
        rest: { count: 1, total: 1 * BILLION },
      },
      {
        label: "twenty-five equal parts of 4% each",
        budgets: equalBudgets(25),
        boxes: 12,
        rest: { count: 13, total: 13 * BILLION },
      },
      {
        label: "parts with a budget of 0 or unknown beside a small part",
        budgets: [60, 39, 1, 0, null],
        boxes: 2,
        rest: { count: 1, total: 1 * BILLION },
      },
    ])(
      "gives the largest parts a box, in order, with $label",
      ({ budgets, boxes, rest }) => {
        const layout = layoutOf(budgets, "tall");

        expect(layout.boxes.map(({ part }) => part.id)).toEqual(
          Array.from({ length: boxes }, (_, i) => `p-${i}`),
        );
        if (rest == null) expect(layout.rest).toBeNull();
        else expect(layout.rest).toMatchObject(rest);
      },
    );

    it.each([
      { label: "a second part of 3%", budgets: [97, 3] },
      { label: "26 equal parts, each below 4%", budgets: equalBudgets(26) },
    ])("gives no map for $label", ({ budgets }) => {
      expect(layOutMap(partsOf(budgets), "tall")).toBeNull();
    });
  });

  // The boxes of equal parts show which width-to-height ratio the layout used.
  it.each([
    { shape: "wide" as const, count: 4, width: 25, height: 100 },
    { shape: "medium" as const, count: 4, width: 50, height: 50 },
    { shape: "medium" as const, count: 3, width: 100 / 3, height: 100 },
  ])(
    "gives $count equal parts boxes of the same size on a $shape map",
    ({ shape, count, width, height }) => {
      const { boxes } = layoutOf(equalBudgets(count), shape);

      expect(boxes).toHaveLength(count);
      for (const { box } of boxes) {
        expect(box.width).toBeCloseTo(width, 6);
        expect(box.height).toBeCloseTo(height, 6);
      }
    },
  );

  it("lays out a wide map when the caller names no shape", () => {
    const parts = partsOf(equalBudgets(4));

    expect(layOutMap(parts)).toEqual(layOutMap(parts, "wide"));
  });

  it.each([
    { label: "no part", budgets: [] },
    { label: "no part with a budget above 0", budgets: [0, null] },
    { label: "one part", budgets: [10] },
    { label: "one part with a budget above 0", budgets: [10, 0, null] },
    { label: "a second part below 2.5%", budgets: [40, 1] },
    { label: "one large part and many small ones", budgets: [1000, 1, 1, 1] },
    { label: "41 equal parts, each below 2.5%", budgets: equalBudgets(41) },
  ])("gives no map in any shape for $label", ({ budgets }) => {
    for (const shape of SHAPES) {
      expect(layOutMap(partsOf(budgets), shape)).toBeNull();
    }
  });

  it.each(SHAPED_LAYOUTS)(
    "fills the $shape map with boxes that stay apart, with $label",
    ({ budgets, shape }) => {
      const layout = layoutOf(budgets, shape);
      const all = layout.boxes.map(({ box }) => box);
      if (layout.rest != null) all.push(layout.rest.box);

      let area = 0;
      all.forEach((box, index) => {
        area += areaOf(box);
        expect(box.left).toBeGreaterThanOrEqual(-ROUNDING);
        expect(box.top).toBeGreaterThanOrEqual(-ROUNDING);
        expect(box.width).toBeGreaterThan(0);
        expect(box.height).toBeGreaterThan(0);
        expect(box.left + box.width).toBeLessThanOrEqual(100 + ROUNDING);
        expect(box.top + box.height).toBeLessThanOrEqual(100 + ROUNDING);
        for (const other of all.slice(index + 1)) {
          expect(overlapOf(box, other)).toBeLessThanOrEqual(ROUNDING);
        }
      });
      expect(Math.abs(area - 10000)).toBeLessThanOrEqual(0.01);
    },
  );

  describe.each(SIDE_SHAPES)("on a %s map", (shape) => {
    it.each(LAYOUTS)(
      "puts the rest at the right edge at full height, with $label",
      ({ budgets, restWidth }) => {
        const { rest } = layoutOf(budgets, shape);

        if (restWidth == null) {
          expect(rest).toBeNull();
          return;
        }
        if (rest == null) throw new Error("there is no box for the rest");
        const { box } = rest;
        expect(box.width).toBeCloseTo(restWidth, 6);
        expect(box.left + box.width).toBeCloseTo(100, 6);
        expect(box.top).toBeCloseTo(0, 6);
        expect(box.height).toBeCloseTo(100, 6);
      },
    );
  });

  it.each(TALL_LAYOUTS)(
    "puts the rest at the bottom edge over the full width of a tall map, with $label",
    ({ budgets, restHeight }) => {
      const { rest } = layoutOf(budgets, "tall");

      if (restHeight == null) {
        expect(rest).toBeNull();
        return;
      }
      if (rest == null) throw new Error("there is no box for the rest");
      const { box } = rest;
      expect(box.left).toBeCloseTo(0, 6);
      expect(box.width).toBeCloseTo(100, 6);
      expect(box.top + box.height).toBeCloseTo(100, 6);
      expect(box.height).toBeCloseTo(restHeight, 6);
    },
  );

  it.each(SHAPED_LAYOUTS)(
    "keeps the areas of the boxes in the ratio of their budgets on a $shape map, with $label",
    ({ budgets, shape }) => {
      const { boxes } = layoutOf(budgets, shape);
      const first = boxes[0];
      if (first == null) throw new Error("the map has no box");
      for (const { part, box } of boxes) {
        expect(areaOf(box) / areaOf(first.box)).toBeCloseTo(
          (part.budget ?? 0) / (first.part.budget ?? 0),
          6,
        );
      }
    },
  );
});
