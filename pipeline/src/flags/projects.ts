import { compareText } from "../model/order";
import { type FlagRecord, type ProjectRecord } from "../model/records";
import { type OfficeRefInput } from "./budget";
import { largestRecords } from "./records";

/** Finds the projects that DPWH marks as completed while their stated progress is below 100%. */
export function completeNotFinished(
  office: OfficeRefInput,
  projects: ReadonlyArray<ProjectRecord>,
): Array<FlagRecord> {
  const flags: Array<FlagRecord> = [];
  for (let i = 0, len = projects.length; i < len; i++) {
    const project = projects[i];
    if (project == null || project.status !== "Completed") continue;
    if (project.progress == null || project.progress >= 100) continue;
    flags.push({
      id: `complete-not-finished:${project.id}`,
      rule: "complete-not-finished",
      officeId: office.id,
      officeName: office.name,
      contractorId: project.contractorId,
      contractorName: project.contractorName,
      year: project.year,
      values: { project: project.id, progress: project.progress },
      records: [project.id],
      recordCount: 1,
      strength: 100 - project.progress,
    });
  }
  return flags;
}

/** The limit of the many-projects rule: 50 projects running on the same day. */
export const MANY_PROJECTS = { count: 50 } as const;

/** One project with the first and last day it runs. */
interface Running {
  /** The project. */
  project: ProjectRecord;
  /** The first day, as `YYYY-MM-DD`. */
  start: string;
  /** The last day, as `YYYY-MM-DD`. */
  end: string;
}

/** The day on which the most projects of one contractor run, and how many. */
function busiestDay(running: ReadonlyArray<Running>): {
  date: string;
  count: number;
} {
  const events: Array<{ date: string; change: 1 | -1 }> = [];
  for (let i = 0, len = running.length; i < len; i++) {
    const entry = running[i];
    if (entry == null) continue;
    events.push({ date: entry.start, change: 1 });
    events.push({ date: entry.end, change: -1 });
  }
  // On one day the starts come before the ends, so a project still counts on its last day.
  events.sort((left, right) => {
    if (left.date !== right.date) return compareText(left.date, right.date);
    return right.change - left.change;
  });
  let count = 0;
  let best = { date: "", count: 0 };
  for (let i = 0, len = events.length; i < len; i++) {
    const event = events[i];
    if (event == null) continue;
    count += event.change;
    // Only a larger count replaces the day, so the earliest of equal days stays.
    if (count > best.count) best = { date: event.date, count };
  }
  return best;
}

/**
 * Finds the contractors that had 50 or more DPWH projects running on the same day.
 * A project with no start, no end, or an end before its start is left out, because its running time is unknown.
 */
export function manyProjects(
  office: OfficeRefInput,
  projects: ReadonlyArray<ProjectRecord>,
): Array<FlagRecord> {
  const byContractor = new Map<string, Array<Running>>();
  for (let i = 0, len = projects.length; i < len; i++) {
    const project = projects[i];
    if (project == null || project.contractorName == null) continue;
    const end = project.completionDate ?? project.expiryDate;
    if (project.startDate == null || end == null) continue;
    if (end < project.startDate) continue;
    const entry = { project, start: project.startDate, end };
    const list = byContractor.get(project.contractorName);
    if (list == null) byContractor.set(project.contractorName, [entry]);
    else list.push(entry);
  }

  const flags: Array<FlagRecord> = [];
  for (const [contractorName, running] of byContractor) {
    if (running.length < MANY_PROJECTS.count) continue;
    const busiest = busiestDay(running);
    if (busiest.count < MANY_PROJECTS.count) continue;
    const onDay: Array<ProjectRecord> = [];
    let contractorId: string | null = null;
    for (let i = 0, len = running.length; i < len; i++) {
      const entry = running[i];
      if (entry == null) continue;
      if (contractorId == null) contractorId = entry.project.contractorId;
      if (entry.start <= busiest.date && busiest.date <= entry.end) {
        onDay.push(entry.project);
      }
    }
    flags.push({
      id: `many-projects:${contractorName}`,
      rule: "many-projects",
      officeId: office.id,
      officeName: office.name,
      contractorId,
      contractorName,
      year: Number(busiest.date.slice(0, 4)),
      values: { count: busiest.count, date: busiest.date },
      records: largestRecords(
        onDay,
        (project) => project.budget ?? 0,
        (project) => project.id,
      ),
      recordCount: busiest.count,
      strength: busiest.count / MANY_PROJECTS.count,
    });
  }
  return flags;
}
