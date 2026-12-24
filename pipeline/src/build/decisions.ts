import { nameKey } from "../match/normalize";
import { type BudgetAgency } from "../match/offices";
import { type Link } from "../model/records";
import { parseCsv } from "./csv";

/** One decision of the hand check: whether a PhilGEPS office belongs to a budget agency. */
export interface AgencyDecision {
  /** The office name as the file writes it. */
  office: string;
  /** The agency the decision names, or `null` when the cell is empty. */
  agencyId: string | null;
  /** `accept` keeps the build's match, `reject` removes it, `set` names the agency by hand. */
  decision: "accept" | "reject" | "set";
  /** Who decided: a person's initials, or `claude` for a decision no person has checked. */
  decidedBy: string;
  /** The reason. */
  note: string;
}

/** The link of a match that the review file sets. */
const SET_BY_HAND: Link = {
  method: "Set by hand in the review file",
  score: 1,
};

/**
 * Reads the review file `pipeline/review/agency-names.csv`: a header line, then one decision for each line.
 * The map's key is the office key, so a decision finds its office whatever the case and spacing of the name.
 */
export function readDecisions(csvText: string): Map<string, AgencyDecision> {
  const decisions = new Map<string, AgencyDecision>();
  const rows = parseCsv(csvText);
  // The first row is the header.
  for (let i = 1, len = rows.length; i < len; i++) {
    const row = rows[i];
    if (row == null) continue;
    const office = row[0] ?? "";
    if (office.trim() === "") continue;
    const decision = row[2] ?? "";
    if (decision !== "accept" && decision !== "reject" && decision !== "set") {
      throw new Error(`Unknown decision "${decision}" for ${office}`);
    }
    const agencyId = (row[1] ?? "").trim();
    decisions.set(nameKey(office), {
      office,
      agencyId: agencyId === "" ? null : agencyId,
      decision,
      decidedBy: row[3] ?? "",
      note: row[4] ?? "",
    });
  }
  return decisions;
}

/** Applies a decision of the review file to the match that the build proposes. */
export function decideAgency(
  proposed: { agency: BudgetAgency; link: Link } | null,
  decision: AgencyDecision | null,
  agencies: ReadonlyMap<string, BudgetAgency>,
): { agency: BudgetAgency; link: Link } | null {
  if (decision == null || decision.decision === "accept") return proposed;
  if (decision.decision === "reject") return null;
  let agency: BudgetAgency | null = null;
  if (decision.agencyId != null)
    agency = agencies.get(decision.agencyId) ?? null;
  if (agency == null) {
    throw new Error(
      `Unknown agency ${decision.agencyId} for ${decision.office}`,
    );
  }
  return { agency, link: SET_BY_HAND };
}
