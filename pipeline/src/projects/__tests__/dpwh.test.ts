import { describe, expect, it } from "vitest";
import {
  type DpwhRow,
  dpwhContractorName,
  dpwhProject,
  partnerNames,
} from "../dpwh";

function row(fields: Partial<DpwhRow> = {}): DpwhRow {
  return {
    contractId: "TEST-001",
    description: "  Sample road works  ",
    category: " Roads ",
    status: " Completed ",
    budget: 2_500_000,
    progress: 100,
    contractor: "LUNTIAN BUILDERS (12345)",
    province: " Pangasinan 2nd DEO ",
    region: " Region I ",
    startDate: "2023-01-15",
    completionDate: "2023-06-30",
    expiryDate: "2023-07-31",
    infraYear: "2023",
    programName: " Regular Infra ",
    sourceOfFunds: " Sample budget line ",
    bidders: 3,
    ...fields,
  };
}

describe("dpwhContractorName", () => {
  it.each([
    { contractor: "LUNTIAN BUILDERS (12345)", name: "LUNTIAN BUILDERS" },
    { contractor: "  LUNTIAN BUILDERS (12345)  ", name: "LUNTIAN BUILDERS" },
    { contractor: "LUNTIAN BUILDERS", name: "LUNTIAN BUILDERS" },
    {
      contractor: "MABINI CONST. (FOR: M. CONST.) (21054)",
      name: "MABINI CONST. (FOR: M. CONST.)",
    },
  ])("reads $contractor as $name", ({ contractor, name }) => {
    expect(dpwhContractorName(contractor)).toBe(name);
  });

  it.each([null, "", "   ", "(12345)"])("reads %j as no name", (contractor) => {
    expect(dpwhContractorName(contractor)).toBeNull();
  });

  it.each([
    {
      contractor: "SAMPLE BUILDERS ([REVOKED] 38958)",
      name: "SAMPLE BUILDERS",
    },
    { contractor: "SAMPLE BUILDERS (OECO_16634)", name: "SAMPLE BUILDERS" },
  ])("reads $contractor as $name", ({ contractor, name }) => {
    expect(dpwhContractorName(contractor)).toBe(name);
  });

  it.each([
    {
      contractor: "SAMPLE BUILDERS (123) / OTHER BUILDERS (456)",
      name: "SAMPLE BUILDERS / OTHER BUILDERS",
    },
    {
      contractor: "SAMPLE BUILDERS (123) / OTHER BUILDERS",
      name: "SAMPLE BUILDERS / OTHER BUILDERS",
    },
    {
      contractor:
        "SAMPLE BUILDERS ([REVOKED] 38958) / OTHER BUILDERS (OECO_16634) / THIRD BUILDERS (7)",
      name: "SAMPLE BUILDERS / OTHER BUILDERS / THIRD BUILDERS",
    },
    {
      contractor:
        "MABINI CONST. (FOR: M. CONST.) (21054) / OTHER BUILDERS (456)",
      name: "MABINI CONST. (FOR: M. CONST.) / OTHER BUILDERS",
    },
  ])(
    "removes the number of every partner from $contractor",
    ({ contractor, name }) => {
      expect(dpwhContractorName(contractor)).toBe(name);
    },
  );
});

describe("partnerNames", () => {
  it.each([
    {
      contractorName: "SAMPLE BUILDERS / OTHER BUILDERS",
      partners: ["SAMPLE BUILDERS", "OTHER BUILDERS"],
    },
    {
      contractorName: "SAMPLE BUILDERS / OTHER BUILDERS / THIRD BUILDERS",
      partners: ["SAMPLE BUILDERS", "OTHER BUILDERS", "THIRD BUILDERS"],
    },
  ])("splits $contractorName", ({ contractorName, partners }) => {
    expect(partnerNames(contractorName)).toEqual(partners);
  });

  it.each([null, "SAMPLE BUILDERS", "A/B TRADING"])(
    "gives no partner for %j",
    (contractorName) => {
      expect(partnerNames(contractorName)).toEqual([]);
    },
  );
});

describe("dpwhProject", () => {
  it("maps a row to a project record", () => {
    expect(dpwhProject(row())).toEqual({
      id: "TEST-001",
      description: "Sample road works",
      category: "Roads",
      status: "Completed",
      budget: 2_500_000,
      progress: 100,
      contractorName: "LUNTIAN BUILDERS",
      contractorId: null,
      contractorLink: null,
      office: "Pangasinan 2nd DEO",
      region: "Region I",
      startDate: "2023-01-15",
      completionDate: "2023-06-30",
      expiryDate: "2023-07-31",
      year: 2023,
      program: "Regular Infra",
      fundSource: "Sample budget line",
      bidders: 3,
      budgetLine: null,
      partners: [],
    });
  });

  it("names both partners of a joint venture without their numbers", () => {
    const record = dpwhProject(
      row({ contractor: "SAMPLE BUILDERS (123) / OTHER BUILDERS (456)" }),
    );

    expect(record.contractorName).toBe("SAMPLE BUILDERS / OTHER BUILDERS");
    // The build fills the partners once it knows the contractors.
    expect(record.partners).toEqual([]);
  });

  it.each([null, "   "])("maps the blank text %j to null", (blank) => {
    const record = dpwhProject(
      row({
        category: blank,
        status: blank,
        province: blank,
        region: blank,
        programName: blank,
        sourceOfFunds: blank,
      }),
    );

    expect(record).toMatchObject({
      category: null,
      status: null,
      office: null,
      region: null,
      program: null,
      fundSource: null,
    });
  });

  it("maps a missing description to an empty text", () => {
    expect(dpwhProject(row({ description: null })).description).toBe("");
  });

  it("passes unknown dates and an unknown contractor through as null", () => {
    const record = dpwhProject(
      row({
        startDate: null,
        completionDate: null,
        expiryDate: null,
        contractor: null,
      }),
    );

    expect(record).toMatchObject({
      startDate: null,
      completionDate: null,
      expiryDate: null,
      contractorName: null,
    });
  });

  it.each([
    { budget: null, expected: null },
    { budget: 0, expected: null },
    { budget: -1, expected: null },
    { budget: 1, expected: 1 },
  ])("maps the budget $budget to $expected", ({ budget, expected }) => {
    expect(dpwhProject(row({ budget })).budget).toBe(expected);
  });

  it.each([null, 0, 55.5])("keeps the progress %j", (progress) => {
    expect(dpwhProject(row({ progress })).progress).toBe(progress);
  });

  it.each([null, "", "23", "20233", "abcd"])(
    "has no year for the infrastructure year %j",
    (infraYear) => {
      expect(dpwhProject(row({ infraYear })).year).toBeNull();
    },
  );

  it.each([null, 0])("has no bidder count for %j", (bidders) => {
    expect(dpwhProject(row({ bidders })).bidders).toBeNull();
  });
});
