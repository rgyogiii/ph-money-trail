import { describe, expect, it } from "vitest";
import { type Award, type FlagRecord } from "../../model/records";
import {
  AMOUNT_AT_BUDGET,
  amountAtBudget,
  CONTRACTOR_SHARE,
  contractorShare,
  SHORT_NOTICE,
  SPLIT_AWARDS,
  shortNotice,
  splitAwards,
} from "../awards";

const office = { id: "o-sample", name: "Bureau of Sample Services" };
const contractorId = (key: string) => `c-${key}`;
const SVP = "Small Value Procurement";

let sequence = 0;

function award(fields: Partial<Award> = {}): Award {
  sequence += 1;
  return {
    ref: `R-${sequence}`,
    officeKey: "BUREAU OF SAMPLE SERVICES",
    officeName: "BUREAU OF SAMPLE SERVICES",
    title: null,
    contractorKey: "luntian",
    contractorName: "Luntian Builders",
    amount: 100_000,
    approvedBudget: null,
    awardDate: "2024-03-01",
    year: 2024,
    publishedDate: null,
    closingDate: null,
    mode: "Public Bidding",
    lineItems: 1,
    ...fields,
  };
}

function awards(count: number, fields: Partial<Award> = {}): Array<Award> {
  return Array.from({ length: count }, () => award(fields));
}

/** `count` awards, each from a different contractor. */
function others(count: number, fields: Partial<Award> = {}): Array<Award> {
  return Array.from({ length: count }, (_, index) =>
    award({
      contractorKey: `other-${index}`,
      contractorName: `Sample Trader ${index}`,
      ...fields,
    }),
  );
}

function refs(list: ReadonlyArray<Award>): Array<string> {
  return list.map((entry) => entry.ref).sort();
}

function sortedRecords(flag: FlagRecord | undefined): Array<string> {
  return [...(flag?.records ?? [])].sort();
}

