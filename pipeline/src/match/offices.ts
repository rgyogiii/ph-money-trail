import { type Link, type OfficeKind } from "../model/records";
import { looseKey, nameKey } from "./normalize";

/** What PhilGEPS states about one office. `group` and `type` exist only in the exports with 46 columns. */
export interface OfficeInput {
  /** The office's name. */
  name: string;
  /** The grouped organization type, for example "Local Government Units (LGU)". */
  group: string | null;
  /** The organization type, for example "Barangay". */
  type: string | null;
}

/** One agency of the national budget. */
export interface BudgetAgency {
  /** The id in the Budget API, for example `07-001`. */
  id: string;
  /** The agency's name in the budget. */
  name: string;
  /** The department's code. */
  departmentId: string;
  /** The department's name, with its acronym in brackets. */
  departmentName: string;
  /** The names of the agency in earlier budgets, oldest first. */
  formerNames: ReadonlyArray<string>;
  /** The names of its department in earlier budgets, oldest first. */
  formerDepartmentNames: ReadonlyArray<string>;
}

/** What a match name leads to: the agency, and the link for an equal name and for a name that starts with it. */
interface IndexedName {
  agency: BudgetAgency;
  same: Link;
  prefix: Link;
}

/** The match names and acronyms of the budget agencies. `buildAgencyIndex` makes it. */
export interface AgencyIndex {
  /** Each match name with its agency. An ambiguous name is left out. */
  names: ReadonlyMap<string, IndexedName>;
  /** The match names, longest first, so the longest prefix wins. */
  namesByLength: ReadonlyArray<string>;
  /** Each acronym of 3 or more characters with its agency. An ambiguous acronym is left out. */
  acronyms: ReadonlyMap<string, BudgetAgency>;
  /** The agency that stands for the Department of Education, which public schools belong to. */
  education: BudgetAgency | null;
}

const PUBLISHED_KINDS: Readonly<Record<string, OfficeKind>> = {
  "National Government Agencies (NGA)": "national-agency",
  "State Universities and Colleges (SUC)": "state-university",
  "Government Owned and Controlled Corporations (GOCC)":
    "government-corporation",
  "Local Government Units (LGU)": "local-government",
};

const PUBLISHED_LINK: Link = {
  method: "PhilGEPS states the kind of office",
  score: 1,
};
const NAME_LINK: Link = { method: "Read from the office's name", score: 0.7 };
const NO_KIND_LINK: Link = {
  method: "The data does not state the kind",
  score: 0,
};

/** The name rules, in the order they are tried. A barangay's name often also names its city, so it comes first. */
const NAME_RULES: ReadonlyArray<{ kind: OfficeKind; pattern: RegExp }> = [
  { kind: "barangay", pattern: /(^|[^A-Z0-9])(BARANGAY|BRGY)([^A-Z0-9]|$)/ },
  {
    kind: "local-government",
    pattern:
      /^(CITY OF |MUNICIPALITY OF |PROVINCE OF |CITY GOVERNMENT|MUNICIPAL GOVERNMENT|PROVINCIAL GOVERNMENT)|(^|[^A-Z0-9])LGU([^A-Z0-9]|$)|LOCAL GOVERNMENT UNIT/,
  },
  {
    kind: "state-university",
    pattern:
      /STATE UNIVERSITY|STATE COLLEGE|UNIVERSITY OF THE PHILIPPINES|POLYTECHNIC/,
  },
  {
    kind: "national-agency",
    pattern: /^(DEPARTMENT OF |BUREAU OF |COMMISSION ON |OFFICE OF THE )/,
  },
];

const SCHOOL_TYPES: ReadonlySet<string> = new Set([
  "Elementary",
  "High School",
  "Integrated School (High School/Elementary)",
]);

/** The method of a match by an equal name. The build leaves such an office out of the search, under its agency. */
export const SAME_NAME_METHOD = "Same name as the budget agency";

