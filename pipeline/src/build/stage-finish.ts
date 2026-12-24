import { type AuditRow } from "../links/audit";
import { type PossiblePair } from "../match/contractors";
import {
  type ContractorSearchRow,
  type CoverageRow,
  type PlaceRecord,
} from "../model/files";
import { OFFICE_KINDS } from "../model/records";
import { searchWords, shardOf } from "../model/search";
import { type BuildContext, writeJson, writeText } from "./context";
import { type CsvCell, toCsv } from "./csv";

/** A word in more than this share of the contractor names is too common to pick a shard by. */
const STOP_SHARE = 0.02;

/** A word in fewer names than this is never a stop word, so a small build keeps its search. */
const STOP_MIN = 50;

/** How many rows the review files of unmatched offices and of possible contractors hold. */
const REVIEW_LIMIT = 5000;

/** Orders search rows: largest sum first, then by id. Each row starts with its id. */
function byTotal(
  left: readonly [string, ...Array<unknown>],
  right: readonly [string, ...Array<unknown>],
  leftTotal: number,
  rightTotal: number,
): number {
  if (leftTotal !== rightTotal) return rightTotal - leftTotal;
  if (left[0] === right[0]) return 0;
  return left[0] < right[0] ? -1 : 1;
}

/** Writes the office search: one file with every office and agency, largest first. */
export function writeOfficeSearch(context: BuildContext) {
  context.officeSearch.sort((left, right) =>
    byTotal(left, right, left[3], right[3]),
  );
  writeJson(
    context.options.outDir,
    "search/offices.json",
    context.officeSearch,
  );
}

/**
 * Writes the contractor search: one file for each first character of a word.
 * A contractor is in the file of each of its words, except the very common ones such as TRADING, so a search for
 * "luntian" loads the small file `l` and not every contractor.
 */
export function writeContractorSearch(context: BuildContext) {
  const rows = context.contractorSearch;
  const words: Array<Array<string>> = [];
  const counts = new Map<string, number>();
  for (let i = 0, len = rows.length; i < len; i++) {
    const row = rows[i];
    const list = row == null ? [] : searchWords(row[1]);
    words.push(list);
    for (let j = 0, count = list.length; j < count; j++) {
      const word = list[j];
      if (word != null) counts.set(word, (counts.get(word) ?? 0) + 1);
    }
  }
  const limit = Math.max(STOP_MIN, rows.length * STOP_SHARE);
  const stop = new Set<string>();
  for (const [word, count] of counts) {
    if (count > limit) stop.add(word);
  }

  const shards = new Map<string, Array<ContractorSearchRow>>();
  for (let i = 0, len = rows.length; i < len; i++) {
    const row = rows[i];
    const list = words[i];
    if (row == null || list == null || list.length === 0) continue;
    const names = new Set<string>();
    for (let j = 0, count = list.length; j < count; j++) {
      const word = list[j];
      if (word != null && !stop.has(word)) names.add(shardOf(word));
    }
    // A name made only of common words is filed under its first word, so it can still be found.
    if (names.size === 0) names.add(shardOf(list[0] ?? ""));
    for (const name of names) {
      const shard = shards.get(name);
      if (shard == null) shards.set(name, [row]);
      else shard.push(row);
    }
  }
  for (const [name, shard] of shards) {
    shard.sort((left, right) => byTotal(left, right, left[2], right[2]));
    writeJson(context.options.outDir, `search/contractors/${name}.json`, shard);
  }
  writeJson(context.options.outDir, "search/contractors/index.json", {
    stop: [...stop].sort(),
    shards: [...shards.keys()].sort(),
    contractors: rows.length,
  });
}

/** Writes the list of places and the offices of each place. */
export function writePlaces(context: BuildContext) {
  const records: Array<PlaceRecord> = [];
  for (const place of context.places.values()) {
    records.push(place.record);
    place.offices.sort((left, right) =>
      byTotal(left, right, left[4], right[4]),
    );
    writeJson(
      context.options.outDir,
      `places/${place.record.id}.json`,
      place.offices,
    );
  }
  records.sort((left, right) => {
    if (left.id === right.id) return 0;
    return left.id < right.id ? -1 : 1;
  });
  writeJson(context.options.outDir, "places.json", records);
}

