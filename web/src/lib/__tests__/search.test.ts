import {
  type ContractorSearchRow,
  type OfficeSearchRow,
} from "@ph-money-trail/pipeline/model/files";
import { describe, expect, it } from "vitest";
import {
  findOffices,
  findRows,
  isTooCommon,
  MIN_QUERY,
  pickShard,
} from "../search";

const AFFAIRS: OfficeSearchRow = [
  "o-1",
  "Department of Example Affairs",
  "national-agency",
  10,
  1,
];
const DISTRICT: OfficeSearchRow = [
  "o-2",
  "Example District Office",
  "unclassified",
  20,
  2,
];
const WATER: OfficeSearchRow = [
  "o-3",
  "Luntian Water District",
  "government-corporation",
  30,
  3,
];
const OFFICES: Array<OfficeSearchRow> = [AFFAIRS, DISTRICT, WATER];

const STOP = ["TRADING", "CONSTRUCTION", "AND"];

describe("findRows", () => {
  it.each([
    { query: "exam", expected: [AFFAIRS, DISTRICT] },
    { query: "district exam", expected: [DISTRICT] },
    { query: "DISTRICT", expected: [DISTRICT, WATER] },
    { query: "xample", expected: [] },
    { query: "exam water", expected: [] },
    { query: "zzz", expected: [] },
  ])("finds the rows for '$query' in input order", ({ query, expected }) => {
    expect(findRows(OFFICES, query, 10)).toEqual({
      rows: expected,
      total: expected.length,
    });
  });

  it("ignores punctuation in the name and in the query", () => {
    const row: ContractorSearchRow = [
      "c-1",
      "Malaya Trading & Supply, Inc. (Main-Branch)",
      10,
      1,
    ];
    expect(findRows([row], "branch, supply!", 10)).toEqual({
      rows: [row],
      total: 1,
    });
  });

  it("counts every match when the limit cuts the rows", () => {
    expect(findRows(OFFICES, "district", 1)).toEqual({
      rows: [DISTRICT],
      total: 2,
    });
  });

  it.each(["", "x", "e", "  e  "])(
    "finds nothing for the short query '%s'",
    (query: string) => {
      expect(findRows(OFFICES, query, 10)).toEqual({ rows: [], total: 0 });
    },
  );

  it("searches from two characters", () => {
    expect(MIN_QUERY).toBe(2);
    expect(findRows(OFFICES, "ex", 10)).toEqual({
      rows: [AFFAIRS, DISTRICT],
      total: 2,
    });
  });
});

describe("pickShard", () => {
  it.each([
    { query: "luntian trading", expected: "l" },
    { query: "Trading Luntian", expected: "l" },
    { query: "trad", expected: "t" },
    { query: "3M supply", expected: "3" },
    { query: "and const", expected: "a" },
    { query: "trad malaya", expected: "m" },
    { query: "tradings luntian", expected: "t" },
    { query: '"Malaya"', expected: "m" },
    { query: "ab", expected: "a" },
  ])("picks shard $expected for '$query'", ({ query, expected }) => {
    expect(pickShard(query, STOP)).toBe(expected);
  });

  it.each(["", "a", " a ", "   ", "!!"])(
    "picks no shard for '%s'",
    (query: string) => {
      expect(pickShard(query, STOP)).toBeNull();
    },
  );
});

describe("isTooCommon", () => {
  it.each([
    "trading",
    "trad",
    "  Trading  ",
    "trading construction",
    "and const",
  ])(
    "is true when every word of '%s' starts a very common word",
    (query: string) => {
      expect(isTooCommon(query, STOP)).toBe(true);
    },
  );

  it.each(["luntian trading", "trading luntian", "tradings", "rading"])(
    "is false when a word of '%s' starts no very common word",
    (query: string) => {
      expect(isTooCommon(query, STOP)).toBe(false);
    },
  );

  // "a" starts the common word "AND", but the query is too short to search.
  it.each(["", "a", "  a  ", "!!", "--"])(
    "is false for the query '%s' with no search",
    (query: string) => {
      expect(isTooCommon(query, STOP)).toBe(false);
    },
  );

  it("is false when no word is very common", () => {
    expect(isTooCommon("trading", [])).toBe(false);
  });
});

