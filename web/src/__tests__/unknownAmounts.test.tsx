import { type BuildMeta } from "@ph-money-trail/pipeline/model/files";
import {
  type AwardRow,
  type ContractorRecord,
  type ProjectRecord,
} from "@ph-money-trail/pipeline/model/records";
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { AwardList } from "../components/AwardList";
import {
  ContractorOffices,
  ContractorProjectLists,
} from "../components/ContractorParts";

const NAME = "Luntian Builders";

const META: BuildMeta = {
  built: "2026-12-24",
  sources: {},
  counts: {
    awards: 1,
    offices: 1,
    agencies: 1,
    contractors: 1,
    projects: 1,
    flags: 0,
  },
  buckets: {
    offices: 1,
    contractors: 1,
    awards: 1,
    projects: 1,
    projectLists: 1,
  },
  example: null,
  projectOffice: { id: "a-00-001", name: "Department of Example Affairs" },
};

const PROJECT: ProjectRecord = {
  id: "24XX0001",
  description: "Construction of Example Road",
  category: null,
  status: "Completed",
  budget: 0,
  progress: 85,
  contractorName: NAME,
  contractorId: "c-0000000001",
  contractorLink: { method: "Same name after normalizing", score: 1 },
  office: "Example Works District Office",
  region: "Region X",
  startDate: null,
  completionDate: null,
  expiryDate: null,
  year: 2024,
  program: null,
  fundSource: null,
  bidders: null,
  budgetLine: null,
  partners: [],
};

const CONTRACTOR: ContractorRecord = {
  id: "c-0000000001",
  name: NAME,
  spellings: [{ name: NAME, count: 38 }],
  total: 70_000_000,
  count: 38,
  unknownAmount: 0,
  years: [{ year: 2024, total: 70_000_000, count: 38 }],
  offices: [
    {
      id: "o-0000000002",
      name: "Example Town Water Office",
      total: 70_000_000,
      count: 38,
      firstYear: 2024,
      lastYear: 2024,
    },
  ],
  officeCount: 1,
  largest: [],
  possible: [],
  partners: [],
  jointProjects: null,
  projects: null,
  flags: [],
  flagCount: 0,
};

function awardRow(amount: number | null): AwardRow {
  return [
    "REF-0001",
    "Supply of sample pipes",
    "c-0000000001",
    NAME,
    amount,
    null,
    "2024-03-01",
    null,
    null,
    null,
  ];
}

afterEach(() => {
  cleanup();
});

/** The list row of the link with this name. */
function rowOf(name: string): HTMLElement {
  const row = screen.getByRole("link", { name }).closest("li");
  if (row == null) throw new Error(`no row of ${name}`);
  return row;
}

describe("the amount of an award in a list", () => {
  it.each([
    { label: "a known amount", amount: 5_000_000, shown: "₱5 million" },
    { label: "an amount of 0", amount: 0, shown: "₱0" },
    { label: "no amount", amount: null, shown: "? Unknown" },
  ])("shows $shown for $label", ({ amount, shown }) => {
    render(<AwardList rows={[awardRow(amount)]} />);

    const row = screen.getByRole("listitem");
    expect(within(row).getByText(shown)).toBeTruthy();
    expect(within(row).queryAllByText("? Unknown")).toHaveLength(
      amount == null ? 1 : 0,
    );
  });
});

describe("the sum of an office in the offices of a contractor", () => {
  it("shows a known sum in pesos", () => {
    render(<ContractorOffices contractor={CONTRACTOR} meta={META} />);

    const row = rowOf("Example Town Water Office");
    expect(within(row).getByText("₱70 million")).toBeTruthy();
    expect(row.textContent).not.toContain("? Unknown");
  });
});

describe("the contract cost of a project of a contractor", () => {
  it("shows a cost of 0 as a known amount", () => {
    render(
      <ContractorProjectLists
        contractor={{
          ...CONTRACTOR,
          projects: {
            count: 1,
            total: 0,
            ongoing: 0,
            largest: [PROJECT],
            link: { method: "Same name after normalizing", score: 1 },
          },
        }}
        meta={META}
      />,
    );

    const row = rowOf("Construction of Example Road");
    expect(within(row).getByText("₱0")).toBeTruthy();
    expect(row.textContent).not.toContain("? Unknown");
  });
});
