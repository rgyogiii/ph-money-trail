import { describe, expect, it } from "vitest";
import { decodeEntities } from "../text";

describe("decodeEntities", () => {
  it.each([
    { text: "A &amp; B", decoded: "A & B" },
    { text: "LUNTIAN&nbsp;BUILDERS", decoded: "LUNTIAN BUILDERS" },
    {
      text: "Supply of &quot;A4&quot; paper",
      decoded: 'Supply of "A4" paper',
    },
    { text: "Rate &gt; 5 &LT; 9", decoded: "Rate > 5 < 9" },
    {
      text: "O&apos;Sample and O&#39;Sample",
      decoded: "O'Sample and O'Sample",
    },
  ])("writes $text with the plain characters", ({ text, decoded }) => {
    expect(decodeEntities(text)).toBe(decoded);
  });

  it("matches an entity in any letter case", () => {
    expect(decodeEntities("A &AMP; B TRADING")).toBe("A & B TRADING");
  });

  it("replaces every entity in one text", () => {
    expect(decodeEntities("A &amp; B &AMP; C")).toBe("A & B & C");
  });

  it.each([
    { text: "A &amp;amp; B", decoded: "A & B" },
    { text: "A &AMP;AMP; B", decoded: "A & B" },
    { text: "A &AMP;NBSP;B", decoded: "A  B" },
  ])(
    "writes $text, whose entity was encoded twice, with the plain character",
    ({ text, decoded }) => {
      expect(decodeEntities(text)).toBe(decoded);
    },
  );

  it.each(["A & B TRADING", "R&D SUPPLY", ""])(
    "keeps %j, which has no entity",
    (text) => {
      expect(decodeEntities(text)).toBe(text);
    },
  );

  it.each(["A &mpcsr; B", "A &61638; B"])(
    "keeps %j, whose entity is not in the table",
    (text) => {
      expect(decodeEntities(text)).toBe(text);
    },
  );
});