describe("findRows on the same rows again", () => {
  it("gives the same result for the same query", () => {
    const rows: Array<OfficeSearchRow> = [...OFFICES];
    const expected = { rows: [AFFAIRS, DISTRICT], total: 2 };

    expect(findRows(rows, "exam", 10)).toEqual(expected);
    expect(findRows(rows, "exam", 10)).toEqual(expected);
  });

  it("gives the result of a second query", () => {
    const rows: Array<OfficeSearchRow> = [...OFFICES];
    findRows(rows, "exam", 10);

    expect(findRows(rows, "district", 10)).toEqual({
      rows: [DISTRICT, WATER],
      total: 2,
    });
  });

  it("follows the limit of each call", () => {
    const rows: Array<OfficeSearchRow> = [...OFFICES];

    expect(findRows(rows, "exam", 1)).toEqual({ rows: [AFFAIRS], total: 2 });
    expect(findRows(rows, "exam", 10)).toEqual({
      rows: [AFFAIRS, DISTRICT],
      total: 2,
    });
  });

  it("shares no result between two lists of rows", () => {
    const first: Array<OfficeSearchRow> = [AFFAIRS, WATER];
    const second: Array<OfficeSearchRow> = [WATER, DISTRICT];

    expect(findRows(first, "exam", 10)).toEqual({ rows: [AFFAIRS], total: 1 });
    expect(findRows(second, "exam", 10)).toEqual({
      rows: [DISTRICT],
      total: 1,
    });
  });
});

function office(id: string, name: string): OfficeSearchRow {
  return [id, name, "unclassified", 10, 1];
}

const CEBU_DEO = office(
  "o-11",
  "DEPARTMENT OF PUBLIC WORKS AND HIGHWAYS - CEBU CITY DEO",
);
const ILOILO_DEO = office(
  "o-12",
  "DEPARTMENT OF PUBLIC WORKS AND HIGHWAYS - ILOILO CITY DEO",
);
const POLICE = office("o-13", "Philippine National Police");
const CEBU_DIVISION = office(
  "o-14",
  "DEPARTMENT OF EDUCATION - DIVISION OF CEBU",
);
const DILIMAN = office("o-15", "UNIVERSITY OF THE PHILIPPINES - DILIMAN");
const HEALTH = office("o-16", "Department of Health");
const TRANSPORT = office("o-17", "Department of Transportation");
const HIGHER_EDUCATION = office("o-18", "Commission on Higher Education");
const AGENCIES: Array<OfficeSearchRow> = [
  CEBU_DEO,
  ILOILO_DEO,
  POLICE,
  CEBU_DIVISION,
  DILIMAN,
  HEALTH,
  TRANSPORT,
  HIGHER_EDUCATION,
];

describe("findOffices with the words of a name", () => {
  it.each([
    { query: "exam", expected: [AFFAIRS, DISTRICT] },
    { query: "district exam", expected: [DISTRICT] },
    { query: "DISTRICT", expected: [DISTRICT, WATER] },
    { query: "ex", expected: [AFFAIRS, DISTRICT] },
    { query: "xample", expected: [] },
    { query: "exam water", expected: [] },
    { query: "zzz", expected: [] },
  ])("finds the rows for '$query' in input order", ({ query, expected }) => {
    expect(findOffices(OFFICES, query, 10)).toEqual({
      rows: expected,
      total: expected.length,
    });
  });

  it.each(["", "x", "e", "  e  "])(
    "finds nothing for the short query '%s'",
    (query: string) => {
      expect(findOffices(OFFICES, query, 10)).toEqual({ rows: [], total: 0 });
    },
  );

  // Such a query is long enough but has no word, so no row may match it.
  it.each(["--", " , . ", "..."])(
    "finds nothing for the query '%s' of punctuation only",
    (query: string) => {
      expect(findOffices(AGENCIES, query, 10)).toEqual({ rows: [], total: 0 });
    },
  );
});

