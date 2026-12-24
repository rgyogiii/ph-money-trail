import { createHash } from "node:crypto";
import {
  createReadStream,
  createWriteStream,
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  statSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { writeJson } from "../build/context";
import { runBuild } from "../build/run";
import { type SourceSnapshot } from "../model/records";
import { listResultFiles } from "../verify/results";
import { PATHS } from "./paths";

/** One file the build reads, with where it comes from. Every file is under CC0 1.0 on Hugging Face. */
interface Download {
  /** The source id, as `meta.json` and the sources page use it. */
  id: "philgeps" | "gaa" | "coa" | "dpwh";
  /** The address of the file. */
  url: string;
  /** The path below the cache folder. */
  file: string;
}

const HUB = "https://huggingface.co/datasets/bettergovph";

const DOWNLOADS: ReadonlyArray<Download> = [
  {
    id: "philgeps",
    url: `${HUB}/philgeps-v2/resolve/main/philgeps-2000-2025-typed.parquet`,
    file: "philgeps-2000-2025-typed.parquet",
  },
  {
    id: "gaa",
    url: `${HUB}/gaa/resolve/main/gaa.parquet`,
    file: "gaa/gaa.parquet",
  },
  {
    id: "coa",
    url: `${HUB}/coa-audits/resolve/main/data/nga_agency_saaodb.parquet`,
    file: "coa/nga_agency_saaodb.parquet",
  },
  {
    id: "dpwh",
    url: `${HUB}/dpwh-transparency-data/resolve/main/dpwh_transparency_data_all_details.parquet`,
    file: "dpwh/dpwh_transparency_data_all_details.parquet",
  },
];

function log(message: string) {
  console.log(`[build:data] ${message}`);
}

/** Downloads a file when the cache does not hold it. It writes to a `.part` file first, so a broken download is never read. */
async function ensureFile(download: Download): Promise<string> {
  const path = join(PATHS.cache, download.file);
  if (existsSync(path)) return path;
  log(`Downloading ${download.url}`);
  mkdirSync(dirname(path), { recursive: true });
  const response = await fetch(download.url);
  if (!response.ok || response.body == null) {
    throw new Error(
      `Download failed with status ${response.status}: ${download.url}`,
    );
  }
  const part = `${path}.part`;
  await pipeline(Readable.fromWeb(response.body), createWriteStream(part));
  renameSync(part, path);
  return path;
}

/** Computes the SHA-256 sum of a file without reading it into memory. */
async function sha256Of(path: string): Promise<string> {
  const sum = createHash("sha256");
  for await (const chunk of createReadStream(path)) sum.update(chunk);
  return sum.digest("hex");
}

/** Describes a file as the build read it. The day of retrieval is the day the file was written to the cache. */
async function snapshotOf(
  download: Download,
  path: string,
): Promise<SourceSnapshot> {
  const stats = statSync(path);
  return {
    file: download.file.slice(download.file.lastIndexOf("/") + 1),
    retrieved: stats.mtime.toISOString().slice(0, 10),
    sha256: await sha256Of(path),
    bytes: stats.size,
  };
}

async function main() {
  const started = Date.now();
  const paths: Record<string, string> = {};
  const sources: Record<string, SourceSnapshot> = {};
  for (let i = 0, len = DOWNLOADS.length; i < len; i++) {
    const download = DOWNLOADS[i];
    if (download == null) continue;
    const path = await ensureFile(download);
    paths[download.id] = path;
    sources[download.id] = await snapshotOf(download, path);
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
    sources,
    today: new Date().toISOString().slice(0, 10),
    log,
  });

  const files = listResultFiles(PATHS.out);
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
