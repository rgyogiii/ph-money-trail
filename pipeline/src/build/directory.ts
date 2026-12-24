import { type OfficeAttributes } from "../load/offices";
import { nameKey } from "../match/normalize";
import {
  type BudgetAgency,
  buildAgencyIndex,
  classifyOffice,
  matchAgency,
} from "../match/offices";
import { type Link, type OfficeKind, type Place } from "../model/records";
import { type AgencyDecision, decideAgency } from "./decisions";
import { recordId } from "./hash";
import { KIND_SET_BY_HAND, type KindDecision } from "./kind-decisions";
import { type OfficeTotals } from "./store";

/** What the build knows about one office name of PhilGEPS before it reads the office's awards. */
export interface OfficeInfo {
  /** The office key. */
  key: string;
  /** The record id, `o-` and ten characters. */
  id: string;
  /** The most frequent spelling of the name. */
  name: string;
  /** The kind of office. */
  kind: OfficeKind;
  /** How the build knows the kind. */
  kindLink: Link;
  /** The match that the rules proposed, before the review file. */
  proposed: { agency: BudgetAgency; link: Link } | null;
  /** The decision of the review file for this office. */
  decision: AgencyDecision | null;
  /** The budget agency after the review file. */
  agency: BudgetAgency | null;
  /** How the build matched the agency. */
  agencyLink: Link | null;
  /** Where the office is. */
  place: Place | null;
  /** The sum of the office's awards. */
  total: number;
  /** The count of the office's awards. */
  count: number;
}

/** The place and the kind that PhilGEPS states for one office key, joined over its spellings. */
interface Stated {
  region: string | null;
  province: string | null;
  city: string | null;
  group: string | null;
  type: string | null;
}

/** Joins the attributes of the spellings of each office. The spelling with the most rows wins a field it states. */
function joinAttributes(
  attributes: ReadonlyArray<OfficeAttributes>,
): Map<string, Stated> {
  const stated = new Map<string, Stated>();
  for (let i = 0, len = attributes.length; i < len; i++) {
    const row = attributes[i];
    if (row == null) continue;
    const key = nameKey(row.name);
    const entry = stated.get(key);
    if (entry == null) {
      stated.set(key, {
        region: row.region,
        province: row.province,
        city: row.city,
        group: row.group,
        type: row.type,
      });
      continue;
    }
    // The rows come most frequent first, so a later spelling only fills what is still empty.
    entry.region ??= row.region;
    entry.province ??= row.province;
    entry.city ??= row.city;
    entry.group ??= row.group;
    entry.type ??= row.type;
  }
  return stated;
}

/**
 * Makes the directory of the PhilGEPS offices: kind, place, and the budget agency each one is or belongs to.
 * A province, city, municipality or barangay is matched to no agency, because the national budget holds none.
 */
export function buildOfficeDirectory(
  totals: ReadonlyArray<OfficeTotals>,
  attributes: ReadonlyArray<OfficeAttributes>,
  agencies: ReadonlyArray<BudgetAgency>,
  decisions: ReadonlyMap<string, AgencyDecision>,
  kinds: ReadonlyMap<string, KindDecision>,
): Map<string, OfficeInfo> {
  const stated = joinAttributes(attributes);
  const index = buildAgencyIndex(agencies);
  const byId = new Map<string, BudgetAgency>();
  for (let i = 0, len = agencies.length; i < len; i++) {
    const agency = agencies[i];
    if (agency != null) byId.set(agency.id, agency);
  }

  const directory = new Map<string, OfficeInfo>();
  for (let i = 0, len = totals.length; i < len; i++) {
    const office = totals[i];
    if (office == null) continue;
    const facts = stated.get(office.key) ?? null;
    const group = facts?.group ?? null;
    const type = facts?.type ?? null;
    let { kind, link } = classifyOffice({ name: office.name, group, type });
    // A decision of the review file corrects a kind that PhilGEPS states wrongly.
    const kindDecision = kinds.get(office.key);
    if (kindDecision != null) {
      kind = kindDecision.kind;
      link = KIND_SET_BY_HAND;
    }

    let proposed: { agency: BudgetAgency; link: Link } | null = null;
    if (kind !== "local-government" && kind !== "barangay") {
      proposed = matchAgency(index, { name: office.name, type });
    }
    const decision = decisions.get(office.key) ?? null;
    const decided = decideAgency(proposed, decision, byId);

    let place: Place | null = null;
    if (facts != null && (facts.region != null || facts.province != null)) {
      place = {
        region: facts.region,
        province: facts.province,
        city: facts.city,
      };
    }
    directory.set(office.key, {
      key: office.key,
      id: recordId("o", office.key),
      name: office.name,
      kind,
      kindLink: link,
      proposed,
      decision,
      agency: decided?.agency ?? null,
      agencyLink: decided?.link ?? null,
      place,
      total: office.total,
      count: office.count,
    });
  }
  return directory;
}
