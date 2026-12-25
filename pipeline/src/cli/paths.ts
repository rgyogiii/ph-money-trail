import { join } from "node:path";

/** The `pipeline/` folder. */
const PIPELINE = join(import.meta.dirname, "..", "..");

/** The folders and files that the commands of the pipeline share. */
export const PATHS = {
  /** The downloads. Git ignores the folder. */
  cache: join(PIPELINE, ".cache"),
  /** The results. Git ignores the folder. */
  out: join(PIPELINE, "out"),
  /** The DuckDB file the build works in. */
  database: join(PIPELINE, ".cache", "build.duckdb"),
  /** The review file with the hand-checked agency matches. */
  decisions: join(PIPELINE, "review", "agency-names.csv"),
  /** The review file with the hand-checked kinds of offices. */
  kinds: join(PIPELINE, "review", "office-kinds.csv"),
  /** The private list of the contractors to withhold, by record number. Git ignores the folder. */
  withheld: join(PIPELINE, "private", "withheld-contractors.csv"),
  /** The manifest of fingerprints, the only output of the build that git tracks. */
  manifest: join(PIPELINE, "..", "data", "manifest.json"),
  /** Where the site build expects the results. */
  site: join(PIPELINE, "..", "web", "dist", "data"),
} as const;
