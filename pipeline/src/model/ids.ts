/**
 * The bucket of a record id: the 32-bit FNV-1a hash of the id's UTF-16 code units, modulo the bucket count.
 * The build puts a record into the bundle of its bucket, and a page computes the same bucket to find the bundle.
 * @example
 * bucketOf("a", 64) // → 44
 */
export function bucketOf(id: string, buckets: number): number {
  let hash = 2166136261;
  for (let i = 0, len = id.length; i < len; i++) {
    hash ^= id.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  // `>>> 0` turns the signed result of `Math.imul` into the unsigned hash.
  return (hash >>> 0) % buckets;
}

/**
 * The id of a place: `p-` and a slug of its region and province.
 * @example
 * placeId("Region IV-A", "Laguna") // → "p-region-iv-a-laguna"
 */
export function placeId(region: string, province: string): string {
  const slug = `${region} ${province}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return `p-${slug}`;
}
