import { type FlagList } from "../model/files";
import {
  FLAG_RULE_IDS,
  type FlagRecord,
  type FlagRuleId,
} from "../model/records";
import { createTopList, type TopList } from "./top-list";

/** How many flags the list of one rule holds. */
export const RULE_LIST_LIMIT = 2000;

/** How many flags the record of an office holds. */
export const OFFICE_FLAG_LIMIT = 100;

/** How many flags the record of a contractor holds. */
export const CONTRACTOR_FLAG_LIMIT = 50;

function compareIds(left: FlagRecord, right: FlagRecord): number {
  if (left.id === right.id) return 0;
  return left.id < right.id ? -1 : 1;
}

/** Strongest first, then newest. The list of one rule uses it, because a strength compares only inside a rule. */
export function byStrength(left: FlagRecord, right: FlagRecord): number {
  if (left.strength !== right.strength) return right.strength - left.strength;
  const years = (right.year ?? 0) - (left.year ?? 0);
  if (years !== 0) return years;
  return compareIds(left, right);
}

/** Newest first, then strongest. The record of an office or a contractor uses it, because it mixes rules. */
export function byYear(left: FlagRecord, right: FlagRecord): number {
  const years = (right.year ?? 0) - (left.year ?? 0);
  if (years !== 0) return years;
  if (left.strength !== right.strength) return right.strength - left.strength;
  return compareIds(left, right);
}

/** Collects the flags of a build without holding all of them. */
export interface FlagBook {
  /** Adds flags. `agencyRecordId` names the budget agency whose page also lists them. */
  add(flags: ReadonlyArray<FlagRecord>, agencyRecordId: string | null): void;
  /** The flags that the page of a budget agency lists, with the count of all of them. */
  forAgency(recordId: string): { flags: Array<FlagRecord>; count: number };
  /** The flags that name a contractor, with the count of all of them. */
  forContractor(id: string): { flags: Array<FlagRecord>; count: number };
  /** The list of each rule. */
  lists(): Map<FlagRuleId, FlagList>;
  /** The count of all flags added. */
  total(): number;
}

function listOf(list: TopList<FlagRecord> | undefined): {
  flags: Array<FlagRecord>;
  count: number;
} {
  if (list == null) return { flags: [], count: 0 };
  return { flags: list.items(), count: list.total() };
}

/** Makes an empty flag book. */
export function createFlagBook(): FlagBook {
  const rules = new Map<FlagRuleId, TopList<FlagRecord>>();
  for (let i = 0, len = FLAG_RULE_IDS.length; i < len; i++) {
    const rule = FLAG_RULE_IDS[i];
    if (rule != null)
      rules.set(rule, createTopList(RULE_LIST_LIMIT, byStrength));
  }
  const agencies = new Map<string, TopList<FlagRecord>>();
  const contractors = new Map<string, TopList<FlagRecord>>();
  let count = 0;

  function addTo(
    lists: Map<string, TopList<FlagRecord>>,
    key: string,
    limit: number,
    flag: FlagRecord,
  ) {
    let list = lists.get(key);
    if (list == null) {
      list = createTopList(limit, byYear);
      lists.set(key, list);
    }
    list.add(flag);
  }

  return {
    add(flags, agencyRecordId) {
      for (let i = 0, len = flags.length; i < len; i++) {
        const flag = flags[i];
        if (flag == null) continue;
        count += 1;
        rules.get(flag.rule)?.add(flag);
        if (agencyRecordId != null) {
          addTo(agencies, agencyRecordId, OFFICE_FLAG_LIMIT, flag);
        }
        if (flag.contractorId != null) {
          addTo(contractors, flag.contractorId, CONTRACTOR_FLAG_LIMIT, flag);
        }
      }
    },
    forAgency(recordId) {
      return listOf(agencies.get(recordId));
    },
    forContractor(id) {
      return listOf(contractors.get(id));
    },
    lists() {
      const result = new Map<FlagRuleId, FlagList>();
      for (const [rule, list] of rules) {
        result.set(rule, { total: list.total(), flags: list.items() });
      }
      return result;
    },
    total() {
      return count;
    },
  };
}