/** Writes the coverage table, one row for each kind of office in the order of `OFFICE_KINDS`. */
export function writeCoverage(context: BuildContext) {
  const rows: Array<CoverageRow> = [];
  for (const kind in OFFICE_KINDS) {
    const row = context.coverage.get(kind);
    if (row != null) rows.push(row);
  }
  writeJson(context.options.outDir, "coverage.json", rows);
}

/** Writes the list of each flag rule, and an index with the count of each. */
export function writeFlags(context: BuildContext) {
  const index: Array<{ rule: string; total: number }> = [];
  for (const [rule, list] of context.book.lists()) {
    writeJson(context.options.outDir, `flags/${rule}.json`, list);
    index.push({ rule, total: list.total });
  }
  writeJson(context.options.outDir, "flags/index.json", index);
}

/**
 * Makes the rows of the two office review files: the offices with a proposed or decided agency, and the offices
 * with neither.
 */
function officeReviewRows(context: BuildContext) {
  const matches: Array<Array<CsvCell>> = [
    [
      "office",
      "awards",
      "total",
      "kind",
      "proposed_agency_id",
      "proposed_agency",
      "method",
      "score",
      "decision",
      "decided_by",
      "final_agency_id",
    ],
  ];
  const unmatched: Array<Array<CsvCell>> = [
    ["office", "awards", "total", "kind"],
  ];
  // The directory is in the order of the totals, largest first.
  for (const info of context.offices.values()) {
    if (info.proposed != null || info.decision != null) {
      matches.push([
        info.name,
        info.count,
        info.total,
        info.kind,
        info.proposed?.agency.id ?? null,
        info.proposed?.agency.name ?? null,
        info.proposed?.link.method ?? null,
        info.proposed?.link.score ?? null,
        info.decision?.decision ?? null,
        info.decision?.decidedBy ?? null,
        info.agency?.id ?? null,
      ]);
    } else if (
      info.kind !== "local-government" &&
      info.kind !== "barangay" &&
      unmatched.length <= REVIEW_LIMIT
    ) {
      unmatched.push([info.name, info.count, info.total, info.kind]);
    }
  }
  return { matches, unmatched };
}

/** Makes the rows of the review file of possible contractors. */
function possibleReviewRows(
  context: BuildContext,
  pairs: ReadonlyArray<PossiblePair>,
): Array<Array<CsvCell>> {
  const possible: Array<Array<CsvCell>> = [["name_a", "name_b", "score"]];
  for (let i = 0, len = Math.min(pairs.length, REVIEW_LIMIT); i < len; i++) {
    const pair = pairs[i];
    if (pair == null) continue;
    const left = context.contractors.get(pair.a);
    const right = context.contractors.get(pair.b);
    if (left == null || right == null) continue;
    possible.push([left.name, right.name, pair.score]);
  }
  return possible;
}

/**
 * Writes the review files: the matches a person can check by hand.
 * They hold names from the public records, so they stay in the results folder and never enter the repository.
 */
export function writeReview(
  context: BuildContext,
  unmatchedAudit: ReadonlyArray<AuditRow>,
  pairs: ReadonlyArray<PossiblePair>,
) {
  const { matches, unmatched } = officeReviewRows(context);
  const outDir = context.options.outDir;
  writeText(outDir, "review/agency-matches.csv", toCsv(matches));
  writeText(outDir, "review/unmatched-offices.csv", toCsv(unmatched));

  const audit: Array<Array<CsvCell>> = [["year", "department", "name"]];
  for (let i = 0, len = unmatchedAudit.length; i < len; i++) {
    const row = unmatchedAudit[i];
    if (row != null) audit.push([row.year, row.departmentName, row.name]);
  }
  writeText(outDir, "review/audit-unmatched.csv", toCsv(audit));
  const possible = possibleReviewRows(context, pairs);
  writeText(outDir, "review/possible-contractors.csv", toCsv(possible));
}
