import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { type CaseFile } from "../lib/cases";

function caseFile(changes: Partial<CaseFile> = {}): CaseFile {
  return {
    id: "case-1",
    title: "Example case",
    created: "2026-12-24",
    updated: "2026-12-24",
    subject: {
      kind: "office",
      id: "a-99-001",
      name: "Department of Example Affairs",
      href: "#/office/a-99-001",
    },
    facts: [],
    cautions: [],
    questions: [],
    additions: [],
    notes: "",
    ...changes,
  };
}

/** The store of the device, with an empty memory. */
async function freshStore() {
  const { caseStore } = await import("../caseActions");
  return caseStore;
}

/** Makes every write to the browser storage fail, as a full storage does. Reads keep working. */
function fillStorage() {
  return vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw new DOMException("The storage is full.", "QuotaExceededError");
  });
}

beforeEach(() => {
  window.localStorage.clear();
  vi.resetModules();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("caseStore with a full storage", () => {
  it("still gives back and lists a case it saved", async () => {
    const setItem = fillStorage();
    const store = await freshStore();

    store.save(caseFile());

    expect(setItem).toHaveBeenCalled();
    expect(store.get("case-1")).toEqual(caseFile());
    expect(store.list()).toEqual([caseFile()]);
  });

  it("lists a new case next to the one stored before the storage filled", async () => {
    const store = await freshStore();
    store.save(caseFile());
    fillStorage();

    store.save(caseFile({ id: "case-2" }));

    expect(store.get("case-2")).toEqual(caseFile({ id: "case-2" }));
    expect(store.list().map((file) => file.id)).toEqual(
      expect.arrayContaining(["case-1", "case-2"]),
    );
    expect(store.list()).toHaveLength(2);
  });

  it("gives back the newest content of a case stored before the storage filled", async () => {
    const store = await freshStore();
    store.save(caseFile());
    fillStorage();

    store.save(caseFile({ notes: "Ask next week" }));

    expect(store.get("case-1")?.notes).toBe("Ask next week");
  });
});
