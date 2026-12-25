import { describe, expect, it } from "vitest";
import { groupOfShare, SHARE_GROUPS, spreadOf } from "../shares";

/** Each share with its group, at and just below the edges of the groups. */
const EDGES = [
  { share: -0.5, group: 0 },
  { share: 0, group: 0 },
  { share: 0.0999, group: 0 },
  { share: 0.1, group: 1 },
  { share: 0.1001, group: 1 },
  { share: 0.5, group: 5 },
  { share: 0.8999, group: 8 },
  { share: 0.9, group: 9 },
  { share: 0.9999, group: 9 },
  { share: 1, group: 9 },
  { share: 1.25, group: 9 },
];

describe("groupOfShare", () => {
  it("has ten groups", () => {
    expect(SHARE_GROUPS).toBe(10);
  });

  it.each(EDGES)("puts a share of $share in group $group", (sample) => {
    expect(groupOfShare(sample.share)).toBe(sample.group);
  });
});

describe("spreadOf", () => {
  it("gives nothing for an empty list", () => {
    expect(spreadOf([])).toBeNull();
  });

  it("describes a list of one share", () => {
    expect(spreadOf([0.45])).toEqual({
      typical: 0.45,
      count: 1,
      groups: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0],
    });
  });

  it.each([
    { label: "an odd count", shares: [0.9, 0.1, 0.4], typical: 0.4 },
    { label: "an even count", shares: [0.9, 0.25, 0.1, 0.75], typical: 0.5 },
  ])("takes the median of $label as typical", ({ shares, typical }) => {
    expect(spreadOf(shares)?.typical).toBeCloseTo(typical, 10);
    expect(spreadOf(shares)?.count).toBe(shares.length);
  });

  it("counts the shares of each group", () => {
    const shares = [-0.2, 0, 0.1, 0.15, 0.9, 1, 1.4];

    expect(spreadOf(shares)?.groups).toEqual([2, 2, 0, 0, 0, 0, 0, 0, 0, 3]);
  });

  it("does not reorder the list that it reads", () => {
    const shares = [0.9, 0.1, 0.4];

    spreadOf(shares);

    expect(shares).toEqual([0.9, 0.1, 0.4]);
  });
});
