import {
  type Award,
  type AwardRow,
  type AwardSummary,
  type ContractorShare,
} from "../model/records";

/** How many contractors and how many awards a summary lists. */
export const TOP_COUNT = 10;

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
  const groups = new Map<string, Running>();
  const known: Array<Award> = [];
  for (let i = 0, len = awards.length; i < len; i++) {
    const award = awards[i];
    if (award == null) continue;
    if (award.amount == null) unknownAmount += 1;
    else {
      total += award.amount;
      known.push(award);
    }
    if (award.contractorKey == null) continue;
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
    if (award.amount == null) continue;
    group.total += award.amount;
    if (group.largest == null || award.amount > group.largest) {
      group.largest = award.amount;
      group.name = award.contractorName ?? group.name;
    }
  }

  const ranked = [...groups.values()].sort((left, right) => {
    if (left.total !== right.total) return right.total - left.total;
    if (left.name === right.name) return 0;
    return left.name < right.name ? -1 : 1;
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

  known.sort((left, right) => {
    const difference = (right.amount ?? 0) - (left.amount ?? 0);
    if (difference !== 0) return difference;
    if (left.ref === right.ref) return 0;
    return left.ref < right.ref ? -1 : 1;
  });
  const largest: Array<AwardRow> = [];
  for (let i = 0, len = Math.min(known.length, TOP_COUNT); i < len; i++) {
    const award = known[i];
    if (award != null) largest.push(toAwardRow(award, contractorId));
  }

  return {
    total,
    count: awards.length,
    contractors: groups.size,
    unknownAmount,
    top,
    largest,
  };
}
