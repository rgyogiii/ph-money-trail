import { describe, expect, it } from "vitest";
import { type BudgetAgency } from "../../match/offices";
import { type AuditMatch, type AuditRow, matchAuditRows } from "../audit";

const SAME_DEPARTMENT = {
  method: "Same name in the same department of the audit report",
  score: 1,
};
const OTHER_DEPARTMENT = {
  method: "Same name, in another department of the audit report",
  score: 0.9,
};

function agency(
  id: string,
  name: string,
  departmentName: string,
): BudgetAgency {
  return { id, name, departmentName, departmentId: id.slice(0, 2) };
}

const EDUCATION = "Department of Education (DepEd)";
const WORKS = "Department of Public Works and Highways (DPWH)";
const OTHERS = "Other Executive Offices (OEOs)";

const AGENCIES = [
  agency("07-001", "Office of the Secretary", EDUCATION),
  agency("07-004", "National Museum of the Philippines", EDUCATION),
  agency("18-001", "Office of the Secretary", WORKS),
  agency("26-010", "Sample Authority", OTHERS),
];

/** A row of the audit report, with the given fields replaced. */
function row(changes: Partial<AuditRow> = {}): AuditRow {
  return {
    year: 2024,
    departmentName: "Department of Education",
    name: "Office of the Secretary",
    level: "agency",
    assigned: 100,
    released: 90,
    committed: 80,
    paid: 70,
    page: 12,
    ...changes,
  };
}

describe("matchAuditRows", () => {
  it("matches a row by name in the same department", () => {
    const input = row();
    expect(matchAuditRows(AGENCIES, [input])).toEqual({
      matched: [{ agencyId: "07-001", link: SAME_DEPARTMENT, row: input }],
      unmatched: [],
    });
  });

  it("compares names without case, punctuation or the ampersand spelling", () => {
    const input = row({
      departmentName: "DEPARTMENT OF PUBLIC WORKS & HIGHWAYS",
      name: "office of the  secretary.",
    });
    expect(matchAuditRows(AGENCIES, [input]).matched).toEqual([
      { agencyId: "18-001", link: SAME_DEPARTMENT, row: input },
    ]);
  });

  it("removes only the last pair of brackets from a department's name", () => {
    const agencies = [
      agency(
        "30-001",
        "Office of the Secretary",
        "Department of Sample (Island) Affairs (DSIA)",
      ),
    ];
    const input = row({
      departmentName: "Department of Sample (Island) Affairs",
    });
    expect(matchAuditRows(agencies, [input]).matched).toEqual([
      { agencyId: "30-001", link: SAME_DEPARTMENT, row: input },
    ]);
  });

  it("matches a name of exactly one agency in another department", () => {
    const input = row({
      departmentName: "Department of Sample Planning",
      name: "Sample Authority",
    });
    expect(matchAuditRows(AGENCIES, [input])).toEqual({
      matched: [{ agencyId: "26-010", link: OTHER_DEPARTMENT, row: input }],
      unmatched: [],
    });
  });

  it("leaves a name of two agencies unmatched in another department", () => {
    const agencies = [
      agency("07-009", "Sample Council", EDUCATION),
      agency("18-009", "Sample Council", WORKS),
    ];
    const input = row({
      departmentName: "Department of Sample Planning",
      name: "Sample Council",
    });
    expect(matchAuditRows(agencies, [input])).toEqual({
      matched: [],
      unmatched: [input],
    });
  });

  it("never matches the Office of the Secretary across departments", () => {
    const agencies = [agency("07-001", "Office of the Secretary", EDUCATION)];
    const input = row({ departmentName: "Department of Sample Planning" });
    expect(matchAuditRows(agencies, [input])).toEqual({
      matched: [],
      unmatched: [input],
    });
  });

  it("leaves a row with an unknown name unmatched", () => {
    const input = row({ name: "Sample Bureau of Nothing" });
    expect(matchAuditRows(AGENCIES, [input])).toEqual({
      matched: [],
      unmatched: [input],
    });
  });

  it.each(["department", "grand_total"])(
    "puts a row of level %s in neither list",
    (level) => {
      expect(matchAuditRows(AGENCIES, [row({ level })])).toEqual({
        matched: [],
        unmatched: [],
      });
    },
  );

  it("keeps only the first row of a year for one agency", () => {
    const first = row({
      departmentName: "Department of Sample Planning",
      name: "Sample Authority",
    });
    const second = row({
      departmentName: "Other Executive Offices",
      name: "Sample Authority",
    });
    expect(matchAuditRows(AGENCIES, [first, second])).toEqual({
      matched: [{ agencyId: "26-010", link: OTHER_DEPARTMENT, row: first }],
      unmatched: [second],
    });
  });

  it("matches the same agency once for each year", () => {
    const older = row({ year: 2023 });
    const newer = row({ year: 2024 });
    expect(matchAuditRows(AGENCIES, [older, newer]).matched).toEqual([
      { agencyId: "07-001", link: SAME_DEPARTMENT, row: older },
      { agencyId: "07-001", link: SAME_DEPARTMENT, row: newer },
    ]);
  });

  it("keeps the input order in both lists", () => {
    const museum = row({ name: "National Museum of the Philippines" });
    const unknownB = row({ name: "Sample Bureau B" });
    const secretary = row();
    const unknownA = row({ name: "Sample Bureau A" });
    const result = matchAuditRows(AGENCIES, [
      museum,
      unknownB,
      secretary,
      unknownA,
    ]);
    expect(result.matched.map((match: AuditMatch) => match.agencyId)).toEqual([
      "07-004",
      "07-001",
    ]);
    expect(result.unmatched).toEqual([unknownB, unknownA]);
  });

  it("returns two empty lists for no rows", () => {
    expect(matchAuditRows(AGENCIES, [])).toEqual({
      matched: [],
      unmatched: [],
    });
  });
});
