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
  formerNames: [],
  formerDepartmentNames: [],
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

const ROADS = "BUREAU OF SAMPLE ROADS";

/** One spelling of an office, with only the stated fields given. */
function spelling(fields: Partial<OfficeAttributes>): OfficeAttributes {
  return {
    name: ROADS,
    rows: 3,
    region: null,
    province: null,
    city: null,
    group: null,
    type: null,
    ...fields,
  };
}

/** The directory entry of the office, built from its spellings, most frequent first. */
function roadsOf(rows: ReadonlyArray<OfficeAttributes>) {
  return buildOfficeDirectory(
    [totalsOf(ROADS)],
    rows,
    [],
    noDecisions,
    noKinds,
  ).get(ROADS);
}

const LA_UNION = { region: "Region I", province: "La Union" };
const METRO_MANILA = { region: "NCR", province: "Metro Manila" };

describe("buildOfficeDirectory with several spellings", () => {
  it("takes the place from one spelling and the city from a later one of the same place", () => {
    const office = roadsOf([
      spelling({ group: "National Government Agencies (NGA)" }),
      spelling({
        ...LA_UNION,
        group: "Local Government Units (LGU)",
        type: "City",
      }),
      spelling({ ...METRO_MANILA, city: "Quezon City" }),
      spelling({ ...LA_UNION, city: "San Fernando" }),
    ]);

    expect(office?.place).toEqual({ ...LA_UNION, city: "San Fernando" });
    expect(office?.kind).toBe("national-agency");
  });

  it.each([
    {
      stated: "a region",
      first: { region: "Region I", province: null },
    },
    {
      stated: "a province",
      first: { region: null, province: "La Union" },
    },
  ])(
    "leaves the other half of the place empty when the first spelling states only $stated",
    ({ first }) => {
      const office = roadsOf([spelling(first), spelling(METRO_MANILA)]);

      expect(office?.place).toEqual({ ...first, city: null });
    },
  );

  it("keeps the city of the spelling that gives the place", () => {
    const office = roadsOf([
      spelling({ ...LA_UNION, city: "San Fernando" }),
      spelling({ ...LA_UNION, city: "Bauang" }),
    ]);

    expect(office?.place).toEqual({ ...LA_UNION, city: "San Fernando" });
  });

  it.each([
    {
      differs: "province",
      later: {
        region: "Region I",
        province: "Pangasinan",
        city: "Dagupan",
      },
    },
    {
      differs: "region",
      later: {
        region: "Region II",
        province: "La Union",
        city: "Sample City",
      },
    },
  ])(
    "takes no city from a later spelling whose $differs differs",
    ({ later }) => {
      const office = roadsOf([spelling(LA_UNION), spelling(later)]);

      expect(office?.place).toEqual({ ...LA_UNION, city: null });
    },
  );

  it("takes no city from a spelling before the one that gives the place", () => {
    const office = roadsOf([
      spelling({ city: "Quezon City" }),
      spelling(LA_UNION),
    ]);

    expect(office?.place).toEqual({ ...LA_UNION, city: null });
  });

  it.each([
    {
      stated: "a group and no type",
      first: spelling({ group: "Local Government Units (LGU)" }),
      later: spelling({
        group: "Local Government Units (LGU)",
        type: "Barangay",
      }),
    },
    {
      stated: "a type and no group",
      first: spelling({ type: "Barangay" }),
      later: spelling({ group: "Local Government Units (LGU)" }),
    },
  ])(
    "takes the kind from the first spelling alone when it states $stated",
    ({ first, later }) => {
      const alone = roadsOf([first]);

      expect(roadsOf([first, later])?.kind).toBe(alone?.kind);
    },
  );

  it("takes the kind from a later spelling when the first states no group or type", () => {
    const office = roadsOf([
      spelling({}),
      spelling({ group: "National Government Agencies (NGA)" }),
    ]);

    expect(office?.kind).toBe("national-agency");
  });
});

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
