import { describe, expect, it } from "vitest";
import { matchesQuery, searchWords, shardOf } from "../search";

describe("searchWords", () => {
  it("lists each word of the loose key once, in first order", () => {
    expect(searchWords("Luntian Builders & Luntian Supply, Inc.")).toEqual([
      "LUNTIAN",
      "BUILDERS",
      "AND",
      "SUPPLY",
      "INC",
    ]);
  });

  it.each(["", "  "])("finds no words in '%s'", (text) => {
    expect(searchWords(text)).toEqual([]);
  });

  it.each([
    {
      label: "a name with ñ",
      text: "City of Parañaque",
      words: ["CITY", "OF", "PARANAQUE"],
    },
    {
      label: "the same name in plain letters",
      text: "paranaque",
      words: ["PARANAQUE"],
    },
    { label: "a name with É", text: "JOSÉ", words: ["JOSE"] },
    {
      label: "a ñ written as two characters",
      text: "Paran\u0303aque",
      words: ["PARANAQUE"],
    },
    {
      label: "one word with and without the accent",
      text: "Jose José",
      words: ["JOSE"],
    },
  ])("gives plain letters for $label", ({ text, words }) => {
    expect(searchWords(text)).toEqual(words);
  });
});

describe("matchesQuery", () => {
  const name = ["LUNTIAN", "BUILDERS"];

  it.each([
    { label: "starts of words in any order", query: ["BUIL", "LUN"] },
    { label: "a whole word", query: ["BUILDERS"] },
  ])("matches $label", ({ query }) => {
    expect(matchesQuery(name, query)).toBe(true);
  });

  it.each([
    { label: "the middle of a word", query: ["UILD"] },
    { label: "one word that starts no name word", query: ["LUN", "SUP"] },
    { label: "a word longer than the name word", query: ["BUILDERSX"] },
    { label: "an empty query", query: [] },
  ])("does not match $label", ({ query }) => {
    expect(matchesQuery(name, query)).toBe(false);
  });

  it("does not match a name with no words", () => {
    expect(matchesQuery([], ["LUN"])).toBe(false);
  });
});

describe("shardOf", () => {
  it.each([
    { word: "LUNTIAN", shard: "l" },
    { word: "3M", shard: "3" },
    { word: "ÑANDU", shard: "n" },
    { word: "ñandu", shard: "n" },
    { word: "&CO", shard: "_" },
    { word: "ÉCLAIR", shard: "_" },
    { word: "", shard: "_" },
  ])("puts '$word' in shard $shard", ({ word, shard }) => {
    expect(shardOf(word)).toBe(shard);
  });
});
