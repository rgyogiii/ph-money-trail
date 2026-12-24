import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { type DuckDBConnection, DuckDBInstance } from "@duckdb/node-api";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  type OfficeAttributes,
  type PartnerRow,
  readOfficeAttributes,
  readPartners,
} from "../offices";

const OFFICE = "Example Town Water Office";
const LGU = "Local Government Units (LGU)";
const NGA = "National Government Agencies (NGA)";

/** The columns of one row, in the order of the table. */
interface Line {
  procuring_entity_name: string | null;
  award_reference_no: string | null;
  procuring_entity_region: string | null;
  procuring_entity_province: string | null;
  procuring_entity_city_municipality: string | null;
  procuring_entity_organization_type_grouped: string | null;
  procuring_entity_organization_type: string | null;
}

/** The place and the kind of a row, short for the column names. */
interface Stated {
  name?: string | null;
  ref?: string | null;
  region?: string | null;
  province?: string | null;
  city?: string | null;
  group?: string | null;
  type?: string | null;
}

let references = 0;

/** `count` rows that state the same values, each with its own award reference. */
function lines(count: number, stated: Stated = {}): Array<Line> {
  return Array.from({ length: count }, () => {
    references++;
    return {
      procuring_entity_name: stated.name === undefined ? OFFICE : stated.name,
      award_reference_no:
        stated.ref === undefined ? `A-${references}` : stated.ref,
      procuring_entity_region: stated.region ?? null,
      procuring_entity_province: stated.province ?? null,
      procuring_entity_city_municipality: stated.city ?? null,
      procuring_entity_organization_type_grouped: stated.group ?? null,
      procuring_entity_organization_type: stated.type ?? null,
    };
  });
}

function literal(value: string | null): string {
  if (value === null) return "NULL";
  return `'${value.replace(/'/g, "''")}'`;
}

let dir = "";
let instance: DuckDBInstance;
let connection: DuckDBConnection;

beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), "pmt-"));
  instance = await DuckDBInstance.create(":memory:");
  connection = await instance.connect();
  await connection.run(`
    CREATE TABLE rows (
      procuring_entity_name VARCHAR, award_reference_no VARCHAR,
      procuring_entity_region VARCHAR, procuring_entity_province VARCHAR,
      procuring_entity_city_municipality VARCHAR,
      procuring_entity_organization_type_grouped VARCHAR,
      procuring_entity_organization_type VARCHAR
    )`);
});

afterEach(() => {
  connection.closeSync();
  instance.closeSync();
  rmSync(dir, { recursive: true, force: true });
});

/** Writes the rows to a Parquet file and reads the offices of it. */
async function readLines(items: Array<Line>): Promise<Array<OfficeAttributes>> {
  for (const item of items) {
    const values = Object.values(item).map(literal).join(", ");
    await connection.run(`INSERT INTO rows VALUES (${values})`);
  }
  const file = join(dir, "offices.parquet");
  await connection.run(`COPY rows TO '${file}' (FORMAT parquet)`);
  return readOfficeAttributes(connection, file);
}

/** Reads rows of one office and returns its only result. */
async function readOffice(items: Array<Line>): Promise<OfficeAttributes> {
  const offices = await readLines(items);
  expect(offices).toHaveLength(1);
  const [office] = offices;
  if (office == null) throw new Error("No office was read.");
  return office;
}

describe("the region and the province of an office", () => {
  it("come from the most frequent pair of rows that state both", async () => {
    const office = await readOffice([
      ...lines(3, { region: "Region I", province: "La Union" }),
      ...lines(2, { region: "NCR", province: "Metro Manila" }),
      ...lines(3, { region: "NCR" }),
    ]);
    expect(office).toMatchObject({
      name: OFFICE,
      rows: 8,
      region: "Region I",
      province: "La Union",
    });
  });

  const laguna = { region: "Region IV-A", province: "Laguna" };
  const bulacan = { region: "Region III", province: "Bulacan" };

  it.each([
    { order: "the later pair first", first: laguna, second: bulacan },
    { order: "the earlier pair first", first: bulacan, second: laguna },
  ])(
    "go to the pair with the first region on a tie, with $order",
    async ({ first, second }) => {
      const office = await readOffice([
        ...lines(2, first),
        ...lines(2, second),
      ]);
      expect(office).toMatchObject(bulacan);
    },
  );

  it.each([
    { order: "Pampanga first", first: "Pampanga", second: "Bulacan" },
    { order: "Bulacan first", first: "Bulacan", second: "Pampanga" },
  ])(
    "go to the first province when tied pairs share a region, with $order",
    async ({ first, second }) => {
      const office = await readOffice([
        ...lines(2, { region: "Region III", province: first }),
        ...lines(2, { region: "Region III", province: second }),
      ]);
      expect(office).toMatchObject({
        region: "Region III",
        province: "Bulacan",
      });
    },
  );

  it("are null, and the city too, when no row states both", async () => {
    const office = await readOffice([
      ...lines(2, { region: "NCR" }),
      ...lines(1, { province: "Cebu", city: "Cebu City" }),
    ]);
    expect(office).toMatchObject({
      rows: 3,
      region: null,
      province: null,
      city: null,
    });
  });
});

