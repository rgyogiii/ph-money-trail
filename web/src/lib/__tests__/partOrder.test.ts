import { describe, expect, it } from "vitest";
import { type BudgetPart } from "../overview";
import { PART_ORDERS, sortParts } from "../partOrder";

function part(id: string, name: string, spent: number | null): BudgetPart {
  return {
    id,
    name,
    href: `#/department/${id}/2024`,
    budget: null,
    spent,
    unpaid: null,
    isFund: false,
  };
}

/** Parts whose order by id, by name and by paid share all differ from the order of the list. */
const PARTS: ReadonlyArray<BudgetPart> = [
  part("3", "Office of Cedar", 0.9),
  part("1", "Office of Delta", null),
  part("4", "Office of Aster", 0.5),
  part("2", "Office of Bayan", 1.25),
];

function idsOf(parts: ReadonlyArray<BudgetPart>): Array<string> {
  return parts.map((item) => item.id);
}

describe("PART_ORDERS", () => {
  it("offers the orders budget, name and paid", () => {
    expect(PART_ORDERS.map((order) => order.id)).toEqual([
      "budget",
      "name",
      "paid",
    ]);
  });
});

describe("sortParts", () => {
  it.each([
    { order: "budget" as const, ids: ["3", "1", "4", "2"] },
    { order: "name" as const, ids: ["4", "2", "3", "1"] },
    { order: "paid" as const, ids: ["4", "3", "2", "1"] },
  ])(
    "gives a new array in the order '$order' and keeps its input",
    ({ order, ids }) => {
      const input = [...PARTS];

      const result = sortParts(input, order);

      expect(idsOf(result)).toEqual(ids);
      expect(result).not.toBe(input);
      expect(idsOf(input)).toEqual(["3", "1", "4", "2"]);
    },
  );

  it.each([
    {
      order: "name" as const,
      what: "equal names",
      parts: [
        part("2", "Office of Delta", 0.1),
        part("3", "Office of Aster", null),
        part("1", "Office of Delta", 0.9),
      ],
      ids: ["3", "2", "1"],
    },
    {
      order: "paid" as const,
      what: "equal shares",
      parts: [
        part("2", "Office of Delta", 0.5),
        part("3", "Office of Cedar", 0.2),
        part("1", "Office of Aster", 0.5),
      ],
      ids: ["3", "2", "1"],
    },
    {
      order: "paid" as const,
      what: "unknown shares",
      parts: [
        part("2", "Office of Delta", null),
        part("3", "Office of Cedar", 0.2),
        part("1", "Office of Aster", null),
      ],
      ids: ["3", "2", "1"],
    },
  ])(
    "keeps the input order of $what in the order '$order'",
    ({ order, parts, ids }) => {
      expect(idsOf(sortParts(parts, order))).toEqual(ids);
    },
  );

  it("puts a share of 0 first, as a known share", () => {
    const parts = [
      part("1", "Office of Aster", 0.5),
      part("2", "Office of Bayan", null),
      part("3", "Office of Cedar", 0),
    ];

    expect(idsOf(sortParts(parts, "paid"))).toEqual(["3", "1", "2"]);
  });

  it.each(["budget", "name", "paid"] as const)(
    "gives an empty list for an empty list in the order '%s'",
    (order) => {
      expect(sortParts([], order)).toEqual([]);
    },
  );
});
