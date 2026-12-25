import { readsLikePerson } from "../clean/persons";
import { type PartnerRow } from "../load/offices";
import { findPossibleMatches, type PossiblePair } from "../match/contractors";
import { contractorGroupKey } from "../match/normalize";
import { bucketOf } from "../model/ids";
import {
  type Award,
  type ContractorOffice,
  type ContractorRecord,
  type PossibleMatch,
} from "../model/records";
import { BUCKETS, type BuildContext, type ContractorInfo } from "./context";
import { type ProjectsByContractor } from "./stage-projects";
import { streamAwardGroups } from "./store";
import { toAwardRow } from "./summary";

/** How many offices, possible matches, partners and largest awards the record of a contractor lists. */
const LIMITS = {
  offices: 300,
  possible: 20,
  partners: 30,
  largest: 10,
} as const;

/** One name of the joint venture column with the count of awards that carry it. */
interface Partner {
  id: string | null;
  name: string;
  count: number;
}

/** A partner while its rows are added up: the spelling with the most awards gives the name. */
interface RunningPartner extends Partner {
  /** The awards of the spelling that gives the name. */
  best: number;
}

function byCount(left: Partner, right: Partner): number {
  if (left.count !== right.count) return right.count - left.count;
  if (left.name === right.name) return 0;
  return left.name < right.name ? -1 : 1;
}

/**
 * Groups the names of the joint venture column by contractor, most awards first.
 * The spellings of one partner count as one entry. A name that reads like a person's is left out.
 */
export function groupPartners(
  contractors: ReadonlyMap<string, { id: string }>,
  rows: ReadonlyArray<PartnerRow>,
): Map<string, Array<Partner>> {
  const running = new Map<string, Map<string, RunningPartner>>();
  for (let i = 0, len = rows.length; i < len; i++) {
    const row = rows[i];
    if (row == null || readsLikePerson(row.partner)) continue;
    const key = contractorGroupKey(row.name);
    const partnerKey = contractorGroupKey(row.partner);
    if (key === "" || partnerKey === "" || key === partnerKey) continue;
    let partners = running.get(key);
    if (partners == null) {
      partners = new Map();
      running.set(key, partners);
    }
    const name = row.partner.trim();
    const entry = partners.get(partnerKey);
    if (entry == null) {
      const id = contractors.get(partnerKey)?.id ?? null;
      partners.set(partnerKey, {
        id,
        name,
        count: row.awards,
        best: row.awards,
      });
      continue;
    }
    entry.count += row.awards;
    // A tie keeps the earlier row. The rows come in a fixed order, so every build picks the same name.
    if (row.awards > entry.best) {
      entry.name = name;
      entry.best = row.awards;
    }
  }
  const result = new Map<string, Array<Partner>>();
  for (const [key, partners] of running) {
    const list: Array<Partner> = [];
    for (const entry of partners.values()) {
      list.push({ id: entry.id, name: entry.name, count: entry.count });
    }
    list.sort(byCount);
    // The cut comes after the merge, so a partner with two spellings is ranked by its whole count.
    result.set(key, list.slice(0, LIMITS.partners));
  }
  return result;
}

/** Lists, for each contractor, the contractors whose names may mean the same company, most alike first. */
function groupPossible(
  context: BuildContext,
  pairs: ReadonlyArray<PossiblePair>,
): Map<string, Array<PossibleMatch>> {
  const result = new Map<string, Array<PossibleMatch>>();
  function add(key: string, otherKey: string, score: number) {
    const other = context.contractors.get(otherKey);
    if (other == null) return;
    const match = { id: other.id, name: other.name, score };
    const list = result.get(key);
    if (list == null) result.set(key, [match]);
    else if (list.length < LIMITS.possible) list.push(match);
  }
  // The pairs come sorted by score, highest first.
  for (let i = 0, len = pairs.length; i < len; i++) {
    const pair = pairs[i];
    if (pair == null) continue;
    add(pair.a, pair.b, pair.score);
    add(pair.b, pair.a, pair.score);
  }
  return result;
}

function byAmount(left: Award, right: Award): number {
  const difference = (right.amount ?? -1) - (left.amount ?? -1);
  if (difference !== 0) return difference;
  if (left.ref === right.ref) return 0;
  return left.ref < right.ref ? -1 : 1;
}

