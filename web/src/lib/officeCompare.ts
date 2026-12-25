/** What is typical: the paid share of the other agencies, and the largest contractors at offices of the same size. */
import {
  OFFICE_SIZES,
  type OverviewFile,
  officeSizeOf,
  type SizeSpread,
} from "@ph-money-trail/pipeline/model/files";
import { formatPesos } from "@ph-money-trail/pipeline/model/format";
import { type AwardSummary } from "@ph-money-trail/pipeline/model/records";
import {
  type ShareSpread,
  spreadOf,
} from "@ph-money-trail/pipeline/model/shares";
import { topShareOf } from "./trailMap";

/** The fewest agencies that make a comparison. */
const MIN_AGENCIES = 10;

/** How many of the largest contractors count together. The build uses the same count for `topShares`. */
export const TOP_CONTRACTORS = 5;

/** An agency among all agencies of a year. */
export interface AgencyComparison {
  /** The paid shares of all agencies, with this one. */
  spread: ShareSpread;
  /** How many other agencies paid out a larger share. */
  larger: number;
}

/** Compares the paid share of an agency with every other agency of the year. Funds are not agencies, so they do not count. */
export function agencySpread(
  file: OverviewFile,
  year: number,
  officeId: string,
): AgencyComparison | null {
  const funds = new Set<string>();
  for (const { id, isFund } of file.groups) if (isFund) funds.add(id);

  const shares: Array<number> = [];
  let own: number | null = null;
  for (const agency of file.agencies) {
    if (funds.has(agency.groupId)) continue;
    const row = agency.years.find((item) => item[0] === year);
    if (row == null) continue;
    const [, , assigned, paid] = row;
    if (assigned == null || paid == null || assigned <= 0) continue;
    const share = paid / assigned;
    shares.push(share);
    if (agency.id === officeId) own = share;
  }
  const spread = spreadOf(shares);
  if (own == null || spread == null || shares.length < MIN_AGENCIES) {
    return null;
  }
  let larger = 0;
  for (const share of shares) if (share > own) larger += 1;
  return { spread, larger };
}

/**
 * The share of an office's awards that its five largest contractors hold.
 * With five contractors or fewer it is always 100%, and a small sum rests on a few awards, so both give `null`.
 */
export function topFiveShare(awards: AwardSummary | null): number | null {
  if (awards == null || awards.contractors <= TOP_CONTRACTORS) return null;
  const { top, total } = awards;
  if (total < OFFICE_SIZES[0]) return null;
  return topShareOf({ top: top.slice(0, TOP_CONTRACTORS), total });
}

/** What is typical for offices whose awards of the year are as large as this sum, or `null` when too few exist. */
export function sizeSpread(
  file: OverviewFile,
  year: number,
  total: number,
): SizeSpread | null {
  const size = officeSizeOf(total);
  if (size == null) return null;
  return (
    file.topShares.find((row) => row.year === year && row.from === size) ?? null
  );
}

/** Writes a size in words: `10_000_000` → "₱10 million to ₱100 million". */
export function sizeWords(from: number): string {
  const next = OFFICE_SIZES.find((size) => size > from);
  if (next == null) return `${formatPesos(from)} or more`;
  return `${formatPesos(from)} to ${formatPesos(next)}`;
}
