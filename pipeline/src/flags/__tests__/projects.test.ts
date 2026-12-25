import { describe, expect, it } from "vitest";
import { type ProjectRecord } from "../../model/records";
import { completeNotFinished, MANY_PROJECTS, manyProjects } from "../projects";

const office = { id: "o-sample", name: "Bureau of Sample Services" };

let sequence = 0;

function project(fields: Partial<ProjectRecord> = {}): ProjectRecord {
  sequence += 1;
  return {
    id: `P-${sequence}`,
    description: "Sample road works",
    category: "Roads",
    status: "On-Going",
    budget: 1_000_000,
    progress: 50,
    contractorName: "Luntian Builders",
    contractorId: "c-luntian",
    contractorLink: null,
    office: "Sample 1st DEO",
    region: "Region I",
    startDate: "2023-05-02",
    completionDate: "2023-05-31",
    expiryDate: null,
    year: 2023,
    program: "Regular Infra",
    fundSource: null,
    bidders: null,
    budgetLine: null,
    partners: [],
    ...fields,
  };
}

function projects(
  count: number,
  fields: Partial<ProjectRecord> = {},
): Array<ProjectRecord> {
  return Array.from({ length: count }, () => project(fields));
}

function ids(list: ReadonlyArray<ProjectRecord>): Array<string> {
  return list.map((entry) => entry.id).sort();
}

describe("completeNotFinished", () => {
  it("flags a completed project with progress below 100", () => {
    const entry = project({
      id: "TEST-001",
      status: "Completed",
      progress: 85,
    });

    expect(completeNotFinished(office, [entry])).toEqual([
      {
        id: "complete-not-finished:TEST-001",
        rule: "complete-not-finished",
        officeId: "o-sample",
        officeName: "Bureau of Sample Services",
        contractorId: "c-luntian",
        contractorName: "Luntian Builders",
        year: 2023,
        values: { project: "TEST-001", progress: 85 },
        records: ["TEST-001"],
        recordCount: 1,
        strength: 15,
      },
    ]);
  });

  it.each<{ name: string; fields: Partial<ProjectRecord> }>([
    { name: "progress 100", fields: { status: "Completed", progress: 100 } },
    {
      name: "unknown progress",
      fields: { status: "Completed", progress: null },
    },
    { name: "status On-Going", fields: { status: "On-Going", progress: 50 } },
    { name: "unknown status", fields: { status: null, progress: 50 } },
  ])("makes no flag for $name", ({ fields }) => {
    expect(completeNotFinished(office, [project(fields)])).toEqual([]);
  });

  it("makes one flag for each project", () => {
    const list = projects(2, { status: "Completed", progress: 0 });

    const flags = completeNotFinished(office, list);

    expect(flags.map((found) => found.records[0]).sort()).toEqual(ids(list));
  });
});

