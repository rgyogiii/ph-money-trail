import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  findPossibleMatches,
  groupContractors,
  MATCH_LIMIT,
  POSSIBLE_LIMIT,
} from "../contractors";
import { nameSimilarity } from "../normalize";

interface LabelledPair {
  a: string;
  b: string;
  label: "same" | "possible" | "different";
}

const labelled = JSON.parse(
  readFileSync(
    new URL("../../../review/contractor-pairs.labelled.json", import.meta.url),
    "utf8",
  ),
) as Array<LabelledPair>;

describe("limits", () => {
  it("merges only at 1 and suggests from 0.85", () => {
    expect(MATCH_LIMIT).toBe(1);
    expect(POSSIBLE_LIMIT).toBe(0.85);
  });
});

describe("labelled name pairs", () => {
  it.each(labelled)("scores '$a' / '$b' as $label", ({ a, b, label }) => {
    const score = nameSimilarity(a, b);
    if (label === "same") {
      expect(score).toBe(1);
    } else if (label === "possible") {
      expect(score).toBeGreaterThanOrEqual(POSSIBLE_LIMIT);
      expect(score).toBeLessThan(1);
    } else {
      expect(score).toBeLessThan(POSSIBLE_LIMIT);
    }
  });
});

describe("groupContractors", () => {
  it("groups spellings with an equal key under the most frequent spelling", () => {
    const groups = groupContractors([
      { name: "Luntian Builders Corp.", count: 2 },
      { name: "LUNTIAN BUILDERS CORPORATION", count: 5 },
      { name: "Mabini Hardware", count: 1 },
    ]);

    expect(groups).toEqual([
      {
        key: "LUNTIAN BUILDERS CORP",
        name: "LUNTIAN BUILDERS CORPORATION",
        spellings: [
          { name: "LUNTIAN BUILDERS CORPORATION", count: 5 },
          { name: "Luntian Builders Corp.", count: 2 },
        ],
        count: 7,
      },
      {
        key: "MABINI HARDWARE",
        name: "Mabini Hardware",
        spellings: [{ name: "Mabini Hardware", count: 1 }],
        count: 1,
      },
    ]);
  });

  it("orders spellings with an equal count by plain string comparison of the name", () => {
    const groups = groupContractors([
      { name: "Luntian Builders", count: 3 },
      { name: "LUNTIAN BUILDERS", count: 3 },
    ]);

    expect(groups).toEqual([
      {
        key: "LUNTIAN BUILDERS",
        name: "LUNTIAN BUILDERS",
        spellings: [
          { name: "LUNTIAN BUILDERS", count: 3 },
          { name: "Luntian Builders", count: 3 },
        ],
        count: 6,
      },
    ]);
  });

  it("sums a spelling that is given twice before it orders the spellings", () => {
    const groups = groupContractors([
      { name: "Luntian Builders", count: 2 },
      { name: "LUNTIAN BUILDERS", count: 3 },
      { name: "Luntian Builders", count: 2 },
    ]);

    expect(groups).toEqual([
      {
        key: "LUNTIAN BUILDERS",
        name: "Luntian Builders",
        spellings: [
          { name: "Luntian Builders", count: 4 },
          { name: "LUNTIAN BUILDERS", count: 3 },
        ],
        count: 7,
      },
    ]);
  });

  it("leaves out a spelling whose key is empty", () => {
    const groups = groupContractors([
      { name: "", count: 4 },
      { name: " .. ", count: 2 },
      { name: "Mabini Hardware", count: 1 },
    ]);

    expect(groups).toEqual([
      {
        key: "MABINI HARDWARE",
        name: "Mabini Hardware",
        spellings: [{ name: "Mabini Hardware", count: 1 }],
        count: 1,
      },
    ]);
  });

  it("keeps names apart when they are alike but their keys differ", () => {
    const groups = groupContractors([
      { name: "MHT Construction and Supplies, Inc.", count: 9 },
      { name: "M H T Const. & Supply", count: 1 },
    ]);

    expect(groups).toMatchObject([
      { key: "M H T CONST AND SUPPLY", count: 1 },
      { key: "MHT CONSTRUCTION AND SUPPLIES INC", count: 9 },
    ]);
    expect(groups).toHaveLength(2);
  });

  it("returns no group for an empty input", () => {
    expect(groupContractors([])).toEqual([]);
  });
});