describe("the city of an office", () => {
  const laUnion = { region: "Region I", province: "La Union" };
  const manila = {
    region: "NCR",
    province: "Metro Manila",
    city: "Quezon City",
  };

  it("is the most frequent city among the rows of the chosen pair", async () => {
    const office = await readOffice([
      ...lines(2, manila),
      ...lines(2, { ...laUnion, city: "San Fernando" }),
      ...lines(1, { ...laUnion, city: "Bauang" }),
    ]);
    expect(office).toMatchObject({ ...laUnion, city: "San Fernando" });
  });

  it.each([
    { order: "San Fernando first", first: "San Fernando", second: "Bauang" },
    { order: "Bauang first", first: "Bauang", second: "San Fernando" },
  ])(
    "goes to the first city in text order on a tie, with $order",
    async ({ first, second }) => {
      const office = await readOffice([
        ...lines(1, manila),
        ...lines(1, { ...laUnion, city: first }),
        ...lines(1, { ...laUnion, city: second }),
      ]);
      expect(office).toMatchObject({ ...laUnion, city: "Bauang" });
    },
  );

  it("is null when no row of the chosen pair states a city", async () => {
    const office = await readOffice([
      ...lines(3, laUnion),
      ...lines(2, manila),
    ]);
    expect(office).toMatchObject({ ...laUnion, city: null });
  });
});

describe("the group and the type of an office", () => {
  it("come from the most frequent pair of rows that state at least one", async () => {
    const office = await readOffice([
      ...lines(3, { group: LGU, type: "Barangay" }),
      ...lines(2, { group: NGA }),
      ...lines(4),
    ]);
    expect(office).toMatchObject({ rows: 9, group: LGU, type: "Barangay" });
  });

  it("keep the empty group of the most frequent pair", async () => {
    const office = await readOffice([
      ...lines(2, { type: "Barangay" }),
      ...lines(1, { group: NGA }),
    ]);
    expect(office).toMatchObject({ group: null, type: "Barangay" });
  });

  it("are null when no row states either", async () => {
    const office = await readOffice(lines(2));
    expect(office).toMatchObject({ rows: 2, group: null, type: null });
  });

  it.each([
    {
      tie: "the first group",
      pairs: [
        { group: NGA, type: "Barangay" },
        { group: LGU, type: "Province" },
      ],
      expected: { group: LGU, type: "Province" },
    },
    {
      tie: "the first type of the same group",
      pairs: [
        { group: LGU, type: "Province" },
        { group: LGU, type: "Barangay" },
      ],
      expected: { group: LGU, type: "Barangay" },
    },
    {
      tie: "a stated type before an empty type",
      pairs: [
        { group: LGU, type: null },
        { group: LGU, type: "Barangay" },
      ],
      expected: { group: LGU, type: "Barangay" },
    },
    {
      tie: "a stated group before an empty group",
      pairs: [
        { group: null, type: "Barangay" },
        { group: NGA, type: null },
      ],
      expected: { group: NGA, type: null },
    },
  ])("go to $tie on a tie", async ({ pairs, expected }) => {
    const office = await readOffice(pairs.flatMap((pair) => lines(1, pair)));
    expect(office).toMatchObject(expected);
  });
});

describe("the offices of a file", () => {
  it("come with the most rows first, then by name", async () => {
    const offices = await readLines([
      ...lines(3, { name: "Office B" }),
      ...lines(3, { name: "Office A" }),
      ...lines(5, { name: "Office C" }),
    ]);
    expect(offices.map((office) => office.name)).toEqual([
      "Office C",
      "Office A",
      "Office B",
    ]);
    expect(offices.map((office) => office.rows)).toEqual([5, 3, 3]);
  });

  it("do not count a row with no office name or no award reference", async () => {
    const manila = {
      region: "NCR",
      province: "Metro Manila",
      city: "Quezon City",
      group: NGA,
      type: "Bureau",
    };
    const office = await readOffice([
      ...lines(1, {
        region: "Region I",
        province: "La Union",
        city: "Bauang",
        group: LGU,
        type: "Barangay",
      }),
      ...lines(2, { ...manila, ref: null }),
      ...lines(2, { ...manila, name: null }),
    ]);
    expect(office).toEqual({
      name: OFFICE,
      rows: 1,
      region: "Region I",
      province: "La Union",
      city: "Bauang",
      group: LGU,
      type: "Barangay",
    });
  });
});

