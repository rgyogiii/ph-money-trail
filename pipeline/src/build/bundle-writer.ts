import { appendFileSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

/** Builds many bundles at once. A bundle is one JSON object in one file. */
export interface BundleWriter {
  /** Adds one entry to the object of a file. `file` is a path relative to the writer's folder. */
  add(file: string, key: string, value: unknown): void;
  /** Finishes every file and returns their relative paths in ascending order. */
  close(): Array<string>;
}

/** What the writer keeps for one file. */
interface OpenBundle {
  /** The text not yet written to disk. */
  pending: string;
  /** Whether the file exists on disk already. */
  written: boolean;
  /** The keys added so far, to refuse a second entry with the same key. */
  keys: Set<string>;
}

/** The size of pending text at which a file is written to disk: 64 KiB. Thousands of files are open at once. */
const FLUSH_BYTES = 65_536;

/**
 * Makes a writer for the bundles below `dir`.
 * It writes the text of a file to disk as it grows, so the build never holds every award in memory.
 */
export function createBundleWriter(
  dir: string,
  flushBytes: number = FLUSH_BYTES,
): BundleWriter {
  const bundles = new Map<string, OpenBundle>();
  let closed: Array<string> | null = null;

  function flush(file: string, bundle: OpenBundle) {
    const path = join(dir, file);
    if (bundle.written) appendFileSync(path, bundle.pending);
    else {
      mkdirSync(dirname(path), { recursive: true });
      // The first write replaces a file that an earlier build left.
      writeFileSync(path, bundle.pending);
      bundle.written = true;
    }
    bundle.pending = "";
  }

  function add(file: string, key: string, value: unknown) {
    if (closed != null) throw new Error("The bundle writer is closed");
    let bundle = bundles.get(file);
    if (bundle == null) {
      bundle = { pending: "{", written: false, keys: new Set<string>() };
      bundles.set(file, bundle);
    }
    if (bundle.keys.has(key)) {
      throw new Error(`Duplicate key ${key} in ${file}`);
    }
    if (bundle.keys.size > 0) bundle.pending += ",";
    bundle.keys.add(key);
    bundle.pending += `${JSON.stringify(key)}:${JSON.stringify(value)}`;
    if (bundle.pending.length > flushBytes) flush(file, bundle);
  }

  function close(): Array<string> {
    if (closed != null) return closed;
    for (const [file, bundle] of bundles) {
      bundle.pending += "}";
      flush(file, bundle);
    }
    closed = [...bundles.keys()].sort();
    return closed;
  }

  return { add, close };
}
