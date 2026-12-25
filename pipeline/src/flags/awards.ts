import { type Award, type FlagRecord } from "../model/records";
import { type OfficeRefInput } from "./budget";
import { daysBetween, largestRecords } from "./records";

/** The procurement mode that the notice rules look at. */
const PUBLIC_BIDDING = "Public Bidding";

/** The modes in which every supplier can bid. National and international competitive bidding are public biddings too. */
const OPEN_MODES: ReadonlySet<string | null> = new Set([
  PUBLIC_BIDDING,
  "National Competitive Bidding",
  "International Competitive Bidding",
]);

/** Turns the key of a contractor group into the contractor's record id. */
type ContractorId = (key: string) => string;

/** The award references a flag lists: the 50 awards with the largest amounts. */
function awardRefs(awards: ReadonlyArray<Award>): Array<string> {
  return largestRecords(
    awards,
    (award) => award.amount ?? 0,
    (award) => award.ref,
  );
}

/** Groups the awards that a rule uses by their year, with the years in ascending order. */
function groupByYear(
  awards: ReadonlyArray<Award>,
  uses: (award: Award) => boolean,
): Array<[number, Array<Award>]> {
  const years = new Map<number, Array<Award>>();
  for (let i = 0, len = awards.length; i < len; i++) {
    const award = awards[i];
    if (award == null || award.year == null || !uses(award)) continue;
    const list = years.get(award.year);
    if (list == null) years.set(award.year, [award]);
    else list.push(award);
  }
  return [...years.entries()].sort((left, right) => left[0] - right[0]);
}

/** The awards of one contractor inside a larger set, with their sum. */
interface ContractorAwards {
  /** The sum of the contract amounts. */
  total: number;
  /** The awards. */
  awards: Array<Award>;
  /** The award with the largest amount, whose spelling of the name the flag shows. */
  largest: Award;
}

/** Groups awards by contractor. Awards with no contractor are left out. */
function groupByContractor(
  awards: ReadonlyArray<Award>,
): Map<string, ContractorAwards> {
  const groups = new Map<string, ContractorAwards>();
  for (let i = 0, len = awards.length; i < len; i++) {
    const award = awards[i];
    if (award == null || award.contractorKey == null) continue;
    const amount = award.amount ?? 0;
    const group = groups.get(award.contractorKey);
    if (group == null) {
      groups.set(award.contractorKey, {
        total: amount,
        awards: [award],
        largest: award,
      });
      continue;
    }
    group.total += amount;
    group.awards.push(award);
    if (amount > (group.largest.amount ?? 0)) group.largest = award;
  }
  return groups;
}

/** The limits of the contractor-share rule: half of a year's value, in a year with 10 awards and ₱5 million. */
export const CONTRACTOR_SHARE = {
  share: 0.5,
  minAwards: 10,
  minTotal: 5_000_000,
} as const;

/**
 * Finds the contractors that received half or more of the value of an office's awards in one year.
 * A year with few awards or a small sum is left out, because one ordinary contract is half of it.
 * An award with a withheld or missing contractor name counts in the office's total, so a share is never
 * a share of the named contractors only.
 */
export function contractorShare(
  office: OfficeRefInput,
  awards: ReadonlyArray<Award>,
  contractorId: ContractorId,
): Array<FlagRecord> {
  const flags: Array<FlagRecord> = [];
  const years = groupByYear(awards, (award) => award.amount != null);
  for (let i = 0, len = years.length; i < len; i++) {
    const entry = years[i];
    if (entry == null) continue;
    const [year, list] = entry;
    if (list.length < CONTRACTOR_SHARE.minAwards) continue;
    // The total holds every award of the year. `groupByContractor` leaves out the awards with no contractor key.
    let officeTotal = 0;
    for (let j = 0, count = list.length; j < count; j++) {
      officeTotal += list[j]?.amount ?? 0;
    }
    if (officeTotal < CONTRACTOR_SHARE.minTotal) continue;
    const groups = groupByContractor(list);
    for (const [key, group] of groups) {
      const share = group.total / officeTotal;
      if (share < CONTRACTOR_SHARE.share) continue;
      const id = contractorId(key);
      flags.push({
        id: `contractor-share:${office.id}:${id}:${year}`,
        rule: "contractor-share",
        officeId: office.id,
        officeName: office.name,
        contractorId: id,
        contractorName: group.largest.contractorName,
        year,
        values: {
          share,
          contractorTotal: group.total,
          officeTotal,
          awards: group.awards.length,
          officeAwards: list.length,
        },
        records: awardRefs(group.awards),
        recordCount: group.awards.length,
        strength: share - CONTRACTOR_SHARE.share,
      });
    }
  }
  return flags;
}

