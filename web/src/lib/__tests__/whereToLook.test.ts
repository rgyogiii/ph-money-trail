import { describe, expect, it } from "vitest";
import { type BudgetPart } from "../overview";
import { whereToLook } from "../whereToLook";

/** A department with a budget, the share that it paid out and the money that it did not pay. */
function part(
  id: string,
  spent: number | null,
  unpaid: number | null,
  changes: Partial<BudgetPart> = {},
): BudgetPart {
  return {
    id,
    name: `Department of Example ${id}`,
    href: `#/department/${id}/2024`,
    budget: 1000,
    spent,
    unpaid,
    isFund: false,
    ...changes,
  };
}

const THREE = [part("01", 0.9, 10), part("02", 0.5, 50), part("03", 0.6, 40)];

function idsOf(parts: ReadonlyArray<BudgetPart>): Array<string> | undefined {
  return whereToLook(parts)?.points.map((point) => point.id);
}

describe("whereToLook", () => {
  it("lists the departments with the most unpaid money first", () => {
    expect(idsOf(THREE)).toEqual(["02", "03", "01"]);
  });

  it("describes each department", () => {
    expect(whereToLook(THREE)?.points[0]).toEqual({
      id: "02",
      name: "Department of Example 02",
      short: "Department of Example 02",
      href: "#/department/02/2024",
      share: 0.5,
      unpaid: 50,
    });
  });

  it.each([
    { name: "Department of Sample Works (DSW)", short: "DSW" },
    {
      name: "Department of Sample Works",
      short: "Department of Sample Works",
    },
    {
      name: "Department (Sample) of Works",
      short: "Department (Sample) of Works",
    },
  ])("writes $name short as $short", ({ name, short }) => {
    const parts = [
      part("01", 0.1, 90, { name }),
      part("02", 0.5, 50),
      part("03", 0.6, 40),
    ];

    expect(whereToLook(parts)?.points[0]?.short).toBe(short);
    expect(whereToLook(parts)?.points[0]?.name).toBe(name);
  });

  it.each([
    { label: "a fund", left: part("09", 0.1, 900, { isFund: true }) },
    { label: "an unknown share", left: part("09", null, 900) },
    { label: "unknown unpaid money", left: part("09", 0.1, null) },
  ])("leaves out a part with $label", ({ left }) => {
    expect(idsOf([...THREE, left])).toEqual(["02", "03", "01"]);
    expect(whereToLook([...THREE, left])?.unpaid).toBe(100);
  });

  it.each([
    { label: "an odd count", parts: THREE, typical: 0.6 },
    {
      label: "an even count",
      parts: [...THREE, part("04", 0.8, 20)],
      typical: 0.7,
    },
  ])("takes the median share of $label as typical", ({ parts, typical }) => {
    expect(whereToLook(parts)?.typical).toBeCloseTo(typical, 10);
  });

  it("adds up the unpaid money of the departments shown", () => {
    expect(whereToLook(THREE)?.unpaid).toBe(100);
  });

  it("counts as left out the departments with a budget and an unknown share", () => {
    const parts = [
      ...THREE,
      part("04", null, null),
      part("05", null, null),
      part("06", null, null, { budget: 0 }),
      part("07", null, null, { budget: null }),
      part("08", null, null, { isFund: true }),
    ];

    expect(whereToLook(parts)?.leftOut).toBe(2);
  });

  it("leaves out none when every department has a share", () => {
    expect(whereToLook(THREE)?.leftOut).toBe(0);
  });

  it.each([
    { label: "no part", parts: [] },
    { label: "2 departments", parts: THREE.slice(0, 2) },
    {
      label: "2 departments and a fund",
      parts: [...THREE.slice(0, 2), part("09", 0.1, 900, { isFund: true })],
    },
  ])("gives nothing for $label", ({ parts }) => {
    expect(whereToLook(parts)).toBeNull();
  });

  it.each([3, 4])("gives a result for %d departments", (count) => {
    const parts = [...THREE, part("04", 0.8, 20)].slice(0, count);

    expect(whereToLook(parts)?.points).toHaveLength(count);
  });
});