/** Adds up the amounts of one contractor's awards, over all years and for each year, newest first. */
function sumByYear(awards: ReadonlyArray<Award>) {
  let total = 0;
  let unknownAmount = 0;
  const years = new Map<
    number,
    { year: number; total: number; count: number }
  >();
  for (let i = 0, len = awards.length; i < len; i++) {
    const award = awards[i];
    if (award == null) continue;
    const amount = award.amount ?? 0;
    total += amount;
    if (award.amount == null) unknownAmount += 1;

    if (award.year == null) continue;
    const year = years.get(award.year);
    if (year == null) {
      years.set(award.year, { year: award.year, total: amount, count: 1 });
    } else {
      year.total += amount;
      year.count += 1;
    }
  }
  return {
    total,
    unknownAmount,
    years: [...years.values()].sort((left, right) => right.year - left.year),
  };
}

/** Adds up one contractor's awards for each office, largest sum first. */
function sumByOffice(
  context: BuildContext,
  awards: ReadonlyArray<Award>,
): Array<ContractorOffice> {
  const offices = new Map<string, ContractorOffice>();
  for (let i = 0, len = awards.length; i < len; i++) {
    const award = awards[i];
    if (award == null) continue;
    const office = context.offices.get(award.officeKey);
    if (office == null) continue;
    let entry = offices.get(office.id);
    if (entry == null) {
      entry = {
        id: office.id,
        name: office.name,
        total: 0,
        count: 0,
        firstYear: null,
        lastYear: null,
      };
      offices.set(office.id, entry);
    }
    entry.total += award.amount ?? 0;
    entry.count += 1;
    if (award.year == null) continue;
    if (entry.firstYear == null || award.year < entry.firstYear) {
      entry.firstYear = award.year;
    }
    if (entry.lastYear == null || award.year > entry.lastYear) {
      entry.lastYear = award.year;
    }
  }
  return [...offices.values()].sort((left, right) => right.total - left.total);
}

/** The largest awards of one contractor with a known amount, each with its office. */
function largestAwards(
  context: BuildContext,
  awards: ReadonlyArray<Award>,
  contractorId: (key: string) => string,
): ContractorRecord["largest"] {
  const sorted = [...awards].sort(byAmount);
  const largest: ContractorRecord["largest"] = [];
  for (let i = 0, len = Math.min(sorted.length, LIMITS.largest); i < len; i++) {
    const award = sorted[i];
    if (award == null || award.amount == null) continue;
    const office = context.offices.get(award.officeKey);
    if (office == null) continue;
    largest.push({
      officeId: office.id,
      officeName: office.name,
      award: toAwardRow(award, contractorId),
    });
  }
  return largest;
}

/** Makes the record of one contractor from its awards and the links that the build already knows. */
function contractorRecord(
  context: BuildContext,
  info: ContractorInfo,
  awards: ReadonlyArray<Award>,
  links: Pick<
    ContractorRecord,
    "possible" | "partners" | "projects" | "jointProjects"
  >,
  contractorId: (key: string) => string,
): ContractorRecord {
  const { total, unknownAmount, years } = sumByYear(awards);
  const offices = sumByOffice(context, awards);
  const found = context.book.forContractor(info.id);
  return {
    id: info.id,
    name: info.name,
    spellings: info.spellings,
    total,
    count: awards.length,
    unknownAmount,
    years,
    offices: offices.slice(0, LIMITS.offices),
    officeCount: offices.length,
    largest: largestAwards(context, awards, contractorId),
    possible: links.possible,
    partners: links.partners,
    projects: links.projects,
    jointProjects: links.jointProjects,
    flags: found.flags,
    flagCount: found.count,
  };
}

/**
 * Reads the awards contractor by contractor and writes each contractor's record.
 * It returns the pairs of possible matches, for the review file.
 */
export async function writeContractors(
  context: BuildContext,
  partnerRows: ReadonlyArray<PartnerRow>,
  projects: ProjectsByContractor,
  contractorId: (key: string) => string,
): Promise<Array<PossiblePair>> {
  const groups: Array<{ key: string; name: string }> = [];
  for (const [key, info] of context.contractors) {
    groups.push({ key, name: info.name });
  }
  const pairs = findPossibleMatches(groups);
  const possible = groupPossible(context, pairs);
  const partners = groupPartners(context.contractors, partnerRows);

  const stream = streamAwardGroups(context.connection, "contractor");
  for await (const group of stream) {
    const info = context.contractors.get(group.key);
    if (info == null) continue;
    const links = {
      possible: possible.get(group.key) ?? [],
      partners: partners.get(group.key) ?? [],
      projects: projects.alone.get(info.id) ?? null,
      jointProjects: projects.joint.get(info.id) ?? null,
    };
    const record = contractorRecord(
      context,
      info,
      group.awards,
      links,
      contractorId,
    );
    context.writer.add(
      `contractors/${bucketOf(info.id, BUCKETS.contractors)}.json`,
      info.id,
      record,
    );
    context.contractorSearch.push([
      info.id,
      info.name,
      record.total,
      record.count,
    ]);
  }
  return pairs;
}
