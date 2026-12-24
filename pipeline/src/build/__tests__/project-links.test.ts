import { describe, expect, it } from "vitest";
import { contractorGroupKey } from "../../match/normalize";
import { linkProjectContractor } from "../project-links";

const SAME_NAME = { method: "Same name after normalizing", score: 1 };
const WITHOUT_BRACKETS = {
  method: "Same name after normalizing, without the text in brackets",
  score: 0.9,
};

const contractors = new Map([
  [contractorGroupKey("Luntian Builders Corp."), "c-1"],
]);

describe("linkProjectContractor", () => {
  it("returns null when the project has no contractor name", () => {
    expect(linkProjectContractor(null, contractors)).toBeNull();
  });

  it.each(["Luntian Builders Corp.", "LUNTIAN BUILDERS CORPORATION"])(
    "links %s by its group key",
    (name) => {
      expect(linkProjectContractor(name, contractors)).toEqual({
        id: "c-1",
        link: SAME_NAME,
      });
    },
  );

  it.each([
    "LUNTIAN BUILDERS CORP. (FORMERLY: LUNTIAN BUILDERS)",
    "LUNTIAN (PHILS) BUILDERS CORP.",
    "(JV) LUNTIAN BUILDERS CORPORATION (MABINI BRANCH)",
  ])("links %s without the text in brackets", (name) => {
    expect(linkProjectContractor(name, contractors)).toEqual({
      id: "c-1",
      link: WITHOUT_BRACKETS,
    });
  });

  it("prefers the full name over the name without brackets", () => {
    const both = new Map([
      [contractorGroupKey("Luntian Builders Corp."), "c-1"],
      [contractorGroupKey("Luntian Builders (Cebu) Corp."), "c-2"],
    ]);
    expect(
      linkProjectContractor("LUNTIAN BUILDERS (CEBU) CORP.", both),
    ).toEqual({ id: "c-2", link: SAME_NAME });
  });

  it.each(["Mabini Hardware", "Mabini Hardware (Luntian Builders Corp.)"])(
    "returns null for %s, which matches no contractor",
    (name) => {
      expect(linkProjectContractor(name, contractors)).toBeNull();
    },
  );
});