/** The links of a match by the name of the newest budget. */
const BY_NAME = {
  same: { method: SAME_NAME_METHOD, score: 1 },
  prefix: {
    method: "The name starts with the budget agency's name",
    score: 0.9,
  },
} as const satisfies Record<"same" | "prefix", Link>;

/** The links of a match by a name of an earlier budget. PhilGEPS keeps the name an office had when it posted. */
const BY_FORMER_NAME = {
  same: {
    method: "Same name as an earlier name of the budget agency",
    score: 0.95,
  },
  prefix: {
    method: "The name starts with an earlier name of the budget agency",
    score: 0.85,
  },
} as const satisfies Record<"same" | "prefix", Link>;

const EDUCATION_DEPARTMENT = "07";
const MIN_ACRONYM = 3;

/** The names the budget law gives the central office of a department, as loose keys. */
const CENTRAL_OFFICE_NAMES: ReadonlySet<string> = new Set([
  "OFFICE OF THE SECRETARY",
  "OFFICE OF THE SECRETARY PROPER",
]);

/**
 * Tells whether a budget agency is the central office of its department.
 * Every department has one, so its own name says nothing: it stands for the department's name.
 */
export function isCentralOffice(agency: BudgetAgency): boolean {
  return CENTRAL_OFFICE_NAMES.has(looseKey(agency.name));
}

/**
 * Says what kind of office a name is. PhilGEPS states the kind in its newer exports.
 * For an office that is only in the older exports, the kind is read from the name, with a lower score.
 */
export function classifyOffice(input: OfficeInput): {
  kind: OfficeKind;
  link: Link;
} {
  const published = input.group == null ? null : PUBLISHED_KINDS[input.group];
  if (published != null) {
    const isBarangay =
      published === "local-government" && input.type === "Barangay";
    return { kind: isBarangay ? "barangay" : published, link: PUBLISHED_LINK };
  }
  const key = nameKey(input.name);
  for (let i = 0, len = NAME_RULES.length; i < len; i++) {
    const rule = NAME_RULES[i];
    if (rule?.pattern.test(key) === true) {
      return { kind: rule.kind, link: NAME_LINK };
    }
  }
  return { kind: "unclassified", link: NO_KIND_LINK };
}

/** Splits "Department of Education (DepEd)" into the name and the acronym in the last pair of brackets. */
function splitAcronym(text: string): { name: string; acronym: string | null } {
  const match = /^(.*)\(([^()]*)\)\s*$/.exec(text);
  if (match == null) return { name: text, acronym: null };
  return { name: match[1] ?? text, acronym: match[2] ?? null };
}

/** Adds a key to the map, or marks it as ambiguous when another agency has it. */
function addKey(
  map: Map<string, BudgetAgency | null>,
  key: string,
  agency: BudgetAgency,
) {
  if (key === "") return;
  const existing = map.get(key);
  if (existing === undefined) map.set(key, agency);
  else if (existing?.id !== agency.id) map.set(key, null);
}

function withoutAmbiguous(
  map: Map<string, BudgetAgency | null>,
): Map<string, BudgetAgency> {
  const clear = new Map<string, BudgetAgency>();
  for (const [key, agency] of map) {
    if (agency != null) clear.set(key, agency);
  }
  return clear;
}

/** Adds the earlier names of an agency. A central office stands for its department, so it has those of the department. */
function addFormerNames(
  map: Map<string, BudgetAgency | null>,
  agency: BudgetAgency,
  isSecretary: boolean,
) {
  const former = isSecretary
    ? agency.formerDepartmentNames
    : agency.formerNames;
  for (let i = 0, len = former.length; i < len; i++) {
    const key = looseKey(splitAcronym(former[i] ?? "").name);
    // Every department has a central office, so an agency that was one cannot match by that name.
    if (!CENTRAL_OFFICE_NAMES.has(key)) addKey(map, key, agency);
  }
}

