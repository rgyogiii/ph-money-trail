import { type DuckDBConnection } from "@duckdb/node-api";
import { decodeEntities } from "../clean/text";
import { numberOf, readRows, textOf } from "./duck";

/** What PhilGEPS states about one spelling of an office name. Only the exports with 46 columns state it. */
export interface OfficeAttributes {
  /** The office's name as PhilGEPS prints it. */
  name: string;
  /** How many rows carry the name. */
  rows: number;
  /** The region. */
  region: string | null;
  /** The province. */
  province: string | null;
  /** The city or municipality. */
  city: string | null;
  /** The grouped organization type, for example "Local Government Units (LGU)". */
  group: string | null;
  /** The organization type, for example "Barangay". */
  type: string | null;
}

/**
 * The region and the province come from the same rows, and so do the group and the type: a value picked for each
 * column on its own can pair the region of one row with the province of another. A tie goes to the value that
 * sorts first, so two builds of the same file give the same result.
 */
const ATTRIBUTES_SQL = `
  WITH named AS (
    SELECT
      procuring_entity_name AS name,
      procuring_entity_region AS region,
      procuring_entity_province AS province,
      procuring_entity_city_municipality AS city,
      procuring_entity_organization_type_grouped AS org_group,
      procuring_entity_organization_type AS org_type
    FROM read_parquet($path)
    WHERE procuring_entity_name IS NOT NULL AND award_reference_no IS NOT NULL
  ),
  totals AS (
    SELECT name, CAST(count(*) AS INTEGER) AS row_count FROM named GROUP BY name
  ),
  places AS (
    SELECT name, region, province
    FROM named
    WHERE region IS NOT NULL AND province IS NOT NULL
    GROUP BY name, region, province
    QUALIFY row_number() OVER (PARTITION BY name ORDER BY count(*) DESC, region, province) = 1
  ),
  cities AS (
    SELECT named.name, named.city
    FROM named
    JOIN places
      ON places.name = named.name AND places.region = named.region AND places.province = named.province
    WHERE named.city IS NOT NULL
    GROUP BY named.name, named.city
    QUALIFY row_number() OVER (PARTITION BY named.name ORDER BY count(*) DESC, named.city) = 1
  ),
  kinds AS (
    SELECT name, org_group, org_type
    FROM named
    WHERE org_group IS NOT NULL OR org_type IS NOT NULL
    GROUP BY name, org_group, org_type
    QUALIFY row_number() OVER (
      PARTITION BY name ORDER BY count(*) DESC, org_group NULLS LAST, org_type NULLS LAST
    ) = 1
  )
  SELECT totals.name, totals.row_count, places.region, places.province, cities.city,
    kinds.org_group, kinds.org_type
  FROM totals
  LEFT JOIN places ON places.name = totals.name
  LEFT JOIN cities ON cities.name = totals.name
  LEFT JOIN kinds ON kinds.name = totals.name
  ORDER BY totals.row_count DESC, totals.name
`;

/** Reads the place and the kind that PhilGEPS states for each office name with an award, most rows first. */
export async function readOfficeAttributes(
  connection: DuckDBConnection,
  path: string,
): Promise<Array<OfficeAttributes>> {
  const rows = await readRows(connection, ATTRIBUTES_SQL, { path });
  const result: Array<OfficeAttributes> = [];
  for (let i = 0, len = rows.length; i < len; i++) {
    const row = rows[i];
    if (row == null) continue;
    const name = textOf(row.name);
    if (name == null) continue;
    result.push({
      // The cleaning decodes the office name of an award, so the name here must read the same way to join it.
      name: decodeEntities(name),
      rows: numberOf(row.row_count) ?? 0,
      region: textOf(row.region),
      province: textOf(row.province),
      city: textOf(row.city),
      group: textOf(row.org_group),
      type: textOf(row.org_type),
    });
  }
  return result;
}

/** A company that PhilGEPS names in the joint venture column of a contractor's awards. */
export interface PartnerRow {
  /** The contractor's name. */
  name: string;
  /** The name in the joint venture column. */
  partner: string;
  /** How many awards carry the pair. */
  awards: number;
}

const PARTNERS_SQL = `
  SELECT
    awardee_organization_name AS name,
    awardee_joint_venture AS partner,
    CAST(count(DISTINCT award_reference_no) AS INTEGER) AS awards
  FROM read_parquet($path)
  WHERE awardee_joint_venture IS NOT NULL
    AND awardee_organization_name IS NOT NULL
    AND award_reference_no IS NOT NULL
  GROUP BY awardee_organization_name, awardee_joint_venture
  ORDER BY awards DESC, name, partner
`;

/**
 * Reads the pairs of contractor and joint venture name, most awards first. An award that the exports spell in two
 * ways counts once for each spelling.
 */
export async function readPartners(
  connection: DuckDBConnection,
  path: string,
): Promise<Array<PartnerRow>> {
  const rows = await readRows(connection, PARTNERS_SQL, { path });
  // Two raw spellings can decode to one pair, so the rows are joined by the decoded names.
  const pairs = new Map<string, PartnerRow>();
  for (let i = 0, len = rows.length; i < len; i++) {
    const row = rows[i];
    if (row == null) continue;
    const rawName = textOf(row.name);
    const rawPartner = textOf(row.partner);
    if (rawName == null || rawPartner == null) continue;
    const name = decodeEntities(rawName);
    const partner = decodeEntities(rawPartner);
    const awards = numberOf(row.awards) ?? 0;
    const key = `${name}\u0000${partner}`;
    const pair = pairs.get(key);
    if (pair == null) pairs.set(key, { name, partner, awards });
    else pair.awards += awards;
  }
  return [...pairs.values()].sort(
    (left, right) =>
      right.awards - left.awards ||
      compareText(left.name, right.name) ||
      compareText(left.partner, right.partner),
  );
}

/** Orders two texts by their code units, the order the SQL of this file uses. */
function compareText(left: string, right: string): number {
  if (left < right) return -1;
  return left > right ? 1 : 0;
}
