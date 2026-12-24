import { type DuckDBConnection } from "@duckdb/node-api";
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

/** `mode()` picks the most frequent value and skips the empty ones. */
const ATTRIBUTES_SQL = `
  SELECT
    procuring_entity_name AS name,
    CAST(count(*) AS INTEGER) AS row_count,
    mode(procuring_entity_region) AS region,
    mode(procuring_entity_province) AS province,
    mode(procuring_entity_city_municipality) AS city,
    mode(procuring_entity_organization_type_grouped) AS org_group,
    mode(procuring_entity_organization_type) AS org_type
  FROM read_parquet($path)
  WHERE procuring_entity_name IS NOT NULL AND award_reference_no IS NOT NULL
  GROUP BY procuring_entity_name
  ORDER BY row_count DESC, name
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
      name,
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

/** Reads the pairs of contractor and joint venture name, most awards first. */
export async function readPartners(
  connection: DuckDBConnection,
  path: string,
): Promise<Array<PartnerRow>> {
  const rows = await readRows(connection, PARTNERS_SQL, { path });
  const result: Array<PartnerRow> = [];
  for (let i = 0, len = rows.length; i < len; i++) {
    const row = rows[i];
    if (row == null) continue;
    const name = textOf(row.name);
    const partner = textOf(row.partner);
    if (name == null || partner == null) continue;
    result.push({ name, partner, awards: numberOf(row.awards) ?? 0 });
  }
  return result;
}
