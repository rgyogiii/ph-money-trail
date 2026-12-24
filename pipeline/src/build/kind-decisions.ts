import { nameKey } from "../match/normalize";
import { type Link, OFFICE_KINDS, type OfficeKind } from "../model/records";
import { parseCsv } from "./csv";

/** One decision of the hand check: the kind of an office, where PhilGEPS states a wrong one. */
export interface KindDecision {
  /** The office name as the file writes it. */
  office: string;
  /** The kind that the decision sets. */
  kind: OfficeKind;
  /** Who decided: a person's initials, or `claude` for a decision no person has checked. */
  decidedBy: string;
  /** The reason. */
  note: string;
}

/** The link of a kind that the review file sets. */
export const KIND_SET_BY_HAND: Link = {
  method: "Set by hand in the review file",
  score: 1,
};

function isKind(text: string): text is OfficeKind {
  return Object.hasOwn(OFFICE_KINDS, text);
}

/**
 * Reads the review file `pipeline/review/office-kinds.csv`: a header line, then one decision for each line.
 * PhilGEPS lists some cities and provinces as national agencies. A decision here corrects the kind of one office.
 */
export function readKindDecisions(csvText: string): Map<string, KindDecision> {
  const decisions = new Map<string, KindDecision>();
  const rows = parseCsv(csvText);
  // The first row is the header.
  for (let i = 1, len = rows.length; i < len; i++) {
    const row = rows[i];
    if (row == null) continue;
    const office = row[0] ?? "";
    if (office.trim() === "") continue;
    const kind = row[1] ?? "";
    if (!isKind(kind)) {
      throw new Error(`Unknown kind "${kind}" for ${office}`);
    }
    decisions.set(nameKey(office), {
      office,
      kind,
      decidedBy: row[2] ?? "",
      note: row[3] ?? "",
    });
  }
  return decisions;
}
