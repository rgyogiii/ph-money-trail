/** How the assigned and the paid money of an office changed over the years. */
import { formatPesos } from "@ph-money-trail/pipeline/model/format";
import { type OfficeYear } from "@ph-money-trail/pipeline/model/records";

/** The two amounts of one year. An unknown amount is `null`. */
export interface MoneyYear {
  year: number;
  /** The assigned amount in pesos. */
  assigned: number | null;
  /** The paid amount in pesos. */
  paid: number | null;
}

interface KnownYear {
  year: number;
  assigned: number;
  paid: number;
}

/** The years of an office on one line, and what changed between the first and the last one. */
export interface MoneyTrend {
  /** Every year from the first known one to the last. */
  rows: Array<MoneyYear>;
  title: string;
}

function knownYears(years: ReadonlyArray<OfficeYear>): Array<KnownYear> {
  const known: Array<KnownYear> = [];
  for (const { year, audit } of years) {
    if (audit?.assigned == null || audit.paid == null) continue;
    known.push({ year, assigned: audit.assigned, paid: audit.paid });
  }
  return known.sort((left, right) => left.year - right.year);
}

function unpaidOf({ assigned, paid }: KnownYear): number {
  // An audit report can show more paid out than assigned.
  return Math.max(assigned - paid, 0);
}

function titleOf(first: KnownYear, last: KnownYear): string {
  const before = unpaidOf(first);
  const after = unpaidOf(last);
  const from = formatPesos(before);
  const to = formatPesos(after);
  // A change that the written amounts do not show would read as "rose from ₱5 million to ₱5 million".
  if (from === to) {
    return `Unpaid money was ${from} in both ${first.year} and ${last.year}`;
  }
  const change = after > before ? "rose" : "fell";
  return `Unpaid money ${change} from ${from} in ${first.year} to ${to} in ${last.year}`;
}

/** Lines up the audited years of an office. One known year shows no change, so it gives `null`. */
export function moneyTrend(
  years: ReadonlyArray<OfficeYear>,
): MoneyTrend | null {
  const known = knownYears(years);
  const first = known[0];
  const last = known[known.length - 1];
  if (first == null || last == null || first === last) return null;

  // A year can have one known amount, for example an assigned amount with no audit of what was paid.
  const byYear = new Map(years.map(({ year, audit }) => [year, audit]));
  const rows: Array<MoneyYear> = [];
  for (let year = first.year; year <= last.year; year++) {
    const audit = byYear.get(year) ?? null;
    rows.push({
      year,
      assigned: audit?.assigned ?? null,
      paid: audit?.paid ?? null,
    });
  }
  return { rows, title: titleOf(first, last) };
}