/** Joins the current and the earlier names. An earlier name counts only when no agency has it now. */
function indexNames(
  current: ReadonlyMap<string, BudgetAgency | null>,
  former: ReadonlyMap<string, BudgetAgency | null>,
): Map<string, IndexedName> {
  const names = new Map<string, IndexedName>();
  for (const [key, agency] of current) {
    if (agency != null) names.set(key, { agency, ...BY_NAME });
  }
  for (const [key, agency] of former) {
    if (agency == null || current.has(key)) continue;
    names.set(key, { agency, ...BY_FORMER_NAME });
  }
  return names;
}

/**
 * Prepares the budget agencies for matching. The agency "Office of the Secretary" stands for its department, so it
 * matches by the department's name and acronym. A name or acronym that two agencies share matches nothing.
 */
export function buildAgencyIndex(
  agencies: ReadonlyArray<BudgetAgency>,
): AgencyIndex {
  const current = new Map<string, BudgetAgency | null>();
  const former = new Map<string, BudgetAgency | null>();
  const acronyms = new Map<string, BudgetAgency | null>();
  let education: BudgetAgency | null = null;
  for (let i = 0, len = agencies.length; i < len; i++) {
    const agency = agencies[i];
    if (agency == null) continue;
    const isSecretary = isCentralOffice(agency);
    const parts = splitAcronym(
      isSecretary ? agency.departmentName : agency.name,
    );
    addKey(current, looseKey(parts.name), agency);
    addFormerNames(former, agency, isSecretary);
    if (parts.acronym != null) {
      const acronym = looseKey(parts.acronym);
      if (acronym.length >= MIN_ACRONYM) addKey(acronyms, acronym, agency);
    }
    if (isSecretary && agency.departmentId === EDUCATION_DEPARTMENT) {
      education = agency;
    }
  }
  const names = indexNames(current, former);
  const namesByLength = [...names.keys()].sort(
    (left, right) => right.length - left.length,
  );
  return {
    names,
    namesByLength,
    acronyms: withoutAmbiguous(acronyms),
    education,
  };
}

/**
 * Finds the budget agency that an office is, or belongs to. It returns the first rule that fits: the same name,
 * a name that starts with the agency's name, a public school, or a name that starts with the agency's acronym.
 * The first two rules also read the names of earlier budgets, with a lower score.
 * @example
 * matchAgency(index, { name: "DEPARTMENT OF EDUCATION - DIVISION OF ALBAY", type: null })
 * // → { agency: { id: "07-001", ... }, link: { method: "The name starts with the budget agency's name", score: 0.9 } }
 */
export function matchAgency(
  index: AgencyIndex,
  office: { name: string; type: string | null },
): { agency: BudgetAgency; link: Link } | null {
  const key = looseKey(office.name);
  if (key === "") return null;

  const same = index.names.get(key);
  if (same != null) return { agency: same.agency, link: same.same };

  // The names are sorted longest first, so the first prefix found is the longest.
  for (let i = 0, len = index.namesByLength.length; i < len; i++) {
    const name = index.namesByLength[i];
    if (name == null || !key.startsWith(`${name} `)) continue;
    const start = index.names.get(name);
    if (start != null) return { agency: start.agency, link: start.prefix };
  }

  if (
    office.type != null &&
    SCHOOL_TYPES.has(office.type) &&
    index.education != null
  ) {
    return {
      agency: index.education,
      link: {
        method:
          "PhilGEPS lists it as a public school, and public schools belong to the Department of Education",
        score: 0.9,
      },
    };
  }

  const firstWord = key.split(" ", 1)[0] ?? "";
  const byAcronym = index.acronyms.get(firstWord);
  if (byAcronym != null) {
    return {
      agency: byAcronym,
      link: {
        method: "The name starts with the budget agency's acronym",
        score: 0.8,
      },
    };
  }
  return null;
}
