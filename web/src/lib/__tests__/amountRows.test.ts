import { describe, expect, it } from "vitest";
import {
  type AmountRow,
  knownSum,
  type SortKey,
  sortRows,
} from "../amountRows";

const KEYS = ["amount", "count", "name", "region", "year"] as const;

/** A row with every amount unknown. Its name is its id, unless the case gives another one. */
function row(id: string, values: Partial<AmountRow> = {}): AmountRow {
  return {
    id,
    name: id,
    href: `#/project/${id}`,
    note: null,
    amount: null,
    count: null,
    region: null,
    year: null,
    ...values,
  };
}

function idsOf(rows: ReadonlyArray<AmountRow>): Array<string> {
  return rows.map((item) => item.id);
}

describe("sortRows", () => {
  it.each<{
    order: string;
    key: SortKey;
    rows: Array<AmountRow>;
    ids: Array<string>;
  }>([
    {
      order: "the largest amount first, a known 0 before an unknown amount",
      key: "amount",
      rows: [
        row("unknown"),
        row("zero", { amount: 0 }),
        row("small", { amount: 5 }),
        row("large", { amount: 9 }),
      ],
      ids: ["large", "small", "zero", "unknown"],
    },
    {
      order: "equal amounts by name and then by id",
      key: "amount",
      rows: [
        row("t3", { name: "Sample Office", amount: 5 }),
        row("t2", { name: "Example Office", amount: 5 }),
        row("t1", { name: "Sample Office", amount: 5 }),
      ],
      ids: ["t2", "t1", "t3"],
    },
    {
      order: "unknown amounts by name and then by id",
      key: "amount",
      rows: [
        row("u3", { name: "Sample Office" }),
        row("u2", { name: "Example Office" }),
        row("u1", { name: "Sample Office" }),
      ],
      ids: ["u2", "u1", "u3"],
    },
    {
      order: "the largest count first, a known 0 before an unknown count",
      key: "count",
      rows: [
        row("unknown", { amount: 100 }),
        row("zero", { count: 0, amount: 50 }),
        row("few", { count: 3, amount: 20 }),
        row("many", { count: 12, amount: 1 }),
      ],
      ids: ["many", "few", "zero", "unknown"],
    },
    {
      order: "equal counts as their amounts, then by name",
      key: "count",
      rows: [
        row("c-none", { name: "Alpha", count: 4 }),
        row("c-small", { name: "Beta", count: 4, amount: 5 }),
        row("c-large-z", { name: "Zeta", count: 4, amount: 9 }),
        row("c-large-d", { name: "Delta", count: 4, amount: 9 }),
      ],
      ids: ["c-large-d", "c-large-z", "c-small", "c-none"],
    },
    {
      order: "equal counts, amounts and names by id",
      key: "count",
      rows: [
        row("b", { name: "Example", count: 4, amount: 9 }),
        row("a", { name: "Example", count: 4, amount: 9 }),
      ],
      ids: ["a", "b"],
    },
    {
      order: "names from A to Z as the locale compares them",
      key: "name",
      rows: [
        row("z", { name: "Zamora Example", amount: 9 }),
        row("m", { name: "Mango Example" }),
        row("a", { name: "alpha Example", amount: 1 }),
      ],
      ids: ["a", "m", "z"],
    },
    {
      order: "equal names by id, whatever their amounts",
      key: "name",
      rows: [
        row("b", { name: "Example", amount: 9 }),
        row("a", { name: "Example", amount: 1 }),
      ],
      ids: ["a", "b"],
    },
    {
      order:
        "regions from A to Z with no region last, and one region by amount",
      key: "region",
      rows: [
        row("none", { amount: 100 }),
        row("b", { region: "Region B", amount: 50 }),
        row("a-unknown", { region: "Region A" }),
        row("a-small", { region: "Region A", amount: 1 }),
        row("a-large", { region: "Region A", amount: 7 }),
      ],
      ids: ["a-large", "a-small", "a-unknown", "b", "none"],
    },
    {
      order: "equal amounts of one region by name and then by id",
      key: "region",
      rows: [
        row("t3", { name: "Sample", region: "Region A", amount: 5 }),
        row("t2", { name: "Example", region: "Region A", amount: 5 }),
        row("t1", { name: "Sample", region: "Region A", amount: 5 }),
      ],
      ids: ["t2", "t1", "t3"],
    },
    {
      order: "the newest year first with no year last, and one year by amount",
      key: "year",
      rows: [
        row("none", { amount: 100 }),
        row("old", { year: 2019, amount: 50 }),
        row("new-unknown", { year: 2024 }),
        row("new-small", { year: 2024, amount: 1 }),
        row("new-large", { year: 2024, amount: 7 }),
      ],
      ids: ["new-large", "new-small", "new-unknown", "old", "none"],
    },
    {
      order: "equal amounts of one year by name and then by id",
      key: "year",
      rows: [
        row("t3", { name: "Sample", year: 2024, amount: 5 }),
        row("t2", { name: "Example", year: 2024, amount: 5 }),
        row("t1", { name: "Sample", year: 2024, amount: 5 }),
      ],
      ids: ["t2", "t1", "t3"],
    },
  ])("puts $order (sort by $key)", ({ key, rows, ids }) => {
    expect(idsOf(sortRows(rows, key))).toEqual(ids);
  });

  it.each(KEYS)(
    "returns a new array and leaves its input as it was (sort by %s)",
    (key) => {
      const input = [
        row("b", { amount: 1, count: 1, region: "Region B", year: 2019 }),
        row("a", { amount: 9, count: 9, region: "Region A", year: 2024 }),
      ];

      const sorted = sortRows(input, key);

      expect(sorted).not.toBe(input);
      expect(idsOf(sorted)).toEqual(["a", "b"]);
      expect(idsOf(input)).toEqual(["b", "a"]);
    },
  );

  it("returns an empty list for no rows", () => {
    expect(sortRows([], "amount")).toEqual([]);
  });
});

describe("knownSum", () => {
  it.each([
    { total: 0, amount: null },
    { total: 5, amount: 5 },
  ])("reads a sum of $total as the amount $amount", ({ total, amount }) => {
    expect(knownSum(total)).toBe(amount);
  });
});