describe("findOffices with a short name", () => {
  it.each([
    { query: "dpwh cebu", expected: [CEBU_DEO] },
    { query: "cebu dpwh", expected: [CEBU_DEO] },
    { query: "dpwh", expected: [CEBU_DEO, ILOILO_DEO] },
    { query: "dpw", expected: [CEBU_DEO, ILOILO_DEO] },
    { query: "dopw", expected: [CEBU_DEO, ILOILO_DEO] },
    { query: "doh", expected: [HEALTH] },
    { query: "pnp", expected: [POLICE] },
    { query: "deped", expected: [CEBU_DIVISION] },
    { query: "DepEd Cebu", expected: [CEBU_DIVISION] },
    { query: "dotr", expected: [TRANSPORT] },
    { query: "ched", expected: [HIGHER_EDUCATION] },
    { query: "up", expected: [DILIMAN] },
    { query: "up diliman", expected: [DILIMAN] },
  ])("finds the spelled out name for '$query'", ({ query, expected }) => {
    expect(findOffices(AGENCIES, query, 10)).toEqual({
      rows: expected,
      total: expected.length,
    });
  });

  it.each([
    { query: "bsp", name: "Bangko Sentral ng Pilipinas" },
    { query: "napocor", name: "National Power Corporation" },
    {
      query: "pagibig",
      name: "Home Development Mutual Fund - Example Branch",
    },
  ])("finds '$name' for '$query'", ({ query, name }) => {
    const row = office("o-19", name);

    expect(findOffices([row], query, 10)).toEqual({ rows: [row], total: 1 });
  });

  it.each(["OF", "AND", "THE", "ON", "FOR", "IN", "TO", "A", "NG"])(
    "leaves the small word %s out of the initials",
    (word) => {
      const row = office("o-20", `Luntian ${word} Harbor Agency`);

      expect(findOffices([row], "lha", 10)).toEqual({ rows: [row], total: 1 });
    },
  );

  it("counts a repeated word each time in the initials", () => {
    const row = office("o-21", "Sample Water and Sample Power Authority");

    expect(findOffices([row], "swspa", 10)).toEqual({ rows: [row], total: 1 });
    expect(findOffices([row], "swpa", 10)).toEqual({ rows: [], total: 0 });
  });

  it.each([
    {
      label: "two letters of the initials",
      query: "pn",
      name: "Philippine National Police",
    },
    {
      label: "initials from the middle of a name",
      query: "wah",
      name: "DEPARTMENT OF PUBLIC WORKS AND HIGHWAYS - CEBU CITY DEO",
    },
    {
      label: "initials that do not start at the first word",
      query: "pnp",
      name: "Bureau of the Philippine National Police",
    },
    {
      label: "a longer word than a short name of the list",
      query: "chedx",
      name: "Commission on Higher Education",
    },
    {
      label: "a part of a short name of the list",
      query: "depe",
      name: "DEPARTMENT OF EDUCATION - DIVISION OF CEBU",
    },
    {
      label: "a long form in the middle of a name",
      query: "deped",
      name: "Sample Office of the Department of Education",
    },
    {
      label: "UP for a university that the name only mentions",
      query: "up",
      name: "Sample Staff Union of the University of the Philippines",
    },
    {
      label: "a short name with a place that the name lacks",
      query: "dpwh davao",
      name: "DEPARTMENT OF PUBLIC WORKS AND HIGHWAYS - CEBU CITY DEO",
    },
  ])("does not match $label", ({ query, name }) => {
    expect(findOffices([office("o-22", name)], query, 10)).toEqual({
      rows: [],
      total: 0,
    });
  });

  const RETIREES = office("o-23", "PNP Retirees Office");

  it.each([{ rows: [POLICE, RETIREES] }, { rows: [RETIREES, POLICE] }])(
    "keeps the input order across both kinds of match",
    ({ rows }) => {
      expect(findOffices(rows, "pnp", 10)).toEqual({ rows, total: 2 });
    },
  );

  it("counts every match when the limit cuts the rows", () => {
    expect(findOffices([POLICE, RETIREES], "pnp", 1)).toEqual({
      rows: [POLICE],
      total: 2,
    });
  });

  it("adds no short name to findRows on the same rows", () => {
    const rows: Array<OfficeSearchRow> = [POLICE];

    expect(findOffices(rows, "pnp", 10)).toEqual({ rows: [POLICE], total: 1 });
    expect(findRows(rows, "pnp", 10)).toEqual({ rows: [], total: 0 });
  });

  it("finds no contractor by the initials of its name", () => {
    const row: ContractorSearchRow = [
      "c-2",
      "SAMPLE MALAYA CORPORATION",
      10,
      1,
    ];

    expect(findRows([row], "smc", 10)).toEqual({ rows: [], total: 0 });
  });
});

