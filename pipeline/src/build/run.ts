import { mkdirSync, rmSync } from "node:fs";
import { dirname } from "node:path";
import { DuckDBInstance } from "@duckdb/node-api";
import { cleanAward, createCleaningReport } from "../clean/awards";
import { withholdPerson } from "../clean/persons";
import { matchAuditRows } from "../links/audit";
import { readAuditRows } from "../load/audit";
import { readRawAwards } from "../load/awards";
import { readBudget } from "../load/budget";
import { readOfficeAttributes, readPartners } from "../load/offices";
import { type BudgetAgency } from "../match/offices";
import { type BuildMeta, type CleaningFile } from "../model/records";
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
  storeOfficeAgencies,
} from "./store";

/** How often the first step reports its progress. */
const PROGRESS_EVERY = 1_000_000;

/**
 * Builds the result files from the four source files.
 * The steps: clean the awards into a work table, match the offices and the audit rows to the budget agencies,
 * then write the records of offices, projects, agencies and contractors, and the search and review files.
 */
export async function runBuild(options: BuildOptions): Promise<BuildMeta> {
  const { files, outDir, log } = options;
  rmSync(outDir, { recursive: true, force: true });
  mkdirSync(outDir, { recursive: true });
  mkdirSync(dirname(options.databasePath), { recursive: true });
  rmSync(options.databasePath, { force: true });
  rmSync(`${options.databasePath}.wal`, { force: true });

  const instance = await DuckDBInstance.create(options.databasePath);
  const connection = await instance.connect();
  const reader = await instance.connect();
  try {
    await createTables(connection);

    log("Reading and cleaning the awards");
    const cleaning = createCleaningReport();
    const counts = { read: 0, kept: 0, withheld: 0 };
    const appender = await connection.createAppender("awards");
    for await (const raw of readRawAwards(reader, files.awards)) {
      counts.read += 1;
      const cleaned = cleanAward(raw);
      cleaning.add(cleaned.applied);
      if (cleaned.award == null) continue;
      const checked = withholdPerson(cleaned.award);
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

    log("Matching offices, agencies and audit rows");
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

    const contractorId = createContractorIds();
    const contractors = new Map<string, ContractorInfo>();
    for (const [key, list] of spellings) {
      contractors.set(key, {
        id: contractorId(key),
        name: list[0]?.name ?? key,
        spellings: list,
      });
    }
    const agenciesById = new Map<string, BudgetAgency>();
    for (let i = 0, len = budget.agencies.length; i < len; i++) {
      const agency = budget.agencies[i];
      if (agency != null) agenciesById.set(agency.id, agency);
    }
    const audit = matchAuditRows(budget.agencies, auditRows);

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
    };

    log(`Writing ${offices.size} offices with their awards`);
    await writeOffices(context, contractorId);
    log("Writing the DPWH projects");
    const projects = await writeProjects(context);
    // The agencies come after the offices and the projects, because an agency's page lists their flags.
    log(`Writing ${budget.agencies.length} budget agencies`);
    const agencies = await writeAgencies(
      context,
      audit.matched,
      projects.years,
      contractorId,
    );
    log(`Writing ${contractors.size} contractors`);
    const possible = await writeContractors(
      context,
      partnerRows,
      projects.byContractor,
      contractorId,
    );

    log("Writing the search, the flags and the review files");
    context.writer.close();
    writeOfficeSearch(context);
    writeContractorSearch(context);
    writePlaces(context);
    writeCoverage(context);
    writeFlags(context);
    writeReview(context, audit.unmatched, possible);
    writeJson(outDir, "no-awards.json", agencies.noAwards);

    const meta: BuildMeta = {
      built: options.today,
      sources: options.sources,
      counts: {
        awards: counts.kept,
        offices: offices.size + budget.agencies.length,
        agencies: budget.agencies.length,
        contractors: contractors.size,
        projects: projects.count,
        flags: context.book.total(),
      },
      buckets: BUCKETS,
      example: agencies.example,
      projectOffice: projects.office,
    };
    writeJson(outDir, "meta.json", meta);
    return meta;
  } finally {
    reader.closeSync();
    connection.closeSync();
    instance.closeSync();
  }
}
