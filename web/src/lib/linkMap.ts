/** What the graph of an office or a contractor draws: how thick each line is, where it ends, and which year it shows. */
import { type OfficeRecord } from "@ph-money-trail/pipeline/model/records";
import { defaultYear } from "./trail";

/** How many linked records the graph draws. More lines than this cannot be told apart. */
export const MAX_LINKS = 12;

/** The thinnest and the thickest line, in pixels. */
const WIDTHS = { min: 2, max: 14 } as const;

/**
 * The thickness of a line in pixels, on one scale for all lines of a graph.
 * The build adds 0 for an award with no amount, so a sum of 0 is an unknown and gives `null`.
 * @example
 * lineWidth(50, 100) // → 8
 * lineWidth(0, 100) // → null
 */
export function lineWidth(total: number, largest: number): number | null {
  if (total <= 0) return null;
  return WIDTHS.min + (WIDTHS.max - WIDTHS.min) * (total / largest);
}

/**
 * The middle of a row, in percent of the height of all rows. The rows are equally tall, so a line finds the end
 * of its row without a measurement on the page.
 */
export function rowMiddle(index: number, count: number): number {
  return ((index + 0.5) / count) * 100;
}

/**
 * Picks the year that the graph of an office opens with: the newest year with a named contractor.
 * The office page can open on a newer year, because that page also has the budget and the audit report to show.
 */
export function graphYear(office: OfficeRecord): number | null {
  for (let i = 0, len = office.years.length; i < len; i++) {
    const entry = office.years[i];
    if (entry?.awards != null && entry.awards.top.length > 0) return entry.year;
  }
  return defaultYear(office);
}
