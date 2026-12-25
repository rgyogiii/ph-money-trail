import { officeSizeOf, type SizeSpread } from "../model/files";
import { type AwardSummary } from "../model/records";
import { spreadOf } from "../model/shares";

/** How many of an office's largest contractors count together. */
const TOP_CONTRACTORS = 5;

/** The fewest offices that can show what is typical for a size. */
const MIN_OFFICES = 30;

/** Collects how much of each office's awards its five largest contractors hold. */
export interface TopShares {
  /** Adds the years of one office. */
  add(summaries: ReadonlyMap<number, AwardSummary>): void;
  /** Gives one row for each year and size with enough offices, by year and then by size. */
  rows(): Array<SizeSpread>;
}

function shareOfTop({ top, total }: AwardSummary): number {
  let sum = 0;
  for (let i = 0; i < TOP_CONTRACTORS; i++) sum += top[i]?.total ?? 0;
  return sum / total;
}

/**
 * Makes the collector. It keeps the sizes apart, because the typical share falls as the awards of an office grow.
 * An office with five contractors or fewer always gives 100% to its largest five, so it does not count.
 */
export function createTopShares(): TopShares {
  const years = new Map<number, Map<number, Array<number>>>();

  function sharesFor(year: number, from: number): Array<number> {
    let sizes = years.get(year);
    if (sizes == null) {
      sizes = new Map();
      years.set(year, sizes);
    }
    let shares = sizes.get(from);
    if (shares == null) {
      shares = [];
      sizes.set(from, shares);
    }
    return shares;
  }

  return {
    add(summaries) {
      for (const [year, summary] of summaries) {
        const from = officeSizeOf(summary.total);
        if (from == null || summary.contractors <= TOP_CONTRACTORS) continue;
        sharesFor(year, from).push(shareOfTop(summary));
      }
    },
    rows() {
      const rows: Array<SizeSpread> = [];
      for (const [year, sizes] of years) {
        for (const [from, shares] of sizes) {
          if (shares.length < MIN_OFFICES) continue;
          const spread = spreadOf(shares);
          if (spread != null) rows.push({ year, from, ...spread });
        }
      }
      return rows.sort(
        (left, right) => left.year - right.year || left.from - right.from,
      );
    },
  };
}
