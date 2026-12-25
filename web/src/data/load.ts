/**
 * Reads the result files of the data build. The site has no server: each page fetches the small files it needs
 * from the `data/` folder next to the application.
 */
import {
  type BuildMeta,
  type CleaningFile,
  type ContractorSearchRow,
  type CoverageRow,
  type FlagList,
  type NoAwardsRow,
  type OfficeSearchRow,
  type OverviewFile,
  type PlaceOfficeRow,
  type PlaceRecord,
  type ProjectListRow,
  type ProjectOffice,
} from "@ph-money-trail/pipeline/model/files";
import { bucketOf } from "@ph-money-trail/pipeline/model/ids";
import {
  type AwardRow,
  type ContractorRecord,
  type FlagRuleId,
  type OfficeRecord,
  type ProjectRecord,
} from "@ph-money-trail/pipeline/model/records";
import { shardOf } from "@ph-money-trail/pipeline/model/search";

/** The words a page shows when a result file does not load. */
export const NO_DATA =
  "The data did not load. Check your connection and load the page again.";

/** What the index of the contractor search holds. */
export interface ContractorIndex {
  /** The words too common to pick a file by, in upper case. */
  stop: Array<string>;
  /** The names of the files that exist. */
  shards: Array<string>;
  /** The count of contractors in the search. */
  contractors: number;
}

/** One rule with the count of its flags. */
export interface FlagIndexRow {
  /** The rule's id. */
  rule: FlagRuleId;
  /** The count of all flags of the rule. */
  total: number;
}

// One request for each file: a second reader of the same file waits for the first answer.
const requests = new Map<string, Promise<unknown>>();

/** Waits for a step of a request. The browser's own error names no action, so the page's words replace it. */
async function orNoData<T>(step: Promise<T>): Promise<T> {
  try {
    return await step;
  } catch {
    throw new Error(NO_DATA);
  }
}

async function fetchJson(path: string): Promise<unknown> {
  const response = await orNoData(
    fetch(`${import.meta.env.BASE_URL}data/${path}`),
  );
  if (response.status === 404) return null;
  // Any other failure is not "no such record": the page shows the error, and the next visit asks again.
  if (!response.ok) throw new Error(NO_DATA);
  const type = response.headers.get("Content-Type") ?? "";
  // A static host can answer a missing file with the page of the application.
  if (type.includes("text/html")) return null;
  // The connection can end inside the body, which leaves JSON that does not parse.
  return orNoData<unknown>(response.json());
}

/** Reads one result file. A file that does not exist gives `null`. */
function read(path: string): Promise<unknown> {
  let request = requests.get(path);
  if (request == null) {
    request = fetchJson(path);
    requests.set(path, request);
    // A failed request is not kept, so the next visit of the page tries again.
    request.catch(() => requests.delete(path));
  }
  return request;
}

/**
 * Reads a file that every build writes.
 * The files come from this project's own build, which `bun run verify:data` checks, so their shape is trusted here.
 */
async function need<T>(path: string): Promise<T> {
  const data = await read(path);
  if (data == null) throw new Error(NO_DATA);
  return data as T;
}

/** Reads one entry of a bundle: a file that holds many records by id. */
async function entry<T>(path: string, id: string): Promise<T | null> {
  const bundle = await read(path);
  if (bundle == null || typeof bundle !== "object") return null;
  // The id comes from the address, and a word such as "constructor" names a member of every object.
  if (!Object.hasOwn(bundle, id)) return null;
  const record = (bundle as Record<string, T>)[id];
  return record ?? null;
}

/**
 * Starts a request before a page needs its file, so the wait is shorter. The page still loads the file itself.
 * A failure stays silent here, because the page asks again and shows the error.
 */
export function loadEarly(load: () => Promise<unknown>): void {
  load().catch(() => null);
}

/** The facts about the build: sources, counts and the example of the start screen. */
export function loadMeta(): Promise<BuildMeta> {
  return need<BuildMeta>("meta.json");
}

/** The whole budget by department and agency. */
export function loadOverview(): Promise<OverviewFile> {
  return need<OverviewFile>("overview.json");
}

