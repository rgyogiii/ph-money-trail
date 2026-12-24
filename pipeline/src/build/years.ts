import {
  type AuditAmounts,
  type AwardSummary,
  type OfficeYear,
} from "../model/records";

/**
 * Joins the three sources of an office's trail by year, newest year first.
 * A year appears when any source has it. A source with no entry for the year leaves a `null`, which a page shows
 * as an unknown.
 */
export function mergeYears(
  budgetLaw: ReadonlyMap<number, number>,
  audit: ReadonlyMap<number, AuditAmounts>,
  awards: ReadonlyMap<number, AwardSummary>,
): Array<OfficeYear> {
  const years = new Set<number>();
  for (const year of budgetLaw.keys()) years.add(year);
  for (const year of audit.keys()) years.add(year);
  for (const year of awards.keys()) years.add(year);
  const sorted = [...years].sort((left, right) => right - left);
  const result: Array<OfficeYear> = [];
  for (let i = 0, len = sorted.length; i < len; i++) {
    const year = sorted[i];
    if (year == null) continue;
    result.push({
      year,
      budgetLaw: budgetLaw.get(year) ?? null,
      audit: audit.get(year) ?? null,
      awards: awards.get(year) ?? null,
    });
  }
  return result;
}
