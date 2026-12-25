import { describe, expect, it } from "vitest";
import { type BudgetAgency } from "../../match/offices";
import { type Link } from "../../model/records";
import { type AgencyDecision, decideAgency, readDecisions } from "../decisions";

const HEADER = "office,agency_id,decision,decided_by,note";

const museum: BudgetAgency = {
  id: "07-004",
  name: "National Museum of the Philippines",
  departmentId: "07",
  departmentName: "Department of Education (DepEd)",
  formerNames: [],
  formerDepartmentNames: [],
};
const educationOffice: BudgetAgency = {
  id: "07-001",
  name: "Office of the Secretary",
  departmentId: "07",
  departmentName: "Department of Education (DepEd)",
  formerNames: [],
  formerDepartmentNames: [],
};
const agencies = new Map<string, BudgetAgency>([
  [museum.id, museum],
  [educationOffice.id, educationOffice],
]);

function file(...lines: Array<string>): string {
  return `${[HEADER, ...lines].join("\n")}\n`;
}

describe("readDecisions", () => {
  it.each([
    { kind: "only the header", text: `${HEADER}\n` },
    { kind: "a header with no line end", text: HEADER },
    { kind: "no text", text: "" },
  ])("returns an empty map for a file with $kind", ({ text }) => {
    expect(readDecisions(text).size).toBe(0);
  });

  it("keys a decision by the name key and keeps the office name as written", () => {
    const decisions = readDecisions(
      file(
        "Bureau of  Sample Services,07-004,set,claude,The name is cut at 60 characters",
      ),
    );
    expect([...decisions]).toEqual([
      [
        "BUREAU OF SAMPLE SERVICES",
        {
          office: "Bureau of  Sample Services",
          agencyId: "07-004",
          decision: "set",
          decidedBy: "claude",
          note: "The name is cut at 60 characters",
        },
      ],
    ]);
  });

  it.each(["accept", "reject"])(
    "reads a %s decision with an empty agency cell as a null agency",
    (decision) => {
      const decisions = readDecisions(
        file(`Bureau of Sample Services,,${decision},claude,`),
      );
      expect(decisions.get("BUREAU OF SAMPLE SERVICES")).toEqual({
        office: "Bureau of Sample Services",
        agencyId: null,
        decision,
        decidedBy: "claude",
        note: "",
      });
    },
  );

  it("reads quoted cells that hold commas", () => {
    const decisions = readDecisions(
      file(
        '"Bureau of Sample Services, Region I",07-004,set,claude,"Same office, new name"',
      ),
    );
    expect(decisions.get("BUREAU OF SAMPLE SERVICES, REGION I")).toEqual({
      office: "Bureau of Sample Services, Region I",
      agencyId: "07-004",
      decision: "set",
      decidedBy: "claude",
      note: "Same office, new name",
    });
  });

  it("skips a line with an empty office cell", () => {
    const decisions = readDecisions(
      file(
        ",07-004,set,claude,No office",
        "Bureau of Sample Services,07-004,set,claude,",
      ),
    );
    expect([...decisions.keys()]).toEqual(["BUREAU OF SAMPLE SERVICES"]);
  });

  it("keeps the later of two lines for the same office", () => {
    const decisions = readDecisions(
      file(
        "Bureau of Sample Services,07-004,set,claude,First",
        "BUREAU OF  SAMPLE SERVICES,,reject,claude,Second",
      ),
    );
    expect(decisions.size).toBe(1);
    expect(decisions.get("BUREAU OF SAMPLE SERVICES")).toEqual({
      office: "BUREAU OF  SAMPLE SERVICES",
      agencyId: null,
      decision: "reject",
      decidedBy: "claude",
      note: "Second",
    });
  });

  it.each(["maybe", ""])("throws on the decision %j", (decision) => {
    const text = file(`Bureau of Sample Services,07-004,${decision},claude,`);
    expect(() => readDecisions(text)).toThrow(
      new Error(`Unknown decision "${decision}" for Bureau of Sample Services`),
    );
  });
});

describe("decideAgency", () => {
  const link: Link = { method: "Same name as the budget agency", score: 1 };
  const proposed = { agency: educationOffice, link };

  function decided(
    decision: AgencyDecision["decision"],
    agencyId: string | null,
  ): AgencyDecision {
    return {
      office: "Bureau of Sample Services",
      agencyId,
      decision,
      decidedBy: "claude",
      note: "",
    };
  }

  it("returns the proposed match when there is no decision", () => {
    expect(decideAgency(proposed, null, agencies)).toBe(proposed);
  });

  it("returns null when there is no decision and no proposed match", () => {
    expect(decideAgency(null, null, agencies)).toBeNull();
  });

  it("returns the proposed match when the decision accepts it", () => {
    expect(decideAgency(proposed, decided("accept", null), agencies)).toBe(
      proposed,
    );
  });

  it("returns null when the decision rejects the proposed match", () => {
    expect(
      decideAgency(proposed, decided("reject", null), agencies),
    ).toBeNull();
  });

  it.each([
    { kind: "a different proposed match", match: proposed },
    { kind: "no proposed match", match: null },
  ])("returns the agency set by hand, with $kind", ({ match }) => {
    expect(decideAgency(match, decided("set", "07-004"), agencies)).toEqual({
      agency: museum,
      link: { method: "Set by hand in the review file", score: 1 },
    });
  });

  it.each([null, "99-999"])(
    "throws when the decision sets the agency %s",
    (agencyId) => {
      expect(() =>
        decideAgency(proposed, decided("set", agencyId), agencies),
      ).toThrow(
        new Error(`Unknown agency ${agencyId} for Bureau of Sample Services`),
      );
    },
  );
});
