import { formatCount } from "@ph-money-trail/pipeline/model/format";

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
