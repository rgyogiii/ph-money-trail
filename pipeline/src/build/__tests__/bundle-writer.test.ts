import {
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createBundleWriter } from "../bundle-writer";

let dir = "";

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "pmt-"));
});

afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

function readBundle(file: string): unknown {
  return JSON.parse(readFileSync(join(dir, file), "utf8"));
}

/** The count of bytes in all files below a folder. */
function bytesBelow(folder: string): number {
  let bytes = 0;
  for (const name of readdirSync(folder, { recursive: true })) {
    const info = statSync(join(folder, String(name)));
    if (info.isFile()) bytes += info.size;
  }
  return bytes;
}

describe("createBundleWriter", () => {
  it("writes each entry into the object of its file and creates the folders", () => {
    const writer = createBundleWriter(dir);
    writer.add("awards/2024/7.json", "o-1", [1, 2]);
    expect(writer.close()).toEqual(["awards/2024/7.json"]);
    expect(readBundle("awards/2024/7.json")).toEqual({ "o-1": [1, 2] });
  });

  it("writes pending text to disk before close when it grows past the limit", () => {
    const writer = createBundleWriter(dir, 64);
    for (let i = 0; i < 20; i++) {
      writer.add("big.json", `o-${i}`, { index: i, text: "sample" });
    }
    expect(bytesBelow(dir)).toBeGreaterThan(0);
    writer.close();
  });

  it("holds every entry of files that were written in several parts", () => {
    const writer = createBundleWriter(dir, 64);
    const first: Record<string, unknown> = {};
    const second: Record<string, unknown> = {};
    for (let i = 0; i < 100; i++) {
      first[`o-${i}`] = { index: i };
      second[`c-${i}`] = [i, "sample"];
      writer.add("a/first.json", `o-${i}`, { index: i });
      writer.add("b/second.json", `c-${i}`, [i, "sample"]);
    }
    writer.close();
    expect(readBundle("a/first.json")).toEqual(first);
    expect(readBundle("b/second.json")).toEqual(second);
  });

  it("returns the file paths in plain string order", () => {
    const writer = createBundleWriter(dir);
    for (const file of ["b.json", "a/2.json", "Z.json", "a/10.json"]) {
      writer.add(file, "o-1", 1);
    }
    expect(writer.close()).toEqual([
      "Z.json",
      "a/10.json",
      "a/2.json",
      "b.json",
    ]);
  });

  it("returns the same list and writes nothing on a second close", () => {
    const writer = createBundleWriter(dir);
    writer.add("one.json", "o-1", 1);
    const files = writer.close();
    writeFileSync(join(dir, "one.json"), "marker");
    expect(writer.close()).toEqual(files);
    expect(readFileSync(join(dir, "one.json"), "utf8")).toBe("marker");
  });

  it.each([
    { label: "while the file is pending", flushBytes: undefined },
    { label: "after the first entry is on disk", flushBytes: 1 },
  ])("rejects a key added twice to one file $label", ({ flushBytes }) => {
    const writer = createBundleWriter(dir, flushBytes);
    writer.add("one.json", "o-1", 1);
    writer.add("one.json", "o-2", 2);
    expect(() => writer.add("one.json", "o-1", 3)).toThrow(
      new Error("Duplicate key o-1 in one.json"),
    );
  });

  it("accepts the same key in two files", () => {
    const writer = createBundleWriter(dir);
    writer.add("one.json", "o-1", 1);
    writer.add("two.json", "o-1", 2);
    writer.close();
    expect(readBundle("one.json")).toEqual({ "o-1": 1 });
    expect(readBundle("two.json")).toEqual({ "o-1": 2 });
  });

  it("rejects an entry added after close", () => {
    const writer = createBundleWriter(dir);
    writer.add("one.json", "o-1", 1);
    writer.close();
    expect(() => writer.add("one.json", "o-2", 2)).toThrow(
      new Error("The bundle writer is closed"),
    );
  });

  it("keeps keys and values with quotes, backslashes and nulls", () => {
    const writer = createBundleWriter(dir);
    const value = { quote: 'say "yes"', path: "a\\b", none: null, name: "Ñ" };
    writer.add("one.json", 'a"b\\c', value);
    writer.close();
    expect(readBundle("one.json")).toEqual({ 'a"b\\c': value });
  });

  it("returns an empty list when nothing was added", () => {
    expect(createBundleWriter(dir).close()).toEqual([]);
  });
});
