import { describe, expect, it } from "vitest";
import {
  type BudgetAgency,
  buildAgencyIndex,
  classifyOffice,
  isCentralOffice,
  matchAgency,
} from "../offices";

const STATED = { method: "PhilGEPS states the kind of office", score: 1 };
const FROM_NAME = { method: "Read from the office's name", score: 0.7 };
const UNSTATED = { method: "The data does not state the kind", score: 0 };

const SAME_NAME = { method: "Same name as the budget agency", score: 1 };
const STARTS_WITH_NAME = {
  method: "The name starts with the budget agency's name",
  score: 0.9,
};
const PUBLIC_SCHOOL = {
  method:
    "PhilGEPS lists it as a public school, and public schools belong to the Department of Education",
  score: 0.9,
};
const STARTS_WITH_ACRONYM = {
  method: "The name starts with the budget agency's acronym",
  score: 0.8,
};

const DEPED = "Department of Education (DepEd)";
const DPWH = "Department of Public Works and Highways (DPWH)";
const DOLE = "Department of Labor and Employment (DOLE)";

const educationOffice: BudgetAgency = {
  id: "07-001",
  name: "Office of the Secretary",
  departmentId: "07",
  departmentName: DEPED,
  formerNames: [],
  formerDepartmentNames: [],
};
const museum: BudgetAgency = {
  id: "07-004",
  name: "National Museum of the Philippines",
  departmentId: "07",
  departmentName: DEPED,
  formerNames: [],
  formerDepartmentNames: [],
};
const publicWorksOffice: BudgetAgency = {
  id: "18-001",
  name: "Office of the Secretary",
  departmentId: "18",
  departmentName: DPWH,
  formerNames: [],
  formerDepartmentNames: [],
};
const skillsAuthority: BudgetAgency = {
  id: "16-009",
  name: "Technical Education and Skills Development Authority",
  departmentId: "16",
  departmentName: DOLE,
  formerNames: [],
  formerDepartmentNames: [],
};
const laborOffice: BudgetAgency = {
  id: "16-001",
  name: "Office of the Secretary",
  departmentId: "16",
  departmentName: DOLE,
  formerNames: [],
  formerDepartmentNames: [],
};

const agencies = [
  educationOffice,
  museum,
  publicWorksOffice,
  skillsAuthority,
  laborOffice,
];

/** An invented agency of an invented department, for the ambiguity and length cases. */
function agency(id: string, name: string, departmentId: string): BudgetAgency {
  return {
    id,
    name,
    departmentId,
    departmentName: `Department ${departmentId}`,
    formerNames: [],
    formerDepartmentNames: [],
  };
}

describe("classifyOffice", () => {
  it.each([
    {
      group: "National Government Agencies (NGA)",
      type: null,
      kind: "national-agency",
    },
    {
      group: "State Universities and Colleges (SUC)",
      type: null,
      kind: "state-university",
    },
    {
      group: "Government Owned and Controlled Corporations (GOCC)",
      type: "Elementary",
      kind: "government-corporation",
    },
    {
      group: "Local Government Units (LGU)",
      type: "Barangay",
      kind: "barangay",
    },
    {
      group: "Local Government Units (LGU)",
      type: "Municipality",
      kind: "local-government",
    },
    {
      group: "Local Government Units (LGU)",
      type: null,
      kind: "local-government",
    },
  ])(
    "takes the kind that PhilGEPS states for $group / $type",
    ({ group, type, kind }) => {
      expect(classifyOffice({ name: "Malaya Office", group, type })).toEqual({
        kind,
        link: STATED,
      });
    },
  );

  it("prefers the stated group over the name", () => {
    expect(
      classifyOffice({
        name: "Barangay San Isidro",
        group: "National Government Agencies (NGA)",
        type: "Barangay",
      }),
    ).toEqual({ kind: "national-agency", link: STATED });
  });

  it("reads the name when the group is not in the table", () => {
    expect(
      classifyOffice({
        name: "Bureau of Customs",
        group: "Others",
        type: null,
      }),
    ).toEqual({
      kind: "national-agency",
      link: FROM_NAME,
    });
  });

  it.each([
    { name: "Barangay San Isidro", kind: "barangay" },
    { name: "Brgy San Isidro", kind: "barangay" },
    { name: "Barangay San Isidro, City of Malaya", kind: "barangay" },
    { name: "City of Malaya", kind: "local-government" },
    { name: "  city   of malaya ", kind: "local-government" },
    { name: "Municipality of Malaya", kind: "local-government" },
    { name: "Province of Malaya", kind: "local-government" },
    { name: "City Government of Malaya", kind: "local-government" },
    { name: "Municipal Government of Malaya", kind: "local-government" },
    { name: "Provincial Government of Malaya", kind: "local-government" },
    { name: "LGU Malaya", kind: "local-government" },
    { name: "Malaya Local Government Unit", kind: "local-government" },
    { name: "City of Malaya State College", kind: "local-government" },
    { name: "Malaya State University", kind: "state-university" },
    { name: "Malaya State College", kind: "state-university" },
    { name: "University of the Philippines Visayas", kind: "state-university" },
    { name: "Malaya Polytechnic College", kind: "state-university" },
    {
      name: "Office of the President - Malaya State University",
      kind: "state-university",
    },
    { name: "Department of Education", kind: "national-agency" },
    { name: "Bureau of Customs", kind: "national-agency" },
    { name: "Commission on Audit", kind: "national-agency" },
    { name: "Office of the President", kind: "national-agency" },
  ])("reads $name as $kind", ({ name, kind }) => {
    expect(classifyOffice({ name, group: null, type: null })).toEqual({
      kind,
      link: FROM_NAME,
    });
  });

  it.each([
    "Malaya Water District",
    "Barangayan Cooperative",
    "Malaya LGUS Cooperative",
    "Malaya City of Lights Council",
    "Malaya Department of Tourism Desk",
  ])("leaves %s unclassified", (name) => {
    expect(classifyOffice({ name, group: null, type: null })).toEqual({
      kind: "unclassified",
      link: UNSTATED,
    });
  });
});

