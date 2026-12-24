import { unknown } from "@ph-money-trail/pipeline/model/evidence";
import { type AwardSummary } from "@ph-money-trail/pipeline/model/records";
import { describe, expect, it } from "vitest";
import { TRAIL_STEPS, type TrailStep, type TrailStepId } from "../trail";
import { barLength, type Station, stationsOf, topShareOf } from "../trailMap";

/** One step of the trail with a known amount, or an unknown one for `null`. */
function stepOf(id: TrailStepId, value: number | null): TrailStep {
  const step = TRAIL_STEPS.find((item) => item.id === id);
  if (step == null) throw new Error(`no step ${id}`);
  const subject = "office:a-99-001:2024";
  if (value == null) {
    const amount = unknown(subject, id, "auditAmounts");
    return { ...step, amount, note: null };
  }
  return {
    ...step,
    note: null,
    amount: {
      subject,
      field: id,
      value,
      source: "coa",
      date: "2026-12-01",
      kind: "published",
      locator: null,
      method: null,
    },
  };
}

/** The five steps in their order: assigned, released, spent, who got it, what it built. */
function trail(
  assigned: number | null,
  released: number | null,
  spent: number | null,
  who: number | null,
  built: number | null,
): Array<TrailStep> {
  return [
    stepOf("assigned", assigned),
    stepOf("released", released),
    stepOf("spent", spent),
    stepOf("who", who),
    stepOf("built", built),
  ];
}

function sizesOf(stations: ReadonlyArray<Station>): Array<number | null> {
  return stations.map((station) => station.size);
}

function sharesOf(stations: ReadonlyArray<Station>): Array<number | null> {
  return stations.map((station) => station.ofAssigned);
}

function awards(total: number, sums: ReadonlyArray<number>): AwardSummary {
  return {
    total,
    count: 10,
    contractors: sums.length,
    unnamed: 0,
    unknownAmount: 0,
    top: sums.map((sum, index) => ({
      id: `c-000000000${index + 1}`,
      name: `Sample Contractor ${index + 1}`,
      count: 1,
      total: sum,
    })),
    largest: [],
  };
}

describe("stationsOf", () => {
  it("keeps the steps in the order it gets them", () => {
    const steps = trail(200, 150, 100, 50, null).reverse();

    expect(stationsOf(steps).map((station: Station) => station.step)).toEqual(
      steps,
    );
  });

  it("sizes each amount against the largest one and leaves built out", () => {
    const stations = stationsOf(trail(200, 150, 100, 50, 1000));

    expect(sizesOf(stations)).toEqual([1, 0.75, 0.5, 0.25, null]);
    expect(sharesOf(stations)).toEqual([null, 0.75, 0.5, null, null]);
  });

  it("sizes against the awards when they are the largest amount", () => {
    const stations = stationsOf(trail(100, 80, 50, 400, null));

    expect(sizesOf(stations)).toEqual([0.25, 0.2, 0.125, 1, null]);
    expect(sharesOf(stations)).toEqual([null, 0.8, 0.5, null, null]);
  });

  it("gives no size to an unknown amount and no share without the assigned one", () => {
    const stations = stationsOf(trail(null, 40, 10, null, null));

    expect(sizesOf(stations)).toEqual([null, 1, 0.25, null, null]);
    expect(sharesOf(stations)).toEqual([null, null, null, null, null]);
  });

  it("gives no share for an unknown released or spent amount", () => {
    const stations = stationsOf(trail(200, null, null, null, null));

    expect(sizesOf(stations)).toEqual([1, null, null, null, null]);
    expect(sharesOf(stations)).toEqual([null, null, null, null, null]);
  });

  it("gives a share above 1 when more was released than assigned", () => {
    const stations = stationsOf(trail(100, 150, null, null, null));

    expect(sharesOf(stations)).toEqual([null, 1.5, null, null, null]);
  });

  it.each([
    { label: "zero", steps: trail(0, 0, 0, 0, 500) },
    { label: "below zero", steps: trail(-10, -20, -30, -40, 500) },
    { label: "unknown", steps: trail(null, null, null, null, 500) },
  ])("gives no size at all when the amounts are $label", ({ steps }) => {
    expect(sizesOf(stationsOf(steps))).toEqual([null, null, null, null, null]);
  });

  it.each([0, -10])(
    "gives no share when the assigned amount is %d",
    (assigned) => {
      const stations = stationsOf(trail(assigned, 50, 20, null, null));

      expect(sharesOf(stations)).toEqual([null, null, null, null, null]);
    },
  );
});

describe("topShareOf", () => {
  it.each([
    { label: "a part", total: 200, sums: [30, 20], share: 0.25 },
    { label: "all", total: 200, sums: [150, 50], share: 1 },
  ])(
    "gives the share when the listed contractors hold $label of the awards",
    ({ total, sums, share }) => {
      expect(topShareOf(awards(total, sums))).toBe(share);
    },
  );

  it.each([
    { label: "no contractor is listed", total: 200, sums: [] },
    { label: "the total is zero", total: 0, sums: [30] },
    { label: "the total is below zero", total: -5, sums: [30] },
  ])("gives no share when $label", ({ total, sums }) => {
    expect(topShareOf(awards(total, sums))).toBeNull();
  });
});

describe("barLength", () => {
  it.each([
    { share: 1, length: "100%" },
    { share: 0.5, length: "50%" },
    { share: 0.02, length: "2%" },
    { share: 0.01, length: "2%" },
    { share: 0, length: "2%" },
  ])("draws a share of $share as $length", ({ share, length }) => {
    expect(barLength(share)).toBe(length);
  });
});