describe("findPossibleMatches", () => {
  const abbreviated = {
    key: "M H T CONST AND SUPPLY",
    name: "M H T Const. & Supply",
  };
  const written = {
    key: "MHT CONSTRUCTION AND SUPPLIES INC",
    name: "MHT Construction and Supplies, Inc.",
  };

  it("pairs two alike names with the smaller key first", () => {
    expect(findPossibleMatches([written, abbreviated])).toEqual([
      {
        a: "M H T CONST AND SUPPLY",
        b: "MHT CONSTRUCTION AND SUPPLIES INC",
        score: 0.95,
      },
    ]);
  });

  it("compares the first word of the comparison key, not of the printed name", () => {
    expect(
      findPossibleMatches([
        { key: "THE LUNTIAN BUILDERS CO", name: "The Luntian Builders Co." },
        { key: "LUNTIAN BLDRS", name: "Luntian Bldrs." },
      ]),
    ).toEqual([
      { a: "LUNTIAN BLDRS", b: "THE LUNTIAN BUILDERS CO", score: 0.95 },
    ]);
  });

  it("never pairs names with different first words, however alike they are", () => {
    const first = "Luntian Construction Supply";
    const second = "Lumtian Construction Supply";
    expect(nameSimilarity(first, second)).toBeGreaterThanOrEqual(
      POSSIBLE_LIMIT,
    );

    expect(
      findPossibleMatches([
        { key: "LUNTIAN CONSTRUCTION SUPPLY", name: first },
        { key: "LUMTIAN CONSTRUCTION SUPPLY", name: second },
      ]),
    ).toEqual([]);
  });

  it("includes a pair that scores exactly the possible limit", () => {
    // 17 shared bigrams out of 20 + 20 gives 0.85.
    expect(
      findPossibleMatches([
        { key: "AB CDEFGHIJKLMNOPQRSTU", name: "AB Cdefghijklmnopqrstu" },
        { key: "AB CDEFGHIJKLMNOPQRXYZ", name: "AB Cdefghijklmnopqrxyz" },
      ]),
    ).toEqual([
      { a: "AB CDEFGHIJKLMNOPQRSTU", b: "AB CDEFGHIJKLMNOPQRXYZ", score: 0.85 },
    ]);
  });

  it("leaves out a pair that scores below the possible limit", () => {
    // 16 shared bigrams out of 20 + 20 gives 0.8.
    expect(
      findPossibleMatches([
        { key: "AB CDEFGHIJKLMNOPQRSTU", name: "AB Cdefghijklmnopqrstu" },
        { key: "AB CDEFGHIJKLMNOPQWXYZ", name: "AB Cdefghijklmnopqwxyz" },
      ]),
    ).toEqual([]);
  });

  it("leaves out a pair that scores the match limit", () => {
    expect(
      findPossibleMatches([
        { key: "LUNTIAN BUILDERS 1", name: "Luntian Builders" },
        { key: "LUNTIAN BUILDERS 2", name: "LUNTIAN BUILDERS." },
      ]),
    ).toEqual([]);
  });

  it("sorts by score, then by the first key, then by the second key", () => {
    const matches = findPossibleMatches([
      { key: "ALON CONSTRUCTION SUPPLY", name: "Alon Construction Supply" },
      { key: "ALON CONSTRUCTION SUPLY", name: "Alon Construction Suply" },
      { key: "AMIHAN TRDG", name: "Amihan Trdg." },
      { key: "AMIHAN TRADING INC", name: "Amihan Trading Inc." },
      { key: "AMIHAN TRADING", name: "Amihan Trading" },
    ]);

    expect(matches).toEqual([
      { a: "AMIHAN TRADING", b: "AMIHAN TRADING INC", score: 0.95 },
      { a: "AMIHAN TRADING", b: "AMIHAN TRDG", score: 0.95 },
      { a: "AMIHAN TRADING INC", b: "AMIHAN TRDG", score: 0.95 },
      {
        a: "ALON CONSTRUCTION SUPLY",
        b: "ALON CONSTRUCTION SUPPLY",
        score: 0.94,
      },
    ]);
  });

  it("gives no pair for unrelated names", () => {
    expect(
      findPossibleMatches([
        { key: "LUNTIAN BUILDERS", name: "Luntian Builders" },
        { key: "MABINI HARDWARE TRADING", name: "Mabini Hardware Trading" },
      ]),
    ).toEqual([]);
  });

  it.each([
    { title: "an empty input", groups: [] },
    { title: "a single group", groups: [abbreviated] },
  ])("returns no pair for $title", ({ groups }) => {
    expect(findPossibleMatches(groups)).toEqual([]);
  });
});
