import { WITHHELD_NAME } from "../clean/persons";
import { completeNotFinished, manyProjects } from "../flags/projects";
import { readBudgetLines } from "../load/budget";
import { readDpwhRows } from "../load/projects";
import { indexBudgetLines, linkBudgetLine } from "../match/budget-lines";
import { isCentralOffice } from "../match/offices";
import { type ProjectListRow, type ProjectOffice } from "../model/files";
import { agencyRecordId, bucketOf } from "../model/ids";
import { compareText } from "../model/order";
import {
  type ContractorProjects,
  type Link,
  type ProjectRecord,
  type ProjectYear,
} from "../model/records";
import { dpwhProject } from "../projects/dpwh";
import { BUCKETS, type BuildContext, writeJson } from "./context";
import { linkPartners, linkProjectContractor } from "./project-links";
import { agencyName, PUBLIC_WORKS_DEPARTMENT } from "./stage-agencies";
import { createTopList, type TopList } from "./top-list";

/** How many of its largest projects the record of a contractor carries. */
const LARGEST_PROJECTS = 20;

/** The name of the list for projects whose implementing office DPWH does not state. */
const NO_OFFICE = "Office not stated";

/** The DPWH projects of the contractors, by contractor id. */
export interface ProjectsByContractor {
  /** The projects under the contractor's name alone. */
  alone: ReadonlyMap<string, ContractorProjects>;
  /** The projects that name the contractor with partners. */
  joint: ReadonlyMap<string, ContractorProjects>;
}

/** The DPWH projects of one contractor while the build adds them up. */
interface Running {
  projects: ContractorProjects;
  largest: TopList<ProjectRecord>;
}

function byBudget(left: ProjectRecord, right: ProjectRecord): number {
  const difference = (right.budget ?? 0) - (left.budget ?? 0);
  if (difference !== 0) return difference;
  return compareText(left.id, right.id);
}

/** Newest year first, then the largest contract cost. */
function byYearAndCost(left: ProjectListRow, right: ProjectListRow): number {
  const years = (right[2] ?? 0) - (left[2] ?? 0);
  if (years !== 0) return years;
  return (right[4] ?? 0) - (left[4] ?? 0);
}

/** The record id and the name of the office that implements the DPWH projects. */
function publicWorks(context: BuildContext): { id: string; name: string } {
  const agencies = context.budget.agencies;
  for (let i = 0, len = agencies.length; i < len; i++) {
    const agency = agencies[i];
    if (agency == null) continue;
    if (
      agency.departmentId === PUBLIC_WORKS_DEPARTMENT &&
      isCentralOffice(agency)
    ) {
      return { id: agencyRecordId(agency.id), name: agencyName(agency) };
    }
  }
  return {
    id: agencyRecordId(`${PUBLIC_WORKS_DEPARTMENT}-001`),
    name: "Department of Public Works and Highways",
  };
}

/**
 * Links a project to its PhilGEPS contractor, or withholds a name for which `namesPerson` is true.
 * It returns whether the project names a company.
 */
function linkNamedContractor(
  project: ProjectRecord,
  contractorIds: ReadonlyMap<string, string>,
  namesPerson: (name: string) => boolean,
): boolean {
  if (project.contractorName == null) return false;
  // The partners come first: the words of one partner can hide that another one is a person.
  linkPartners(project, contractorIds, namesPerson);
  if (project.partners.some((partner) => partner.name === WITHHELD_NAME)) {
    return false;
  }
  if (project.partners.length === 0 && namesPerson(project.contractorName)) {
    project.contractorName = WITHHELD_NAME;
    return false;
  }
  const found = linkProjectContractor(project.contractorName, contractorIds);
  project.contractorId = found?.id ?? null;
  project.contractorLink = found?.link ?? null;
  return true;
}

/** Adds a project to the count and the sum of its programme year. */
function addToYear(years: Map<number, ProjectYear>, project: ProjectRecord) {
  if (project.year == null) return;
  const year = years.get(project.year);
  if (year == null) {
    years.set(project.year, {
      year: project.year,
      count: 1,
      total: project.budget ?? 0,
    });
  } else {
    year.count += 1;
    year.total += project.budget ?? 0;
  }
}

/** Adds a project to the totals and to the project list of its implementing office. */
function addToOffice(
  offices: Map<string, ProjectOffice>,
  lists: Map<string, Array<ProjectListRow>>,
  project: ProjectRecord,
) {
  const officeName = project.office ?? NO_OFFICE;
  let office = offices.get(officeName);
  if (office == null) {
    office = { name: officeName, region: project.region, count: 0, total: 0 };
    offices.set(officeName, office);
    lists.set(officeName, []);
  }
  office.count += 1;
  office.total += project.budget ?? 0;
  lists
    .get(officeName)
    ?.push([
      project.id,
      project.description,
      project.year,
      project.status,
      project.budget,
    ]);
}