describe.each([
  { search: "findRows", find: findRows<OfficeSearchRow> },
  {
    search: "findOffices",
    find: (rows: Array<OfficeSearchRow>, query: string, limit: number) =>
      findOffices(rows, query, limit),
  },
])("accents in $search", ({ find }) => {
  it.each([
    { query: "paranaque", name: "City of Parañaque" },
    { query: "parañaque", name: "City of Paranaque" },
  ])("finds '$name' for '$query'", ({ query, name }) => {
    const row = office("o-24", name);

    expect(find([row], query, 10)).toEqual({ rows: [row], total: 1 });
  });
});

const EDUCATION = office("o-30", "Department of Education (DepEd)");
const ENVIRONMENT = office(
  "o-31",
  "Department of Environment and Natural Resources (DENR)",
);
const ENERGY = office("o-32", "Department of Energy (DOE)");
const DOE_ROWS: Array<OfficeSearchRow> = [EDUCATION, ENVIRONMENT, ENERGY];

describe("the order of the offices that findOffices returns", () => {
  it("puts the own short name first, then a full match, then a partial one", () => {
    expect(findOffices(DOE_ROWS, "doe", 10)).toEqual({
      rows: [ENERGY, EDUCATION, ENVIRONMENT],
      total: 3,
    });
  });

  it("cuts the rows at the limit after ordering and counts every match", () => {
    expect(findOffices(DOE_ROWS, "doe", 1)).toEqual({
      rows: [ENERGY],
      total: 3,
    });
  });

  it("puts initials with small words before a word that only starts so", () => {
    const coastGuard = office("o-33", "Philippine Coast Guard");
    const antipolo = office("o-34", "City of Antipolo");
    const audit = office("o-35", "Commission on Audit (COA)");

    expect(findOffices([coastGuard, antipolo, audit], "coa", 10)).toEqual({
      rows: [audit, antipolo, coastGuard],
      total: 3,
    });
  });

  it("puts whole initials before initials that only start so", () => {
    const powerSector = office(
      "o-36",
      "Power Sector Assets and Liabilities Management Corporation",
    );
    const statistics = office("o-37", "Philippine Statistics Authority");

    expect(findOffices([powerSector, statistics], "psa", 10)).toEqual({
      rows: [statistics, powerSector],
      total: 2,
    });
  });

  it("puts a short name of the fixed list before a partial match", () => {
    const upper = office("o-38", "Upper Sample Office");

    expect(findOffices([upper, DILIMAN], "up", 10)).toEqual({
      rows: [DILIMAN, upper],
      total: 2,
    });
  });

  it("puts an office after others when one query word is a partial match", () => {
    const cebuano = office(
      "o-39",
      "DEPARTMENT OF PUBLIC WORKS AND HIGHWAYS - Cebuano District",
    );

    expect(findOffices([cebuano, CEBU_DEO], "dpwh cebu", 10)).toEqual({
      rows: [CEBU_DEO, cebuano],
      total: 2,
    });
  });

  it("does not lift an own short name when another query word is only a full match", () => {
    const plain = office("o-40", "Department of Energy");

    expect(findOffices([plain, ENERGY], "doe energy", 10)).toEqual({
      rows: [plain, ENERGY],
      total: 2,
    });
  });

  it.each([
    {
      label: "with ' - ' in the name",
      name: "Department of Energy - Region VI (DOE)",
    },
    {
      label: "with brackets before the end of the name",
      name: "Department of Energy (DOE) Annex",
    },
    {
      label: "with two words in the brackets",
      name: "Department of Energy (DOE Main)",
    },
  ])("gives no own short name to an office $label", ({ name }) => {
    const other = office("o-41", name);

    expect(findOffices([EDUCATION, other], "doe", 10)).toEqual({
      rows: [EDUCATION, other],
      total: 2,
    });
  });

  it("does not count a place in brackets as the own short name", () => {
    const province = office("o-42", "Province of Rizal");
    const school = office("o-43", "Burgos National High School (Rizal)");

    expect(findOffices([province, school], "rizal", 10)).toEqual({
      rows: [province, school],
      total: 2,
    });
  });

  it("leaves findRows in input order on the same rows", () => {
    findOffices(DOE_ROWS, "doe", 10);

    expect(findRows(DOE_ROWS, "department", 10)).toEqual({
      rows: [EDUCATION, ENVIRONMENT, ENERGY],
      total: 3,
    });
  });
});

