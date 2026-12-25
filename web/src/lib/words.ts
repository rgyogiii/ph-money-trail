import {
  formatCount,
  formatPercent,
  formatPesos,
} from "@ph-money-trail/pipeline/model/format";

/**
 * Writes a count with its noun. The plural is the singular with an `s` unless one is given.
 * @example
 * countOf(1204, "award") // → "1,204 awards"
 * countOf(1, "agency", "agencies") // → "1 agency"
 */
export function countOf(
  count: number,
  singular: string,
  plural: string = `${singular}s`,
): string {
  return `${formatCount(count)} ${count === 1 ? singular : plural}`;
}

// A day has no time zone. The formatter reads it as midnight in UTC, so every computer writes the same day.
const DAY = new Intl.DateTimeFormat("en-US", {
  dateStyle: "long",
  timeZone: "UTC",
});

/**
 * Writes a day in words. A text that is no day stays as it is, because a stored case file can hold any text.
 * @example
 * formatDay("2026-12-24") // → "December 24, 2026"
 */
export function formatDay(iso: string): string {
  const day = new Date(iso);
  return Number.isNaN(day.getTime()) ? iso : DAY.format(day);
}

/** Ends a sentence.Many names end with a period, for example "INC.", and the sentence needs only one. */
export function ended(text: string): string {
  return text.endsWith(".") ? text : `${text}.`;
}

/**
 * States which share of the assigned money was paid out. The words stand beside a bar of that share.
 * @example
 * paidWords(0.53) // → "53% paid out"
 */
export function paidWords(share: number | null): string {
  if (share == null) return "paid out: unknown";
  return `${formatPercent(share)} paid out`;
}

/**
 * States a count of awards and their sum. The build adds 0 for an award with no amount, so a sum of 0 is an unknown.
 * @example
 * awardsNote(3_200_000_000, 1204) // → "1,204 awards worth ₱3.2 billion"
 * awardsNote(0, 3) // → "3 awards with no known amount"
 */
export function awardsNote(total: number, count: number): string {
  const awards = countOf(count, "award");
  if (total <= 0) return `${awards} with no known amount`;
  return `${awards} worth ${formatPesos(total)}`;
}