/** Adds a project to the running totals of a contractor, when the name is linked to one. */
function addToContractor(
  running: Map<string, Running>,
  project: ProjectRecord,
  contractorId: string | null,
  link: Link | null,
) {
  if (contractorId == null || link == null) return;
  let entry = running.get(contractorId);
  if (entry == null) {
    entry = {
      projects: { count: 0, total: 0, ongoing: 0, largest: [], link },
      largest: createTopList(LARGEST_PROJECTS, byBudget),
    };
    running.set(contractorId, entry);
  }
  entry.projects.count += 1;
  entry.projects.total += project.budget ?? 0;
  if (project.status === "On-Going") entry.projects.ongoing += 1;
  // Two spellings can lead to one contractor. The record states the weaker of their links.
  if (link.score < entry.projects.link.score) entry.projects.link = link;
  entry.largest.add(project);
}

/** Adds a project of a joint venture to the running totals of each partner that is linked to a contractor. */
function addToPartners(running: Map<string, Running>, project: ProjectRecord) {
  // Two partners can lead to one contractor, and the project counts once for it.
  const added = new Set<string | null>([project.contractorId]);
  for (const { contractorId, link } of project.partners) {
    if (added.has(contractorId)) continue;
    added.add(contractorId);
    addToContractor(running, project, contractorId, link);
  }
}

/** Writes the project list of each implementing office, and the index of the offices in name order. */
function writeOfficeLists(
  context: BuildContext,
  offices: ReadonlyMap<string, ProjectOffice>,
  lists: ReadonlyMap<string, Array<ProjectListRow>>,
) {
  for (const [name, list] of lists) {
    list.sort(byYearAndCost);
    context.writer.add(
      `project-lists/${bucketOf(name, BUCKETS.projectLists)}.json`,
      name,
      list,
    );
  }
  const officeList = [...offices.values()].sort((left, right) =>
    compareText(left.name, right.name),
  );
  writeJson(context.options.outDir, "project-offices.json", officeList);
}

/** Takes the running totals of each contractor and fills in its largest projects. */
function finishContractors(
  running: ReadonlyMap<string, Running>,
): Map<string, ContractorProjects> {
  const byContractor = new Map<string, ContractorProjects>();
  for (const [id, entry] of running) {
    entry.projects.largest = entry.largest.items();
    byContractor.set(id, entry.projects);
  }
  return byContractor;
}

/**
 * Reads the DPWH projects, links each one to its contractor and its budget line, runs the two project rules and
 * writes the project bundles and the list of each implementing office. It returns the projects of each contractor.
 */
export async function writeProjects(context: BuildContext): Promise<
  ProjectsByContractor & {
    years: Array<ProjectYear>;
    office: { id: string; name: string };
    count: number;
  }
> {
  const { connection, options } = context;
  const { namesPerson } = context.personCheck;
  const [rows, lineRows] = await Promise.all([
    readDpwhRows(connection, options.files.projects),
    readBudgetLines(connection, options.files.budget, PUBLIC_WORKS_DEPARTMENT),
  ]);
  const budgetLines = indexBudgetLines(lineRows);
  const contractorIds = new Map<string, string>();
  for (const [key, info] of context.contractors)
    contractorIds.set(key, info.id);

  const named: Array<ProjectRecord> = [];
  const all: Array<ProjectRecord> = [];
  const years = new Map<number, ProjectYear>();
  const alone = new Map<string, Running>();
  const joint = new Map<string, Running>();
  const offices = new Map<string, ProjectOffice>();
  const lists = new Map<string, Array<ProjectListRow>>();

  for (let i = 0, len = rows.length; i < len; i++) {
    const row = rows[i];
    if (row == null) continue;
    const project = dpwhProject(row);
    project.budgetLine = linkBudgetLine(
      project.description,
      project.year,
      budgetLines,
    );
    // Only a named company goes to the rule that counts the projects of one contractor.
    if (linkNamedContractor(project, contractorIds, namesPerson))
      named.push(project);
    all.push(project);
    addToYear(years, project);
    context.writer.add(
      `projects/${bucketOf(project.id, BUCKETS.projects)}.json`,
      project.id,
      project,
    );
    addToOffice(offices, lists, project);
    const { contractorId, contractorLink } = project;
    addToContractor(alone, project, contractorId, contractorLink);
    addToPartners(joint, project);
  }

  const office = publicWorks(context);
  context.book.add(completeNotFinished(office, all), office.id);
  context.book.add(manyProjects(office, named), office.id);

  writeOfficeLists(context, offices, lists);
  return {
    alone: finishContractors(alone),
    joint: finishContractors(joint),
    years: [...years.values()].sort((left, right) => right.year - left.year),
    office,
    count: all.length,
  };
}
