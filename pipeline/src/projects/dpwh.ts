import { type ProjectRecord } from "../model/records";

/** One contract of the DPWH transparency data, with the columns the build reads. */
export interface DpwhRow {
  /** The contract id. */
  contractId: string;
  /** What the project is. */
  description: string | null;
  /** The kind of work. */
  category: string | null;
  /** The status, for example "Completed". */
  status: string | null;
  /** The contract cost in pesos. */
  budget: number | null;
  /** The progress in percent. */
  progress: number | null;
  /** The contractor's name, with its DPWH number in brackets at the end. " / " stands between two partners. */
  contractor: string | null;
  /** The implementing office, for example "Pangasinan 2nd DEO". DPWH puts it in the province column. */
  province: string | null;
  /** The region. */
  region: string | null;
  /** The start date as `YYYY-MM-DD`. */
  startDate: string | null;
  /** The completion date as `YYYY-MM-DD`. */
  completionDate: string | null;
  /** The date the contract expires, as `YYYY-MM-DD`. */
  expiryDate: string | null;
  /** The year of the infrastructure programme, as text. */
  infraYear: string | null;
  /** The programme. */
  programName: string | null;
  /** The budget line that funds the project. */
  sourceOfFunds: string | null;
  /** The count of listed bidders. */
  bidders: number | null;
}

/** The number in brackets that DPWH adds to a contractor's name: "(123)", "([REVOKED] 123)" or "(OECO_123)". */
const TRAILING_NUMBER = /\s*\((?:\[REVOKED\] |OECO_)?\d+\)$/;

/** What stands between the partners of a joint venture. A slash without spaces is part of a name: "A/B TRADING". */
const BETWEEN_PARTNERS = " / ";

/** A year of four digits. */
const YEAR = /^\d{4}$/;

/** Trims a text and turns a blank into `null`. */
function textOrNull(text: string | null): string | null {
  if (text == null) return null;
  const trimmed = text.trim();
  if (trimmed === "") return null;
  return trimmed;
}

/**
 * Removes the DPWH number from the name of a contractor, and from each partner of a joint venture.
 * @example
 * dpwhContractorName("LUNTIAN BUILDERS (12345)") // → "LUNTIAN BUILDERS"
 */
export function dpwhContractorName(contractor: string | null): string | null {
  if (contractor == null) return null;
  const names: Array<string> = [];
  for (const part of contractor.split(BETWEEN_PARTNERS)) {
    const name = textOrNull(part.trim().replace(TRAILING_NUMBER, ""));
    if (name != null) names.push(name);
  }
  return textOrNull(joinPartners(names));
}

/** Writes the names of partners as one contractor name, as DPWH does. */
export function joinPartners(names: ReadonlyArray<string>): string {
  return names.join(BETWEEN_PARTNERS);
}

/**
 * Splits the name of a joint venture into its partners. A name of one contractor gives an empty list.
 * @example
 * partnerNames("LUNTIAN BUILDERS / MABINI TRADING") // → ["LUNTIAN BUILDERS", "MABINI TRADING"]
 */
export function partnerNames(contractorName: string | null): Array<string> {
  const names = contractorName?.split(BETWEEN_PARTNERS) ?? [];
  return names.length > 1 ? names : [];
}

/** Maps one DPWH contract to a project record. A blank, a zero cost and a zero count of bidders become unknowns. */
export function dpwhProject(row: DpwhRow): ProjectRecord {
  let year: number | null = null;
  const infraYear = textOrNull(row.infraYear);
  if (infraYear != null && YEAR.test(infraYear)) year = Number(infraYear);
  let budget = row.budget;
  if (budget != null && budget <= 0) budget = null;
  let bidders = row.bidders;
  if (bidders === 0) bidders = null;
  return {
    id: row.contractId,
    description: (row.description ?? "").trim(),
    category: textOrNull(row.category),
    status: textOrNull(row.status),
    budget,
    progress: row.progress,
    contractorName: dpwhContractorName(row.contractor),
    contractorId: null,
    contractorLink: null,
    // The build fills it once it knows the contractors.
    partners: [],
    office: textOrNull(row.province),
    region: textOrNull(row.region),
    startDate: row.startDate,
    completionDate: row.completionDate,
    expiryDate: row.expiryDate,
    year,
    program: textOrNull(row.programName),
    fundSource: textOrNull(row.sourceOfFunds),
    // The build fills it once it has read the budget lines.
    budgetLine: null,
    bidders,
  };
}
