import { describe, expect, it } from "vitest";
import { agencyRecordId, bucketOf, isAgencyRecord } from "../ids";

describe("bucketOf", () => {
  it.each([
    { id: "a", bucket: 44 },
    { id: "foobar", bucket: 40 },
    { id: "", bucket: 5 },
  ])("puts $id in bucket $bucket of 64", ({ id, bucket }) => {
    expect(bucketOf(id, 64)).toBe(bucket);
  });

  it("hashes each UTF-16 code unit, so a surrogate pair counts as two units", () => {
    // Worked by hand from the FNV-1a steps for the units 0xD83D and 0xDE00, modulo 64.
    expect(bucketOf("\u{1F600}", 64)).toBe(56);
  });

  it.each([1, 7, 64, 256])(
    "returns an integer below the bucket count %i",
    (buckets) => {
      for (const id of ["a-07-001", "o-1a2b3c4d5e", "c-9f8e7d6c5b", "Peña"]) {
        const bucket = bucketOf(id, buckets);
        expect(Number.isInteger(bucket)).toBe(true);
        expect(bucket).toBeGreaterThanOrEqual(0);
        expect(bucket).toBeLessThan(buckets);
      }
    },
  );

  it("gives the same id the same bucket", () => {
    expect(bucketOf("o-1a2b3c4d5e", 128)).toBe(bucketOf("o-1a2b3c4d5e", 128));
  });
});

describe("agencyRecordId", () => {
  it("puts a- before the agency id", () => {
    expect(agencyRecordId("18-001")).toBe("a-18-001");
  });
});

describe("isAgencyRecord", () => {
  it.each([
    { recordId: "a-18-001", expected: true },
    { recordId: "o-1a2b3c4d5e", expected: false },
    { recordId: "c-1a2b3c4d5e", expected: false },
    { recordId: "", expected: false },
  ])("is $expected for '$recordId'", ({ recordId, expected }) => {
    expect(isAgencyRecord(recordId)).toBe(expected);
  });
});
