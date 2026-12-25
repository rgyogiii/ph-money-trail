/**
 * Orders two texts by their UTF-16 code units, so a sort gives the same result on every machine and in every language.
 * @example
 * compareText("a10", "a2") // → -1
 */
export function compareText(left: string, right: string): number {
  if (left === right) return 0;
  return left < right ? -1 : 1;
}