describe("findOffices initials before ' - ' and '('", () => {
  it("finds only the office whose initials end before ' - '", () => {
    const agriculture = office(
      "o-44",
      "Department of Agriculture - Region III",
    );
    const agrarian = office("o-45", "Department of Agrarian Reform (DAR)");

    expect(findOffices([agriculture, agrarian], "dar", 10)).toEqual({
      rows: [agrarian],
      total: 1,
    });
  });

  it.each([
    { query: "doari", name: "Department of Agriculture - Region III" },
    { query: "dohd", name: "Department of Health (DOH)" },
  ])("does not take '$query' from all of '$name'", ({ query, name }) => {
    expect(findOffices([office("o-46", name)], query, 10)).toEqual({
      rows: [],
      total: 0,
    });
  });

  it("continues the initials past a hyphen without spaces", () => {
    const row = office("o-47", "Anti-Red Tape Authority");

    expect(findOffices([row], "arta", 10)).toEqual({ rows: [row], total: 1 });
  });
});

describe("findOffices with more short names of the fixed list", () => {
  it.each([
    { query: "dole", name: "Department of Labor and Employment - Region VI" },
    { query: "dost", name: "Department of Science and Technology - Region VI" },
    {
      query: "philhealth",
      name: "Philippine Health Insurance Corporation - Region VI",
    },
    { query: "comelec", name: "Commission on Elections - Region VI" },
    {
      query: "pagcor",
      name: "Philippine Amusement and Gaming Corporation - Region VI",
    },
    {
      query: "phivolcs",
      name: "Philippine Institute of Volcanology and Seismology - Region VI",
    },
  ])("finds '$name' for '$query'", ({ query, name }) => {
    const row = office("o-48", name);

    expect(findOffices([row], query, 10)).toEqual({ rows: [row], total: 1 });
  });

  it.each([
    { query: "dole", name: "Department of Laboratories" },
    { query: "dole", name: "Department of Labor and Employments" },
    { query: "comelec", name: "Sample Office of the Commission on Elections" },
  ])("does not find '$name' for '$query'", ({ query, name }) => {
    expect(findOffices([office("o-49", name)], query, 10)).toEqual({
      rows: [],
      total: 0,
    });
  });
});
