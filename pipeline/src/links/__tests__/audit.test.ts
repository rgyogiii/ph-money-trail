import { describe, expect, it } from "vitest";
import { type BudgetAgency } from "../../match/offices";
import { type AuditMatch, type AuditRow, matchAuditRows } from "../audit";

const SAME_DEPARTMENT = {
  method: "Same name in the same department of the audit report",
  score: 1,
};
const OTHER_DEPARTMENT = {
  method: "Same name, in another department of the audit report",
  score: 0.9,
};

function agency(
  id: string,
  name: string,
  departmentName: string,
): BudgetAgency {
  return {
    id,
    name,
    departmentName,
    departmentId: id.slice(0, 2),
    formerNames: [],
    formerDepartmentNames: [],
  };
}

const EDUCATION = "Department of Education (DepEd)";
const WORKS = "Department of Public Works and Highways (DPWH)";
const OTHERS = "Other Executive Offices (OEOs)";

const AGENCIES = [
  agency("07-001", "Office of the Secretary", EDUCATION),
  agency("07-004", "National Museum of the Philippines", EDUCATION),
  agency("18-001", "Office of the Secretary", WORKS),
  agency("26-010", "Sample Authority", OTHERS),
];

/** A row of the audit report, with the given fields replaced. */
function row(changes: Partial<AuditRow> = {}): AuditRow {
  return {
    year: 2024,
    departmentName: "Department of Education",
    name: "Office of the Secretary",
    level: "agency",
    assigned: 100,
    released: 90,
    committed: 80,
    paid: 70,
    page: 12,
    ...changes,
  };
}

describe("matchAuditRows", () => {
  it("matches a row by name in the same department", () => {
    const input = row();
    expect(matchAuditRows(AGENCIES, [input])).toEqual({
      matched: [{ agencyId: "07-001", link: SAME_DEPARTMENT, row: input }],
      unmatched: [],
    });
  });

  it("compares names without case, punctuation or the ampersand spelling", () => {
    const input = row({
      departmentName: "DEPARTMENT OF PUBLIC WORKS & HIGHWAYS",
      name: "office of the  secretary.",
    });
    expect(matchAuditRows(AGENCIES, [input]).matched).toEqual([
      { agencyId: "18-001", link: SAME_DEPARTMENT, row: input },
    ]);
  });

  it("removes only the last pair of brackets from a department's name", () => {
    const agencies = [
      agency(
        "30-001",
        "Office of the Secretary",
        "Department of Sample (Island) Affairs (DSIA)",
      ),
    ];
    const input = row({
      departmentName: "Department of Sample (Island) Affairs",
    });
    expect(matchAuditRows(agencies, [input]).matched).toEqual([
      { agencyId: "30-001", link: SAME_DEPARTMENT, row: input },
    ]);
  });

  it("matches a name of exactly one agency in another department", () => {
    const input = row({
      departmentName: "Department of Sample Planning",
      name: "Sample Authority",
    });
    expect(matchAuditRows(AGENCIES, [input])).toEqual({
      matched: [{ agencyId: "26-010", link: OTHER_DEPARTMENT, row: input }],
      unmatched: [],
    });
  });

  it("leaves a name of two agencies unmatched in another department", () => {
    const agencies = [
      agency("07-009", "Sample Council", EDUCATION),
      agency("18-009", "Sample Council", WORKS),
    ];
    const input = row({
      departmentName: "Department of Sample Planning",
      name: "Sample Council",
    });
    expect(matchAuditRows(agencies, [input])).toEqual({
      matched: [],
      unmatched: [input],
    });
  });

  it("never matches the Office of the Secretary across departments", () => {
    const agencies = [agency("07-001", "Office of the Secretary", EDUCATION)];
    const input = row({ departmentName: "Department of Sample Planning" });
    expect(matchAuditRows(agencies, [input])).toEqual({
      matched: [],
      unmatched: [input],
    });
  });

  it("leaves a row with an unknown name unmatched", () => {
    const input = row({ name: "Sample Bureau of Nothing" });
    expect(matchAuditRows(AGENCIES, [input])).toEqual({
      matched: [],
      unmatched: [input],
    });
  });

  it.each(["department", "grand_total"])(
    "puts a row of level %s in neither list",
    (level) => {
      expect(matchAuditRows(AGENCIES, [row({ level })])).toEqual({
        matched: [],
        unmatched: [],
      });
    },
  );

  it("keeps only the first row of a year for one agency", () => {
    const first = row({
      departmentName: "Department of Sample Planning",
      name: "Sample Authority",
    });
    const second = row({
      departmentName: "Other Executive Offices",
      name: "Sample Authority",
    });
    expect(matchAuditRows(AGENCIES, [first, second])).toEqual({
      matched: [{ agencyId: "26-010", link: OTHER_DEPARTMENT, row: first }],
      unmatched: [second],
    });
  });

  it("matches the same agency once for each year", () => {
    const older = row({ year: 2023 });
    const newer = row({ year: 2024 });
    expect(matchAuditRows(AGENCIES, [older, newer]).matched).toEqual([
      { agencyId: "07-001", link: SAME_DEPARTMENT, row: older },
      { agencyId: "07-001", link: SAME_DEPARTMENT, row: newer },
    ]);
  });

  it("keeps the input order in both lists", () => {
    const museum = row({ name: "National Museum of the Philippines" });
    const unknownB = row({ name: "Sample Bureau B" });
    const secretary = row();
    const unknownA = row({ name: "Sample Bureau A" });
    const result = matchAuditRows(AGENCIES, [
      museum,
      unknownB,
      secretary,
      unknownA,
    ]);
    expect(result.matched.map((match: AuditMatch) => match.agencyId)).toEqual([
      "07-004",
      "07-001",
    ]);
    expect(result.unmatched).toEqual([unknownB, unknownA]);
  });

  it("returns two empty lists for no rows", () => {
    expect(matchAuditRows(AGENCIES, [])).toEqual({
      matched: [],
      unmatched: [],
    });
  });
});