/** The limits of the split-awards rule: 3 awards in 30 days, each from 90% to 100% of ₱1 million. */
export const SPLIT_AWARDS = {
  threshold: 1_000_000,
  band: 0.9,
  minAwards: 3,
  days: 30,
} as const;

/** Orders awards by award date, then by reference. */
function compareByDate(left: Award, right: Award): number {
  const leftDate = left.awardDate ?? "";
  const rightDate = right.awardDate ?? "";
  if (leftDate !== rightDate) return leftDate < rightDate ? -1 : 1;
  if (left.ref === right.ref) return 0;
  return left.ref < right.ref ? -1 : 1;
}

/** The dated awards from ₱900,000 to ₱1 million, by a mode that is no public bidding (`OPEN_MODES`). */
function awardsNearThreshold(awards: ReadonlyArray<Award>): Array<Award> {
  const floor = SPLIT_AWARDS.threshold * SPLIT_AWARDS.band;
  const near: Array<Award> = [];
  for (let i = 0, len = awards.length; i < len; i++) {
    const award = awards[i];
    if (award == null || award.awardDate == null || award.amount == null) {
      continue;
    }
    if (award.contractorKey == null || OPEN_MODES.has(award.mode)) continue;
    if (award.amount < floor || award.amount > SPLIT_AWARDS.threshold) continue;
    near.push(award);
  }
  return near;
}

/**
 * Finds groups of 3 or more awards from an office to one contractor within 30 days, each from ₱900,000 to
 * ₱1 million, by a mode that is no public bidding (`OPEN_MODES`).
 */
export function splitAwards(
  office: OfficeRefInput,
  awards: ReadonlyArray<Award>,
  contractorId: ContractorId,
): Array<FlagRecord> {
  const flags: Array<FlagRecord> = [];
  const near = awardsNearThreshold(awards);
  for (const [key, group] of groupByContractor(near)) {
    const sorted = [...group.awards].sort(compareByDate);
    let start = 0;
    const count = sorted.length;
    while (start < count) {
      const first = sorted[start];
      const firstDate = first?.awardDate ?? null;
      if (first == null || firstDate == null) break;
      let end = start + 1;
      let total = first.amount ?? 0;
      let lastDate = firstDate;
      for (; end < count; end++) {
        const next = sorted[end];
        const nextDate = next?.awardDate ?? null;
        if (next == null || nextDate == null) break;
        if (daysBetween(firstDate, nextDate) > SPLIT_AWARDS.days) break;
        total += next.amount ?? 0;
        lastDate = nextDate;
      }
      const size = end - start;
      if (size >= SPLIT_AWARDS.minAwards) {
        const id = contractorId(key);
        const members = sorted.slice(start, end);
        flags.push({
          id: `split-awards:${office.id}:${id}:${firstDate}`,
          rule: "split-awards",
          officeId: office.id,
          officeName: office.name,
          contractorId: id,
          contractorName: first.contractorName,
          year: Number(firstDate.slice(0, 4)),
          values: {
            count: size,
            total,
            days: Math.max(1, daysBetween(firstDate, lastDate)),
            firstDate,
            lastDate,
          },
          records: awardRefs(members),
          recordCount: size,
          strength: size - 2,
        });
      }
      // After a flag, the next group starts at the first award after it, so no award is in two flags.
      // A window too small to flag gives up only its first award: a later one can start a group.
      start = size >= SPLIT_AWARDS.minAwards ? end : start + 1;
    }
  }
  return flags;
}

/** The limits of the short-notice rule: 5 awards with a notice under 7 days, 20% of the year's public bidding. */
export const SHORT_NOTICE = { days: 7, minAwards: 5, share: 0.2 } as const;

/**
 * Finds the years in which an office gave many public bidding awards after a notice of fewer than 7 days.
 * An award whose closing date is before its published date is left out: its dates are an error, not a short notice.
 */