/** One office, or `null` when no office has the id. */
export async function loadOffice(id: string): Promise<OfficeRecord | null> {
  const meta = await loadMeta();
  const bucket = bucketOf(id, meta.buckets.offices);
  return entry<OfficeRecord>(`offices/${bucket}.json`, id);
}

/** One contractor, or `null` when no contractor has the id. */
export async function loadContractor(
  id: string,
): Promise<ContractorRecord | null> {
  const meta = await loadMeta();
  const bucket = bucketOf(id, meta.buckets.contractors);
  return entry<ContractorRecord>(`contractors/${bucket}.json`, id);
}

/** One DPWH project, or `null` when no project has the id. */
export async function loadProject(id: string): Promise<ProjectRecord | null> {
  const meta = await loadMeta();
  const bucket = bucketOf(id, meta.buckets.projects);
  return entry<ProjectRecord>(`projects/${bucket}.json`, id);
}

/** The awards that one PhilGEPS office posted in one year, largest first. `null` asks for the awards with no year. */
export async function loadAwards(
  officeId: string,
  year: number | null,
): Promise<Array<AwardRow>> {
  const meta = await loadMeta();
  const bucket = bucketOf(officeId, meta.buckets.awards);
  const rows = await entry<Array<AwardRow>>(
    `awards/${year ?? "unknown"}/${bucket}.json`,
    officeId,
  );
  return rows ?? [];
}

/** Every office and agency for the search, largest first. */
export function loadOfficeSearch(): Promise<Array<OfficeSearchRow>> {
  return need<Array<OfficeSearchRow>>("search/offices.json");
}

/** The index of the contractor search. */
export function loadContractorIndex(): Promise<ContractorIndex> {
  return need<ContractorIndex>("search/contractors/index.json");
}

/** The contractors with a word that starts with the shard's character, largest first. */
export async function loadContractorShard(
  shard: string,
): Promise<Array<ContractorSearchRow>> {
  // `shardOf` keeps the name to one safe character, whatever the caller passes.
  const rows = await read(`search/contractors/${shardOf(shard)}.json`);
  return Array.isArray(rows) ? (rows as Array<ContractorSearchRow>) : [];
}

/** Every place. */
export function loadPlaces(): Promise<Array<PlaceRecord>> {
  return need<Array<PlaceRecord>>("places.json");
}

/** The offices of one place, largest first. */
export async function loadPlaceOffices(
  id: string,
): Promise<Array<PlaceOfficeRow> | null> {
  if (!/^p-[a-z0-9-]*$/.test(id)) return null;
  const rows = await read(`places/${id}.json`);
  return Array.isArray(rows) ? (rows as Array<PlaceOfficeRow>) : null;
}

/** The implementing offices of DPWH. */
export function loadProjectOffices(): Promise<Array<ProjectOffice>> {
  return need<Array<ProjectOffice>>("project-offices.json");
}

/** The projects of one implementing office, newest first. */
export async function loadProjectList(
  office: string,
): Promise<Array<ProjectListRow> | null> {
  const meta = await loadMeta();
  const bucket = bucketOf(office, meta.buckets.projectLists);
  return entry<Array<ProjectListRow>>(`project-lists/${bucket}.json`, office);
}

/** The budget agencies with no award on PhilGEPS. */
export function loadNoAwards(): Promise<Array<NoAwardsRow>> {
  return need<Array<NoAwardsRow>>("no-awards.json");
}

/** The count of flags of each rule. */
export function loadFlagIndex(): Promise<Array<FlagIndexRow>> {
  return need<Array<FlagIndexRow>>("flags/index.json");
}

/** The strongest flags of one rule. */
export function loadFlags(rule: FlagRuleId): Promise<FlagList> {
  return need<FlagList>(`flags/${rule}.json`);
}

/** How many offices of each kind have data for each step of the trail. */
export function loadCoverage(): Promise<Array<CoverageRow>> {
  return need<Array<CoverageRow>>("coverage.json");
}

/** What the cleaning rules changed. */
export function loadCleaning(): Promise<CleaningFile> {
  return need<CleaningFile>("cleaning-report.json");
}