describe("contractorShare", () => {
  it("uses its stated limits", () => {
    expect(CONTRACTOR_SHARE).toEqual({
      share: 0.5,
      minAwards: 10,
      minTotal: 5_000_000,
    });
  });

  it("flags a contractor with most of the year's value, named after its largest award", () => {
    const luntian = [
      ...awards(3, { amount: 400_000 }),
      award({ amount: 2_000_000, contractorName: "LUNTIAN BUILDERS INC" }),
    ];
    const list = [...luntian, ...others(6, { amount: 300_000 })];

    const flags = contractorShare(office, list, contractorId);

    expect(flags).toEqual([
      {
        id: "contractor-share:o-sample:c-luntian:2024",
        rule: "contractor-share",
        officeId: "o-sample",
        officeName: "Bureau of Sample Services",
        contractorId: "c-luntian",
        contractorName: "LUNTIAN BUILDERS INC",
        year: 2024,
        values: {
          share: expect.closeTo(0.64, 10),
          contractorTotal: 3_200_000,
          officeTotal: 5_000_000,
          awards: 4,
          officeAwards: 10,
        },
        records: expect.any(Array),
        recordCount: 4,
        strength: expect.closeTo(0.14, 10),
      },
    ]);
    expect(sortedRecords(flags[0])).toEqual(refs(luntian));
  });

  it("flags a share of exactly a half, at 10 awards and ₱5,000,000", () => {
    const list = [
      ...awards(5, { amount: 500_000 }),
      ...others(5, { amount: 500_000 }),
    ];

    const flags = contractorShare(office, list, contractorId);

    expect(flags.map((found) => found.contractorId)).toEqual(["c-luntian"]);
    expect(flags[0]?.strength).toBe(0);
  });

  it("makes no flag when no contractor has half of the value", () => {
    expect(
      contractorShare(office, others(10, { amount: 1_000_000 }), contractorId),
    ).toEqual([]);
  });

  it("makes no flag for a year with 9 awards", () => {
    const list = [
      ...awards(5, { amount: 1_000_000 }),
      ...others(4, { amount: 1_000_000 }),
    ];

    expect(contractorShare(office, list, contractorId)).toEqual([]);
  });

  it("makes no flag for a year that sums to ₱4,999,999", () => {
    const list = [
      ...awards(5, { amount: 500_000 }),
      ...others(4, { amount: 500_000 }),
      award({ contractorKey: "mabini", amount: 499_999 }),
    ];

    expect(contractorShare(office, list, contractorId)).toEqual([]);
  });

  it.each<{ name: string; fields: Partial<Award> }>([
    { name: "year", fields: { year: null, awardDate: null } },
    { name: "amount", fields: { amount: null } },
  ])("leaves out an award with an unknown $name", ({ fields }) => {
    const list = [
      ...awards(9, { amount: 1_000_000 }),
      award({ amount: 1_000_000, ...fields }),
    ];

    expect(contractorShare(office, list, contractorId)).toEqual([]);
  });

  /** `count` awards with no contractor key. */
  function unnamed(count: number, fields: Partial<Award> = {}): Array<Award> {
    return awards(count, {
      contractorKey: null,
      contractorName: null,
      ...fields,
    });
  }

  it("counts an award with no contractor key in the office total and in the 10 awards", () => {
    const named = awards(9, { amount: 1_000_000 });
    const list = [...named, ...unnamed(1, { amount: 1_000_000 })];

    const flags = contractorShare(office, list, contractorId);

    expect(flags).toHaveLength(1);
    expect(flags[0]?.values).toEqual({
      share: expect.closeTo(0.9, 10),
      contractorTotal: 9_000_000,
      officeTotal: 10_000_000,
      awards: 9,
      officeAwards: 10,
    });
    expect(flags[0]?.recordCount).toBe(9);
    expect(sortedRecords(flags[0])).toEqual(refs(named));
  });

  it("flags a half of the value when the other half has no contractor key", () => {
    const list = [
      ...awards(6, { amount: 1_000_000 }),
      ...unnamed(6, { amount: 1_000_000 }),
    ];

    const flags = contractorShare(office, list, contractorId);

    expect(flags.map((found) => found.contractorId)).toEqual(["c-luntian"]);
    expect(flags[0]?.values).toEqual({
      share: 0.5,
      contractorTotal: 6_000_000,
      officeTotal: 12_000_000,
      awards: 6,
      officeAwards: 12,
    });
  });

  it("counts awards with no contractor key in the ₱5 million limit", () => {
    const list = [
      ...awards(5, { amount: 500_000 }),
      ...unnamed(5, { amount: 500_000 }),
    ];

    const flags = contractorShare(office, list, contractorId);

    expect(flags).toHaveLength(1);
    expect(flags[0]?.values).toEqual({
      share: 0.5,
      contractorTotal: 2_500_000,
      officeTotal: 5_000_000,
      awards: 5,
      officeAwards: 10,
    });
  });

  it.each([
    { named: 6, withoutKey: 7 },
    { named: 10, withoutKey: 11 },
  ])(
    "makes no flag when $named awards of a contractor are below half beside $withoutKey with no contractor key",
    ({ named, withoutKey }) => {
      const list = [
        ...awards(named, { amount: 1_000_000 }),
        ...unnamed(withoutKey, { amount: 1_000_000 }),
      ];

      expect(contractorShare(office, list, contractorId)).toEqual([]);
    },
  );

  it("never flags the awards with no contractor key", () => {
    const list = unnamed(12, { amount: 1_000_000 });

    expect(contractorShare(office, list, contractorId)).toEqual([]);
  });

  it.each<{ name: string; fields: Partial<Award> }>([
    { name: "year", fields: { year: null, awardDate: null } },
    { name: "amount", fields: { amount: null } },
  ])(
    "leaves out an award with no contractor key and an unknown $name",
    ({ fields }) => {
      const list = [
        ...awards(9, { amount: 1_000_000 }),
        ...unnamed(1, { amount: 1_000_000, ...fields }),
      ];

      expect(contractorShare(office, list, contractorId)).toEqual([]);
    },
  );

  it("does not add up awards of different years", () => {
    const list = [
      ...awards(5, { amount: 1_000_000, year: 2023 }),
      ...awards(5, { amount: 1_000_000, year: 2024 }),
    ];

    expect(contractorShare(office, list, contractorId)).toEqual([]);
  });

  it("makes one flag for each qualifying year", () => {
    const list = [
      ...awards(10, { amount: 1_000_000, year: 2023 }),
      ...awards(10, { amount: 1_000_000, year: 2024 }),
    ];

    const flags = contractorShare(office, list, contractorId);

    expect(flags.map((found) => found.id).sort()).toEqual([
      "contractor-share:o-sample:c-luntian:2023",
      "contractor-share:o-sample:c-luntian:2024",
    ]);
  });

  it("keeps the 50 largest awards in the records and counts them all", () => {
    const list = Array.from({ length: 60 }, (_, index) =>
      award({ amount: 100_000 + index * 1_000 }),
    );

    const flags = contractorShare(office, list, contractorId);

    expect(flags[0]?.recordCount).toBe(60);
    expect(sortedRecords(flags[0])).toEqual(refs(list.slice(10)));
  });
});

