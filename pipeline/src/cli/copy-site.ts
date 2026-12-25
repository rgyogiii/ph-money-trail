import { cpSync, existsSync, rmSync } from "node:fs";
import { dirname, relative } from "node:path";
import { PATHS } from "./paths";

/** The results for the person who runs the build. No page reads them: the review files and the report of the build. */
const NOT_FOR_SITE: ReadonlySet<string> = new Set([
  "review",
  "build-report.json",
]);

/**
 * Copies the results into the built site, as `data/`.
 * The site is static files only: the pages read these bundles with `fetch`, and no server computes anything.
 */
function main() {
  if (!existsSync(PATHS.out)) {
    console.error(
      "[copy:site] No results found. Run `bun run build:data` first.",
    );
    process.exit(1);
  }
  if (!existsSync(dirname(PATHS.site))) {
    console.error(
      "[copy:site] No built site found. Run `bun run build` first.",
    );
    process.exit(1);
  }
  rmSync(PATHS.site, { recursive: true, force: true });
  cpSync(PATHS.out, PATHS.site, {
    recursive: true,
    filter: (source) => !NOT_FOR_SITE.has(relative(PATHS.out, source)),
  });
  console.log(`[copy:site] Copied the results to ${PATHS.site}`);
}

main();
