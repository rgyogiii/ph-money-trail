import {
  amountAtBudget,
  contractorShare,
  shortNotice,
  splitAwards,
} from "../flags/awards";
import { SAME_NAME_METHOD } from "../match/offices";
import { bucketOf, placeId } from "../model/ids";
import {
  type Award,
  type AwardRow,
  type AwardSummary,
  type FlagRecord,
  type OfficeRecord,
} from "../model/records";
import { addCoverage, BUCKETS, type BuildContext } from "./context";
import { type OfficeInfo } from "./directory";
import { byYear, OFFICE_FLAG_LIMIT } from "./flag-book";
import { streamAwardGroups } from "./store";
import { summarizeAwards, toAwardRow } from "./summary";
import { mergeYears } from "./years";

/** How many of its largest awards the record of a PhilGEPS office carries for each year. */
const OFFICE_LARGEST = 3;

/** Orders the awards of a bundle: largest amount first, unknown amounts last, then by reference. */
function byAmount(left: Award, right: Award): number {
  const difference = (right.amount ?? -1) - (left.amount ?? -1);
  if (difference !== 0) return difference;
  if (left.ref === right.ref) return 0;
  return left.ref < right.ref ? -1 : 1;
}

/** Splits the awards of an office by year. The awards with no year come under `null`. */
function splitByYear(
  awards: ReadonlyArray<Award>,
): Map<number | null, Array<Award>> {
  const years = new Map<number | null, Array<Award>>();
  for (let i = 0, len = awards.length; i < len; i++) {
    const award = awards[i];
    if (award == null) continue;
    const list = years.get(award.year);
    if (list == null) years.set(award.year, [award]);
    else list.push(award);
  }
  return years;
}

/** Adds an office to the list of its place, when PhilGEPS states its region and province. */
function addToPlace(context: BuildContext, info: OfficeInfo) {
  const region = info.place?.region ?? null;
  const province = info.place?.province ?? null;
  if (region == null || province == null) return;
  const id = placeId(region, province);
  let place = context.places.get(id);
  if (place == null) {
    place = {
      record: { id, region, province, offices: 0, total: 0 },
      offices: [],
    };
    context.places.set(id, place);
  }
  place.record.offices += 1;
  place.record.total += info.total;
  place.offices.push([
    info.id,
    info.name,
    info.kind,
    info.place?.city ?? null,
    info.total,
    info.count,
  ]);
}

/**
 * Reads the awards office by office. For each office it writes the awards of each year, runs the four award rules
 * and writes the office's record.
 */
export async function writeOffices(
  context: BuildContext,
  contractorId: (key: string) => string,
) {
  const { writer, book } = context;
  for await (const group of streamAwardGroups(context.connection, "office")) {
    const info = context.offices.get(group.key);
    if (info == null) continue;
    const bucket = bucketOf(info.id, BUCKETS.awards);
    const summaries = new Map<number, AwardSummary>();
    let undatedAwards = 0;
    for (const [year, list] of splitByYear(group.awards)) {
      list.sort(byAmount);
      const rows: Array<AwardRow> = [];
      for (let i = 0, len = list.length; i < len; i++) {
        const award = list[i];
        if (award != null) rows.push(toAwardRow(award, contractorId));
      }
      writer.add(`awards/${year ?? "unknown"}/${bucket}.json`, info.id, rows);
      if (year == null) {
        undatedAwards = list.length;
        continue;
      }
      const summary = summarizeAwards(list, contractorId);
      // The page reads the full list from the awards bundle, so the record keeps only the first few.
      summary.largest = summary.largest.slice(0, OFFICE_LARGEST);
      summaries.set(year, summary);
    }

    const office = { id: info.id, name: info.name };
    const flags: Array<FlagRecord> = [
      ...contractorShare(office, group.awards, contractorId),
      ...splitAwards(office, group.awards, contractorId),
      ...shortNotice(office, group.awards),
      ...amountAtBudget(office, group.awards, contractorId),
    ];
    let agencyRecordId: string | null = null;
    if (info.agency != null) agencyRecordId = `a-${info.agency.id}`;
    book.add(flags, agencyRecordId);
    flags.sort(byYear);

    const record: OfficeRecord = {
      id: info.id,
      name: info.name,
      kind: info.kind,
      kindLink: info.kindLink,
      agency: info.agency,
      agencyLink: info.agencyLink,
      auditLink: null,
      members: [],
      memberCount: 0,
      place: info.place,
      hasProjects: false,
      projectYears: [],
      years: mergeYears(new Map(), new Map(), summaries),
      undatedAwards,
      flags: flags.slice(0, OFFICE_FLAG_LIMIT),
      flagCount: flags.length,
    };
    writer.add(
      `offices/${bucketOf(info.id, BUCKETS.offices)}.json`,
      info.id,
      record,
    );
    addCoverage(context, record);
    addToPlace(context, info);
    // An office with the same name as its budget agency is found through the agency, so the search lists it once.
    if (info.agencyLink?.method !== SAME_NAME_METHOD) {
      context.officeSearch.push([
        info.id,
        info.name,
        info.kind,
        info.total,
        info.count,
      ]);
    }
  }
}