describe("splitAwards", () => {
  function near(awardDate: string, fields: Partial<Award> = {}): Award {
    return award({
      amount: 955_000,
      mode: SVP,
      awardDate,
      year: Number(awardDate.slice(0, 4)),
      ...fields,
    });
  }

  it("uses its stated limits", () => {
    expect(SPLIT_AWARDS).toEqual({
      threshold: 1_000_000,
      band: 0.9,
      minAwards: 3,
      days: 30,
    });
  });

  it("flags a group of awards just under ₱1 million, whatever the input order", () => {
    const list = [
      near("2024-03-13"),
      near("2024-03-01"),
      near("2024-03-09"),
      near("2024-03-05"),
    ];

    const flags = splitAwards(office, list, contractorId);

    expect(flags).toEqual([
      {
        id: "split-awards:o-sample:c-luntian:2024-03-01",
        rule: "split-awards",
        officeId: "o-sample",
        officeName: "Bureau of Sample Services",
        contractorId: "c-luntian",
        contractorName: "Luntian Builders",
        year: 2024,
        values: {
          count: 4,
          total: 3_820_000,
          days: 12,
          firstDate: "2024-03-01",
          lastDate: "2024-03-13",
        },
        records: expect.any(Array),
        recordCount: 4,
        strength: 2,
      },
    ]);
    expect(sortedRecords(flags[0])).toEqual(refs(list));
  });

  it("counts awards of one day as 1 day", () => {
    const list = [near("2024-03-01"), near("2024-03-01"), near("2024-03-01")];

    const flags = splitAwards(office, list, contractorId);

    expect(flags[0]?.values.days).toBe(1);
  });

  it("takes the contractor name from the first reference of the awards on one date", () => {
    // References compare as text, so "S-10" sorts before "S-11" and "S-9".
    const list = [
      near("2024-03-01", { ref: "S-9", contractorName: "Luntian Bldrs." }),
      near("2024-03-01", { ref: "S-11", contractorName: "LUNTIAN BUILDERS" }),
      near("2024-03-01", {
        ref: "S-10",
        contractorName: "Luntian Builders Co",
      }),
    ];

    const flags = splitAwards(office, list, contractorId);

    expect(flags.map((found) => found.contractorName)).toEqual([
      "Luntian Builders Co",
    ]);
  });

  it("includes both ends of the amount band", () => {
    const list = [
      near("2024-03-01", { amount: 900_000 }),
      near("2024-03-02", { amount: 1_000_000 }),
      near("2024-03-03"),
    ];

    expect(splitAwards(office, list, contractorId)).toHaveLength(1);
  });

  it.each<{ name: string; fields: Partial<Award> }>([
    { name: "an amount of ₱899,999.99", fields: { amount: 899_999.99 } },
    { name: "an amount of ₱1,000,000.01", fields: { amount: 1_000_000.01 } },
    { name: "the mode Public Bidding", fields: { mode: "Public Bidding" } },
    {
      name: "the mode National Competitive Bidding",
      fields: { mode: "National Competitive Bidding" },
    },
    {
      name: "the mode International Competitive Bidding",
      fields: { mode: "International Competitive Bidding" },
    },
    { name: "an unknown amount", fields: { amount: null } },
    { name: "an unknown award date", fields: { awardDate: null, year: null } },
    { name: "an unknown contractor", fields: { contractorKey: null } },
    { name: "another contractor", fields: { contractorKey: "mabini" } },
  ])("leaves a third award with $name out of the group", ({ fields }) => {
    const list = [
      near("2024-03-01"),
      near("2024-03-02"),
      near("2024-03-03", fields),
    ];

    expect(splitAwards(office, list, contractorId)).toEqual([]);
  });

  it("includes an award exactly 30 days after the first", () => {
    const list = [near("2024-03-01"), near("2024-03-16"), near("2024-03-31")];

    const flags = splitAwards(office, list, contractorId);

    expect(flags[0]?.values.days).toBe(30);
  });

  it("leaves out an award 31 days after the first", () => {
    const list = [near("2024-03-01"), near("2024-03-16"), near("2024-04-01")];

    expect(splitAwards(office, list, contractorId)).toEqual([]);
  });

  it("starts the next window at the next award after a window too small to flag", () => {
    // Days 0, 25, 45 and 50: day 0 opens a window of 2 awards, and day 25 one of 3.
    const list = [
      near("2024-03-01"),
      near("2024-03-26"),
      near("2024-04-15"),
      near("2024-04-20"),
    ];

    const flags = splitAwards(office, list, contractorId);

    expect(flags).toHaveLength(1);
    expect(flags[0]?.values).toMatchObject({
      count: 3,
      firstDate: "2024-03-26",
      lastDate: "2024-04-20",
      days: 25,
    });
  });

  it("starts the next group after a flagged group, so no award is in two flags", () => {
    // Days 0, 5, 10, 15, 20 and 40.
    const group = [
      near("2024-03-01"),
      near("2024-03-06"),
      near("2024-03-11"),
      near("2024-03-16"),
      near("2024-03-21"),
    ];

    const flags = splitAwards(
      office,
      [...group, near("2024-04-10")],
      contractorId,
    );

    expect(flags.map((found) => found.id)).toEqual([
      "split-awards:o-sample:c-luntian:2024-03-01",
    ]);
    expect(flags[0]?.recordCount).toBe(5);
    expect(sortedRecords(flags[0])).toEqual(refs(group));
  });

  it("starts a new group at the first award outside a short group", () => {
    const list = [
      near("2024-03-01"),
      near("2024-04-01"),
      near("2024-04-02"),
      near("2024-04-03"),
    ];

    const flags = splitAwards(office, list, contractorId);

    expect(flags.map((found) => found.id)).toEqual([
      "split-awards:o-sample:c-luntian:2024-04-01",
    ]);
    expect(flags[0]?.recordCount).toBe(3);
  });

  it("makes one flag for each group of a contractor", () => {
    const list = [
      near("2024-01-01"),
      near("2024-01-02"),
      near("2024-01-03"),
      near("2024-06-01"),
      near("2024-06-02"),
      near("2024-06-03"),
    ];

    const flags = splitAwards(office, list, contractorId);

    expect(flags.map((found) => found.id).sort()).toEqual([
      "split-awards:o-sample:c-luntian:2024-01-01",
      "split-awards:o-sample:c-luntian:2024-06-01",
    ]);
  });

  it("takes the year from the first award of a group that crosses a year", () => {
    const list = [near("2023-12-30"), near("2023-12-31"), near("2024-01-02")];

    const flags = splitAwards(office, list, contractorId);

    expect(flags[0]?.year).toBe(2023);
    expect(flags[0]?.values.days).toBe(3);
  });

  it("keeps the 50 largest awards in the records and counts them all", () => {
    const list = Array.from({ length: 60 }, (_, index) =>
      near("2024-03-01", { amount: 900_000 + index * 1_000 }),
    );

    const flags = splitAwards(office, list, contractorId);

    expect(flags[0]?.recordCount).toBe(60);
    expect(flags[0]?.values.count).toBe(60);
    expect(sortedRecords(flags[0])).toEqual(refs(list.slice(10)));
  });
});