export function shortNotice(
  office: OfficeRefInput,
  awards: ReadonlyArray<Award>,
): Array<FlagRecord> {
  const flags: Array<FlagRecord> = [];
  const years = groupByYear(
    awards,
    (award) =>
      award.mode === PUBLIC_BIDDING &&
      award.publishedDate != null &&
      award.closingDate != null &&
      award.closingDate >= award.publishedDate,
  );
  for (let i = 0, len = years.length; i < len; i++) {
    const entry = years[i];
    if (entry == null) continue;
    const [year, list] = entry;
    const short: Array<Award> = [];
    let shortestDays = Number.POSITIVE_INFINITY;
    for (let j = 0, count = list.length; j < count; j++) {
      const award = list[j];
      if (award == null) continue;
      if (award.publishedDate == null || award.closingDate == null) continue;
      const days = daysBetween(award.publishedDate, award.closingDate);
      if (days >= SHORT_NOTICE.days) continue;
      short.push(award);
      if (days < shortestDays) shortestDays = days;
    }
    if (short.length < SHORT_NOTICE.minAwards) continue;
    const share = short.length / list.length;
    if (share < SHORT_NOTICE.share) continue;
    flags.push({
      id: `short-notice:${office.id}:${year}`,
      rule: "short-notice",
      officeId: office.id,
      officeName: office.name,
      contractorId: null,
      contractorName: null,
      year,
      values: { count: short.length, of: list.length, share, shortestDays },
      records: awardRefs(short),
      recordCount: short.length,
      strength: share,
    });
  }
  return flags;
}

/** The limits of the equal-to-budget part: 5 awards, 80% of the contractor's public bidding awards. */
export const AMOUNT_AT_BUDGET = { minAwards: 5, share: 0.8 } as const;

/** Flags the contractors whose public bidding awards from an office in one year mostly equal the approved budget. */
function equalToBudgetFlags(
  office: OfficeRefInput,
  year: number,
  bidding: ReadonlyArray<Award>,
  contractorId: ContractorId,
): Array<FlagRecord> {
  const flags: Array<FlagRecord> = [];
  for (const [key, group] of groupByContractor(bidding)) {
    const equal: Array<Award> = [];
    for (let i = 0, len = group.awards.length; i < len; i++) {
      const award = group.awards[i];
      if (award?.amount == null) continue;
      if (award.amount === award.approvedBudget) equal.push(award);
    }
    // An award with an unknown amount or budget counts in the share, because it can differ from the budget.
    if (equal.length < AMOUNT_AT_BUDGET.minAwards) continue;
    if (equal.length / group.awards.length < AMOUNT_AT_BUDGET.share) continue;
    const id = contractorId(key);
    flags.push({
      id: `amount-at-budget:equal:${office.id}:${id}:${year}`,
      rule: "amount-at-budget",
      officeId: office.id,
      officeName: office.name,
      contractorId: id,
      contractorName: group.largest.contractorName,
      year,
      values: { kind: "equal", count: equal.length, of: group.awards.length },
      records: awardRefs(equal),
      recordCount: equal.length,
      strength: equal.length,
    });
  }
  return flags;
}

/**
 * Finds awards with a contract amount above the approved budget, and contractors whose public bidding awards
 * from an office equal the approved budget to the peso.
 */
export function amountAtBudget(
  office: OfficeRefInput,
  awards: ReadonlyArray<Award>,
  contractorId: ContractorId,
): Array<FlagRecord> {
  const flags: Array<FlagRecord> = [];
  const years = groupByYear(awards, () => true);
  for (let i = 0, len = years.length; i < len; i++) {
    const entry = years[i];
    if (entry == null) continue;
    const [year, list] = entry;

    const above: Array<Award> = [];
    const bidding: Array<Award> = [];
    let largestExcess = 0;
    for (let j = 0, count = list.length; j < count; j++) {
      const award = list[j];
      if (award == null) continue;
      if (award.mode === PUBLIC_BIDDING) bidding.push(award);
      if (award.amount == null || award.approvedBudget == null) continue;
      const excess = award.amount - award.approvedBudget;
      if (excess > 0) {
        above.push(award);
        if (excess > largestExcess) largestExcess = excess;
      }
    }
    if (above.length > 0) {
      flags.push({
        id: `amount-at-budget:above:${office.id}:${year}`,
        rule: "amount-at-budget",
        officeId: office.id,
        officeName: office.name,
        contractorId: null,
        contractorName: null,
        year,
        values: { kind: "above", count: above.length, largestExcess },
        records: awardRefs(above),
        recordCount: above.length,
        strength: above.length,
      });
    }
    flags.push(...equalToBudgetFlags(office, year, bidding, contractorId));
  }
  return flags;
}
