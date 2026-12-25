import { createHash } from "node:crypto";
import {
  chmodSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  checkResults,
  HOST_LIMITS,
  listResultFiles,
  listResultSizes,
  type ResultFile,
  snapshotFingerprint,
} from "../results";

const EMPTY_SUM =
  "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855";
const ABC_SUM =
  "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad";

function file(path: string, bytes = 1): ResultFile {
  return { path, bytes, sha256: EMPTY_SUM };
}

describe("listResultFiles", () => {
  let dir = "";

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), "pmt-"));
  });

  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  it("lists every file with its size and sum, sorted by path", () => {
    mkdirSync(join(dir, "a", "deep"), { recursive: true });
    writeFileSync(join(dir, "a", "deep", "c.json"), "abc");
    writeFileSync(join(dir, "a.json"), "abc");
    writeFileSync(join(dir, "Z.json"), "");
    expect(listResultFiles(dir)).toEqual([
      { path: "Z.json", bytes: 0, sha256: EMPTY_SUM },
      { path: "a.json", bytes: 3, sha256: ABC_SUM },
      { path: "a/deep/c.json", bytes: 3, sha256: ABC_SUM },
    ]);
  });

  it("returns an empty list for an empty folder", () => {
    expect(listResultFiles(dir)).toEqual([]);
  });

  it("returns an empty list for a missing folder", () => {
    expect(listResultFiles(join(dir, "missing"))).toEqual([]);
  });
});

describe("listResultSizes", () => {
  let dir = "";

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), "pmt-"));
  });

  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  function writeTree() {
    mkdirSync(join(dir, "a", "deep"), { recursive: true });
    writeFileSync(join(dir, "a", "deep", "c.json"), "abc");
    writeFileSync(join(dir, "a.json"), "abcde");
    writeFileSync(join(dir, "Z.json"), "");
  }

  it("lists every file of every folder with its size, sorted by path", () => {
    writeTree();
    expect(listResultSizes(dir)).toEqual([
      { path: "Z.json", bytes: 0 },
      { path: "a.json", bytes: 5 },
      { path: "a/deep/c.json", bytes: 3 },
    ]);
  });

  it("counts bytes and not characters", () => {
    writeFileSync(join(dir, "n.json"), "\u00f1");
    expect(listResultSizes(dir)).toEqual([{ path: "n.json", bytes: 2 }]);
  });

  it("gives the paths and sizes of listResultFiles", () => {
    writeTree();
    const expected = listResultFiles(dir).map(({ path, bytes }) => ({
      path,
      bytes,
    }));
    expect(listResultSizes(dir)).toEqual(expected);
  });

  it("lists a file that it has no permission to read", () => {
    const path = join(dir, "locked.json");
    writeFileSync(path, "abc");
    chmodSync(path, 0o000);
    expect(listResultSizes(dir)).toEqual([{ path: "locked.json", bytes: 3 }]);
  });

  it("returns an empty list for an empty folder", () => {
    expect(listResultSizes(dir)).toEqual([]);
  });

  it("returns an empty list for a missing folder", () => {
    expect(listResultSizes(join(dir, "missing"))).toEqual([]);
  });
});

describe("snapshotFingerprint", () => {
  const first: ResultFile = { path: "meta.json", bytes: 3, sha256: ABC_SUM };
  const second: ResultFile = { path: "a/b.json", bytes: 0, sha256: EMPTY_SUM };

  it("is the sum of the empty text for no files", () => {
    expect(snapshotFingerprint([])).toBe(EMPTY_SUM);
  });

  it("sums one line for each file in the given order", () => {
    const text = `${ABC_SUM}  meta.json\n${EMPTY_SUM}  a/b.json\n`;
    expect(snapshotFingerprint([first, second])).toBe(
      createHash("sha256").update(text, "utf8").digest("hex"),
    );
  });
});

describe("checkResults", () => {
  it("states the limits of the static host", () => {
    expect(HOST_LIMITS).toEqual({ files: 20_000, fileBytes: 25 * 1024 * 1024 });
  });

  it("finds no problem in files at both limits", () => {
    const files = [file("meta.json", 100), file("a.json", 1)];
    expect(checkResults(files, { files: 2, fileBytes: 100 })).toEqual([]);
  });

  it("reports only that no result files were found for an empty list", () => {
    expect(checkResults([])).toEqual(["No result files found."]);
  });

  it("reports a missing meta.json at the top of the folder", () => {
    expect(checkResults([file("sub/meta.json")])).toEqual([
      "Missing file: meta.json",
    ]);
  });

  it("reports more files than the limit", () => {
    const files = [file("meta.json"), file("a.json"), file("b.json")];
    expect(checkResults(files, { files: 2, fileBytes: 100 })).toEqual([
      "Too many files: 3. The static host allows 2.",
    ]);
  });

  it("reports each file above the size limit", () => {
    const files = [file("meta.json"), file("a.json", 11), file("b.json", 12)];
    const problems = checkResults(files, { files: 10, fileBytes: 10 });
    expect(problems).toHaveLength(2);
    expect(problems).toContain(
      "File too large: a.json has 11 bytes. The static host allows 10.",
    );
    expect(problems).toContain(
      "File too large: b.json has 12 bytes. The static host allows 10.",
    );
  });

  it("lists the missing file, then the count, then the size", () => {
    const files = [file("big.json", 11), file("a.json")];
    expect(checkResults(files, { files: 1, fileBytes: 10 })).toEqual([
      "Missing file: meta.json",
      "Too many files: 2. The static host allows 1.",
      "File too large: big.json has 11 bytes. The static host allows 10.",
    ]);
  });

  it("applies the file count limit of the host by default", () => {
    const files = [file("meta.json")];
    for (let i = 0; i < 20_000; i++) files.push(file(`${i}.json`));
    expect(checkResults(files)).toEqual([
      "Too many files: 20001. The static host allows 20000.",
    ]);
  });

  it("applies the file size limit of the host by default", () => {
    const files = [file("meta.json", 26_214_400), file("a.json", 26_214_401)];
    expect(checkResults(files)).toEqual([
      "File too large: a.json has 26214401 bytes. The static host allows 26214400.",
    ]);
  });
});