describe("shortNotice", () => {
  function noticed(closingDate: string, fields: Partial<Award> = {}): Award {
    return award({ publishedDate: "2024-03-01", closingDate, ...fields });
  }
  const short = (fields: Partial<Award> = {}) => noticed("2024-03-05", fields);
  const long = (fields: Partial<Award> = {}) => noticed("2024-03-20", fields);
  const many = (count: number, make: () => Award) =>
    Array.from({ length: count }, () => make());

  it("uses its stated limits", () => {
    expect(SHORT_NOTICE).toEqual({ days: 7, minAwards: 5, share: 0.2 });
  });

  it("flags a year with many short notices", () => {
    const shortOnes = [...many(4, () => short()), noticed("2024-03-03")];
    const list = [...shortOnes, ...many(3, () => long())];

    const flags = shortNotice(office, list);

    expect(flags).toEqual([
      {
        id: "short-notice:o-sample:2024",
        rule: "short-notice",
        officeId: "o-sample",
        officeName: "Bureau of Sample Services",
        contractorId: null,
        contractorName: null,
        year: 2024,
        values: {
          count: 5,
          of: 8,
          share: 0.625,
          shortestDays: 2,
        },
        records: expect.any(Array),
        recordCount: 5,
        strength: 0.625,
      },
    ]);
    expect(sortedRecords(flags[0])).toEqual(refs(shortOnes));
  });

  it("counts a notice of 6 days as short", () => {
    expect(
      shortNotice(
        office,
        many(5, () => noticed("2024-03-07")),
      ),
    ).toHaveLength(1);
  });

  it.each([
    { published: "2024-03-01", closing: "2024-03-08" },
    { published: "2024-02-27", closing: "2024-03-05" },
  ])(
    "does not count the 7 days from $published to $closing as short",
    ({ published, closing }) => {
      const list = many(5, () =>
        award({ publishedDate: published, closingDate: closing }),
      );

      expect(shortNotice(office, list)).toEqual([]);
    },
  );

  it("makes no flag for 4 short awards", () => {
    expect(
      shortNotice(
        office,
        many(4, () => short()),
      ),
    ).toEqual([]);
  });

  it("flags short awards that are exactly 20% of the year", () => {
    const list = [...many(5, () => short()), ...many(20, () => long())];

    const flags = shortNotice(office, list);

    expect(flags[0]?.values.of).toBe(25);
    expect(flags[0]?.values.share).toBeCloseTo(0.2, 10);
  });

  it("makes no flag for 5 short awards of 26", () => {
    const list = [...many(5, () => short()), ...many(21, () => long())];

    expect(shortNotice(office, list)).toEqual([]);
  });

  it.each<{ name: string; fields: Partial<Award> }>([
    { name: "another mode", fields: { mode: SVP } },
    { name: "no published date", fields: { publishedDate: null } },
    { name: "no closing date", fields: { closingDate: null } },
    { name: "an unknown year", fields: { year: null, awardDate: null } },
  ])("does not count a short award with $name", ({ fields }) => {
    const list = [...many(4, () => short()), short(fields)];

    expect(shortNotice(office, list)).toEqual([]);
  });

  it("leaves other modes and awards with a missing date out of the share", () => {
    const list = [
      ...many(5, () => short()),
      ...many(20, () => long()),
      long({ mode: SVP }),
      long({ publishedDate: null }),
      long({ closingDate: null }),
    ];

    const flags = shortNotice(office, list);

    expect(flags[0]?.values.of).toBe(25);
  });

  it("does not add up short awards of different years", () => {
    const list = [
      ...many(3, () => short({ year: 2023 })),
      ...many(3, () => short({ year: 2024 })),
    ];

    expect(shortNotice(office, list)).toEqual([]);
  });

  it("keeps the 50 largest awards in the records and counts them all", () => {
    const list = Array.from({ length: 60 }, (_, index) =>
      short({ amount: 100_000 + index * 1_000 }),
    );

    const flags = shortNotice(office, list);

    expect(flags[0]?.recordCount).toBe(60);
    expect(flags[0]?.values.count).toBe(60);
    expect(sortedRecords(flags[0])).toEqual(refs(list.slice(10)));
  });
});

