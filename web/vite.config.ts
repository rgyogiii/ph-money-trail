import { createReadStream, existsSync, statSync } from "node:fs";
import { join, normalize, resolve, sep } from "node:path";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";

/** The folder that `bun run build:data` writes. Git ignores it, so the build of the application never contains it. */
const DATA_DIR = resolve(import.meta.dirname, "../pipeline/out");

/**
 * Serves the result files of the data build at `/data/` while the dev server runs.
 * A published site gets the same files from `bun run build:site`, which copies them next to the application.
 */
function serveData(): Plugin {
  return {
    name: "serve-data",
    configureServer(server) {
      server.middlewares.use("/data", (request, response, next) => {
        const path = decodeURIComponent(
          (request.url ?? "").split("?")[0] ?? "",
        );
        const file = normalize(join(DATA_DIR, path));
        // A path with `..` could leave the data folder. The separator keeps out a sibling such as `out-old`.
        if (!file.startsWith(DATA_DIR + sep) || !file.endsWith(".json")) {
          next();
          return;
        }
        if (!existsSync(file) || !statSync(file).isFile()) {
          response.statusCode = 404;
          response.end("Not found");
          return;
        }
        response.setHeader("Content-Type", "application/json");
        createReadStream(file).pipe(response);
      });
    },
  };
}

export default defineConfig({
  // Relative paths, so the build also works below a sub-path.
  base: "./",
  plugins: [react(), tailwindcss(), serveData()],
});
