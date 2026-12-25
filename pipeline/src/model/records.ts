/**
 * The records that the build writes and the screens read.
 * A record holds plain values. The bundle that carries it names the source and the day the source was retrieved.
 */

/** The kinds of office, with the words a screen shows for each. */
export const OFFICE_KINDS = {
  "national-agency": "National agency",
  "state-university": "State university or college",
  "government-corporation": "Government corporation",
  "local-government": "Province, city or municipality",
  barangay: "Barangay",
  unclassified: "Office of a kind the data does not state",
} as const satisfies Record<string, string>;

/** The key of one kind of office. */
export type OfficeKind = keyof typeof OFFICE_KINDS;

/** The first and last year that the award data covers. An award date outside them is treated as unknown. */
export const AWARD_YEARS = { first: 2000, last: 2025 } as const;

/** The years that the budget dataset covers. */
export const BUDGET_YEARS = { first: 2020, last: 2026 } as const;

/** One award after the cleaning rules. A `null` is an unknown, never a zero. */
export interface Award {
  /** The award reference of PhilGEPS. One reference names one award. */
  ref: string;
  /** The office's name in upper case with single spaces, which groups the rows of one office. */
  officeKey: string;
  /** The office's name as PhilGEPS prints it. */
  officeName: string;
  /** The title of the award, or of its notice. */
  title: string | null;
  /** The key that groups the spellings of one contractor. */
  contractorKey: string | null;
  /** The contractor's name as PhilGEPS prints it. */
  contractorName: string | null;
  /** The contract amount in pesos. */
  amount: number | null;
  /** The approved budget of the contract in pesos. */
  approvedBudget: number | null;
  /** The award date as `YYYY-MM-DD`. */
  awardDate: string | null;
  /** The year of the award date. */
  year: number | null;
  /** The day the bid notice was published, as `YYYY-MM-DD`. */
  publishedDate: string | null;
  /** The closing date of the bid notice, as `YYYY-MM-DD`. */
  closingDate: string | null;
  /** The procurement mode, for example "Public Bidding". */
  mode: string | null;
  /** How many line items the award has. */
  lineItems: number;
}

/**
 * One award as a bundle stores it: a tuple, because a bundle holds many thousands of awards.
 * The order is: reference, title, contractor id, contractor name, amount, approved budget, award date, notice date,
 * closing date, procurement mode.
 */
export type AwardRow = [
  ref: string,
  title: string | null,
  contractorId: string | null,
  contractorName: string | null,
  amount: number | null,
  approvedBudget: number | null,
  awardDate: string | null,
  publishedDate: string | null,
  closingDate: string | null,
  mode: string | null,
];

/** A link between two records, with how the build made it. A link is never shown without its method. */
export interface Link {
  /** The method that made the link, in plain words, for example "Same name after normalizing". */
  method: string;
  /** How sure the method is, from 0 to 1. A published code gives 1. */
  score: number;
}

/** The four amounts of an office for one year, from the audit commission's annual financial report. */
export interface AuditAmounts {
  /** Assigned: the appropriations. */
  assigned: number | null;
  /** Released: the allotments. */
  released: number | null;
  /** Committed: the obligations. */
  committed: number | null;
  /** Paid: the disbursements. */
  paid: number | null;
  /** The page of the report that holds the row. */
  page: number | null;
  /** The agency's name as the report prints it. */
  printedName: string;
}

/** A contractor's share of an office's awards in one year. */
export interface ContractorShare {
  /** The contractor's id. */
  id: string;
  /** The contractor's name. */
  name: string;
  /** The sum of the contract amounts in pesos. */
  total: number;
  /** The count of awards. */
  count: number;
}

/** What an office's posted awards add up to in one year. */
export interface AwardSummary {
  /** The sum of the known contract amounts in pesos. */
  total: number;
  /** The count of awards. */
  count: number;
  /** The count of different named contractors. */
  contractors: number;
  /** The count of awards with a withheld or missing contractor name. They are in `count` and in no contractor. */
  unnamed: number;
  /** The count of awards with no known amount. They are in `count` and not in `total`. */
  unknownAmount: number;
  /** The ten contractors with the largest sums. */
  top: Array<ContractorShare>;
  /**
   * The largest awards: ten for a budget agency, three for an office of PhilGEPS.
   * An office of PhilGEPS has all of its awards in the awards bundle of the year, so its record carries few.
   */
  largest: Array<AwardRow>;
}

