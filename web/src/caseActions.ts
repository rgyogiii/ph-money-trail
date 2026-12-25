/** The case files of this device, and the actions that the screens share. */
import { type BuildMeta } from "@ph-money-trail/pipeline/model/files";
import { deviceStorage } from "./deviceStorage";
import {
  addRecord,
  type CaseContext,
  type CaseFile,
  createCaseStore,
  STORAGE_KEY,
} from "./lib/cases";
import { hrefOf } from "./lib/route";

/** The key of the browser storage that holds the id of the current case file. */
const CURRENT_KEY = "ph-money-trail.current-case.v1";

/** The case files of this device. Nothing in them leaves the browser. */
export const caseStore = createCaseStore(deviceStorage);

/** What a page says when the browser refused to store a case file, for example because its storage is full. */
export const NOT_STORED =
  "This browser did not store the case file. Export it before you close this tab.";

/** Whether the browser holds the last change of the case files. */
export function isCaseStored(): boolean {
  return !deviceStorage.isRefused(STORAGE_KEY);
}

/** The case file that a pin goes to: the last one that was opened, made or visited. */
export function currentCase(): CaseFile | null {
  const id = deviceStorage.getItem(CURRENT_KEY);
  return id == null ? null : caseStore.get(id);
}

/** Makes a case file the current one. */
export function setCurrentCase(id: string) {
  deviceStorage.setItem(CURRENT_KEY, id);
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
