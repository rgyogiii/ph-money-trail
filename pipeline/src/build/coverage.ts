import { type CoverageRow } from "../model/files";
import {
  OFFICE_KINDS,
  type OfficeKind,
  type OfficeRecord,
} from "../model/records";

/**
 * Counts, for each kind of office, how many offices have data for each step of the trail.
 * The sources page shows the table, so a reader sees which steps are unknown for most offices.
 */
export function coverageTable(
  offices: Iterable<OfficeRecord>,
): Array<CoverageRow> {
  const rows = new Map<OfficeKind, CoverageRow>();
  for (const key in OFFICE_KINDS) {
    const kind = key as OfficeKind;
    rows.set(kind, {
      kind,
      offices: 0,
      assigned: 0,
      released: 0,
      spent: 0,
      awards: 0,
      projects: 0,
    });
  }
  for (const office of offices) {
    const row = rows.get(office.kind);
    if (row == null) continue;
    let assigned = false;
    let released = false;
    let spent = false;
    let awards = false;
    for (let i = 0, len = office.years.length; i < len; i++) {
      const year = office.years[i];
      if (year == null) continue;
      if (year.budgetLaw != null) assigned = true;
      if (year.awards != null && year.awards.count > 0) awards = true;
      if (year.audit == null) continue;
      if (year.audit.assigned != null) assigned = true;
      if (year.audit.released != null) released = true;
      if (year.audit.committed != null || year.audit.paid != null) spent = true;
    }
    row.offices += 1;
    if (assigned) row.assigned += 1;
    if (released) row.released += 1;
    if (spent) row.spent += 1;
    if (awards) row.awards += 1;
    if (office.hasProjects) row.projects += 1;
  }
  return [...rows.values()];
}