describe("matchAuditRows with an acronym in an agency's name", () => {
  const AGENCY = agency("26-020", "Commission on Samples (COS)", OTHERS);

  it.each([
    {
      departmentName: "Other Executive Offices",
      link: SAME_DEPARTMENT,
    },
    {
      departmentName: "Department of Sample Planning",
      link: OTHER_DEPARTMENT,
    },
  ])(
    "matches a row without the acronym, under $departmentName",
    ({ departmentName, link }) => {
      const input = row({ departmentName, name: "Commission on Samples" });
      expect(matchAuditRows([AGENCY], [input])).toEqual({
        matched: [{ agencyId: "26-020", link, row: input }],
        unmatched: [],
      });
    },
  );
});

describe("matchAuditRows with earlier names of the budget", () => {
  const EARLIER_NAME = {
    method: "Same name as an earlier name in the budget",
    score: 0.95,
  };
  const COMMERCE = "Department of Example Commerce (DEC)";
  const TRADE = "Department of Example Trade (DET)";

  const renamed: BudgetAgency = {
    ...agency("26-030", "Sample Digital Authority", OTHERS),
    formerNames: ["Sample Computer Board"],
  };
  const movedOffice: BudgetAgency = {
    ...agency("94-001", "Office of the Secretary", COMMERCE),
    formerDepartmentNames: [TRADE],
  };
  const movedBureau: BudgetAgency = {
    ...agency("94-002", "Sample Bureau of Standards", COMMERCE),
    formerNames: ["Sample Bureau of Weights"],
    formerDepartmentNames: [TRADE],
  };
  const agencies = [renamed, movedOffice, movedBureau];

  it.each([
    {
      case: "an earlier agency name",
      departmentName: "Other Executive Offices",
      name: "Sample Computer Board",
      agencyId: "26-030",
    },
    {
      case: "an earlier department name for a central office",
      departmentName: "Department of Example Trade",
      name: "Office of the Secretary",
      agencyId: "94-001",
    },
    {
      case: "an earlier department name for a named agency",
      departmentName: "Department of Example Trade",
      name: "Sample Bureau of Standards",
      agencyId: "94-002",
    },
    {
      case: "an earlier agency name and an earlier department name",
      departmentName: "Department of Example Trade",
      name: "Sample Bureau of Weights",
      agencyId: "94-002",
    },
  ])("matches a row by $case", ({ departmentName, name, agencyId }) => {
    const input = row({ departmentName, name });
    expect(matchAuditRows(agencies, [input])).toEqual({
      matched: [{ agencyId, link: EARLIER_NAME, row: input }],
      unmatched: [],
    });
  });

  it("prefers a current agency name to the same earlier name of another agency", () => {
    const former: BudgetAgency = {
      ...agency("26-040", "Sample Standards Board", OTHERS),
      formerNames: ["Sample Council"],
    };
    const current = agency("26-041", "Sample Council", OTHERS);
    const input = row({
      departmentName: "Other Executive Offices",
      name: "Sample Council",
    });

    expect(matchAuditRows([former, current], [input]).matched).toEqual([
      { agencyId: "26-041", link: SAME_DEPARTMENT, row: input },
    ]);
  });

  it("prefers a current department name to the same earlier department name", () => {
    const former: BudgetAgency = {
      ...agency("94-003", "Sample Council", COMMERCE),
      formerDepartmentNames: [TRADE],
    };
    const current = agency("95-003", "Sample Council", TRADE);
    const input = row({
      departmentName: "Department of Example Trade",
      name: "Sample Council",
    });

    expect(matchAuditRows([former, current], [input]).matched).toEqual([
      { agencyId: "95-003", link: SAME_DEPARTMENT, row: input },
    ]);
  });

  it("leaves a row unmatched when two agencies share the earlier name", () => {
    const shared: Array<BudgetAgency> = [
      {
        ...agency("26-050", "Sample Counsel Office", OTHERS),
        formerNames: ["Sample Legal Service"],
      },
      {
        ...agency("26-051", "Sample Attorney Office", OTHERS),
        formerNames: ["Sample Legal Service"],
      },
    ];
    const input = row({
      departmentName: "Other Executive Offices",
      name: "Sample Legal Service",
    });

    expect(matchAuditRows(shared, [input])).toEqual({
      matched: [],
      unmatched: [input],
    });
  });

  it("never matches a central office with an earlier department by its own name alone", () => {
    const input = row({ departmentName: "Department of Sample Planning" });

    expect(matchAuditRows([movedOffice], [input])).toEqual({
      matched: [],
      unmatched: [input],
    });
  });

  const earlierNameRow = (changes: Partial<AuditRow> = {}) =>
    row({
      departmentName: "Other Executive Offices",
      name: "Sample Computer Board",
      ...changes,
    });

  it.each([
    {
      case: "of the same department, listed after",
      departmentName: "Other Executive Offices",
      link: SAME_DEPARTMENT,
      currentFirst: false,
    },
    {
      case: "of the same department, listed before",
      departmentName: "Other Executive Offices",
      link: SAME_DEPARTMENT,
      currentFirst: true,
    },
    {
      case: "of another department, listed after",
      departmentName: "Department of Sample Planning",
      link: OTHER_DEPARTMENT,
      currentFirst: false,
    },
  ])(
    "gives the year to a current-name row $case the earlier-name row",
    ({ departmentName, link, currentFirst }) => {
      const earlier = earlierNameRow();
      const current = row({ departmentName, name: "Sample Digital Authority" });
      const rows = currentFirst ? [current, earlier] : [earlier, current];

      expect(matchAuditRows(agencies, rows)).toEqual({
        matched: [{ agencyId: "26-030", link, row: current }],
        unmatched: [earlier],
      });
    },
  );

  it("matches an earlier-name row of a year that has no current-name row", () => {
    const earlier = earlierNameRow({ year: 2023 });
    const current = row({
      year: 2024,
      departmentName: "Other Executive Offices",
      name: "Sample Digital Authority",
    });

    expect(matchAuditRows(agencies, [earlier, current])).toEqual({
      matched: [
        { agencyId: "26-030", link: EARLIER_NAME, row: earlier },
        { agencyId: "26-030", link: SAME_DEPARTMENT, row: current },
      ],
      unmatched: [],
    });
  });
});