describe("amountAtBudget", () => {
  const equal = (fields: Partial<Award> = {}) =>
    award({ amount: 500_000, approvedBudget: 500_000, ...fields });
  const under = (fields: Partial<Award> = {}) =>
    award({ amount: 450_000, approvedBudget: 500_000, ...fields });
  const many = (count: number, make: () => Award) =>
    Array.from({ length: count }, () => make());

  it("uses its stated limits", () => {
    expect(AMOUNT_AT_BUDGET).toEqual({ minAwards: 5, share: 0.8 });
  });

  it("flags the awards above the approved budget, whatever their mode", () => {
    const above = [
      award({ amount: 1_100_000, approvedBudget: 1_000_000 }),
      award({
        amount: 2_500_000,
        approvedBudget: 2_000_000,
        mode: SVP,
        contractorKey: "mabini",
        contractorName: "Mabini Hardware Trading",
      }),
    ];

    const flags = amountAtBudget(office, [...above, under()], contractorId);

    expect(flags).toEqual([
      {
        id: "amount-at-budget:above:o-sample:2024",
        rule: "amount-at-budget",
        officeId: "o-sample",
        officeName: "Bureau of Sample Services",
        contractorId: null,
        contractorName: null,
        year: 2024,
        values: { kind: "above", count: 2, largestExcess: 500_000 },
        records: expect.any(Array),
        recordCount: 2,
        strength: 2,
      },
    ]);
    expect(sortedRecords(flags[0])).toEqual(refs(above));
  });

  it.each<{ name: string; fields: Partial<Award> }>([
    { name: "amount", fields: { amount: null } },
    { name: "approved budget", fields: { approvedBudget: null } },
    { name: "year", fields: { year: null, awardDate: null } },
  ])("leaves out an award with an unknown $name", ({ fields }) => {
    const list = [
      award({ amount: 600_000, approvedBudget: 500_000, ...fields }),
    ];

    expect(amountAtBudget(office, list, contractorId)).toEqual([]);
  });

  it("makes one above flag for each year", () => {
    const list = [2023, 2024].map((year) =>
      award({ amount: 600_000, approvedBudget: 500_000, year }),
    );

    const flags = amountAtBudget(office, list, contractorId);

    expect(flags.map((found) => found.id).sort()).toEqual([
      "amount-at-budget:above:o-sample:2023",
      "amount-at-budget:above:o-sample:2024",
    ]);
  });

  it("flags a contractor whose 5 awards equal the approved budget", () => {
    const list = many(5, () => equal());

    const flags = amountAtBudget(office, list, contractorId);

    expect(flags).toEqual([
      {
        id: "amount-at-budget:equal:o-sample:c-luntian:2024",
        rule: "amount-at-budget",
        officeId: "o-sample",
        officeName: "Bureau of Sample Services",
        contractorId: "c-luntian",
        contractorName: "Luntian Builders",
        year: 2024,
        values: { kind: "equal", count: 5, of: 5 },
        records: expect.any(Array),
        recordCount: 5,
        strength: 5,
      },
    ]);
    expect(sortedRecords(flags[0])).toEqual(refs(list));
  });

  it("makes no equal flag for 4 equal awards", () => {
    expect(
      amountAtBudget(
        office,
        many(4, () => equal()),
        contractorId,
      ),
    ).toEqual([]);
  });

  it.each([
    { equalCount: 5, underCount: 1 },
    { equalCount: 8, underCount: 2 },
  ])(
    "flags $equalCount equal awards beside $underCount under the budget",
    ({ equalCount, underCount }) => {
      const equalOnes = many(equalCount, () => equal());
      const list = [...equalOnes, ...many(underCount, () => under())];

      const flags = amountAtBudget(office, list, contractorId);

      expect(flags).toHaveLength(1);
      expect(flags[0]?.values).toEqual({
        kind: "equal",
        count: equalCount,
        of: equalCount + underCount,
      });
      expect(sortedRecords(flags[0])).toEqual(refs(equalOnes));
    },
  );

  it("makes no equal flag for 5 equal awards of 7", () => {
    const list = [...many(5, () => equal()), ...many(2, () => under())];

    expect(amountAtBudget(office, list, contractorId)).toEqual([]);
  });

  it("does not count an equal award of another mode", () => {
    const list = [...many(4, () => equal()), equal({ mode: SVP })];

    expect(amountAtBudget(office, list, contractorId)).toEqual([]);
  });

  it("leaves awards of another mode out of the share", () => {
    const list = [
      ...many(5, () => equal()),
      ...many(3, () => under({ mode: SVP })),
    ];

    const flags = amountAtBudget(office, list, contractorId);

    expect(flags[0]?.values.of).toBe(5);
  });

  it.each<{ name: string; fields: Partial<Award> }>([
    { name: "no amount", fields: { amount: null } },
    { name: "no approved budget", fields: { approvedBudget: null } },
  ])(
    "makes no equal flag for 5 equal awards of 7 when 2 have $name",
    ({ fields }) => {
      const list = [...many(5, () => equal()), ...many(2, () => under(fields))];

      expect(amountAtBudget(office, list, contractorId)).toEqual([]);
    },
  );

  it.each<{ name: string; fields: Partial<Award> }>([
    { name: "no amount", fields: { amount: null } },
    { name: "no approved budget", fields: { approvedBudget: null } },
    {
      name: "neither amount nor approved budget",
      fields: { amount: null, approvedBudget: null },
    },
  ])(
    "counts an award with $name in the public bidding awards",
    ({ fields }) => {
      const equalOnes = many(5, () => equal());

      const flags = amountAtBudget(
        office,
        [...equalOnes, under(fields)],
        contractorId,
      );

      expect(flags).toHaveLength(1);
      expect(flags[0]?.values).toEqual({ kind: "equal", count: 5, of: 6 });
      expect(sortedRecords(flags[0])).toEqual(refs(equalOnes));
    },
  );

  it("does not count two unknown amounts as equal", () => {
    const list = [
      ...many(4, () => equal()),
      equal({ amount: null, approvedBudget: null }),
    ];

    expect(amountAtBudget(office, list, contractorId)).toEqual([]);
  });

  it.each<{ name: string; fields: Partial<Award> }>([
    { name: "another mode", fields: { mode: SVP } },
    { name: "another year", fields: { year: 2023 } },
    { name: "another contractor", fields: { contractorKey: "mabini" } },
  ])(
    "leaves an award of $name with no amount out of the share",
    ({ fields }) => {
      const list = [
        ...many(5, () => equal()),
        ...many(2, () => under({ amount: null, ...fields })),
      ];

      const flags = amountAtBudget(office, list, contractorId);

      expect(flags.map((found) => found.values)).toEqual([
        { kind: "equal", count: 5, of: 5 },
      ]);
    },
  );

  it.each<{ name: string; fields: Partial<Award> }>([
    { name: "contractors", fields: { contractorKey: "mabini" } },
    { name: "years", fields: { year: 2023 } },
  ])("does not add up equal awards of different $name", ({ fields }) => {
    const list = [...many(3, () => equal()), ...many(2, () => equal(fields))];

    expect(amountAtBudget(office, list, contractorId)).toEqual([]);
  });

  it("keeps the 50 largest awards in the records and counts them all", () => {
    const list = Array.from({ length: 60 }, (_, index) =>
      award({ amount: 600_000 + index * 1_000, approvedBudget: 500_000 }),
    );

    const flags = amountAtBudget(office, list, contractorId);

    expect(flags[0]?.recordCount).toBe(60);
    expect(flags[0]?.values.count).toBe(60);
    expect(sortedRecords(flags[0])).toEqual(refs(list.slice(10)));
  });
});
