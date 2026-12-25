import { describe, expect, it } from "vitest";
import { readsLikePerson, WITHHELD_NAME } from "../../clean/persons";
import { contractorGroupKey } from "../../match/normalize";
import { type ProjectRecord } from "../../model/records";
import { linkPartners, linkProjectContractor } from "../project-links";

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

describe("linkPartners", () => {
  // An invented person is also a known contractor, so a withheld partner must not link to it.
  const known = new Map([
    [contractorGroupKey("SAMPLE BUILDERS"), "c-1"],
    [contractorGroupKey("OTHER BUILDERS"), "c-2"],
    [contractorGroupKey("JUAN SAMPLE CRUZ"), "c-3"],
    [contractorGroupKey("A/B TRADING"), "c-4"],
  ]);

  function project(contractorName: string | null): ProjectRecord {
    return {
      id: "TEST-001",
      description: "Sample road works",
      category: "Roads",
      status: "Completed",
      budget: 1_000_000,
      progress: 100,
      contractorName,
      contractorId: null,
      contractorLink: null,
      office: "Sample 1st DEO",
      region: "Region I",
      startDate: null,
      completionDate: null,
      expiryDate: null,
      year: 2024,
      program: null,
      fundSource: null,
      budgetLine: null,
      bidders: null,
      partners: [],
    };
  }

  it("links each partner of a joint venture in the order of the name", () => {
    const venture = project("OTHER BUILDERS / SAMPLE BUILDERS");

    linkPartners(venture, known, readsLikePerson);

    expect(venture.partners).toEqual([
      { name: "OTHER BUILDERS", contractorId: "c-2", link: SAME_NAME },
      { name: "SAMPLE BUILDERS", contractorId: "c-1", link: SAME_NAME },
    ]);
    expect(venture.contractorName).toBe("OTHER BUILDERS / SAMPLE BUILDERS");
  });

  it("keeps a partner that matches no contractor, and links one without its bracketed text", () => {
    const venture = project("SAMPLE BUILDERS (CEBU) / UNKNOWN BUILDERS");

    linkPartners(venture, known, readsLikePerson);

    expect(venture.partners).toEqual([
      {
        name: "SAMPLE BUILDERS (CEBU)",
        contractorId: "c-1",
        link: WITHOUT_BRACKETS,
      },
      { name: "UNKNOWN BUILDERS", contractorId: null, link: null },
    ]);
  });

  it.each([
    {
      contractorName: "SAMPLE BUILDERS / JUAN SAMPLE CRUZ",
      shown: `SAMPLE BUILDERS / ${WITHHELD_NAME}`,
      partners: [
        { name: "SAMPLE BUILDERS", contractorId: "c-1", link: SAME_NAME },
        { name: WITHHELD_NAME, contractorId: null, link: null },
      ],
    },
    {
      contractorName: "JUAN SAMPLE CRUZ / SAMPLE BUILDERS",
      shown: `${WITHHELD_NAME} / SAMPLE BUILDERS`,
      partners: [
        { name: WITHHELD_NAME, contractorId: null, link: null },
        { name: "SAMPLE BUILDERS", contractorId: "c-1", link: SAME_NAME },
      ],
    },
    {
      contractorName: "JUAN SAMPLE CRUZ / MARIA SAMPLE REYES",
      shown: `${WITHHELD_NAME} / ${WITHHELD_NAME}`,
      partners: [
        { name: WITHHELD_NAME, contractorId: null, link: null },
        { name: WITHHELD_NAME, contractorId: null, link: null },
      ],
    },
  ])(
    "withholds each person's name in $contractorName",
    ({ contractorName, shown, partners }) => {
      const venture = project(contractorName);

      linkPartners(venture, known, readsLikePerson);

      expect(venture.partners).toEqual(partners);
      expect(venture.contractorName).toBe(shown);
    },
  );

  it("withholds a partner with a business word when the passed check is true, and keeps its neighbour", () => {
    const hidden = "SAMPLE RICE MILL - JUAN DELA CRUZ";
    // The hidden partner is also a known contractor, so it must not link to it.
    const withHidden = new Map([...known, [contractorGroupKey(hidden), "c-5"]]);
    const venture = project(`${hidden} / SAMPLE BUILDERS`);

    linkPartners(venture, withHidden, (name) => name === hidden);

    expect(venture.partners).toEqual([
      { name: WITHHELD_NAME, contractorId: null, link: null },
      { name: "SAMPLE BUILDERS", contractorId: "c-1", link: SAME_NAME },
    ]);
    expect(venture.contractorName).toBe(`${WITHHELD_NAME} / SAMPLE BUILDERS`);
  });

  it.each([null, "SAMPLE BUILDERS", "JUAN SAMPLE CRUZ", "A/B TRADING"])(
    "changes nothing for the contractor %j",
    (contractorName) => {
      const single = project(contractorName);

      linkPartners(single, known, readsLikePerson);

      expect(single).toEqual(project(contractorName));
    },
  );
});
