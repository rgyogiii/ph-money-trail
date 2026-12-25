import { describe, expect, it } from "vitest";
import { readsLikePerson } from "../../clean/persons";
import { type PartnerRow } from "../../load/offices";
import { contractorGroupKey } from "../../match/normalize";
import { groupPartners } from "../stage-contractors";

const BUILDERS = "Luntian Builders Corp.";
const BUILDERS_KEY = contractorGroupKey(BUILDERS);
const noContractors = new Map<string, { id: string }>();

function row(partner: string, awards: number, name = BUILDERS): PartnerRow {
  return { name, partner, awards };
}

/** `count` partners with 1, 2, 3 and so on awards, fewest first. */
function partnerRows(count: number): Array<PartnerRow> {
  return Array.from({ length: count }, (_, index) =>
    row(`Sample Trading ${index + 1}`, index + 1),
  );
}

describe("groupPartners", () => {
  const longName = "LUNTIAN BUILDERS CORPORATION";

  it("treats the two spellings of the test names as one key", () => {
    expect(contractorGroupKey(longName)).toBe(BUILDERS_KEY);
    expect(contractorGroupKey("BUGHAW TRADING")).toBe(
      contractorGroupKey("Bughaw Trading"),
    );
  });

  const larger = row("  Bughaw Trading  ", 3);
  const smaller = row("BUGHAW TRADING", 2, longName);

  it.each([
    { order: "first", rows: [larger, smaller] },
    { order: "last", rows: [smaller, larger] },
  ])(
    "merges two spellings of one pair, with the larger row $order",
    ({ rows }) => {
      const result = groupPartners(noContractors, rows, readsLikePerson);

      expect([...result.keys()]).toEqual([BUILDERS_KEY]);
      expect(result.get(BUILDERS_KEY)).toEqual([
        { id: null, name: "Bughaw Trading", count: 5 },
      ]);
    },
  );

  it("gives a partner the id of its contractor, and null when it has none", () => {
    const contractors = new Map([
      [contractorGroupKey("Bughaw Trading"), { id: "c-bughaw" }],
    ]);

    const result = groupPartners(
      contractors,
      [row("Bughaw Trading", 4), row("Dilaw Trading", 2)],
      readsLikePerson,
    );

    expect(result.get(BUILDERS_KEY)).toEqual([
      { id: "c-bughaw", name: "Bughaw Trading", count: 4 },
      { id: null, name: "Dilaw Trading", count: 2 },
    ]);
  });

  it("sorts by count, largest first, and a tie by the name in plain text order", () => {
    // In plain text order a capital letter sorts before a small one.
    const result = groupPartners(
      noContractors,
      [
        row("Dilaw Trading", 1),
        row("abaka Trading", 4),
        row("Pula Trading", 4),
        row("Bughaw Trading", 9),
      ],
      readsLikePerson,
    );

    expect(result.get(BUILDERS_KEY)?.map((partner) => partner.name)).toEqual([
      "Bughaw Trading",
      "Pula Trading",
      "abaka Trading",
      "Dilaw Trading",
    ]);
  });

  it("sorts by the count after the merge", () => {
    const result = groupPartners(
      noContractors,
      [
        row("Dilaw Trading", 5),
        row("Bughaw Trading", 3),
        row("BUGHAW TRADING", 3, longName),
      ],
      readsLikePerson,
    );

    expect(result.get(BUILDERS_KEY)?.map((partner) => partner.count)).toEqual([
      6, 5,
    ]);
  });

  it("keeps the 30 partners with the largest counts out of 32", () => {
    const list = groupPartners(
      noContractors,
      partnerRows(32),
      readsLikePerson,
    ).get(BUILDERS_KEY);

    expect(list).toHaveLength(30);
    expect(list?.map((partner) => partner.count)).toEqual(
      Array.from({ length: 30 }, (_, index) => 32 - index),
    );
  });

  it("cuts the list after the merge, so two small rows of one partner can stay", () => {
    const thirty = Array.from({ length: 30 }, (_, index) =>
      row(`Sample Trading ${index + 1}`, 10),
    );

    const list = groupPartners(
      noContractors,
      [...thirty, row("Bughaw Trading", 6), row("BUGHAW TRADING", 6, longName)],
      readsLikePerson,
    ).get(BUILDERS_KEY);

    expect(list).toHaveLength(30);
    expect(list?.[0]).toEqual({ id: null, name: "Bughaw Trading", count: 12 });
  });

  it("keeps the partners of two contractors apart", () => {
    const result = groupPartners(
      noContractors,
      [
        row("Bughaw Trading", 3),
        row("Bughaw Trading", 2, "Dilaw Construction"),
      ],
      readsLikePerson,
    );

    expect(result.get(BUILDERS_KEY)).toEqual([
      { id: null, name: "Bughaw Trading", count: 3 },
    ]);
    expect(result.get(contractorGroupKey("Dilaw Construction"))).toEqual([
      { id: null, name: "Bughaw Trading", count: 2 },
    ]);
  });

  it.each([
    { case: "reads like the name of a person", partner: "Juan Dela Cruz" },
    { case: "has the key of the contractor", partner: longName },
  ])("leaves out a partner that $case", ({ partner }) => {
    const result = groupPartners(
      noContractors,
      [row(partner, 8), row("Bughaw Trading", 2)],
      readsLikePerson,
    );

    expect(result.get(BUILDERS_KEY)).toEqual([
      { id: null, name: "Bughaw Trading", count: 2 },
    ]);
  });

  it("leaves out a partner with a business word when the passed check is true, and keeps its neighbour", () => {
    const hidden = "Example Rice Mill / Juan Dela Cruz";

    const result = groupPartners(
      noContractors,
      [row(hidden, 8), row("Example Rice Mill / Maria Santos", 2)],
      (name) => name === hidden,
    );

    expect(result.get(BUILDERS_KEY)).toEqual([
      { id: null, name: "Example Rice Mill / Maria Santos", count: 2 },
    ]);
  });
});
