import { type FlagRecord } from "../model/records";

/** The office that a rule looks at. */
export interface OfficeRefInput {
  /** The office's id. */
  id: string;
  /** The office's name. */
  name: string;
}

/** The released and paid amounts of an office for one year. */
export interface YearAmounts {
  /** The year. */
  year: number;
  /** The amount released to the office. */
  released: number | null;
  /** The amount the office paid out. */
  paid: number | null;
}

/** The limits of the low-spending rule: a paid share below 60%, in 3 years in a row. */
export const LOW_SPENDING = { share: 0.6, years: 3 } as const;

/** Makes the flag for one run of low years. `run` holds the years in ascending order. */
function lowSpendingFlag(
  office: OfficeRefInput,
  run: ReadonlyArray<{ year: number; share: number }>,
): FlagRecord {
  let lowestShare = Number.POSITIVE_INFINITY;
  let sum = 0;
  const records: Array<string> = [];
  for (let i = 0, len = run.length; i < len; i++) {
    const entry = run[i];
    if (entry == null) continue;
    if (entry.share < lowestShare) lowestShare = entry.share;
    sum += entry.share;
    records.push(String(entry.year));
  }
  const averageShare = sum / run.length;
  const firstYear = run[0]?.year ?? 0;
  const lastYear = run[run.length - 1]?.year ?? 0;
  return {
    id: `low-spending:${office.id}:${lastYear}`,
    rule: "low-spending",
    officeId: office.id,
    officeName: office.name,
    contractorId: null,
    contractorName: null,
    year: lastYear,
    values: {
      years: run.length,
      firstYear,
      lastYear,
      lowestShare,
      averageShare,
    },
    records,
    recordCount: run.length,
    strength: LOW_SPENDING.share - averageShare,
  };
}

/**
 * Finds every run of 3 or more years in a row in which the office paid out less than 60% of the money released to it.
 * A year with an unknown amount ends a run, because an unknown is not a low share.
 */
export function lowSpending(
  office: OfficeRefInput,
  years: ReadonlyArray<YearAmounts>,
): Array<FlagRecord> {
  const low: Array<{ year: number; share: number }> = [];
  for (let i = 0, len = years.length; i < len; i++) {
    const entry = years[i];
    if (entry == null || entry.released == null || entry.paid == null) continue;
    if (entry.released <= 0) continue;
    const share = entry.paid / entry.released;
    if (share < LOW_SPENDING.share) low.push({ year: entry.year, share });
  }
  low.sort((left, right) => left.year - right.year);

  const flags: Array<FlagRecord> = [];
  let run: Array<{ year: number; share: number }> = [];
  for (let i = 0, len = low.length; i < len; i++) {
    const entry = low[i];
    if (entry == null) continue;
    const previous = run[run.length - 1];
    // A gap in the calendar years ends the run: the year between was missing, unknown or not low.
    if (previous != null && entry.year !== previous.year + 1) {
      if (run.length >= LOW_SPENDING.years) {
        flags.push(lowSpendingFlag(office, run));
      }
      run = [];
    }
    run.push(entry);
  }
  if (run.length >= LOW_SPENDING.years) {
    flags.push(lowSpendingFlag(office, run));
  }
  return flags;
}

/** The amount an office committed in one quarter of a year. */
export interface QuarterAmounts {
  /** The year. */
  year: number;
  /** The quarter of the year. */
  quarter: 1 | 2 | 3 | 4;
  /** The amount committed in the quarter. */
  committed: number;
}

/** The limit of the year-end rule: half of a year's commitments in its last quarter. */
export const YEAR_END_RUSH = { share: 0.5 } as const;

/**
 * Finds the years in which the office made half or more of its commitments in the last quarter.
 * The build does not run this rule: no source with stated terms of use has the amounts by quarter.
 */
export function yearEndRush(
  office: OfficeRefInput,
  quarters: ReadonlyArray<QuarterAmounts>,
): Array<FlagRecord> {
  const byYear = new Map<number, Map<number, number>>();
  for (let i = 0, len = quarters.length; i < len; i++) {
    const entry = quarters[i];
    if (entry == null) continue;
    let amounts = byYear.get(entry.year);
    if (amounts == null) {
      amounts = new Map<number, number>();
      byYear.set(entry.year, amounts);
    }
    amounts.set(entry.quarter, entry.committed);
  }

  const flags: Array<FlagRecord> = [];
  const years = [...byYear.keys()].sort((left, right) => left - right);
  for (let i = 0, len = years.length; i < len; i++) {
    const year = years[i];
    if (year == null) continue;
    const amounts = byYear.get(year);
    if (amounts == null || amounts.size < 4) continue;
    let yearTotal = 0;
    for (const committed of amounts.values()) yearTotal += committed;
    if (yearTotal <= 0) continue;
    const lastQuarter = amounts.get(4) ?? 0;
    const share = lastQuarter / yearTotal;
    if (share < YEAR_END_RUSH.share) continue;
    flags.push({
      id: `year-end-rush:${office.id}:${year}`,
      rule: "year-end-rush",
      officeId: office.id,
      officeName: office.name,
      contractorId: null,
      contractorName: null,
      year,
      values: { share, lastQuarter, yearTotal },
      records: [],
      recordCount: 0,
      strength: share - YEAR_END_RUSH.share,
    });
  }
  return flags;
}
