import { createHash } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { type Download, ensureFile, sha256Of } from "../download";

const CONTENT = "the bytes of the source file";
const OTHER = "a newer file of the source";

function sumOf(text: string): string {
  return createHash("sha256").update(text, "utf8").digest("hex");
}

const DOWNLOAD: Download = {
  id: "sample",
  url: "https://example.test/sample.parquet",
  file: "sample/sample.parquet",
  sha256: sumOf(CONTENT),
};

function mismatch(actual: string): string {
  return `The file ${DOWNLOAD.file} has the SHA-256 sum ${actual}, but the build expects ${DOWNLOAD.sha256}. The source may have published a new file.`;
}

/** The error of a request that fails, or `null` when it gives a value. */
function failureOf(request: Promise<unknown>): Promise<unknown> {
  return request.then(
    () => null,
    (error: unknown) => error,
  );
}

let cacheDir = "";
const fetchMock = vi.fn<typeof fetch>();

/** The path of the download below the cache folder of the test. */
function target(): string {
  return join(cacheDir, DOWNLOAD.file);
}

/** Puts a file with the given content into the cache. */
function cache(content: string) {
  mkdirSync(join(cacheDir, "sample"), { recursive: true });
  writeFileSync(target(), content);
}

/** Makes `fetch` answer with the given body and status. */
function serve(body: string, status = 200) {
  fetchMock.mockImplementation(async () => new Response(body, { status }));
}

beforeEach(() => {
  cacheDir = mkdtempSync(join(tmpdir(), "download-test-"));
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
  rmSync(cacheDir, { recursive: true, force: true });
});

describe("sha256Of", () => {
  it("gives the SHA-256 sum of a file in lower-case hex", async () => {
    cache(CONTENT);

    await expect(sha256Of(target())).resolves.toBe(sumOf(CONTENT));
  });
});

describe("ensureFile", () => {
  it("gives the cached file with its sum and downloads nothing", async () => {
    cache(CONTENT);

    await expect(ensureFile(DOWNLOAD, cacheDir)).resolves.toEqual({
      path: target(),
      sha256: DOWNLOAD.sha256,
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("downloads again a cached file with another sum and replaces it", async () => {
    cache(OTHER);
    serve(CONTENT);

    await expect(ensureFile(DOWNLOAD, cacheDir)).resolves.toEqual({
      path: target(),
      sha256: DOWNLOAD.sha256,
    });
    expect(fetchMock.mock.calls[0]?.[0]).toBe(DOWNLOAD.url);
    expect(readFileSync(target(), "utf8")).toBe(CONTENT);
    expect(existsSync(`${target()}.part`)).toBe(false);
  });

  it("keeps the old cached file when the new download has another sum", async () => {
    const downloaded = "a third file of the source";
    cache(OTHER);
    serve(downloaded);

    const error = await failureOf(ensureFile(DOWNLOAD, cacheDir));

    expect(error).toBeInstanceOf(Error);
    expect(error).toHaveProperty("message", mismatch(sumOf(downloaded)));
    expect(readFileSync(target(), "utf8")).toBe(OTHER);
    expect(existsSync(`${target()}.part`)).toBe(false);
  });

  it("keeps the old cached file when the new download fails", async () => {
    cache(OTHER);
    serve("Server error", 500);

    const error = await failureOf(ensureFile(DOWNLOAD, cacheDir));

    expect(error).toBeInstanceOf(Error);
    expect(error).toHaveProperty(
      "message",
      `Download failed with status 500: ${DOWNLOAD.url}`,
    );
    expect(readFileSync(target(), "utf8")).toBe(OTHER);
    expect(existsSync(`${target()}.part`)).toBe(false);
  });

  it("downloads a missing file into its sub-folder and gives its sum", async () => {
    serve(CONTENT);

    await expect(ensureFile(DOWNLOAD, cacheDir)).resolves.toEqual({
      path: target(),
      sha256: DOWNLOAD.sha256,
    });
    expect(fetchMock.mock.calls[0]?.[0]).toBe(DOWNLOAD.url);
    expect(readFileSync(target(), "utf8")).toBe(CONTENT);
  });

  it("refuses a download with another sum and keeps no file", async () => {
    serve(OTHER);

    const error = await failureOf(ensureFile(DOWNLOAD, cacheDir));

    expect(error).toBeInstanceOf(Error);
    expect(error).toHaveProperty("message", mismatch(sumOf(OTHER)));
    expect(existsSync(target())).toBe(false);
  });

  it("names the status and the address of a failed download and keeps no file", async () => {
    serve("Server error", 500);

    const error = await failureOf(ensureFile(DOWNLOAD, cacheDir));

    expect(error).toBeInstanceOf(Error);
    expect(error).toHaveProperty(
      "message",
      `Download failed with status 500: ${DOWNLOAD.url}`,
    );
    expect(existsSync(target())).toBe(false);
  });
});
