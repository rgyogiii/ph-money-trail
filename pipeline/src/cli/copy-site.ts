import { cpSync, existsSync, rmSync } from "node:fs";
import { dirname } from "node:path";
import { PATHS } from "./paths";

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
  cpSync(PATHS.out, PATHS.site, { recursive: true });
  console.log(`[copy:site] Copied the results to ${PATHS.site}`);
}

main();