describe("matchAgency", () => {
  const index = buildAgencyIndex(agencies);

  it.each([
    {
      name: "Department of Education",
      expected: educationOffice,
      link: SAME_NAME,
    },
    {
      name: "National Museum of the Philippines",
      expected: museum,
      link: SAME_NAME,
    },
    {
      name: "DEPARTMENT OF EDUCATION - DIVISION OF ALBAY",
      expected: educationOffice,
      link: STARTS_WITH_NAME,
    },
    {
      name: "Technical Education & Skills Development Authority - Region",
      expected: skillsAuthority,
      link: STARTS_WITH_NAME,
    },
    {
      name: "DPWH - Cebu 1st District Engineering Office",
      expected: publicWorksOffice,
      link: STARTS_WITH_ACRONYM,
    },
    { name: "DPWH", expected: publicWorksOffice, link: STARTS_WITH_ACRONYM },
    {
      name: "DepEd - Division of Albay",
      expected: educationOffice,
      link: STARTS_WITH_ACRONYM,
    },
  ])("links $name to $expected.id", ({ name, expected, link }) => {
    expect(matchAgency(index, { name, type: null })).toEqual({
      agency: expected,
      link,
    });
  });

  it.each([
    "Elementary",
    "High School",
    "Integrated School (High School/Elementary)",
  ])(
    "links a public school of type %s to the Department of Education",
    (type) => {
      expect(
        matchAgency(index, { name: "Mabini Elementary School", type }),
      ).toEqual({
        agency: educationOffice,
        link: PUBLIC_SCHOOL,
      });
    },
  );

  it("does not link a school of another type", () => {
    expect(
      matchAgency(index, { name: "Mabini College", type: "College" }),
    ).toBeNull();
  });

  it("does not link a school when the Department of Education's own office is missing", () => {
    const withoutOffice = buildAgencyIndex([museum, publicWorksOffice]);

    expect(
      matchAgency(withoutOffice, {
        name: "Mabini Elementary School",
        type: "Elementary",
      }),
    ).toBeNull();
  });

  it("applies the name rule before the public school rule", () => {
    expect(
      matchAgency(index, {
        name: "Department of Labor and Employment Training School",
        type: "High School",
      }),
    ).toEqual({ agency: laborOffice, link: STARTS_WITH_NAME });
  });

  it("applies the public school rule before the acronym rule", () => {
    expect(
      matchAgency(index, {
        name: "DPWH Village Elementary School",
        type: "Elementary",
      }),
    ).toEqual({ agency: educationOffice, link: PUBLIC_SCHOOL });
  });

  it("takes the longest agency name that the office name starts with", () => {
    const shorter = agency("91-001", "National Records Office", "91");
    const longer = agency(
      "91-002",
      "National Records Office Training Center",
      "91",
    );
    const records = buildAgencyIndex([shorter, longer]);

    expect(
      matchAgency(records, {
        name: "National Records Office Training Center - Albay",
        type: null,
      }),
    ).toEqual({ agency: longer, link: STARTS_WITH_NAME });
  });

  it.each([
    "Department of Educational Toys",
    "DPWHX Supply Depot",
    "Office of the Secretary",
    "Malaya Water District",
    "",
  ])("returns null for '%s'", (name) => {
    expect(matchAgency(index, { name, type: null })).toBeNull();
  });

  it.each(["Legal Office", "Legal Office - Region V"])(
    "returns null for %s when two agencies share the name",
    (name) => {
      const shared = buildAgencyIndex([
        agency("91-005", "Legal Office", "91"),
        agency("92-005", "Legal Office", "92"),
      ]);

      expect(matchAgency(shared, { name, type: null })).toBeNull();
    },
  );

  it("counts the acronym in brackets at the end of an agency's own name", () => {
    const tourism = agency("91-003", "National Tourism Office (NTO)", "91");

    expect(
      matchAgency(buildAgencyIndex([tourism]), {
        name: "NTO - Region V",
        type: null,
      }),
    ).toEqual({ agency: tourism, link: STARTS_WITH_ACRONYM });
  });

  it("ignores an acronym shorter than 3 characters", () => {
    const board = agency("91-004", "Drugs Board (DB)", "91");

    expect(
      matchAgency(buildAgencyIndex([board]), {
        name: "DB - Region V",
        type: null,
      }),
    ).toBeNull();
  });

  it("returns null for an acronym that two agencies share", () => {
    const shared = buildAgencyIndex([
      agency("91-006", "National Records Office (NRO)", "91"),
      agency("92-006", "Nursing Regulation Office (NRO)", "92"),
    ]);

    expect(
      matchAgency(shared, { name: "NRO - Region V", type: null }),
    ).toBeNull();
  });

  it("returns null when the index is empty", () => {
    expect(
      matchAgency(buildAgencyIndex([]), {
        name: "Department of Education",
        type: "Elementary",
      }),
    ).toBeNull();
  });
});

