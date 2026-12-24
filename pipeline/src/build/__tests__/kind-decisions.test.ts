import { describe, expect, it } from "vitest";
import { KIND_SET_BY_HAND, readKindDecisions } from "../kind-decisions";

const HEADER = "office,kind,decided_by,note";

function file(...lines: Array<string>): string {
  return `${[HEADER, ...lines].join("\n")}\n`;
}

describe("KIND_SET_BY_HAND", () => {
  it("states that the review file set the kind, with a full score", () => {
    expect(KIND_SET_BY_HAND).toEqual({
      method: "Set by hand in the review file",
      score: 1,
    });
  });
});

describe("readKindDecisions", () => {
  it.each([
    { kind: "only the header", text: `${HEADER}\n` },
    { kind: "a header with no line end", text: HEADER },
    { kind: "no text", text: "" },
  ])("returns an empty map for a file with $kind", ({ text }) => {
    expect(readKindDecisions(text).size).toBe(0);
  });

  it("keys a decision by the name key and keeps the office name as written", () => {
    const decisions = readKindDecisions(
      file("City of  Example,local-government,claude,The name states a city"),
    );

    expect([...decisions]).toEqual([
      [
        "CITY OF EXAMPLE",
        {
          office: "City of  Example",
          kind: "local-government",
          decidedBy: "claude",
          note: "The name states a city",
        },
      ],
    ]);
  });

  it.each([
    "national-agency",
    "state-university",
    "government-corporation",
    "local-government",
    "barangay",
    "unclassified",
  ])("accepts the kind %s", (kind) => {
    const decisions = readKindDecisions(
      file(`Example District Office,${kind},claude,`),
    );

    expect(decisions.get("EXAMPLE DISTRICT OFFICE")?.kind).toBe(kind);
  });

  it.each([
    { line: "City of Example,city,claude,", kind: "city" },
    { line: "City of Example,toString,claude,", kind: "toString" },
    { line: "City of Example,,claude,", kind: "" },
    { line: "City of Example", kind: "" },
  ])("throws on the line '$line'", ({ line, kind }) => {
    expect(() => readKindDecisions(file(line))).toThrow(
      new Error(`Unknown kind "${kind}" for City of Example`),
    );
  });

  it.each([
    {
      cells: "no decider and no note",
      line: "City of Example,barangay",
      decidedBy: "",
    },
    {
      cells: "no note",
      line: "City of Example,barangay,claude",
      decidedBy: "claude",
    },
  ])(
    "reads a line with $cells, with empty text for a missing cell",
    ({ line, decidedBy }) => {
      expect(readKindDecisions(file(line)).get("CITY OF EXAMPLE")).toEqual({
        office: "City of Example",
        kind: "barangay",
        decidedBy,
        note: "",
      });
    },
  );

  it.each(["", "   "])("skips a line with the office cell '%s'", (office) => {
    const decisions = readKindDecisions(
      file(
        `${office},barangay,claude,No office`,
        "City of Example,local-government,claude,",
      ),
    );

    expect([...decisions.keys()]).toEqual(["CITY OF EXAMPLE"]);
  });

  it("keeps the later of two lines for the same office", () => {
    const decisions = readKindDecisions(
      file(
        "city of   example,barangay,claude,First",
        "CITY OF EXAMPLE,local-government,claude,Second",
      ),
    );

    expect(decisions.size).toBe(1);
    expect(decisions.get("CITY OF EXAMPLE")).toEqual({
      office: "CITY OF EXAMPLE",
      kind: "local-government",
      decidedBy: "claude",
      note: "Second",
    });
  });

  it("reads a quoted office with a comma as one cell", () => {
    const decisions = readKindDecisions(
      file(
        '"City of Example, Example Province",local-government,claude,"A city, not an agency"',
      ),
    );

    expect(decisions.get("CITY OF EXAMPLE, EXAMPLE PROVINCE")).toEqual({
      office: "City of Example, Example Province",
      kind: "local-government",
      decidedBy: "claude",
      note: "A city, not an agency",
    });
  });
});