describe("manyProjects", () => {
  it("uses 50 projects as its limit", () => {
    expect(MANY_PROJECTS).toEqual({ count: 50 });
  });

  it("flags 50 projects running on one day, at the earliest such day", () => {
    const list = projects(50);

    const flags = manyProjects(office, list);

    expect(flags).toEqual([
      {
        id: "many-projects:Luntian Builders",
        rule: "many-projects",
        officeId: "o-sample",
        officeName: "Bureau of Sample Services",
        contractorId: "c-luntian",
        contractorName: "Luntian Builders",
        year: 2023,
        values: { count: 50, date: "2023-05-02" },
        records: expect.any(Array),
        recordCount: 50,
        strength: 1,
      },
    ]);
    expect([...(flags[0]?.records ?? [])].sort()).toEqual(ids(list));
  });

  it("makes no flag for 49 projects on one day", () => {
    expect(manyProjects(office, projects(49))).toEqual([]);
  });

  it("uses the expiry date when there is no completion date", () => {
    const list = [
      ...projects(49),
      project({ completionDate: null, expiryDate: "2023-05-31" }),
    ];

    expect(manyProjects(office, list)).toHaveLength(1);
  });

  it("uses the completion date before the expiry date", () => {
    const list = [
      ...projects(49),
      project({
        startDate: "2023-01-01",
        completionDate: "2023-01-31",
        expiryDate: "2023-12-31",
      }),
    ];

    expect(manyProjects(office, list)).toEqual([]);
  });

  it("counts a project that starts and ends on the same day", () => {
    const list = [
      ...projects(49),
      project({ startDate: "2023-05-10", completionDate: "2023-05-10" }),
    ];

    const flags = manyProjects(office, list);

    expect(flags[0]?.values).toEqual({ count: 50, date: "2023-05-10" });
  });

  it("counts the day on which one project ends and another starts for both", () => {
    const list = [
      ...projects(25, {
        startDate: "2023-01-01",
        completionDate: "2023-02-01",
      }),
      ...projects(25, {
        startDate: "2023-02-01",
        completionDate: "2023-03-01",
      }),
    ];

    const flags = manyProjects(office, list);

    expect(flags[0]?.values).toEqual({ count: 50, date: "2023-02-01" });
  });

  it("does not overlap projects on neighbouring days", () => {
    const list = [
      ...projects(25, {
        startDate: "2023-01-01",
        completionDate: "2023-01-31",
      }),
      ...projects(25, {
        startDate: "2023-02-01",
        completionDate: "2023-03-01",
      }),
    ];

    expect(manyProjects(office, list)).toEqual([]);
  });

  it.each<{ name: string; fields: Partial<ProjectRecord> }>([
    { name: "no start date", fields: { startDate: null } },
    {
      name: "no end date",
      fields: { completionDate: null, expiryDate: null },
    },
    {
      name: "an end before its start",
      fields: { startDate: "2023-05-20", completionDate: "2023-05-10" },
    },
    {
      name: "no contractor name",
      fields: { contractorName: null, contractorId: null },
    },
    {
      name: "a contractor name in other letters",
      fields: { contractorName: "LUNTIAN BUILDERS" },
    },
  ])("does not count a project with $name", ({ fields }) => {
    const list = [...projects(49), project(fields)];

    expect(manyProjects(office, list)).toEqual([]);
  });

  it("makes one flag, for the day with the most projects", () => {
    const june = projects(55, {
      startDate: "2023-06-01",
      completionDate: "2023-06-30",
    });
    const list = [
      ...projects(50, {
        startDate: "2023-01-01",
        completionDate: "2023-01-31",
      }),
      ...june,
    ];

    const flags = manyProjects(office, list);

    expect(flags).toHaveLength(1);
    expect(flags[0]?.values).toEqual({ count: 55, date: "2023-06-01" });
    expect(flags[0]?.recordCount).toBe(55);
  });

  it("takes the earliest of two days with the same count", () => {
    const list = [
      ...projects(50, {
        startDate: "2023-06-01",
        completionDate: "2023-06-30",
      }),
      ...projects(50, {
        startDate: "2022-01-01",
        completionDate: "2022-01-31",
      }),
    ];

    const flags = manyProjects(office, list);

    expect(flags).toHaveLength(1);
    expect(flags[0]?.values).toEqual({ count: 50, date: "2022-01-01" });
    expect(flags[0]?.year).toBe(2022);
  });

  it("records only the projects running on that day", () => {
    const may = projects(50);
    const list = [
      ...may,
      project({ startDate: "2023-08-01", completionDate: "2023-08-31" }),
    ];

    const flags = manyProjects(office, list);

    expect([...(flags[0]?.records ?? [])].sort()).toEqual(ids(may));
    expect(flags[0]?.recordCount).toBe(50);
  });

  it("makes one flag for each contractor", () => {
    const list = [
      ...projects(50),
      ...projects(50, {
        contractorName: "Mabini Hardware Trading",
        contractorId: "c-mabini",
      }),
    ];

    const flags = manyProjects(office, list);

    expect(flags.map((found) => found.id).sort()).toEqual([
      "many-projects:Luntian Builders",
      "many-projects:Mabini Hardware Trading",
    ]);
  });

  it("takes the contractor id from a project that has one", () => {
    const list = [
      ...projects(49, { contractorId: null }),
      project({ contractorId: "c-luntian" }),
    ];

    expect(manyProjects(office, list)[0]?.contractorId).toBe("c-luntian");
  });

  it("has a null contractor id when no project has one", () => {
    const flags = manyProjects(office, projects(50, { contractorId: null }));

    expect(flags).toHaveLength(1);
    expect(flags[0]?.contractorId).toBeNull();
  });

  it("keeps the 50 projects with the largest budget and counts them all", () => {
    const list = Array.from({ length: 60 }, (_, index) =>
      project({ budget: 1_000_000 + index * 1_000 }),
    );

    const flags = manyProjects(office, list);

    expect([...(flags[0]?.records ?? [])].sort()).toEqual(ids(list.slice(10)));
    expect(flags[0]?.recordCount).toBe(60);
    expect(flags[0]?.values.count).toBe(60);
    expect(flags[0]?.strength).toBeCloseTo(1.2, 10);
  });
});
