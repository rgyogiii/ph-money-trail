/** Where a visitor can look first: the departments that left the most assigned money unpaid in a year. */
import { spreadOf } from "@ph-money-trail/pipeline/model/shares";
import { type BudgetPart } from "./overview";

/** One department as a dot of the chart. */
export interface DepartmentPoint {
  id: string;
  name: string;
  /** The short name in brackets at the end of the name, or the whole name. */
  short: string;
  /** The page that the dot opens. */
  href: string;
  /** The paid amount as a share of the assigned amount. */
  share: number;
  /** The assigned amount minus the paid amount, in pesos. */
  unpaid: number;
}

/** The departments of a year, compared. */
export interface DepartmentComparison {
  /** The departments, the most unpaid money first. */
  points: Array<DepartmentPoint>;
  /** The median share. */
  typical: number;
  /** The unpaid money of all points, in pesos. */
  unpaid: number;
  /** How many departments with a budget have no known share. */
  leftOut: number;
}

/** The fewest departments that make a comparison. */
const MIN_POINTS = 3;

function shortNameOf(name: string): string {
  return /\(([^()]+)\)\s*$/.exec(name)?.[1] ?? name;
}

/** Compares the departments of a year, without the funds. Fewer than three known shares give `null`. */
export function whereToLook(
  parts: ReadonlyArray<BudgetPart>,
): DepartmentComparison | null {
  const points: Array<DepartmentPoint> = [];
  const shares: Array<number> = [];
  let total = 0;
  let leftOut = 0;
  for (const part of parts) {
    if (part.isFund) continue;
    const { id, name, href, spent, unpaid } = part;
    if (spent == null || unpaid == null) {
      if ((part.budget ?? 0) > 0) leftOut += 1;
      continue;
    }
    points.push({
      id,
      name,
      short: shortNameOf(name),
      href,
      share: spent,
      unpaid,
    });
    shares.push(spent);
    total += unpaid;
  }
  const spread = spreadOf(shares);
  if (spread == null || points.length < MIN_POINTS) return null;
  points.sort((left, right) => right.unpaid - left.unpaid);
  return { points, typical: spread.typical, unpaid: total, leftOut };
}
