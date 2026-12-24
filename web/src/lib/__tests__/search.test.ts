import {
  type ContractorSearchRow,
  type OfficeSearchRow,
} from "@ph-money-trail/pipeline/model/files";
import { describe, expect, it } from "vitest";
import { findOffices, findRows, MIN_QUERY, pickShard } from "../search";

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

  it.each(["OF", "AND", "THE", "ON", "FOR", "IN", "TO", "A"])(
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
