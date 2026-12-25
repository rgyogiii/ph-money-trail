/** What the largest contractors hold of an office's awards. The build and the pages use the same rule, so they agree. */
import { officeSizeOf } from "./files";
import { type AwardSummary } from "./records";

/** How many of the largest contractors count together. */
export const TOP_CONTRACTORS = 5;

/** The largest part of the awards that may name no contractor. */
const MAX_UNNAMED = 0.05;

/**
 * The share of an office's awards that its five largest contractors hold, or `null` when it would mislead.
 * Five named contractors or fewer are all in the five, a small sum rests on a few awards, and awards with no name are
 * in the sum but in no contractor, so many of them make every share look small.
 */
export function topFiveShare(awards: AwardSummary | null): number | null {
  if (awards == null || awards.contractors <= TOP_CONTRACTORS) return null;
  const { top, total, count, unnamed } = awards;
  if (officeSizeOf(total) == null) return null;
  if (unnamed > count * MAX_UNNAMED) return null;
  let sum = 0;
  for (let i = 0; i < TOP_CONTRACTORS; i++) sum += top[i]?.total ?? 0;
  return sum / total;
}