const DEFENSE = "Department of Example Defense (DED)";

const defenseOffice: BudgetAgency = {
  id: "17-001",
  name: "Office of the Secretary - Proper",
  departmentId: "17",
  departmentName: DEFENSE,
  formerNames: [],
  formerDepartmentNames: [],
};

describe("isCentralOffice", () => {
  it.each([
    { name: "Office of the Secretary", expected: true },
    { name: "OFFICE OF THE SECRETARY", expected: true },
    { name: "Office of the Secretary - Proper", expected: true },
    { name: "office of the secretary, proper.", expected: true },
    { name: "Office of the Secretary of Example", expected: false },
    { name: "Example Arsenal", expected: false },
  ])("returns $expected for the agency $name", ({ name, expected }) => {
    expect(isCentralOffice({ ...defenseOffice, name })).toBe(expected);
  });
});

describe("matchAgency with a central office named Proper", () => {
  const index = buildAgencyIndex([defenseOffice]);

  it.each([
    {
      name: "DEPARTMENT OF EXAMPLE DEFENSE - PROCUREMENT UNIT",
      link: STARTS_WITH_NAME,
    },
    { name: "Department of Example Defense", link: SAME_NAME },
    { name: "DED REGION 2", link: STARTS_WITH_ACRONYM },
  ])("links $name to the department's central office", ({ name, link }) => {
    expect(matchAgency(index, { name, type: null })).toEqual({
      agency: defenseOffice,
      link,
    });
  });

  it("returns null for the agency's own name without its department", () => {
    expect(
      matchAgency(index, {
        name: "OFFICE OF THE SECRETARY - PROPER",
        type: null,
      }),
    ).toBeNull();
  });

  it("links a public school to the education department's central office", () => {
    const learningOffice: BudgetAgency = {
      id: "07-001",
      name: "Office of the Secretary - Proper",
      departmentId: "07",
      departmentName: "Department of Example Learning (DEL)",
      formerNames: [],
      formerDepartmentNames: [],
    };

    expect(
      matchAgency(buildAgencyIndex([learningOffice]), {
        name: "Example Elementary School",
        type: "Elementary",
      })?.agency,
    ).toEqual(learningOffice);
  });
});

