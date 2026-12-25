import { existsSync, readFileSync } from "node:fs";
import { readsLikePerson } from "../clean/persons";
import { contractorGroupKey } from "../match/normalize";
import { parseCsv } from "./csv";
import { recordId } from "./hash";

const HEADER = "contractor_id,decided_by,note";

const CONTRACTOR_ID = /^c-[0-9a-f]{10}$/;

/** Decides which contractor names the build withholds. */
export interface PersonCheck {
  /** Tells whether a contractor name names a person, by its form or by the private list. */
  namesPerson: (name: string) => boolean;
  /** Tells whether the private list holds a contractor name, whatever its form. */
  isListed: (name: string) => boolean;
  /** The listed record numbers that no checked name has matched so far. */
  unmatched: () => ReadonlyArray<string>;
}

/**
 * Loads the private file `pipeline/private/withheld-contractors.csv`.
 * Git ignores the file, because anyone can match its record numbers with the names in the public source files.
 * A missing or cut-off file stops the build. Without the list, the names would show again and nothing would say so.
 */
export function loadWithheldCsv(path: string): string {
  if (!existsSync(path)) {
    throw new Error(
      `The private list of withheld contractors is missing: ${path}. Restore your copy. To build without the list, create the file with only the line "${HEADER}".`,
    );
  }
  const text = readFileSync(path, "utf8");
  if (text.split("\n", 1)[0]?.trim() !== HEADER) {
    throw new Error(
      `The private list of withheld contractors has no header line "${HEADER}": ${path}`,
    );
  }
  return text;
}

/** Reads the record numbers of the list: a header line, then one record number a line. */
export function readWithheldContractors(csvText: string): ReadonlySet<string> {
  const ids = new Set<string>();
  const rows = parseCsv(csvText);
  // The first row is the header.
  for (let i = 1, len = rows.length; i < len; i++) {
    const id = (rows[i]?.[0] ?? "").trim();
    if (id === "") continue;
    if (!CONTRACTOR_ID.test(id)) {
      throw new Error(`Not a contractor record number: "${id}"`);
    }
    ids.add(id);
  }
  return ids;
}

/**
 * Removes the last bracketed part of a name, or returns null if the name has none.
 * A bracket that never closes reaches the end of the name, because some sources cut long names off.
 */
function withoutLastBrackets(name: string): string | null {
  const start = name.lastIndexOf("(");
  if (start === -1) return null;
  const close = name.indexOf(")", start);
  const rest = close === -1 ? "" : name.slice(close + 1);
  return `${name.slice(0, start)} ${rest}`;
}

/**
 * Makes the check that every step of the build uses before it writes a contractor name.
 * `readsLikePerson` misses a name that joins a business and a person, such as "Example Rice Mill / Juan Dela Cruz".
 * The listed record numbers cover those names, in every spelling that leads to the same record.
 */
export function createPersonCheck(
  withheldIds: ReadonlySet<string>,
): PersonCheck {
  const matched = new Set<string>();
  // Millions of awards share some 400,000 names, so each name is worked out once.
  const answers = new Map<string, boolean>();

  function isListed(name: string): boolean {
    // A source can add a part such as "(FORMERLY: ...)". The parts go one by one, because a listed name can have its own.
    let rest: string | null = name;
    while (rest != null) {
      const id = recordId("c", contractorGroupKey(rest));
      if (withheldIds.has(id)) {
        matched.add(id);
        return true;
      }
      rest = withoutLastBrackets(rest);
    }
    return false;
  }

  return {
    isListed,
    namesPerson: (name) => {
      let answer = answers.get(name);
      if (answer == null) {
        answer = isListed(name) || readsLikePerson(name);
        answers.set(name, answer);
      }
      return answer;
    },
    unmatched: () => [...withheldIds].filter((id) => !matched.has(id)),
  };
}
