/** The case files of this device, and the actions that the screens share. */
import { type BuildMeta } from "@ph-money-trail/pipeline/model/files";
import {
  addRecord,
  type CaseContext,
  type CaseFile,
  type CaseStorage,
  createCaseStore,
} from "./lib/cases";
import { hrefOf } from "./lib/route";

/**
 * The storage of the browser, or a storage in memory when the browser refuses access.
 * A browser in a private window can throw on any use of `localStorage`.
 */
function deviceStorage(): CaseStorage {
  const memory = new Map<string, string>();
  return {
    getItem(key) {
      // A save that the browser refused is in memory, and it is newer than what the browser holds.
      const kept = memory.get(key);
      if (kept != null) return kept;
      try {
        return window.localStorage.getItem(key);
      } catch {
        return null;
      }
    },
    setItem(key, value) {
      try {
        window.localStorage.setItem(key, value);
        memory.delete(key);
      } catch {
        memory.set(key, value);
      }
    },
  };
}

/** The key of the browser storage that holds the id of the current case file. */
const CURRENT_KEY = "ph-money-trail.current-case.v1";

const storage = deviceStorage();

/** The case files of this device. Nothing in them leaves the browser. */
export const caseStore = createCaseStore(storage);

/** The case file that a pin goes to: the last one that was opened, made or visited. */
export function currentCase(): CaseFile | null {
  const id = storage.getItem(CURRENT_KEY);
  return id == null ? null : caseStore.get(id);
}

/** Makes a case file the current one. */
export function setCurrentCase(id: string) {
  storage.setItem(CURRENT_KEY, id);
}

/** Today in the visitor's time zone, as `YYYY-MM-DD`. */
export function today(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

/** The day the build downloaded each source, by source id. */
export function retrievedOf(meta: BuildMeta): Record<string, string> {
  const retrieved: Record<string, string> = {};
  for (const id in meta.sources) {
    const snapshot = meta.sources[id];
    if (snapshot != null) retrieved[id] = snapshot.retrieved;
  }
  return retrieved;
}

/** What a new case file needs: a fresh id, today, and the retrieval days. */
export function caseContext(meta: BuildMeta): CaseContext {
  return {
    id: crypto.randomUUID(),
    today: today(),
    retrieved: retrievedOf(meta),
  };
}

/** Stores a new case file and opens its screen. */
export function openCase(file: CaseFile) {
  caseStore.save(file);
  setCurrentCase(file.id);
  window.location.hash = hrefOf({ view: "case", id: file.id });
}

/** Adds a record to the current case file, or stores the record as a new case file when there is none. */
export function pinRecord(record: CaseFile): CaseFile {
  const target = currentCase();
  const file = target == null ? record : addRecord(target, record, today());
  caseStore.save(file);
  setCurrentCase(file.id);
  return file;
}
