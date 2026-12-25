import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { type DuckDBConnection } from "@duckdb/node-api";
import { type BudgetData } from "../load/budget";
import { type BudgetAgency } from "../match/offices";
import {
  type ContractorSearchRow,
  type CoverageRow,
  type OfficeSearchRow,
  type PlaceOfficeRow,
  type PlaceRecord,
  type SourceSnapshot,
} from "../model/files";
import { type OfficeRecord } from "../model/records";
import { type BundleWriter } from "./bundle-writer";
import { coverageTable } from "./coverage";
import { type OfficeInfo } from "./directory";
import { type FlagBook } from "./flag-book";
import { recordId } from "./hash";
import { type TopShares } from "./top-shares";
import { type PersonCheck } from "./withheld-names";

/**
 * How many buckets each kind of bundle has. `meta.json` carries them to the pages.
 * A page loads a whole bucket for one record, so more buckets make a page faster. The static host allows 20,000
 * files in all, and `awards` has this many buckets for each year.
 */
export const BUCKETS = {
  offices: 1024,
  contractors: 4096,
  awards: 256,
  projects: 2048,
  projectLists: 32,
} as const;

/** The files the build reads. */
export interface BuildFiles {
  /** The PhilGEPS Parquet file. */
  awards: string;
  /** The budget Parquet file. */
  budget: string;
  /** The audit Parquet file with the four amounts. */
  audit: string;
  /** The DPWH Parquet file. */
  projects: string;
}

/** What `runBuild` needs. */
export interface BuildOptions {
  /** The files the build reads. */
  files: BuildFiles;
  /** The folder for the results. The build empties it first. */
  outDir: string;
  /** The path of the DuckDB file the build works in. The build replaces it. */
  databasePath: string;
  /** The text of the review file with the hand-checked agency matches. */
  decisionsCsv: string;
  /** The text of the review file with the hand-checked kinds of offices. */
  kindsCsv: string;
  /** The text of the private list with the contractors to withhold, by record number. */
  withheldCsv: string;
  /** The sources as the build read them, for `meta.json`. */
  sources: Record<string, SourceSnapshot>;
  /** The day of the build, as `YYYY-MM-DD`. */
  today: string;
  /** Receives one line for each step. */
  log: (message: string) => void;
}

/** One contractor in the build's directory. */
export interface ContractorInfo {
  /** The record id. */
  id: string;
  /** The most frequent spelling. */
  name: string;
  /** Every spelling, most frequent first. */
  spellings: Array<{ name: string; count: number }>;
}

/** What the steps of one build share. */
export interface BuildContext {
  /** The options of the run. */
  options: BuildOptions;
  /** The connection that reads and writes the work tables. */
  connection: DuckDBConnection;
  /** The writer of the bundles. */
  writer: BundleWriter;
  /** The flags found so far. */
  book: FlagBook;
  /** The budget agencies with their amounts. */
  budget: BudgetData;
  /** The budget agencies by id. */
  agenciesById: Map<string, BudgetAgency>;
  /** The PhilGEPS offices by office key. */
  offices: Map<string, OfficeInfo>;
  /** The contractors by group key. */
  contractors: Map<string, ContractorInfo>;
  /** The rows of the office search. */
  officeSearch: Array<OfficeSearchRow>;
  /** The rows of the contractor search. */
  contractorSearch: Array<ContractorSearchRow>;
  /** The coverage table so far. */
  coverage: Map<string, CoverageRow>;
  /** The places with their offices. */
  places: Map<string, { record: PlaceRecord; offices: Array<PlaceOfficeRow> }>;
  /** What the five largest contractors hold at each PhilGEPS office so far. */
  topShares: TopShares;
  /** The check for contractor names that name a person. */
  personCheck: PersonCheck;
}

/** Makes the function that turns a contractor's group key into its record id. It remembers each id it made. */
export function createContractorIds(): (key: string) => string {
  const ids = new Map<string, string>();
  return (key) => {
    let id = ids.get(key);
    if (id == null) {
      id = recordId("c", key);
      ids.set(key, id);
    }
    return id;
  };
}

/** Writes one JSON file below the results folder. */
export function writeJson(outDir: string, file: string, value: unknown) {
  const path = join(outDir, file);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, JSON.stringify(value));
}

/** Writes one text file below the results folder. */
export function writeText(outDir: string, file: string, text: string) {
  const path = join(outDir, file);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, text);
}

/** Adds one office to the coverage table. */
export function addCoverage(context: BuildContext, record: OfficeRecord) {
  const rows = coverageTable([record]);
  for (let i = 0, len = rows.length; i < len; i++) {
    const row = rows[i];
    if (row == null) continue;
    const total = context.coverage.get(row.kind);
    if (total == null) {
      context.coverage.set(row.kind, row);
      continue;
    }
    total.offices += row.offices;
    total.assigned += row.assigned;
    total.released += row.released;
    total.spent += row.spent;
    total.awards += row.awards;
    total.projects += row.projects;
  }
}