describe("the name of an office with an HTML entity", () => {
  const PLAIN = "Bureau of Parks & Wildlife";

  it("is written with the plain character", async () => {
    const offices = await readLines(
      lines(2, { name: "Bureau of Parks &amp; Wildlife" }),
    );
    expect(offices.map(({ name, rows }) => ({ name, rows }))).toEqual([
      { name: PLAIN, rows: 2 },
    ]);
  });

  it.each([PLAIN, "Office of R&D", "Office &mpcsr; Annex"])(
    "stays unchanged when %s holds no entity to decode",
    async (name) => {
      const office = await readOffice(lines(1, { name }));
      expect(office.name).toBe(name);
    },
  );

  it("keeps one result for each raw spelling, most rows first", async () => {
    const offices = await readLines([
      ...lines(1, { name: PLAIN }),
      ...lines(3, { name: "Bureau of Parks &AMP; Wildlife" }),
    ]);
    expect(offices.map(({ name, rows }) => ({ name, rows }))).toEqual([
      { name: PLAIN, rows: 3 },
      { name: PLAIN, rows: 1 },
    ]);
  });
});

/** The columns of one row that names a contractor and its joint venture. */
interface PartnerLine {
  name: string | null;
  partner: string | null;
  ref: string | null;
}

/** Writes the rows to a Parquet file and reads the partner pairs of it. */
async function readPartnerLines(
  items: Array<PartnerLine>,
): Promise<Array<PartnerRow>> {
  await connection.run(`
    CREATE TABLE partner_rows (
      awardee_organization_name VARCHAR, awardee_joint_venture VARCHAR,
      award_reference_no VARCHAR
    )`);
  for (const item of items) {
    const values = [item.name, item.partner, item.ref].map(literal).join(", ");
    await connection.run(`INSERT INTO partner_rows VALUES (${values})`);
  }
  const file = join(dir, "partners.parquet");
  await connection.run(`COPY partner_rows TO '${file}' (FORMAT parquet)`);
  return readPartners(connection, file);
}

describe("the joint venture partners of a file", () => {
  const mabini = {
    name: "Mabini Builders",
    partner: "Luntian Construction",
  };

  it("count each award of a pair one time", async () => {
    const partners = await readPartnerLines([
      { ...mabini, ref: "A-1" },
      { ...mabini, ref: "A-1" },
      { ...mabini, ref: "A-2" },
    ]);
    expect(partners).toEqual([{ ...mabini, awards: 2 }]);
  });

  it("write both names with the plain characters", async () => {
    const partners = await readPartnerLines([
      {
        name: "Mabini &AMP; Sons Trading",
        partner: "Luntian &amp; Co",
        ref: "A-1",
      },
    ]);
    expect(partners).toEqual([
      { name: "Mabini & Sons Trading", partner: "Luntian & Co", awards: 1 },
    ]);
  });

  it.each([
    { missing: "joint venture", row: { ...mabini, partner: null, ref: "A-1" } },
    { missing: "contractor name", row: { ...mabini, name: null, ref: "A-1" } },
    { missing: "award reference", row: { ...mabini, ref: null } },
  ])("give no result for a row with no $missing", async ({ row }) => {
    const partners = await readPartnerLines([row]);
    expect(partners).toEqual([]);
  });

  it("come with the most awards first, then by name, then by partner", async () => {
    const tala = { name: "Tala Supply", partner: "Dagat Works" };
    const alonTala = { name: "Alon Trading", partner: "Tala Works" };
    const alonDagat = { name: "Alon Trading", partner: "Dagat Works" };
    const partners = await readPartnerLines([
      { ...tala, ref: "B-1" },
      { ...alonTala, ref: "C-1" },
      { ...mabini, ref: "D-1" },
      { ...mabini, ref: "D-2" },
      { ...mabini, ref: "D-3" },
      { ...alonDagat, ref: "E-1" },
    ]);
    expect(partners).toEqual([
      { ...mabini, awards: 3 },
      { ...alonDagat, awards: 1 },
      { ...alonTala, awards: 1 },
      { ...tala, awards: 1 },
    ]);
  });

  it("join the raw spellings of one pair and add their awards", async () => {
    const encoded = {
      name: "Mabini &AMP; Sons Trading",
      partner: "Luntian Construction",
    };
    const plain = { ...encoded, name: "Mabini & Sons Trading" };
    const partners = await readPartnerLines([
      { ...encoded, ref: "A-1" },
      { ...encoded, ref: "A-2" },
      { ...plain, ref: "A-3" },
    ]);
    expect(partners).toEqual([{ ...plain, awards: 3 }]);
  });

  it("order tied pairs by the decoded name, not the raw name", async () => {
    const partner = "Luntian Construction";
    // As raw text "#" sorts before "&quot;", and as decoded text the quotation mark sorts before "#".
    const partners = await readPartnerLines([
      { name: "#1 Alpha Builders", partner, ref: "A-1" },
      { name: "&quot;Zeta&quot; Builders", partner, ref: "B-1" },
    ]);
    expect(partners.map(({ name }) => name)).toEqual([
      '"Zeta" Builders',
      "#1 Alpha Builders",
    ]);
  });
});
