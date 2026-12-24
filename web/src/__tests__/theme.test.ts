// @vitest-environment node
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const WEB = join(import.meta.dirname, "..", "..");

describe("the theme", () => {
  it.each([
    {
      file: "src/theme.css",
      digest:
        "b513a261e6003da26a41d0115918421e0019e89d50fdac9ba4da3a88bb9022a1",
    },
    {
      file: "public/theme.js",
      digest:
        "a9443f0d12abc8665866be09ac67d49129edaaf8171c8268b632088bfb7ba4df",
    },
  ])("keeps $file as the portfolio has it", ({ file, digest }) => {
    const content = readFileSync(join(WEB, file));
    expect(createHash("sha256").update(content).digest("hex")).toBe(digest);
  });
});
