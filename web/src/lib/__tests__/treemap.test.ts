import { describe, expect, it } from "vitest";
import { type Box, treemap } from "../treemap";

const SQUARENESS_VALUES = [6, 6, 4, 3, 2, 2, 1];

/** Room for the rounding of a floating point sum. */
const ROUNDING = 1e-6;

const LAYOUTS: Array<{ label: string; values: Array<number>; ratio: number }> =
  [
    { label: "one value", values: [5], ratio: 1.5 },
    { label: "two values", values: [3, 1], ratio: 1.5 },
    { label: "the sample values", values: SQUARENESS_VALUES, ratio: 1.5 },
    { label: "the sample values on a tall map", values: [6, 3, 1], ratio: 0.5 },
    { label: "equal values", values: [1, 1, 1, 1, 1], ratio: 1 },
    {
      label: "amounts in pesos with a small tail",
      values: [1.7e12, 997.9e9, 300e9, 40e9, 2e9, 5e6],
      ratio: 2,
    },
    {
      label: "thirteen values",
      values: [50, 30, 20, 12, 9, 8, 7, 6, 5, 4, 3, 2, 1],
      ratio: 1.6,
    },
  ];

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

describe("treemap", () => {
  it("gives no box for no value", () => {
    expect(treemap([], 1.5)).toEqual([]);
  });

  it("fills the map with the box of one value", () => {
    const boxes: Array<Box> = treemap([7], 1.5);
    expect(boxes).toHaveLength(1);
    expect(boxes[0]?.left).toBeCloseTo(0);
    expect(boxes[0]?.top).toBeCloseTo(0);
    expect(boxes[0]?.width).toBeCloseTo(100);
    expect(boxes[0]?.height).toBeCloseTo(100);
  });

  it.each(LAYOUTS)(
    "gives each of $label a box with its share of the area, in order",
    ({ values, ratio }) => {
      const boxes: Array<Box> = treemap(values, ratio);
      expect(boxes).toHaveLength(values.length);
      let sum = 0;
      for (const value of values) sum += value;
      let area = 0;
      boxes.forEach((box: Box, index: number) => {
        const value = values[index] ?? Number.NaN;
        // The area of the map is 100 × 100, so a hundredth of an area is a percent of the map.
        const percent = (box.width * box.height) / 100;
        expect(Math.abs(percent - (value / sum) * 100)).toBeLessThanOrEqual(
          0.01,
        );
        area += box.width * box.height;
      });
      expect(Math.abs(area - 10000)).toBeLessThanOrEqual(0.01);
    },
  );

  it.each(LAYOUTS)(
    "keeps the boxes of $label inside the map and apart",
    ({ values, ratio }) => {
      const boxes: Array<Box> = treemap(values, ratio);
      expect(boxes).toHaveLength(values.length);
      boxes.forEach((box: Box, index: number) => {
        expect(box.left).toBeGreaterThanOrEqual(-ROUNDING);
        expect(box.top).toBeGreaterThanOrEqual(-ROUNDING);
        expect(box.width).toBeGreaterThan(0);
        expect(box.height).toBeGreaterThan(0);
        expect(box.left + box.width).toBeLessThanOrEqual(100 + ROUNDING);
        expect(box.top + box.height).toBeLessThanOrEqual(100 + ROUNDING);
        for (const other of boxes.slice(index + 1)) {
          expect(overlapOf(box, other)).toBeLessThanOrEqual(ROUNDING);
        }
      });
    },
  );

  it("keeps the boxes close to square", () => {
    const boxes: Array<Box> = treemap(SQUARENESS_VALUES, 1.5);
    expect(boxes).toHaveLength(SQUARENESS_VALUES.length);
    for (const box of boxes) {
      const sides = (box.width * 1.5) / box.height;
      expect(Math.max(sides, 1 / sides)).toBeLessThanOrEqual(3);
    }
  });
});
