import { contractorGroupKey } from "../match/normalize";
import { type Link } from "../model/records";

/** A part of a name in round brackets, such as "(FORMERLY: ...)". */
const BRACKETS = /\([^()]*\)/g;

/**
 * Finds the PhilGEPS contractor that a DPWH contractor name means.
 * The two sources share no code for a company, so the name is the only link: first the whole name, then the name
 * without its bracketed parts, with a lower score.
 */
export function linkProjectContractor(
  name: string | null,
  contractors: ReadonlyMap<string, string>,
): { id: string; link: Link } | null {
  if (name == null) return null;
  const whole = contractors.get(contractorGroupKey(name));
  if (whole != null) {
    return {
      id: whole,
      link: { method: "Same name after normalizing", score: 1 },
    };
  }
  const plain = contractors.get(
    contractorGroupKey(name.replace(BRACKETS, " ")),
  );
  if (plain == null) return null;
  return {
    id: plain,
    link: {
      method: "Same name after normalizing, without the text in brackets",
      score: 0.9,
    },
  };
}
