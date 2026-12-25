import { mkdirSync, rmSync } from "node:fs";
import { dirname } from "node:path";
import { type DuckDBConnection, DuckDBInstance } from "@duckdb/node-api";
import { cleanAward, createCleaningReport } from "../clean/awards";
import { withholdPerson } from "../clean/persons";
import { type AuditMatch, type AuditRow, matchAuditRows } from "../links/audit";
import { readAuditRows } from "../load/audit";
import { readRawAwards } from "../load/awards";
import { readBudget } from "../load/budget";
import {
  type PartnerRow,
  readOfficeAttributes,
  readPartners,
} from "../load/offices";
import { type PossiblePair } from "../match/contractors";
import { type BudgetAgency } from "../match/offices";
import {
  type BuildMeta,
  type CleaningFile,
  type NoAwardsRow,
} from "../model/files";
import { createBundleWriter } from "./bundle-writer";
import {
  BUCKETS,
  type BuildContext,
  type BuildOptions,
  type ContractorInfo,
  createContractorIds,
  writeJson,
} from "./context";
import { readDecisions } from "./decisions";
import { buildOfficeDirectory } from "./directory";
import { createFlagBook } from "./flag-book";
import { readKindDecisions } from "./kind-decisions";
import { overviewOf } from "./overview";
import { writeAgencies } from "./stage-agencies";
import { writeContractors } from "./stage-contractors";
import {
  writeContractorSearch,
  writeCoverage,
  writeFlags,
  writeOfficeSearch,
  writePlaces,
  writeReview,
} from "./stage-finish";
import { writeOffices } from "./stage-offices";
import { writeProjects } from "./stage-projects";
import {
  appendAward,
  createTables,
  readOfficeTotals,
  readSpellings,
  readYearTotals,
  storeOfficeAgencies,
} from "./store";
import { createTopShares } from "./top-shares";
import {
  createPersonCheck,
  type PersonCheck,
  readWithheldContractors,
} from "./withheld-names";

/** How often the first step reports its progress. */
const PROGRESS_EVERY = 1_000_000;

/** Empties the results folder and removes the work database of an earlier run. */
function resetOutputs(options: BuildOptions) {
  const { outDir, databasePath } = options;
  rmSync(outDir, { recursive: true, force: true });
  mkdirSync(outDir, { recursive: true });
  mkdirSync(dirname(databasePath), { recursive: true });
  rmSync(databasePath, { force: true });
  rmSync(`${databasePath}.wal`, { force: true });
}

/**
 * Cleans the awards of the PhilGEPS file into the work table and writes the cleaning report.
 * It returns the count of awards kept.
 */
async function loadCleanAwards(
  connection: DuckDBConnection,
  reader: DuckDBConnection,
  options: BuildOptions,
  personCheck: PersonCheck,
): Promise<number> {
  const { files, outDir, log } = options;
  const cleaning = createCleaningReport();
  const counts = { read: 0, kept: 0, withheld: 0 };
  const appender = await connection.createAppender("awards");
  for await (const raw of readRawAwards(reader, files.awards)) {
    counts.read += 1;
    const cleaned = cleanAward(raw);
    cleaning.add(cleaned.applied);
    if (cleaned.award == null) continue;
    const checked = withholdPerson(cleaned.award, personCheck.namesPerson);
    if (checked.withheld) counts.withheld += 1;
    appendAward(appender, checked.award);
    counts.kept += 1;
    if (counts.kept % PROGRESS_EVERY === 0) log(`  ${counts.kept} awards`);
  }
  appender.closeSync();
  const cleaningFile: CleaningFile = {
    read: counts.read,
    kept: counts.kept,
    withheld: counts.withheld,
    rules: cleaning.counts(),
  };
  writeJson(outDir, "cleaning-report.json", cleaningFile);
  return counts.kept;
}

/** Reads the other inputs, makes the office directory and stores which budget agency each office belongs to. */
async function matchOffices(
  connection: DuckDBConnection,
  reader: DuckDBConnection,
  options: BuildOptions,
) {
  const { files } = options;
  const [budget, auditRows, attributes, partnerRows] = await Promise.all([
    readBudget(reader, files.budget),
    readAuditRows(reader, files.audit),
    readOfficeAttributes(reader, files.awards),
    readPartners(reader, files.awards),
  ]);
  const totals = await readOfficeTotals(connection);
  const spellings = await readSpellings(connection);
  const offices = buildOfficeDirectory(
    totals,
    attributes,
    budget.agencies,
    readDecisions(options.decisionsCsv),
    readKindDecisions(options.kindsCsv),
  );
  const pairs: Array<readonly [string, string]> = [];
  for (const info of offices.values()) {
    if (info.agency != null) pairs.push([info.key, info.agency.id]);
  }
  await storeOfficeAgencies(connection, pairs);
  return { budget, auditRows, partnerRows, spellings, offices };
}

/** Makes the directory of the contractors. The most frequent spelling is the name. */
function buildContractorDirectory(
  spellings: ReadonlyMap<string, ContractorInfo["spellings"]>,
  contractorId: (key: string) => string,
): Map<string, ContractorInfo> {
  const contractors = new Map<string, ContractorInfo>();
  for (const [key, list] of spellings) {
    contractors.set(key, {
      id: contractorId(key),
      name: list[0]?.name ?? key,
      spellings: list,
    });
  }
  return contractors;
}

