import { type SourceId } from "@ph-money-trail/pipeline/model/evidence";
import { type BuildMeta } from "@ph-money-trail/pipeline/model/files";
import { SOURCES } from "@ph-money-trail/pipeline/model/sources";
import { describe, expect, it } from "vitest";
import { exportCase, exportFileName } from "../caseExport";
import { type CaseFile } from "../cases";

const META: BuildMeta = {
  built: "2026-12-20",
  sources: {
    philgeps: {
      file: "awards.parquet",
      retrieved: "2026-12-03",
      sha256: "aaa111",
      bytes: 10,
    },
    dpwh: {
      file: "projects.parquet",
      retrieved: "2026-12-04",
      sha256: "bbb222",
      bytes: 10,
    },
  },
  counts: {
    awards: 0,
    offices: 0,
    agencies: 0,
    contractors: 0,
    projects: 0,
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
  projectOffice: { id: "a-00-001", name: "Department of Example Works" },
};

const HEADINGS = [
  "## What the records say",
  "## Why this may be normal",
  "## Open questions",
  "## Questions you answered",
  "## What you added",
  "## Notes",
  "## Sources",
];

function caseFile(changes: Partial<CaseFile> = {}): CaseFile {
  return {
    id: "case-1",
    title: "Example case",
    created: "2026-12-01",
    updated: "2026-12-01",
    subject: {
      kind: "office",
      id: "a-99-001",
      name: "Department of Example Affairs",
      href: "#/office/a-99-001",
    },
    facts: [
      {
        text: "First fact.",
        source: "dpwh",
        retrieved: "2026-12-04",
        locator: "Contract 21AB0123",
      },
      {
        text: "Second fact.",
        source: "philgeps",
        retrieved: "2026-12-03",
        locator: null,
      },
      {
        text: "Third fact.",
        source: "philgeps",
        retrieved: "",
        locator: null,
      },
      {
        text: "Fourth fact.",
        source: "coa",
        retrieved: "",
        locator: "Page 424 of the report",
      },
    ],
    cautions: ["This pattern does not show wrongdoing.", "A sample reason."],
    questions: [
      {
        id: "q-1",
        text: "Who owns Luntian Builders?",
        reason: "Company ownership is not open in bulk.",
        whereToGet: "Sample place.",
        answer: null,
      },
      {
        id: "q-2",
        text: "How many bidders did each award have?",
        reason: "Sample reason.",
        whereToGet: "Sample place.",
        answer: "Two",
      },
    ],
    additions: [
      {
        id: "add-1",
        text: "A second notice was posted",
        citation: "Sample bulletin, page 2",
        confidence: "likely",
        added: "2026-12-10",
      },
    ],
    notes: "Ask next week",
    ...changes,
  };
}

function linesOf(file: CaseFile): Array<string> {
  const text: string = exportCase(file, META, "2026-12-24");
  return text.split("\n");
}

function headingsOf(file: CaseFile): Array<string> {
  return linesOf(file).filter((line: string) => line.startsWith("## "));
}

/** The line of the Sources section for a source that the build downloaded. */
function sourceLine(id: SourceId): string {
  const source = SOURCES[id];
  return `- ${source.name}: ${source.origin}. Published by ${source.publisher}. Licence: ${source.licence}. ${source.url}`;
}

const PERSON_LINE =
  "- Added by you: your own additions, with the source you named for each. The application did not check them.";

describe("exportCase", () => {
  it("opens with the title, the notice and the dates", () => {
    const lines = linesOf(caseFile()).filter((line: string) => line !== "");
    expect(lines.slice(0, 3)).toEqual([
      "# Example case",
      "An independent project. Not a government website.",
      "Case file from PH Money Trail, exported on 2026-12-24. The data was built on 2026-12-20.",
    ]);
  });

  it("writes the sections in order", () => {
    expect(headingsOf(caseFile())).toEqual(HEADINGS);
  });

  it.each([
    "- First fact. (Source: DPWH projects, retrieved 2026-12-04. Contract 21AB0123)",
    "- Second fact. (Source: PhilGEPS awards, retrieved 2026-12-03.)",
    "- Third fact. (Source: PhilGEPS awards.)",
    "- Fourth fact. (Source: Audit commission's annual financial reports. Page 424 of the report)",
    "- This pattern does not show wrongdoing.",
    "- A sample reason.",
    "- Who owns Luntian Builders? Company ownership is not open in bulk. Where to get it: Sample place.",
    "- How many bidders did each award have? Sample reason. Where to get it: Sample place. Your answer: Two",
    "- A second notice was posted (Source: Sample bulletin, page 2. Confidence: Likely, not confirmed. Added 2026-12-10.)",
    "Ask next week",
  ])("writes the line '%s'", (line: string) => {
    expect(linesOf(caseFile())).toContain(line);
  });

  it("lists each source once, in order of first use, then your own", () => {
    const lines = linesOf(caseFile());
    const listed = lines
      .slice(lines.indexOf("## Sources") + 1)
      .filter((line: string) => line.startsWith("- "))
      .map((line: string) => line.trimEnd());
    expect(listed).toEqual([
      `${sourceLine("dpwh")} File projects.parquet, retrieved 2026-12-04, SHA-256 bbb222.`,
      // One fact of PhilGEPS has no retrieval day, so its date is not the date of the file.
      `${sourceLine("philgeps")} File awards.parquet, retrieved 2026-12-03, SHA-256 aaa111. Facts with another date come from an older copy of the data.`,
      // The build metadata of this test has no snapshot of the audit reports.
      sourceLine("coa"),
      PERSON_LINE,
    ]);
  });

  it("does not list your own additions as a source when there are none", () => {
    expect(linesOf(caseFile({ additions: [] }))).not.toContain(PERSON_LINE);
  });

  it.each<{ heading: string; changes: Partial<CaseFile> }>([
    { heading: "## What the records say", changes: { facts: [] } },
    { heading: "## Why this may be normal", changes: { cautions: [] } },
    {
      heading: "## Open questions",
      changes: {
        questions: [
          {
            id: "q-1",
            text: "Who?",
            reason: "Not open.",
            whereToGet: "Sample place.",
            answer: "Two",
          },
        ],
      },
    },
    {
      heading: "## Questions you answered",
      changes: {
        questions: [
          {
            id: "q-1",
            text: "Who?",
            reason: "Not open.",
            whereToGet: "Sample place.",
            answer: null,
          },
        ],
      },
    },
    { heading: "## What you added", changes: { additions: [] } },
    { heading: "## Notes", changes: { notes: "" } },
  ])("leaves out '$heading' when it has no items", ({ heading, changes }) => {
    expect(headingsOf(caseFile(changes))).toEqual(
      HEADINGS.filter((other: string) => other !== heading),
    );
  });

  it("keeps the Sources heading for an empty case", () => {
    const empty = caseFile({
      facts: [],
      cautions: [],
      questions: [],
      additions: [],
      notes: "",
    });
    expect(headingsOf(empty)).toEqual(["## Sources"]);
  });

  it("ends with one newline", () => {
    const text: string = exportCase(caseFile(), META, "2026-12-24");
    expect(text.endsWith("\n")).toBe(true);
    expect(text.endsWith("\n\n")).toBe(false);
  });
});

/** A case file with the given parts and no other text. */
function onlyWith(changes: Partial<CaseFile>): CaseFile {
  return caseFile({
    facts: [],
    cautions: [],
    questions: [],
    additions: [],
    notes: "",
    ...changes,
  });
}

/** A case file whose one fact comes from the DPWH projects, with no retrieval day. */
function withFact(text: string, locator: string | null = null): CaseFile {
  return onlyWith({
    facts: [{ text, source: "dpwh", retrieved: "", locator }],
  });
}

function withQuestion(changes: {
  text?: string;
  reason?: string;
  whereToGet?: string;
}): CaseFile {
  return onlyWith({
    questions: [
      {
        id: "q-1",
        text: "Who?",
        reason: "Not open.",
        whereToGet: "Sample place.",
        answer: null,
        ...changes,
      },
    ],
  });
}

describe("exportCase with marks of Markdown in the text of the public files", () => {
  it("writes a link, HTML, stars and an underscore of a fact as plain text", () => {
    const file = withFact(
      "Paid [Luntian](http://example.test) <b>Builders</b> *now* to a_b",
    );

    expect(linesOf(file)).toContain(
      String.raw`- Paid \[Luntian\](http://example.test) \<b\>Builders\</b\> \*now\* to a\_b (Source: DPWH projects.)`,
    );
  });

  it("escapes an image of the title and writes its line break as a space", () => {
    const file = onlyWith({
      title: "Pattern: ![x](http://example.test/a.png)\nSecond",
    });

    expect(linesOf(file)[0]).toBe(
      String.raw`# Pattern: !\[x\](http://example.test/a.png) Second`,
    );
  });

  it.each(["\\", "[", "]", "<", ">", "`", "*", "_"])(
    "puts a backslash in front of %s",
    (mark) => {
      expect(linesOf(withFact(`a${mark}b`))).toContain(
        `- a\\${mark}b (Source: DPWH projects.)`,
      );
    },
  );

  it.each([
    {
      field: "the locator of a fact",
      file: withFact("Fact.", "Row [1]"),
      line: String.raw`- Fact. (Source: DPWH projects. Row \[1\])`,
    },
    {
      field: "the text of a question",
      file: withQuestion({ text: "Who is [x]?" }),
      line: String.raw`- Who is \[x\]? Not open. Where to get it: Sample place.`,
    },
    {
      field: "the reason of a question",
      file: withQuestion({ reason: "No <data>." }),
      line: String.raw`- Who? No \<data\>. Where to get it: Sample place.`,
    },
    {
      field: "the place to get the answer",
      file: withQuestion({ whereToGet: "The *registry*." }),
      line: String.raw`- Who? Not open. Where to get it: The \*registry\*.`,
    },
  ])("escapes $field", ({ file, line }) => {
    expect(linesOf(file)).toContain(line);
  });

  it("writes each run of line breaks as one space", () => {
    const file = withFact("First\r\nSecond\n\nThird\rFourth");

    expect(linesOf(file)).toContain(
      "- First Second Third Fourth (Source: DPWH projects.)",
    );
  });

  it("writes the visitor's own words as typed", () => {
    const file = onlyWith({
      questions: [
        {
          id: "q-1",
          text: "Who?",
          reason: "Not open.",
          whereToGet: "Sample place.",
          answer: "*Two* [firms]",
        },
      ],
      additions: [
        {
          id: "add-1",
          text: "A <second> notice_posted",
          citation: "[Bulletin](bulletin.md)",
          confidence: "likely",
          added: "2026-12-10",
        },
      ],
      notes: "See [my file](notes.md)",
    });
    const lines = linesOf(file);

    expect(lines).toContain(
      "- Who? Not open. Where to get it: Sample place. Your answer: *Two* [firms]",
    );
    expect(lines).toContain(
      "- A <second> notice_posted (Source: [Bulletin](bulletin.md). Confidence: Likely, not confirmed. Added 2026-12-10.)",
    );
    expect(lines).toContain("See [my file](notes.md)");
  });

  it("writes a text with none of the marks as before", () => {
    const file = withFact("₱12.4 million (₱12,400,000.00)");

    expect(linesOf(file)).toContain(
      "- ₱12.4 million (₱12,400,000.00) (Source: DPWH projects.)",
    );
  });
});

describe("exportFileName", () => {
  it.each([
    {
      label: "a title with punctuation and a peso sign",
      title: "Pattern: Several awards just under ₱1 million",
      name: "case-pattern-several-awards-just-under-1-million.md",
    },
    {
      label: "a title with punctuation at both ends",
      title: "(Example) case!",
      name: "case-example-case.md",
    },
    {
      label: "a title of 80 letters",
      title: "a".repeat(80),
      name: `case-${"a".repeat(60)}.md`,
    },
    {
      label: "a title with no letter or digit",
      title: "₱ !?",
      name: "case-file.md",
    },
    { label: "an empty title", title: "", name: "case-file.md" },
  ])("names the file for $label", ({ title, name }) => {
    expect(exportFileName(caseFile({ title }))).toBe(name);
  });
});

/** The list lines of one section, or nothing when the export has no such section. */
function itemsOf(file: CaseFile, heading: string): Array<string> {
  const lines = linesOf(file);
  const start = lines.indexOf(heading);
  if (start === -1) return [];
  const items: Array<string> = [];
  for (let i = start + 1, len = lines.length; i < len; i++) {
    const line = lines[i] ?? "";
    if (line.startsWith("## ")) break;
    if (line.startsWith("- ")) items.push(line);
  }
  return items;
}

describe("exportCase with answered questions", () => {
  it("lists an answered question apart from the open ones, in the same format", () => {
    const file = caseFile();

    expect(itemsOf(file, "## Open questions")).toEqual([
      "- Who owns Luntian Builders? Company ownership is not open in bulk. Where to get it: Sample place.",
    ]);
    expect(itemsOf(file, "## Questions you answered")).toEqual([
      "- How many bidders did each award have? Sample reason. Where to get it: Sample place. Your answer: Two",
    ]);
  });
});

describe("exportCase with facts of an older copy of the data", () => {
  const SNAPSHOT =
    " File projects.parquet, retrieved 2026-12-04, SHA-256 bbb222.";
  const NONE_CURRENT =
    " The facts come from an older copy of the data, so this export has no fingerprint of its file.";
  const SOME_CURRENT =
    " Facts with another date come from an older copy of the data.";

  it.each([
    {
      label: "every fact has the date of the file",
      dates: ["2026-12-04", "2026-12-04"],
      end: SNAPSHOT,
    },
    {
      label: "the only fact has an older date",
      dates: ["2026-11-01"],
      end: NONE_CURRENT,
    },
    {
      label: "every fact has another date",
      dates: ["2026-11-01", "2026-10-01"],
      end: NONE_CURRENT,
    },
    {
      label: "a later fact has an older date",
      dates: ["2026-12-04", "2026-11-01"],
      end: `${SNAPSHOT}${SOME_CURRENT}`,
    },
    {
      label: "only a later fact has the date of the file",
      dates: ["2026-11-01", "2026-12-04"],
      end: `${SNAPSHOT}${SOME_CURRENT}`,
    },
  ])("ends the source line for the case that $label", ({ dates, end }) => {
    const file = onlyWith({
      facts: dates.map((retrieved, index) => ({
        text: `Fact ${index + 1}.`,
        source: "dpwh" as const,
        retrieved,
        locator: null,
      })),
    });

    expect(itemsOf(file, "## Sources")).toEqual([
      `${sourceLine("dpwh")}${end}`,
    ]);
  });
});