/** One year of an office's trail. */
export interface OfficeYear {
  /** The year. */
  year: number;
  /** The amount of the budget law for the office, from the budget dataset. */
  budgetLaw: number | null;
  /** The four amounts of the audit commission's report. */
  audit: AuditAmounts | null;
  /** The awards the office posted on PhilGEPS. */
  awards: AwardSummary | null;
}

/** The budget agency that an office is, or belongs to. */
export interface BudgetAgencyRef {
  /** The agency's id in the Budget API, for example `07-001`. */
  id: string;
  /** The agency's name in the budget. */
  name: string;
  /** The department's code, for example `07`. */
  departmentId: string;
  /** The department's name. */
  departmentName: string;
}

/** A short pointer to another office. */
export interface OfficeRef {
  /** The office's id. */
  id: string;
  /** The office's name. */
  name: string;
  /** The sum of its awards over all years. */
  total: number;
  /** The count of its awards over all years. */
  count: number;
}

/** The DPWH projects of one programme year. */
export interface ProjectYear {
  /** The year of the infrastructure programme. */
  year: number;
  /** The count of projects. */
  count: number;
  /** The sum of the contract costs in pesos. */
  total: number;
}

/** Where an office is, as PhilGEPS states it. */
export interface Place {
  /** The region. */
  region: string | null;
  /** The province. */
  province: string | null;
  /** The city or municipality. */
  city: string | null;
}

/** One office: a budget agency, or one office name of PhilGEPS. */
export interface OfficeRecord {
  /** `a-07-001` for a budget agency, `o-` and ten characters for an office name of PhilGEPS. */
  id: string;
  /** The name a screen shows. */
  name: string;
  /** The kind of office. */
  kind: OfficeKind;
  /** How the build knows the kind. */
  kindLink: Link;
  /** The budget agency, when the office is one or belongs to one. */
  agency: BudgetAgencyRef | null;
  /** How the build matched the office to the budget agency. */
  agencyLink: Link | null;
  /** For a budget agency, how the build matched it to its row in the audit report. */
  auditLink: Link | null;
  /** For a budget agency: the PhilGEPS offices that belong to it, largest first, at most 200. */
  members: Array<OfficeRef>;
  /** The count of all PhilGEPS offices that belong to the agency. */
  memberCount: number;
  /** Where the office is. */
  place: Place | null;
  /** Whether the office has DPWH projects in the project data. */
  hasProjects: boolean;
  /** For the office that implements the DPWH projects: what the projects of each programme year add up to, newest first. */
  projectYears: Array<ProjectYear>;
  /** The years with any data, newest first. */
  years: Array<OfficeYear>;
  /** The count of awards whose year is unknown. They are in no year above. */
  undatedAwards: number;
  /** The patterns found for this office and for the offices that belong to it, newest first, at most 100. */
  flags: Array<FlagRecord>;
  /** The count of all patterns found for this office. */
  flagCount: number;
}

/** The ids of the flag rules. */
export const FLAG_RULE_IDS = [
  "low-spending",
  "year-end-rush",
  "contractor-share",
  "split-awards",
  "short-notice",
  "amount-at-budget",
  "complete-not-finished",
  "many-projects",
] as const;

/** The id of one flag rule. */
export type FlagRuleId = (typeof FLAG_RULE_IDS)[number];

/** One pattern that a rule found. A flag is a pattern, not a finding, and it names an office or a company, never a person. */
export interface FlagRecord {
  /** The rule and the subject, for example `contractor-share:o-1a2b3c4d5e:c-9f8e7d6c5b:2024`. */
  id: string;
  /** The rule that found the pattern. */
  rule: FlagRuleId;
  /** The office the pattern is about. */
  officeId: string;
  /** The office's name. */
  officeName: string;
  /** The contractor the pattern is about. The two budget rules name no contractor. */
  contractorId: string | null;
  /** The contractor's name. */
  contractorName: string | null;
  /** The year of the pattern. */
  year: number | null;
  /** The numbers that the rule's sentence states. */
  values: Record<string, number | string>;
  /** The records the rule used: award references or contract ids, at most 50. */
  records: Array<string>;
  /** The count of all records the rule used. */
  recordCount: number;
  /** How far the pattern is above the rule's limit. The flag list sorts by it. */
  strength: number;
}

/** A contractor's awards from one office. */
export interface ContractorOffice {
  /** The office's id. */
  id: string;
  /** The office's name. */
  name: string;
  /** The sum of the contract amounts in pesos. */
  total: number;
  /** The count of awards. */
  count: number;
  /** The first year with an award. */
  firstYear: number | null;
  /** The last year with an award. */
  lastYear: number | null;
}

