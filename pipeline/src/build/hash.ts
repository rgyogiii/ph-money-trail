import { createHash } from "node:crypto";

/**
 * Makes the id of a contractor (`c`) or of a PhilGEPS office (`o`) from its key.
 * The id is a part of the key's SHA-1 sum, so the same key gives the same address in every build.
 * @example
 * recordId("c", "abc") // → "c-a9993e3647"
 */
export function recordId(prefix: "c" | "o", key: string): string {
  const sum = createHash("sha1").update(key, "utf8").digest("hex");
  return `${prefix}-${sum.slice(0, 10)}`;
}