describe("matchAgency with earlier names", () => {
  const EARLIER_NAME = {
    method: "Same name as an earlier name of the budget agency",
    score: 0.95,
  };
  const STARTS_WITH_EARLIER_NAME = {
    method: "The name starts with an earlier name of the budget agency",
    score: 0.85,
  };

  const recordsOffice: BudgetAgency = {
    ...agency("93-002", "National Sample Records Office", "93"),
    formerNames: ["Sample Archives Bureau", "Sample Papers Council (SPC)"],
  };
  const commerceOffice: BudgetAgency = {
    id: "94-001",
    name: "Office of the Secretary",
    departmentId: "94",
    departmentName: "Department of Example Commerce (DEC)",
    formerNames: ["Office of the Secretary - Proper"],
    formerDepartmentNames: ["Department of Example Trade (DET)"],
  };
  const sampleMuseum: BudgetAgency = {
    ...agency("93-003", "National Sample Museum", "93"),
    formerDepartmentNames: ["Department of Example Culture"],
  };
  const index = buildAgencyIndex([recordsOffice, commerceOffice, sampleMuseum]);

  it.each([
    {
      name: "Sample Archives Bureau",
      expected: recordsOffice,
      link: EARLIER_NAME,
    },
    {
      name: "Sample Archives Bureau - Region V",
      expected: recordsOffice,
      link: STARTS_WITH_EARLIER_NAME,
    },
    {
      name: "Sample Papers Council",
      expected: recordsOffice,
      link: EARLIER_NAME,
    },
    {
      name: "Department of Example Trade",
      expected: commerceOffice,
      link: EARLIER_NAME,
    },
    {
      name: "DEPARTMENT OF EXAMPLE TRADE - REGION V",
      expected: commerceOffice,
      link: STARTS_WITH_EARLIER_NAME,
    },
  ])("links $name by an earlier name", ({ name, expected, link }) => {
    expect(matchAgency(index, { name, type: null })).toEqual({
      agency: expected,
      link,
    });
  });

  it.each([
    { name: "SPC - Region V", reason: "an acronym of an earlier agency name" },
    {
      name: "DET - Region V",
      reason: "an acronym of an earlier department name",
    },
    {
      name: "Office of the Secretary - Proper",
      reason: "an earlier own name of a central office",
    },
    {
      name: "Department of Example Culture",
      reason: "an earlier department name of another agency of the department",
    },
  ])("returns null for $name, which is $reason", ({ name }) => {
    expect(matchAgency(index, { name, type: null })).toBeNull();
  });

  const current = agency("91-010", "Sample Records Office", "91");
  const renamed: BudgetAgency = {
    ...agency("92-010", "Sample Files Office", "92"),
    formerNames: ["Sample Records Office"],
  };

  it.each([
    { order: "first", list: [current, renamed] },
    { order: "last", list: [renamed, current] },
  ])(
    "prefers a current name to the same earlier name, with the current one $order",
    ({ list }) => {
      const shared = buildAgencyIndex(list);

      expect(
        matchAgency(shared, { name: "Sample Records Office", type: null }),
      ).toEqual({ agency: current, link: SAME_NAME });
      expect(
        matchAgency(shared, {
          name: "Sample Records Office - Albay",
          type: null,
        }),
      ).toEqual({ agency: current, link: STARTS_WITH_NAME });
    },
  );

  it.each(["Sample Legal Service", "Sample Legal Service - Region V"])(
    "returns null for %s, an earlier name of two agencies",
    (name) => {
      const shared = buildAgencyIndex([
        {
          ...agency("91-011", "Sample Counsel Office", "91"),
          formerNames: ["Sample Legal Service"],
        },
        {
          ...agency("92-011", "Sample Attorney Office", "92"),
          formerNames: ["Sample Legal Service"],
        },
      ]);

      expect(matchAgency(shared, { name, type: null })).toBeNull();
    },
  );

  it("links a school whose name starts with an earlier agency name to that agency", () => {
    const science: BudgetAgency = {
      ...agency("93-004", "Sample Science School System", "93"),
      formerNames: ["Sample Science School"],
    };
    const schools = buildAgencyIndex([educationOffice, science]);

    expect(
      matchAgency(schools, {
        name: "SAMPLE SCIENCE SCHOOL - NORTH CAMPUS",
        type: "High School",
      }),
    ).toEqual({ agency: science, link: STARTS_WITH_EARLIER_NAME });
  });

  it.each([
    {
      name: "National Records Office Training Center",
      link: EARLIER_NAME,
    },
    {
      name: "National Records Office Training Center - Albay",
      link: STARTS_WITH_EARLIER_NAME,
    },
  ])(
    "takes a longer earlier name over a shorter current name for $name",
    ({ name, link }) => {
      const shorter = agency("91-001", "National Records Office", "91");
      const center: BudgetAgency = {
        ...agency("91-002", "National Sample Training Center", "91"),
        formerNames: ["National Records Office Training Center"],
      };

      expect(
        matchAgency(buildAgencyIndex([shorter, center]), { name, type: null }),
      ).toEqual({ agency: center, link });
    },
  );
});
