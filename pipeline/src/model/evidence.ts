/**
 * The evidence model. Every value on a screen is a fact with a source and a date, or an unknown with a reason.
 * The application states no guess as a fact, so a missing value is never an empty cell or a zero.
 */

/** The sources a fact can come from. `person` is a visitor's own addition, which stays on that visitor's device. */
export type SourceId =
  "philgeps" | "gaa" | "coa" | "dpwh" | "budget-api" | "person";

/**
 * How a fact came to be: `published` when the source states the value, `derived` when the build computed it from
 * published values (a sum, a share), and `added` when a person added it to a case file with a citation.
 */
export type FactKind = "published" | "derived" | "added";

/** One value with its source and date. */
export interface Fact<T> {
  /** What the fact is about, for example `office:07-001`. */
  subject: string;
  /** Which property of the subject, for example `assigned`. */
  field: string;
  /** The value itself. */
  value: T;
  /** The source that states the value, or that the value was derived from. */
  source: SourceId;
  /** The day the source was retrieved, as `YYYY-MM-DD`. For an added fact, the day the person added it. */
  date: string;
  /** How the fact came to be. */
  kind: FactKind;
  /** Where in the source the value stands, for example `page 424` or an award reference. */
  locator: string | null;
  /** For a derived fact, how the build computed it. */
  method: string | null;
}

/** A value that no source states. Every screen shows it the same way: a question mark, the reason, where to get it. */
export interface Unknown {
  /** What the missing value is about. */
  subject: string;
  /** Which property of the subject is missing. */
  field: string;
  /** Why the value is missing. */
  reason: string;
  /** Where a person can get the value. */
  whereToGet: string;
}

/** A value that is either stated by a source or marked as unknown. */
export type Known<T> = Fact<T> | Unknown;

/** Tells an unknown from a fact. Only an unknown has a `reason`. */
export function isUnknown<T>(value: Known<T>): value is Unknown {
  return "reason" in value;
}

/** What a page shows in place of a contractor name that reads like a person's name. */
export const WITHHELD_NAME =
  "Name withheld: it reads like the name of a person";

/** The fixed reasons for the values that the public data never holds, each with where a person can get the value. */
export const UNKNOWN_REASONS = {
  bidders: {
    reason: "PhilGEPS does not publish the number of bidders.",
    whereToGet:
      "Ask the office's Bids and Awards Committee for the abstract of bids.",
  },
  owners: {
    reason: "Company ownership is not open in bulk.",
    whereToGet:
      "Buy the company's General Information Sheet from the Securities and Exchange Commission.",
  },
  awardAmount: {
    reason: "The award has no contract amount in the PhilGEPS export.",
    whereToGet:
      "Ask the office for the notice of award or the contract, with the award reference.",
  },
  awardYear: {
    reason:
      "The award date in the PhilGEPS export is missing or outside 2000 to 2025.",
    whereToGet: "Ask the office for the notice of award.",
  },
  contractor: {
    reason: "The award names no contractor in the PhilGEPS export.",
    whereToGet: "Ask the office for the notice of award.",
  },
  budgetLineSpending: {
    reason:
      "The spending reports have no programme code, so spending cannot be matched to one budget line.",
    whereToGet:
      "Ask the office for its Statement of Appropriations, Allotments, Obligations, Disbursements and Balances by programme.",
  },
  projectPaid: {
    reason:
      "The DPWH file holds 0 as the paid amount of every contract, so the paid amount is not published there.",
    whereToGet:
      "Open the project on the DPWH transparency portal, or ask the implementing office for the disbursement vouchers.",
  },
  projects: {
    reason:
      "This office publishes no project progress data that the build reads.",
    whereToGet: "Ask the office for its project monitoring report.",
  },
  projectsByOffice: {
    reason:
      "DPWH lists projects under its own names for its offices, and the build does not match those names to this office.",
    whereToGet: "Open the list of DPWH offices and find this office there.",
  },
  projectCosts: {
    reason: "DPWH lists no contract cost for these projects.",
    whereToGet: "Open the projects on the DPWH transparency portal.",
  },
  projectsYear: {
    reason: "The DPWH file holds no project of this year's programme.",
    whereToGet:
      "Open the DPWH transparency portal, which has the current list of projects.",
  },
  budgetNotNational: {
    reason:
      "The budget of this kind of office is in no national dataset that the build reads.",
    whereToGet:
      "Ask the office for its approved budget, or read its Annual Audit Report on the site of the Commission on Audit.",
  },
  budgetNoMatch: {
    reason:
      "The build found no budget agency whose name matches this office with enough confidence.",
    whereToGet:
      "Search the office in the national budget, or on COMPASS, the budget department's site.",
  },
  budgetOfParent: {
    reason:
      "This office has no budget line of its own in the national budget. Its money is inside the budget of the agency it belongs to.",
    whereToGet:
      "Open the page of that agency, or ask the office for its allotment for the year.",
  },
  noAwards: {
    reason:
      "PhilGEPS holds no award from this office for this year. PhilGEPS does not hold every award.",
    whereToGet:
      "Ask the office's Bids and Awards Committee for its list of awards for the year.",
  },
  awardsYear: {
    reason:
      "The award data of the build ends in 2025, and this year is after it.",
    whereToGet:
      "Ask the office's Bids and Awards Committee for its list of awards for the year.",
  },
  budgetYear: {
    reason:
      "The budget dataset covers 2020 to 2026, and this year is outside it.",
    whereToGet:
      "Read the General Appropriations Act of that year on the site of the Department of Budget and Management.",
  },
  auditAmounts: {
    reason:
      "The audit commission's annual financial report has no row that matches this office for this year.",
    whereToGet:
      "Read the office's page on COMPASS, the budget department's site.",
  },
  auditCell: {
    reason:
      "The audit commission's annual financial report has a row for this office, but the row does not state this amount.",
    whereToGet:
      "Read the office's page on COMPASS, the budget department's site.",
  },
  quarterly: {
    reason:
      "Only COMPASS has the amounts by quarter, and COMPASS states no terms of use, so the build reads no data from it.",
    whereToGet: "Read the office's page on COMPASS.",
  },
} as const satisfies Record<string, { reason: string; whereToGet: string }>;

/** The key of one fixed reason. */
export type UnknownReason = keyof typeof UNKNOWN_REASONS;

/**
 * Builds an unknown from a fixed reason, so the same missing value reads the same on every screen.
 * @example
 * unknown("award:123", "bidders", "bidders").reason // → "PhilGEPS does not publish the number of bidders."
 */
export function unknown(
  subject: string,
  field: string,
  reason: UnknownReason,
): Unknown {
  return { subject, field, ...UNKNOWN_REASONS[reason] };
}
