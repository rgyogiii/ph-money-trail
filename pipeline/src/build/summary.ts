import { compareText } from "../model/order";
import {
  type Award,
  type AwardRow,
  type AwardSummary,
  type ContractorShare,
} from "../model/records";

/** How many contractors and how many awards a summary lists. */
export const TOP_COUNT = 10;

/** Orders awards: largest amount first, unknown amounts last, then by reference. */
export function byAmount(left: Award, right: Award): number {
  // A known amount can be 0, so an unknown one counts as less than 0.
  const difference = (right.amount ?? -1) - (left.amount ?? -1);
  if (difference !== 0) return difference;
  return compareText(left.ref, right.ref);
}

/** Turns an award into the tuple that a bundle stores. */
export function toAwardRow(
  award: Award,
  contractorId: (key: string) => string,
): AwardRow {
  let id: string | null = null;
  if (award.contractorKey != null) id = contractorId(award.contractorKey);
  return [
    award.ref,
    award.title,
    id,
    award.contractorName,
    award.amount,
    award.approvedBudget,
    award.awardDate,
    award.publishedDate,
    award.closingDate,
    award.mode,
  ];
}

/** One contractor's awards inside a summary, while the summary is built. */
interface Running {
  /** The contractor's key. */
  key: string;
  /** The name of the award with the largest known amount, or of the first award. */
  name: string;
  /** The largest known amount so far. */
  largest: number | null;
  /** The sum of the known amounts. */
  total: number;
  /** The count of awards. */
  count: number;
}

/** Adds one award to the group of its contractor. An award with no contractor is left out. */
function addToContractorGroup(groups: Map<string, Running>, award: Award) {
  if (award.contractorKey == null) return;
  let group = groups.get(award.contractorKey);
  if (group == null) {
    group = {
      key: award.contractorKey,
      name: award.contractorName ?? "",
      largest: null,
      total: 0,
      count: 0,
    };
    groups.set(award.contractorKey, group);
  }
  group.count += 1;
  if (award.amount == null) return;
  group.total += award.amount;
  if (group.largest == null || award.amount > group.largest) {
    group.largest = award.amount;
    group.name = award.contractorName ?? group.name;
  }
}

/** The contractors with the largest sums, at most `TOP_COUNT`. */
function topContractors(
  groups: ReadonlyMap<string, Running>,
  contractorId: (key: string) => string,
): Array<ContractorShare> {
  const ranked = [...groups.values()].sort((left, right) => {
    if (left.total !== right.total) return right.total - left.total;
    return compareText(left.name, right.name);
  });
  const top: Array<ContractorShare> = [];
  for (let i = 0, len = Math.min(ranked.length, TOP_COUNT); i < len; i++) {
    const group = ranked[i];
    if (group == null) continue;
    top.push({
      id: contractorId(group.key),
      name: group.name,
      total: group.total,
      count: group.count,
    });
  }
  return top;
}

/** The rows of the awards with the largest amounts, at most `TOP_COUNT`. */
function largestRows(
  awards: ReadonlyArray<Award>,
  contractorId: (key: string) => string,
): Array<AwardRow> {
  const sorted = [...awards].sort(byAmount);
  const largest: Array<AwardRow> = [];
  for (let i = 0, len = Math.min(sorted.length, TOP_COUNT); i < len; i++) {
    const award = sorted[i];
    if (award != null) largest.push(toAwardRow(award, contractorId));
  }
  return largest;
}

/**
 * Adds up a set of awards: the sum, the counts, the ten contractors with the largest sums and the ten largest awards.
 * An award with an unknown amount is in the counts and in no sum.
 */
export function summarizeAwards(
  awards: ReadonlyArray<Award>,
  contractorId: (key: string) => string,
): AwardSummary {
  let total = 0;
  let unknownAmount = 0;
  let unnamed = 0;
  const groups = new Map<string, Running>();
  const known: Array<Award> = [];
  for (let i = 0, len = awards.length; i < len; i++) {
    const award = awards[i];
    if (award == null) continue;
    if (award.contractorKey == null) unnamed += 1;
    if (award.amount == null) unknownAmount += 1;
    else {
      total += award.amount;
      known.push(award);
    }
    addToContractorGroup(groups, award);
  }

  return {
    total,
    count: awards.length,
    contractors: groups.size,
    unnamed,
    unknownAmount,
    top: topContractors(groups, contractorId),
    largest: largestRows(known, contractorId),
  };
}
