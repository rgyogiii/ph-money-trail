import { type OverviewFile } from "@ph-money-trail/pipeline/model/files";
import { type OfficeRecord } from "@ph-money-trail/pipeline/model/records";
import { describe, expect, it } from "vitest";
import { budgetLink, linksToOffice } from "../budgetPath";

const ALPHA = "Department of Alpha Affairs";

/** 2023 and 2024 have a budget law. The agencies of group 07 have data for 2024 only. 2022 has no budget law. */
const OVERVIEW: OverviewFile = {
  groups: [
    { id: "07", name: ALPHA, isFund: false },
    { id: "08", name: "Department of Beta Affairs", isFund: false },
  ],
  agencies: [
    {
      id: "a-07-001",
      name: "Alpha Office of the Secretary",
      groupId: "07",
      years: [
        [2022, null, 10, 5, 0, 0],
        [2024, 100, null, null, 0, 0],
      ],
    },
    {
      id: "a-07-002",
      name: "Alpha Bureau",
      groupId: "07",
      years: [[2024, 100, null, null, 0, 0]],
    },
    {
      id: "a-08-001",
      name: "Department of Beta Affairs",
      groupId: "08",
      years: [[2023, 100, null, null, 0, 0]],
    },
  ],
  awards: [],
  topShares: [],
};

/** An office record. `agencyId` is the code of its budget agency, or `null` for none. */
function office(agencyId: string | null): OfficeRecord {
  return {
    id: agencyId == null ? "o-0000000002" : `a-${agencyId}`,
    name: "Alpha Office of the Secretary",
    kind: "national-agency",
    kindLink: { method: "Sample method", score: 1 },
    agency:
      agencyId == null
        ? null
        : {
            id: agencyId,
            name: "Alpha Office of the Secretary",
            departmentId: "07",
            departmentName: ALPHA,
          },
    agencyLink: null,
    auditLink: null,
    members: [],
    memberCount: 0,
    place: null,
    hasProjects: false,
    projectYears: [],
    years: [],
    undatedAwards: 0,
    flags: [],
    flagCount: 0,
  };
}

describe("budgetLink", () => {
  it.each([
    { year: 2024, name: "National budget 2024", href: "#/budget/2024" },
    { year: 2022, name: "National budget", href: "#/" },
    { year: 2019, name: "National budget", href: "#/" },
  ])("links to the whole budget from $year", ({ year, name, href }) => {
    expect(budgetLink(OVERVIEW, year)).toEqual({ name, href });
  });
});

describe("linksToOffice", () => {
  it("names no year in the department link when the department has no part in that year", () => {
    expect(linksToOffice(OVERVIEW, office("07-001"), 2023)).toEqual([
      { name: "National budget 2023", href: "#/budget/2023" },
      { name: ALPHA, href: "#/department/07" },
    ]);
  });

  it.each([
    { label: "an office with no agency", agencyId: null },
    { label: "an agency that the overview does not hold", agencyId: "07-999" },
  ])("gives no link for $label", ({ agencyId }) => {
    expect(linksToOffice(OVERVIEW, office(agencyId), 2024)).toEqual([]);
  });
});