/** A name that may be the same contractor. The build never merges it. */
export interface PossibleMatch {
  /** The other contractor's id. */
  id: string;
  /** The other contractor's name. */
  name: string;
  /** How alike the two names are, from 0 to 1. */
  score: number;
}

/** The line of the national budget that carries the title of a project. */
export interface ProjectBudgetLine {
  /** The title of the budget line as the budget prints it. */
  title: string;
  /** The year of the budget law. */
  year: number;
  /** The amount of the line in pesos. */
  amount: number;
  /** How the build found the line. */
  link: Link;
}

/** One partner of a joint venture that DPWH names as the contractor of a project. */
export interface ProjectPartner {
  /** The partner's name as DPWH prints it, or the words that withhold a person's name. */
  name: string;
  /** The partner's page, when the name matches a PhilGEPS contractor. */
  contractorId: string | null;
  link: Link | null;
}

/** One DPWH project, as the project data states it. */
export interface ProjectRecord {
  /** The contract id of DPWH. */
  id: string;
  description: string;
  /** The kind of work, for example "Roads". */
  category: string | null;
  /** The status as DPWH states it, for example "Completed". */
  status: string | null;
  /** The contract cost in pesos. */
  budget: number | null;
  /** The progress in percent. */
  progress: number | null;
  /** The contractor's name as DPWH prints it. */
  contractorName: string | null;
  /** The contractor's page, when the name matches a PhilGEPS contractor. */
  contractorId: string | null;
  contractorLink: Link | null;
  /** The partners of a joint venture, in the order of the name. A project with one contractor has none. */
  partners: Array<ProjectPartner>;
  /** The implementing office, for example "Pangasinan 2nd DEO". */
  office: string | null;
  region: string | null;
  /** The start date as `YYYY-MM-DD`. */
  startDate: string | null;
  /** The completion date as `YYYY-MM-DD`. */
  completionDate: string | null;
  /** The date the contract expires, as `YYYY-MM-DD`. */
  expiryDate: string | null;
  /** The year of the infrastructure programme. */
  year: number | null;
  /** The programme, for example "Regular Infra". */
  program: string | null;
  /** The source of funds as DPWH prints it, for example "Regular Infra - GAA 2025 OO-1". */
  fundSource: string | null;
  /** The budget line with the title of the project, or `null` when no single line of its year has it. */
  budgetLine: ProjectBudgetLine | null;
  /** The count of bidders that DPWH lists. */
  bidders: number | null;
}

/** A contractor's DPWH projects. */
export interface ContractorProjects {
  count: number;
  /** The sum of the contract costs in pesos. */
  total: number;
  /** The count of projects that DPWH marks as on-going. */
  ongoing: number;
  /** The twenty largest projects. */
  largest: Array<ProjectRecord>;
  /** How the build matched the DPWH name to this contractor. */
  link: Link;
}

/** One contractor across every office. */
export interface ContractorRecord {
  /** `c-` and ten characters. */
  id: string;
  /** The most frequent spelling. */
  name: string;
  /** Every spelling the build grouped, with the count of awards under it. */
  spellings: Array<{ name: string; count: number }>;
  /** The sum of the known contract amounts in pesos. */
  total: number;
  /** The count of awards. */
  count: number;
  /** The count of awards with no known amount. */
  unknownAmount: number;
  /** The sums by year, newest first. */
  years: Array<{ year: number; total: number; count: number }>;
  /** The offices that awarded to the contractor, largest first, at most 300. */
  offices: Array<ContractorOffice>;
  /** The count of all offices that awarded to the contractor. */
  officeCount: number;
  /** The ten largest awards, each with the office's id in front. */
  largest: Array<{ officeId: string; officeName: string; award: AwardRow }>;
  /** Names that may be the same contractor. */
  possible: Array<PossibleMatch>;
  /** The partners that PhilGEPS names in a joint venture with the contractor, most frequent first, at most 30. */
  partners: Array<{ id: string | null; name: string; count: number }>;
  /** The DPWH projects under the contractor's name alone. */
  projects: ContractorProjects | null;
  /** The DPWH projects that name the contractor with partners. Each cost is of the whole project, not of its part. */
  jointProjects: ContractorProjects | null;
  /** The patterns found for this contractor, newest first, at most 50. */
  flags: Array<FlagRecord>;
  /** The count of all patterns found for this contractor. */
  flagCount: number;
}
