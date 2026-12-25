import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import {
  checkResults,
  listResultFiles,
  type ResultFile,
  snapshotFingerprint,
} from "../verify/results";
import { PATHS } from "./paths";

/** The report of the build holds its running time, which differs on every run, so no fingerprint covers it. */
const NOT_FINGERPRINTED = "build-report.json";

/** The part of the manifest for one top-level folder of the results. */
interface FolderEntry {
  files: number;
  bytes: number;
  fingerprint: string;
}

/** Checks that every JSON file parses. A file that does not parse would break the page that loads it. */
function checkJson(files: ReadonlyArray<ResultFile>): Array<string> {
  const problems: Array<string> = [];
  for (let i = 0, len = files.length; i < len; i++) {
    const file = files[i];
    if (file == null || !file.path.endsWith(".json")) continue;
    try {
      JSON.parse(readFileSync(join(PATHS.out, file.path), "utf8"));
    } catch {
      problems.push(`Not valid JSON: ${file.path}`);
    }
  }
  return problems;
}

function main() {
  const all = listResultFiles(PATHS.out);
  const files = all.filter((file) => file.path !== NOT_FINGERPRINTED);
  const problems = [...checkResults(files), ...checkJson(files)];
  if (problems.length > 0) {
    for (let i = 0, len = problems.length; i < len; i++) {
      console.error(`[verify:data] ${problems[i]}`);
    }
    process.exit(1);
  }

  const groups = new Map<string, Array<ResultFile>>();
  let bytes = 0;
  for (let i = 0, len = files.length; i < len; i++) {
    const file = files[i];
    if (file == null) continue;
    bytes += file.bytes;
    const slash = file.path.indexOf("/");
    // A file at the top level is its own group.
    const name = slash === -1 ? file.path : file.path.slice(0, slash);
    const group = groups.get(name);
    if (group == null) groups.set(name, [file]);
    else group.push(file);
  }
  const folders: Record<string, FolderEntry> = {};
  for (const [name, group] of groups) {
    let groupBytes = 0;
    for (let i = 0, len = group.length; i < len; i++) {
      groupBytes += group[i]?.bytes ?? 0;
    }
    folders[name] = {
      files: group.length,
      bytes: groupBytes,
      fingerprint: snapshotFingerprint(group),
    };
  }

  const metaPath = join(PATHS.out, "meta.json");
  const meta: unknown = JSON.parse(readFileSync(metaPath, "utf8"));
  const manifest = {
    note: "The fingerprints of one run of `bun run build:data`. The results themselves are not in the repository.",
    // `meta.json` holds the day of the build, so on another day it would change the snapshot of equal results.
    snapshot: snapshotFingerprint(
      files.filter((file) => file.path !== "meta.json"),
    ),
    files: files.length,
    bytes,
    meta,
    folders,
  };
  if (!existsSync(dirname(PATHS.manifest))) {
    mkdirSync(dirname(PATHS.manifest), { recursive: true });
  }
  writeFileSync(PATHS.manifest, `${JSON.stringify(manifest, null, 2)}\n`);
  console.log(
    `[verify:data] ${files.length} files, ${bytes} bytes, snapshot ${manifest.snapshot}`,
  );
}

main();
