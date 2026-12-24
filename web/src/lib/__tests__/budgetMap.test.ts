import { describe, expect, it } from "vitest";
import { layOutMap } from "../budgetMap";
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
    isFund: false,
  }));
}

/** `count` budgets of 1 billion each. */
function equalBudgets(count: number): Array<number> {
  return Array.from({ length: count }, () => 1);
}

function layoutOf(budgets: ReadonlyArray<number | null>) {
  const layout = layOutMap(partsOf(budgets));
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

describe("layOutMap", () => {
  it.each([
    { label: "a part of exactly 2.5%", budgets: [39, 1], boxes: 2, rest: null },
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
      const layout = layoutOf(budgets);

      expect(layout.boxes.map(({ part }) => part.id)).toEqual(
        Array.from({ length: boxes }, (_, i) => `p-${i}`),
      );
      if (rest == null) expect(layout.rest).toBeNull();
      else expect(layout.rest).toMatchObject(rest);
    },
  );

  it.each([
    { label: "no part", budgets: [] },
    { label: "no part with a budget above 0", budgets: [0, null] },
    { label: "one part", budgets: [10] },
    { label: "one part with a budget above 0", budgets: [10, 0, null] },
    { label: "a second part below 2.5%", budgets: [40, 1] },
    { label: "one large part and many small ones", budgets: [1000, 1, 1, 1] },
    { label: "41 equal parts, each below 2.5%", budgets: equalBudgets(41) },
  ])("gives no map for $label", ({ budgets }) => {
    expect(layOutMap(partsOf(budgets))).toBeNull();
  });

  it.each(LAYOUTS)(
    "fills the map with boxes that stay apart, with $label",
    ({ budgets }) => {
      const layout = layoutOf(budgets);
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

  it.each(LAYOUTS)(
    "puts the rest at the right edge at full height, with $label",
    ({ budgets, restWidth }) => {
      const { rest } = layoutOf(budgets);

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

  it.each(LAYOUTS)(
    "keeps the areas of the boxes in the ratio of their budgets, with $label",
    ({ budgets }) => {
      const { boxes } = layoutOf(budgets);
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
