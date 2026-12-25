import { readFileSync, statSync } from "node:fs";
import { writeJson } from "../build/context";
import { runBuild } from "../build/run";
import { loadWithheldCsv } from "../build/withheld-names";
import { type Download, ensureFile } from "../load/download";
import { type SourceSnapshot } from "../model/files";
import { listResultSizes } from "../verify/results";
import { PATHS } from "./paths";

const HUB = "https://huggingface.co/datasets/bettergovph";

/**
 * The files the build reads. Every file is under CC0 1.0 on Hugging Face.
 * Each address names a commit of its repository, and each file has the sum it had on 2026-12-24.
 * To read a newer file, change its commit and its sum here in one commit, so the change of data is reviewed.
 */
const DOWNLOADS: ReadonlyArray<Download> = [
  {
    id: "philgeps",
    url: `${HUB}/philgeps-v2/resolve/aa26e2a2cb49fcfc1f012221330028ca71015983/philgeps-2000-2025-typed.parquet`,
    file: "philgeps-2000-2025-typed.parquet",
    sha256: "37fbc990a68236c59e52af12797358e5c0d2ddde8bcfbf7c2eb3d458ee866a31",
  },
  {
    id: "gaa",
    url: `${HUB}/gaa/resolve/84d0a6b87122fd6e8302cbc17c86feee7ef5d8b3/gaa.parquet`,
    file: "gaa/gaa.parquet",
    sha256: "6ed63d8db36e10280782ff2c9e5e1c32fe99ffbe2ff0accfe319a025203a48c4",
  },
  {
    id: "coa",
    url: `${HUB}/coa-audits/resolve/7a85d8c390b359c2dc91307a6a50bae69ebff9d5/data/nga_agency_saaodb.parquet`,
    file: "coa/nga_agency_saaodb.parquet",
    sha256: "c8e35fac80916c88d450967d4029536e1c6d9c68b25ac9b627197ece1816f4ab",
  },
  {
    id: "dpwh",
    url: `${HUB}/dpwh-transparency-data/resolve/648ea96af4f7625d606fda0b78803917913a26b7/dpwh_transparency_data_all_details.parquet`,
    file: "dpwh/dpwh_transparency_data_all_details.parquet",
    sha256: "953f0bf99d162c062210219cc5f75c22df85049c24c0dae602c1f4dc976a7c97",
  },
];

function log(message: string) {
  console.log(`[build:data] ${message}`);
}

/** Describes a file as the build read it. The day of retrieval is the day the file was written to the cache. */
function snapshotOf(
  download: Download,
  path: string,
  sha256: string,
): SourceSnapshot {
  const stats = statSync(path);
  return {
    file: download.file.slice(download.file.lastIndexOf("/") + 1),
    retrieved: stats.mtime.toISOString().slice(0, 10),
    sha256,
    bytes: stats.size,
  };
}

async function main() {
  const started = Date.now();
  // The private list is not in a checkout. It is read first, so its absence shows before the downloads of 1.4 GB.
  const withheldCsv = loadWithheldCsv(PATHS.withheld);
  const paths: Record<string, string> = {};
  const sources: Record<string, SourceSnapshot> = {};
  for (let i = 0, len = DOWNLOADS.length; i < len; i++) {
    const download = DOWNLOADS[i];
    if (download == null) continue;
    log(`Checking ${download.file}`);
    const file = await ensureFile(download, PATHS.cache);
    paths[download.id] = file.path;
    sources[download.id] = snapshotOf(download, file.path, file.sha256);
  }

  // The review files are in the repository, so both exist in a checkout.
  const decisionsCsv = readFileSync(PATHS.decisions, "utf8");
  const kindsCsv = readFileSync(PATHS.kinds, "utf8");

  const meta = await runBuild({
    files: {
      awards: paths.philgeps ?? "",
      budget: paths.gaa ?? "",
      audit: paths.coa ?? "",
      projects: paths.dpwh ?? "",
    },
    outDir: PATHS.out,
    databasePath: PATHS.database,
    decisionsCsv,
    kindsCsv,
    withheldCsv,
    sources,
    today: new Date().toISOString().slice(0, 10),
    log,
  });

  const files = listResultSizes(PATHS.out);
  let bytes = 0;
  let largest = { path: "", bytes: 0 };
  for (let i = 0, len = files.length; i < len; i++) {
    const file = files[i];
    if (file == null) continue;
    bytes += file.bytes;
    if (file.bytes > largest.bytes)
      largest = { path: file.path, bytes: file.bytes };
  }
  const report = {
    built: meta.built,
    seconds: Math.round((Date.now() - started) / 1000),
    files: files.length,
    bytes,
    largestFile: largest,
    counts: meta.counts,
  };
  writeJson(PATHS.out, "build-report.json", report);
  log(
    `Done in ${report.seconds} seconds: ${report.files} files, ${bytes} bytes`,
  );
  log(`Counts: ${JSON.stringify(meta.counts)}`);
}

await main();
