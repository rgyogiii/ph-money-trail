import { describe, expect, it } from "vitest";
import { createTopList } from "../top-list";

const largestFirst = (left: number, right: number) => right - left;

function listOf(limit: number, values: ReadonlyArray<number>) {
  const list = createTopList(limit, largestFirst);
  for (let i = 0, len = values.length; i < len; i++) {
    const value = values[i];
    if (value != null) list.add(value);
  }
  return list;
}

describe("createTopList", () => {
  it("returns no items and a total of zero before any item is added", () => {
    const list = createTopList(5, largestFirst);
    expect(list.items()).toEqual([]);
    expect(list.total()).toBe(0);
  });

  it("returns all items in order when there are fewer than the limit", () => {
    const list = listOf(5, [2, 9, 4]);
    expect(list.items()).toEqual([9, 4, 2]);
    expect(list.total()).toBe(3);
  });

  it("keeps the first items of 1,000 added in a mixed order and counts them all", () => {
    // 337 and 1,000 share no factor, so this visits each number from 1 to 1,000 once.
    const values = Array.from(
      { length: 1000 },
      (_, index) => ((index * 337) % 1000) + 1,
    );
    const list = listOf(5, values);
    expect(list.items()).toEqual([1000, 999, 998, 997, 996]);
    expect(list.total()).toBe(1000);
  });

  it("keeps equal items up to the limit", () => {
    const list = listOf(2, [3, 5, 5]);
    expect(list.items()).toEqual([5, 5]);
    expect(list.total()).toBe(3);
  });

  it("accepts more items after the items were read", () => {
    const list = listOf(2, [3, 1, 2]);
    expect(list.items()).toEqual([3, 2]);
    expect(list.items()).toEqual([3, 2]);
    list.add(5);
    list.add(0);
    expect(list.items()).toEqual([5, 3]);
    expect(list.total()).toBe(5);
  });

  it("orders objects by the given comparison", () => {
    interface Sum {
      name: string;
      amount: number;
    }
    // The callback states its types, so the item type of the list follows from it.
    const list = createTopList(
      2,
      (left: Sum, right: Sum) => left.amount - right.amount,
    );
    list.add({ name: "Luntian Builders", amount: 30 });
    list.add({ name: "Mabini Hardware Trading", amount: 10 });
    list.add({ name: "Sampaguita Supply", amount: 20 });
    expect(list.items()).toEqual([
      { name: "Mabini Hardware Trading", amount: 10 },
      { name: "Sampaguita Supply", amount: 20 },
    ]);
  });
});
