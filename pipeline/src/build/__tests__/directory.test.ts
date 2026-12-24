import { describe, expect, it } from "vitest";
import { type OfficeAttributes } from "../../load/offices";
import { nameKey } from "../../match/normalize";
import { type BudgetAgency } from "../../match/offices";
import { type AgencyDecision } from "../decisions";
import { buildOfficeDirectory } from "../directory";
import { type KindDecision } from "../kind-decisions";
import { type OfficeTotals } from "../store";

const PUBLISHED_LINK = {
  method: "PhilGEPS states the kind of office",
  score: 1,
};
const HAND_LINK = { method: "Set by hand in the review file", score: 1 };

const secretary: BudgetAgency = {
  id: "07-001",
  name: "Office of the Secretary",
  departmentId: "07",
  departmentName: "Department of Example Affairs (DEA)",
};

const noDecisions = new Map<string, AgencyDecision>();
const noKinds = new Map<string, KindDecision>();

function totalsOf(name: string): OfficeTotals {
  return { key: nameKey(name), name, count: 3, total: 1500 };
}

/** The attributes of an office whose only stated field is the grouped organization type. */
function statedGroup(name: string, group: string): OfficeAttributes {
  return {
    name,
    rows: 3,
    region: null,
    province: null,
    city: null,
    group,
    type: null,
  };
}

function localGovernment(office: string): Map<string, KindDecision> {
  return new Map<string, KindDecision>([
    [
      nameKey(office),
      { office, kind: "local-government", decidedBy: "claude", note: "" },
    ],
  ]);
}

describe("buildOfficeDirectory with kind decisions", () => {
  const city = "CITY OF EXAMPLE";
  const statedAsNational = statedGroup(
    city,
    "National Government Agencies (NGA)",
  );

  it("keeps the kind that PhilGEPS states when there is no kind decision", () => {
    const directory = buildOfficeDirectory(
      [totalsOf(city)],
      [statedAsNational],
      [],
      noDecisions,
      noKinds,
    );

    expect(directory.get(city)).toMatchObject({
      kind: "national-agency",
      kindLink: PUBLISHED_LINK,
    });
  });

  it("takes the kind of the kind decision over the kind that PhilGEPS states", () => {
    const directory = buildOfficeDirectory(
      [totalsOf(city)],
      [statedAsNational],
      [],
      noDecisions,
      localGovernment("City of Example"),
    );

    expect(directory.get(city)).toMatchObject({
      kind: "local-government",
      kindLink: HAND_LINK,
      proposed: null,
      agency: null,
      agencyLink: null,
    });
  });

  it("matches no agency to an office that a kind decision makes a local government", () => {
    const office = "DEPARTMENT OF EXAMPLE AFFAIRS - EXAMPLE CITY";
    const build = (kinds: ReadonlyMap<string, KindDecision>) =>
      buildOfficeDirectory(
        [totalsOf(office)],
        [],
        [secretary],
        noDecisions,
        kinds,
      ).get(office);

    expect(build(noKinds)?.agency).toEqual(secretary);
    expect(build(localGovernment(office))).toMatchObject({
      kind: "local-government",
      kindLink: HAND_LINK,
      proposed: null,
      agency: null,
      agencyLink: null,
    });
  });

  it("changes only the office that the kind decision names", () => {
    const other = "CITY OF SAMPLE";
    const directory = buildOfficeDirectory(
      [totalsOf(city), totalsOf(other)],
      [
        statedAsNational,
        statedGroup(other, "National Government Agencies (NGA)"),
      ],
      [],
      noDecisions,
      localGovernment(city),
    );

    expect(directory.get(city)?.kind).toBe("local-government");
    expect(directory.get(other)).toMatchObject({
      kind: "national-agency",
      kindLink: PUBLISHED_LINK,
    });
  });
});
