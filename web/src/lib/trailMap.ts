/** What the map of an office's trail draws: how the amounts of one year compare. */
import { isUnknown } from "@ph-money-trail/pipeline/model/evidence";
import { type ContractorShare } from "@ph-money-trail/pipeline/model/records";
import { type TrailStep, type TrailStepId } from "./trail";

/** What the visitor picked on the map. The details panel shows it. */
export type Selection =
  | { kind: "step"; id: TrailStepId }
  | { kind: "contractor"; share: ContractorShare };

/** One step of the trail as the map draws it. */
export interface Station {
  step: TrailStep;
  /** The amount as a share of the largest amount on the map, or `null` for a step with no bar. */
  size: number | null;
  /** For the released and the spent amount: its share of the assigned amount. */
  ofAssigned: number | null;
}

/** The amount that a bar can show. "What it built" has none: its sum is of whole contracts, not of a year's money. */
function barAmount(step: TrailStep): number | null {
  if (step.id === "built" || isUnknown(step.amount)) return null;
  return step.amount.value;
}

function hasShare(id: TrailStepId): boolean {
  return id === "released" || id === "spent";
}

/** Compares the amounts of a trail, so the map can draw them on one scale. The steps keep their order. */
export function stationsOf(steps: ReadonlyArray<TrailStep>): Array<Station> {
  let largest = 0;
  let assigned = 0;
  for (let i = 0, len = steps.length; i < len; i++) {
    const step = steps[i];
    if (step == null) continue;
    const amount = barAmount(step) ?? 0;
    if (amount > largest) largest = amount;
    if (step.id === "assigned") assigned = amount;
  }

  const stations: Array<Station> = [];
  for (let i = 0, len = steps.length; i < len; i++) {
    const step = steps[i];
    if (step == null) continue;
    const amount = barAmount(step);
    let size: number | null = null;
    let ofAssigned: number | null = null;
    if (amount != null && largest > 0) size = amount / largest;
    if (amount != null && assigned > 0 && hasShare(step.id)) {
      ofAssigned = amount / assigned;
    }
    stations.push({ step, size, ofAssigned });
  }
  return stations;
}

/** The smallest length of a bar in percent, so a small amount still shows. */
const MIN_BAR = 2;

/** The length of a bar for a share of the largest amount, as a CSS percentage. */
export function barLength(share: number): string {
  return `${Math.max(share * 100, MIN_BAR)}%`;
}

/** The share of a sum that its listed parts hold together, or `null` when there is nothing to share. */
export function topShareOf(awards: {
  /** The parts that the page lists. */
  top: ReadonlyArray<{ total: number }>;
  /** The whole sum in pesos. */
  total: number;
}): number | null {
  if (awards.top.length === 0 || awards.total <= 0) return null;
  let sum = 0;
  for (let i = 0, len = awards.top.length; i < len; i++) {
    sum += awards.top[i]?.total ?? 0;
  }
  return sum / awards.total;
}
