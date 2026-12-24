import { describe, expect, it } from "vitest";
import { recordId } from "../hash";

describe("recordId", () => {
  it.each([
    { prefix: "c" as const, key: "abc", id: "c-a9993e3647" },
    { prefix: "o" as const, key: "abc", id: "o-a9993e3647" },
    { prefix: "c" as const, key: "", id: "c-da39a3ee5e" },
  ])("joins $prefix and the SHA-1 start of '$key'", ({ prefix, key, id }) => {
    expect(recordId(prefix, key)).toBe(id);
  });

  it("hashes the key as UTF-8", () => {
    expect(recordId("c", "Ñ")).toBe("c-7dd63d87e9");
  });
});
