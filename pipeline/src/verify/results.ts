import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { compareText } from "../model/order";

/** The limits of the static host: 20,000 files, 25 MiB for each file. */
export const HOST_LIMITS = {
  files: 20_000,
  fileBytes: 25 * 1024 * 1024,
} as const;

/** One file of the results. */
export interface ResultFile {
  /** The path relative to the results folder, with `/`. */
  path: string;
  /** The size in bytes. */
  bytes: number;
  /** The SHA-256 sum of the file, in hexadecimal. */
  sha256: string;
}

/** Lists the path of every file below a folder, in ascending order. */
function listPaths(dir: string): Array<string> {
  const paths: Array<string> = [];
  if (!existsSync(dir)) return paths;
  const pending: Array<string> = [""];
  while (pending.length > 0) {
    const folder = pending.pop() ?? "";
    const entries = readdirSync(join(dir, folder), { withFileTypes: true });
    for (let i = 0, len = entries.length; i < len; i++) {
      const entry = entries[i];
      if (entry == null) continue;
      let path = entry.name;
      if (folder !== "") path = `${folder}/${entry.name}`;
      if (entry.isDirectory()) pending.push(path);
      else if (entry.isFile()) paths.push(path);
    }
  }
  return paths.sort(compareText);
}

/** Lists every file below a folder with its size and its sum, by path in ascending order. */
export function listResultFiles(dir: string): Array<ResultFile> {
  return listPaths(dir).map((path) => {
    const bytes = readFileSync(join(dir, path));
    return {
      path,
      bytes: bytes.length,
      sha256: createHash("sha256").update(bytes).digest("hex"),
    };
  });
}

/** Lists every file below a folder with its size, by path in ascending order. It does not read the files. */
export function listResultSizes(
  dir: string,
): Array<Pick<ResultFile, "path" | "bytes">> {
  return listPaths(dir).map((path) => ({
    path,
    bytes: statSync(join(dir, path)).size,
  }));
}

/**
 * Makes one fingerprint for a set of files: the SHA-256 sum of a list with one line for each file.
 * Two builds with the same fingerprint have the same results, byte for byte.
 */
export function snapshotFingerprint(files: ReadonlyArray<ResultFile>): string {
  const sum = createHash("sha256");
  for (let i = 0, len = files.length; i < len; i++) {
    const file = files[i];
    if (file != null) sum.update(`${file.sha256}  ${file.path}\n`);
  }
  return sum.digest("hex");
}

/** Checks the results against what the application and the static host need. It returns the problems. */
export function checkResults(
  files: ReadonlyArray<ResultFile>,
  limits: { files: number; fileBytes: number } = HOST_LIMITS,
): Array<string> {
  if (files.length === 0) return ["No result files found."];
  const problems: Array<string> = [];
  const large: Array<string> = [];
  let hasMeta = false;
  for (let i = 0, len = files.length; i < len; i++) {
    const file = files[i];
    if (file == null) continue;
    if (file.path === "meta.json") hasMeta = true;
    if (file.bytes > limits.fileBytes) {
      large.push(
        `File too large: ${file.path} has ${file.bytes} bytes. The static host allows ${limits.fileBytes}.`,
      );
    }
  }
  if (!hasMeta) problems.push("Missing file: meta.json");
  if (files.length > limits.files) {
    problems.push(
      `Too many files: ${files.length}. The static host allows ${limits.files}.`,
    );
  }
  for (let i = 0, len = large.length; i < len; i++) {
    const problem = large[i];
    if (problem != null) problems.push(problem);
  }
  return problems;
}
