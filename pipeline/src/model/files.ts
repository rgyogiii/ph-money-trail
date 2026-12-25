/**
 * The files that the build writes about its records: the search rows, the lists, the coverage table and the facts
 * about the build.
 */

import { type FlagRecord, type OfficeKind } from "./records";
import { type ShareSpread } from "./shares";

/** One office in the search index: id, name, kind, sum of awards, count of awards. */
export type OfficeSearchRow = [
  id: string,
  name: string,
  kind: OfficeKind,
  total: number,
  count: number,
];

/** One contractor in the search index: id, name, sum of awards, count of awards. */
export type ContractorSearchRow = [
  id: string,
  name: string,
  total: number,
  count: number,
];

/** One place: a province, or a district of Metro Manila, as PhilGEPS names it. */
export interface PlaceRecord {
  /** The id, made from the region and the province. */
  id: string;
  /** The region. */
  region: string;
  /** The province. */
  province: string;
  /** The count of offices in the place. */
  offices: number;
  /** The sum of the awards of those offices. */
  total: number;
}

/** One office of a place: id, name, kind, city, sum of awards, count of awards. */
export type PlaceOfficeRow = [
  id: string,
  name: string,
  kind: OfficeKind,
  city: string | null,
  total: number,
  count: number,
];

/** One project in the list of an implementing office: id, description, year, status, contract cost. */
export type ProjectListRow = [
  id: string,
  description: string,
  year: number | null,
  status: string | null,
  budget: number | null,
];

/** One implementing office of DPWH with what its projects add up to. */
export interface ProjectOffice {
  /** The office's name as DPWH prints it, for example "Pangasinan 2nd DEO". */
  name: string;
  /** The region. */
  region: string | null;
  /** The count of projects. */
  count: number;
  /** The sum of the contract costs in pesos. */
  total: number;
}

/** What the cleaning rules did, for the sources page. */
export interface CleaningFile {
  /** The count of awards that the build read. */
  read: number;
  /** The count of awards that the build kept. */
  kept: number;
  /** The count of awards whose contractor name is withheld because it reads like a person's name. */
  withheld: number;
  /** What each cleaning rule changed. */
  rules: Array<CleaningCount>;
}

/** The flags of one rule, as the flag list loads them. */
export interface FlagList {
  /** The count of all flags of the rule. */
  total: number;
  /** The strongest flags, at most 2,000. */
  flags: Array<FlagRecord>;
}

/** A budget agency with no award on PhilGEPS. */
export interface NoAwardsRow {
  /** The agency's id. */
  id: string;
  /** The agency's name. */
  name: string;
  /** The department's name. */
  departmentName: string;
  /** The amount of the budget law for the newest year of the budget dataset. */
  budgetLaw: number | null;
  /** Whether a PhilGEPS office matched the agency at all. */
  matched: boolean;
}

/**
 * One year of an agency in the overview: year, budget law, assigned, paid, sum of awards, count of awards.
 * The amounts are in pesos, and `null` is unknown.
 */
export type OverviewYear = [
  year: number,
  budgetLaw: number | null,
  assigned: number | null,
  paid: number | null,
  awardTotal: number,
  awardCount: number,
];

/** One budget agency of the overview. */
export interface OverviewAgency {
  /** The id of the agency's record, for example `a-07-001`. */
  id: string;
  /** The agency's name. */
  name: string;
  /** The id of its group. */
  groupId: string;
  /** Its years with data, oldest first. */
  years: Array<OverviewYear>;
}

/** A department, or a group of funds that the budget data files under the code of a department. */
export interface OverviewGroup {
  /** The code of the department, for example `07`, or the code and `-funds`. */
  id: string;
  /** The name that a page shows. */
  name: string;
  /** Whether the group holds funds and not offices. */
  isFund: boolean;
}

/** The sizes of offices, each as the smallest sum of awards in a year, in pesos. An office below the first has no size. */
export const OFFICE_SIZES = [10_000_000, 100_000_000, 1_000_000_000] as const;

/** Gives the size of an office with this sum of awards, or `null` when it has none: `250_000_000` → `100_000_000`. */
export function officeSizeOf(total: number): number | null {
  let size: number | null = null;
  for (const from of OFFICE_SIZES) if (total >= from) size = from;
  return size;
}

/** How much of their awards the five largest contractors hold, at the offices of one size in one year. */
export interface SizeSpread extends ShareSpread {
  /** The year. */
  year: number;
  /** The smallest sum of awards of the size, in pesos. */
  from: number;
}

/** The whole budget by group and agency, for the start screen, the department pages and the path. */
export interface OverviewFile {
  /** The groups, by id. */
  groups: Array<OverviewGroup>;
  /** The agencies, by id. */
  agencies: Array<OverviewAgency>;
  /** The awards of all offices in each year, also of offices that match no agency. */
  awards: Array<[year: number, total: number, count: number]>;
  /** What is typical for the offices of each size, by year and then by size. */
  topShares: Array<SizeSpread>;
}

/** One cell of the coverage table: how many offices of a kind have data for a step. */
export interface CoverageRow {
  /** The kind of office. */
  kind: OfficeKind;
  /** The count of offices of the kind. */
  offices: number;
  /** The count with an assigned amount. */
  assigned: number;
  /** The count with a released amount. */
  released: number;
  /** The count with a committed or paid amount. */
  spent: number;
  /** The count with awards. */
  awards: number;
  /** The count with projects. */
  projects: number;
}

/** What one cleaning rule changed. */
export interface CleaningCount {
  /** The rule's id. */
  rule: string;
  /** What the rule does, in one sentence. */
  description: string;
  /** How many awards the rule changed or removed. */
  awards: number;
}

/** One source as the build read it. */
export interface SourceSnapshot {
  /** The file the build read. */
  file: string;
  /** The day the build downloaded the file, as `YYYY-MM-DD`. */
  retrieved: string;
  /** The SHA-256 sum of the file. */
  sha256: string;
  /** The size of the file in bytes. */
  bytes: number;
}

/** The facts about one build, which every page reads first. */
export interface BuildMeta {
  /** The day of the build, as `YYYY-MM-DD`. */
  built: string;
  /** The sources as the build read them, by source id. */
  sources: Record<string, SourceSnapshot>;
  /** The counts that the start screen and the sources page show. */
  counts: {
    /** Awards after cleaning. */
    awards: number;
    /** Offices with a page. */
    offices: number;
    /** Budget agencies. */
    agencies: number;
    /** Contractors. */
    contractors: number;
    /** DPWH projects. */
    projects: number;
    /** Flags. */
    flags: number;
  };
  /** How many buckets each kind of bundle has. A page computes the bucket of an id from it. */
  buckets: {
    /** Buckets of office records. */
    offices: number;
    /** Buckets of contractor records. */
    contractors: number;
    /** Buckets of awards for each year. */
    awards: number;
    /** Buckets of project records. */
    projects: number;
    /** Buckets of the project lists of the implementing offices. */
    projectLists: number;
  };
  /** The office and year of the real example on the guide page. The budget pages open with its year. */
  example: { officeId: string; year: number } | null;
  /** The office that implements the DPWH projects. The project rules name it in a flag. */
  projectOffice: { id: string; name: string };
}