describe("matchAuditRows with two agencies of one name in a department", () => {
  const TWINS = [
    agency("07-009", "Sample Council", EDUCATION),
    agency("07-010", "Sample Council", EDUCATION),
  ];
  const council = (year: number) => row({ year, name: "Sample Council" });

  it.each<{
    case: string;
    first: Array<[number, number]>;
    second: Array<[number, number]>;
    agencyId: string;
  }>([
    {
      case: "only the second has an amount in the year",
      first: [],
      second: [[2024, 500]],
      agencyId: "07-010",
    },
    {
      case: "the first has 0 and the second an amount above 0",
      first: [[2024, 0]],
      second: [[2024, 1]],
      agencyId: "07-010",
    },
    {
      case: "only the first has an amount in the year",
      first: [[2024, 500]],
      second: [[2024, 0]],
      agencyId: "07-009",
    },
    {
      case: "both have an amount in the year",
      first: [[2024, 100]],
      second: [[2024, 500]],
      agencyId: "07-009",
    },
    {
      case: "neither has an amount",
      first: [],
      second: [],
      agencyId: "07-009",
    },
    {
      case: "the second has an amount in another year only",
      first: [],
      second: [[2023, 500]],
      agencyId: "07-009",
    },
  ])("gives the row to $agencyId when $case", ({ first, second, agencyId }) => {
    const amounts = new Map([
      ["07-009", new Map(first)],
      ["07-010", new Map(second)],
    ]);
    const input = council(2024);

    expect(matchAuditRows(TWINS, [input], amounts).matched).toEqual([
      { agencyId, link: SAME_DEPARTMENT, row: input },
    ]);
  });

  it("decides by the amounts of the year of each row", () => {
    const amounts = new Map([
      ["07-009", new Map([[2023, 100]])],
      ["07-010", new Map([[2024, 100]])],
    ]);
    const older = council(2023);
    const newer = council(2024);

    expect(matchAuditRows(TWINS, [older, newer], amounts).matched).toEqual([
      { agencyId: "07-009", link: SAME_DEPARTMENT, row: older },
      { agencyId: "07-010", link: SAME_DEPARTMENT, row: newer },
    ]);
  });

  it("gives the row to the first agency when no amounts are passed", () => {
    const input = council(2024);

    expect(matchAuditRows(TWINS, [input]).matched).toEqual([
      { agencyId: "07-009", link: SAME_DEPARTMENT, row: input },
    ]);
  });
});