function indexAgencies(
  agencies: ReadonlyArray<BudgetAgency>,
): Map<string, BudgetAgency> {
  const agenciesById = new Map<string, BudgetAgency>();
  for (let i = 0, len = agencies.length; i < len; i++) {
    const agency = agencies[i];
    if (agency != null) agenciesById.set(agency.id, agency);
  }
  return agenciesById;
}

/**
 * Stops the build when a listed record number matched no name.
 * A change of the source or of the key rule can give a contractor a new number, and its name would show again.
 */
function requireEveryListedMatch(personCheck: PersonCheck) {
  const missing = personCheck.unmatched();
  if (missing.length === 0) return;
  throw new Error(
    `No contractor name matches these numbers of the private list withheld-contractors.csv:${missing.join(", ")}`,
  );
}

/** Writes the records of the offices, the DPWH projects, the budget agencies and the contractors. */
async function writeRecords(
  context: BuildContext,
  auditMatches: ReadonlyArray<AuditMatch>,
  partnerRows: ReadonlyArray<PartnerRow>,
  contractorId: (key: string) => string,
) {
  const { log } = context.options;
  log(`Writing ${context.offices.size} offices with their awards`);
  await writeOffices(context, contractorId);
  log("Writing the DPWH projects");
  const projects = await writeProjects(context);
  // The agencies come after the offices and the projects, because an agency's page lists their flags.
  log(`Writing ${context.budget.agencies.length} budget agencies`);
  const agencies = await writeAgencies(
    context,
    auditMatches,
    projects.years,
    contractorId,
  );
  log(`Writing ${context.contractors.size} contractors`);
  const possible = await writeContractors(
    context,
    partnerRows,
    projects,
    contractorId,
  );
  // Only now has the build checked the names of every source.
  requireEveryListedMatch(context.personCheck);
  return { projects, agencies, possible };
}

/** Closes the bundles, then writes the search, place, coverage, flag, review and no-award files. */
function writeSummaryFiles(
  context: BuildContext,
  unmatchedAudit: ReadonlyArray<AuditRow>,
  possible: ReadonlyArray<PossiblePair>,
  noAwards: ReadonlyArray<NoAwardsRow>,
) {
  context.options.log("Writing the search, the flags and the review files");
  context.writer.close();
  writeOfficeSearch(context);
  writeContractorSearch(context);
  writePlaces(context);
  writeCoverage(context);
  writeFlags(context);
  writeReview(context, unmatchedAudit, possible);
  writeJson(context.options.outDir, "no-awards.json", noAwards);
}

/** Writes the figures of the whole government for the start page. */
async function writeOverview(
  context: BuildContext,
  records: Parameters<typeof overviewOf>[0],
) {
  const yearTotals = await readYearTotals(context.connection);
  const overview = overviewOf(records, yearTotals, context.topShares.rows());
  writeJson(context.options.outDir, "overview.json", overview);
}

/** Collects the facts about the build for `meta.json`. */
function describeBuild(
  context: BuildContext,
  awards: number,
  projects: { count: number; office: BuildMeta["projectOffice"] },
  example: BuildMeta["example"],
): BuildMeta {
  const agencies = context.budget.agencies.length;
  return {
    built: context.options.today,
    sources: context.options.sources,
    counts: {
      awards,
      offices: context.offices.size + agencies,
      agencies,
      contractors: context.contractors.size,
      projects: projects.count,
      flags: context.book.total(),
    },
    buckets: BUCKETS,
    example,
    projectOffice: projects.office,
  };
}

/**
 * Builds the result files from the four source files.
 * The steps: clean the awards into a work table, match the offices and the audit rows to the budget agencies,
 * then write the records of offices, projects, agencies and contractors, and the search and review files.
 */
export async function runBuild(options: BuildOptions): Promise<BuildMeta> {
  const { outDir, log } = options;
  // The private list is read first, so a wrong line stops the build before it removes the last results.
  const check = createPersonCheck(readWithheldContractors(options.withheldCsv));
  resetOutputs(options);

  const instance = await DuckDBInstance.create(options.databasePath);
  const connection = await instance.connect();
  const reader = await instance.connect();
  try {
    await createTables(connection);

    log("Reading and cleaning the awards");
    const kept = await loadCleanAwards(connection, reader, options, check);

    log("Matching offices, agencies and audit rows");
    const { budget, auditRows, partnerRows, spellings, offices } =
      await matchOffices(connection, reader, options);
    const contractorId = createContractorIds();
    const contractors = buildContractorDirectory(spellings, contractorId);
    const agenciesById = indexAgencies(budget.agencies);
    const audit = matchAuditRows(budget.agencies, auditRows, budget.amounts);

    const context: BuildContext = {
      options,
      connection,
      writer: createBundleWriter(outDir),
      book: createFlagBook(),
      budget,
      agenciesById,
      offices,
      contractors,
      officeSearch: [],
      contractorSearch: [],
      coverage: new Map(),
      places: new Map(),
      topShares: createTopShares(),
      personCheck: check,
    };

    const { projects, agencies, possible } = await writeRecords(
      context,
      audit.matched,
      partnerRows,
      contractorId,
    );
    writeSummaryFiles(context, audit.unmatched, possible, agencies.noAwards);
    await writeOverview(context, agencies.records);

    const meta = describeBuild(context, kept, projects, agencies.example);
    writeJson(outDir, "meta.json", meta);
    return meta;
  } finally {
    reader.closeSync();
    connection.closeSync();
    instance.closeSync();
  }
}
