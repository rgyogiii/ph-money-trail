import { createHash } from "node:crypto";
import {
  createReadStream,
  createWriteStream,
  existsSync,
  mkdirSync,
  renameSync,
  rmSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";

/** One file the build reads, with where it comes from and the sum it must have. */
export interface Download {
  /** The source id, as `meta.json` and the sources page use it. */
  id: string;
  /** The address of the file, at a fixed revision of its repository. */
  url: string;
  /** The path below the cache folder. */
  file: string;
  /** The SHA-256 sum that the file must have, in lower-case hex. */
  sha256: string;
}

/** Computes the SHA-256 sum of a file without reading it into memory. */
export async function sha256Of(path: string): Promise<string> {
  const sum = createHash("sha256");
  for await (const chunk of createReadStream(path)) sum.update(chunk);
  return sum.digest("hex");
}

function mismatch(download: Download, actual: string): Error {
  return new Error(
    `The file ${download.file} has the SHA-256 sum ${actual}, but the build expects ${download.sha256}. The source may have published a new file.`,
  );
}

/**
 * Gives the path of a source file and its sum. If the cache holds no file with the right sum, it downloads the file.
 * The build turns these files into statements about named offices and companies, so it reads a file only when
 * its sum is the one that the code names. A download goes to a `.part` file first, so a broken or changed file
 * never gets the name that the build reads.
 */
export async function ensureFile(
  download: Download,
  cacheDir: string,
): Promise<{ path: string; sha256: string }> {
  const path = join(cacheDir, download.file);
  if (existsSync(path)) {
    const cached = await sha256Of(path);
    if (cached === download.sha256) return { path, sha256: cached };
    // The code can name a newer file than the cached one, so the download below replaces it.
  }
  mkdirSync(dirname(path), { recursive: true });
  const response = await fetch(download.url);
  if (!response.ok || response.body == null) {
    throw new Error(
      `Download failed with status ${response.status}: ${download.url}`,
    );
  }
  const part = `${path}.part`;
  await pipeline(Readable.fromWeb(response.body), createWriteStream(part));
  const sum = await sha256Of(part);
  if (sum !== download.sha256) {
    rmSync(part, { force: true });
    throw mismatch(download, sum);
  }
  renameSync(part, path);
  return { path, sha256: sum };
}
