import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { contractorGroupKey } from "../../match/normalize";
import { recordId } from "../hash";
import {
  createPersonCheck,
  loadWithheldCsv,
  readWithheldContractors,
} from "../withheld-names";

const HEADER = "contractor_id,decided_by,note";
const FIRST_ID = "c-1a2b3c4d5e";
const SECOND_ID = "c-0000000000";

/** A name with a business word and a person's name. Every name in this file is invented. */
const JOINED = "Example Rice Mill / Juan Dela Cruz";
const NEIGHBOUR = "Example Rice Mill / Maria Santos";

function idOf(name: string): string {
  return recordId("c", contractorGroupKey(name));
}

/** The review file with one line for each given row. */
function reviewFile(...rows: Array<string>): string {
  return `${[HEADER, ...rows].join("\n")}\n`;
}

describe("readWithheldContractors", () => {
  it.each([
    { case: "an empty text", text: "" },
    { case: "only the header", text: HEADER },
    { case: "the header and a line end", text: `${HEADER}\n` },
  ])("gives an empty set for $case", ({ text }) => {
    expect([...readWithheldContractors(text)]).toEqual([]);
  });

  it("reads the record number of each line, with or without the other cells", () => {
    const ids = readWithheldContractors(
      reviewFile(`${FIRST_ID},claude,invented row`, SECOND_ID),
    );

    expect(ids).toEqual(new Set([FIRST_ID, SECOND_ID]));
  });

  it.each(["", "   "])(
    "skips a row whose first cell is %j, and reads the rows around it",
    (cell) => {
      const ids = readWithheldContractors(
        reviewFile(FIRST_ID, `${cell},claude,no number`, SECOND_ID),
      );

      expect(ids).toEqual(new Set([FIRST_ID, SECOND_ID]));
    },
  );

  it("trims the spaces around a record number", () => {
    const ids = readWithheldContractors(
      reviewFile(`  ${FIRST_ID}  ,claude,invented row`),
    );

    expect(ids).toEqual(new Set([FIRST_ID]));
  });

  it("counts a repeated record number once", () => {
    const ids = readWithheldContractors(
      reviewFile(FIRST_ID, `${FIRST_ID},claude,again`, ` ${FIRST_ID} `),
    );

    expect([...ids]).toEqual([FIRST_ID]);
  });

  it.each([
    { case: "has no digits of an id", cell: "c-XYZ" },
    { case: "has upper-case digits", cell: "c-1A2B3C4D5E" },
    { case: "has an upper-case prefix", cell: "C-1a2b3c4d5e" },
    { case: "has nine digits", cell: "c-1a2b3c4d5" },
    { case: "has eleven digits", cell: "c-1a2b3c4d5e6" },
    { case: "has a letter after f", cell: "c-1a2b3c4d5g" },
    { case: "is the number of an office", cell: "o-1a2b3c4d5e" },
    { case: "has no prefix", cell: "1a2b3c4d5e" },
  ])("throws for a cell that $case", ({ cell }) => {
    const text = reviewFile(FIRST_ID, `${cell},claude,wrong`);

    expect(() => readWithheldContractors(text)).toThrow(
      new Error(`Not a contractor record number: "${cell}"`),
    );
  });

  it("states the wrong cell without the spaces around it", () => {
    expect(() =>
      readWithheldContractors(reviewFile("  c-XYZ  ,claude,wrong")),
    ).toThrow(new Error('Not a contractor record number: "c-XYZ"'));
  });
});

describe("createPersonCheck", () => {
  describe("namesPerson", () => {
    it("is true for a name that reads like a person's, with no listed number", () => {
      const check = createPersonCheck(new Set());

      expect(check.namesPerson("Juan Dela Cruz")).toBe(true);
    });

    it("is false for a name with a business word and no listed number", () => {
      const check = createPersonCheck(new Set());

      expect(check.namesPerson(JOINED)).toBe(false);
    });

    it("is true for the listed name and false for its neighbour", () => {
      const check = createPersonCheck(new Set([idOf(JOINED)]));

      expect(check.namesPerson(JOINED)).toBe(true);
      expect(check.namesPerson(NEIGHBOUR)).toBe(false);
    });

    it.each([
      "EXAMPLE RICE MILL / JUAN DELA CRUZ",
      "  example   rice mill/juan dela cruz  ",
      "Example Rice Mill - Juan Dela Cruz",
      "Example Rice Mill, Juan Dela Cruz.",
    ])("is true for %j, another spelling of the listed name", (spelling) => {
      const check = createPersonCheck(new Set([idOf(JOINED)]));

      expect(check.namesPerson(spelling)).toBe(true);
    });

    it("is true for the other spelling of a legal form in the listed name", () => {
      const check = createPersonCheck(
        new Set([idOf("Example Rice Mill Inc. / Juan Dela Cruz")]),
      );

      expect(
        check.namesPerson("Example Rice Mill Incorporated / Juan Dela Cruz"),
      ).toBe(true);
    });

    it("is false for a name whose group key differs by one letter", () => {
      const check = createPersonCheck(new Set([idOf(JOINED)]));

      expect(check.namesPerson("Example Rice Mills / Juan Dela Cruz")).toBe(
        false,
      );
    });

    it.each([
      "Example Rice Mill / Juan Dela Cruz (FORMERLY: OLD MILL)",
      "Example Rice Mill (NEW) / Juan Dela Cruz",
      "(JV) Example Rice Mill / Juan Dela Cruz (FORMERLY: OLD MILL)",
      // Some sources cut long names off, so a bracket can stay open.
      "Example Rice Mill / Juan Dela Cruz (FORMERLY: OLD MI",
      "Example Rice Mill / Juan Dela Cruz (FORMERLY: OLD MILL (CEBU))",
    ])(
      "is true for %j, the listed name with added bracketed text, and counts its number as matched",
      (name) => {
        const check = createPersonCheck(new Set([idOf(JOINED)]));

        expect(check.namesPerson(name)).toBe(true);
        expect(check.unmatched()).toEqual([]);
      },
    );

    it("keeps the brackets of a listed name, so the business alone stays shown", () => {
      const listed = "Example Rice Mill (Juan Dela Cruz)";
      const check = createPersonCheck(new Set([idOf(listed)]));

      expect(check.namesPerson(listed)).toBe(true);
      expect(check.namesPerson("Example Rice Mill")).toBe(false);
      expect(check.namesPerson("Example Rice Mill (FORMERLY: OLD MILL)")).toBe(
        false,
      );
    });

    it.each([
      "Example Rice Mill (Juan Dela Cruz) (FORMERLY: OLD MILL)",
      "Example Rice Mill (Juan Dela Cruz) (FORMERLY: OLD MILL) (BRANCH)",
    ])(
      "is true for %j, a listed name with brackets and added bracketed text, and counts its number as matched",
      (name) => {
        const check = createPersonCheck(
          new Set([idOf("Example Rice Mill (Juan Dela Cruz)")]),
        );

        expect(check.namesPerson(name)).toBe(true);
        expect(check.unmatched()).toEqual([]);
      },
    );
  });

  describe("isListed", () => {
    it("is false for a name that only reads like a person's, also after namesPerson is true", () => {
      const check = createPersonCheck(new Set());

      expect(check.namesPerson("Juan Dela Cruz")).toBe(true);
      expect(check.isListed("Juan Dela Cruz")).toBe(false);
    });

    it.each([
      { case: "the listed name", listed: JOINED, name: JOINED },
      {
        case: "another spelling of the listed name",
        listed: JOINED,
        name: "EXAMPLE RICE MILL - JUAN DELA CRUZ",
      },
      {
        case: "the listed name with added bracketed text",
        listed: JOINED,
        name: `${JOINED} (FORMERLY: OLD MILL)`,
      },
      {
        case: "the listed name with a bracket that never closes",
        listed: JOINED,
        name: `${JOINED} (FORMERLY: OLD MI`,
      },
      {
        case: "the listed name with nested brackets",
        listed: JOINED,
        name: `${JOINED} (FORMERLY: OLD MILL (CEBU))`,
      },
      {
        case: "a listed name that has brackets",
        listed: "Example Rice Mill (Juan Dela Cruz)",
        name: "Example Rice Mill (Juan Dela Cruz)",
      },
      {
        case: "a listed name with brackets and added bracketed text",
        listed: "Example Rice Mill (Juan Dela Cruz)",
        name: "Example Rice Mill (Juan Dela Cruz) (FORMERLY: OLD MILL)",
      },
      {
        case: "a listed name with brackets and two added bracketed parts",
        listed: "Example Rice Mill (Juan Dela Cruz)",
        name: "Example Rice Mill (Juan Dela Cruz) (FORMERLY: OLD MILL) (BRANCH)",
      },
      {
        case: "a listed name that reads like a person's",
        listed: "Juan Dela Cruz",
        name: "Juan Dela Cruz",
      },
    ])(
      "is true for $case, and counts its number as matched",
      ({ listed, name }) => {
        const check = createPersonCheck(new Set([idOf(listed)]));

        expect(check.isListed(name)).toBe(true);
        expect(check.unmatched()).toEqual([]);
      },
    );

    it.each([
      { case: "a neighbour of the listed name", name: NEIGHBOUR },
      { case: "the business of the listed name", name: "Example Rice Mill" },
      {
        case: "the business of the listed name with bracketed text",
        name: "Example Rice Mill (FORMERLY: OLD MILL)",
      },
    ])("is false for $case, and keeps the number unmatched", ({ name }) => {
      const listed = idOf("Example Rice Mill (Juan Dela Cruz)");
      const check = createPersonCheck(new Set([listed]));

      expect(check.isListed(name)).toBe(false);
      expect(check.unmatched()).toEqual([listed]);
    });

    it.each(["(OLD MILL)", "Old Mill)"])(
      "is false for %j, a name that is only brackets or has only a closing bracket",
      (name) => {
        const check = createPersonCheck(new Set([idOf(JOINED)]));

        expect(check.isListed(name)).toBe(false);
      },
    );
  });

  describe("unmatched", () => {
    const listed = idOf(JOINED);

    it("is empty when no number is listed", () => {
      expect(createPersonCheck(new Set()).unmatched()).toEqual([]);
    });

    it("lists every number in the order of the set before any name is checked", () => {
      const check = createPersonCheck(new Set([FIRST_ID, listed, SECOND_ID]));

      expect(check.unmatched()).toEqual([FIRST_ID, listed, SECOND_ID]);
    });

    it("drops a number that a name matched, and keeps the order of the rest", () => {
      const check = createPersonCheck(new Set([FIRST_ID, listed, SECOND_ID]));

      check.namesPerson(JOINED);

      expect(check.unmatched()).toEqual([FIRST_ID, SECOND_ID]);
    });

    it("keeps every number after a name that matches none", () => {
      const check = createPersonCheck(new Set([listed]));

      check.namesPerson(NEIGHBOUR);
      check.namesPerson("Juan Dela Cruz");

      expect(check.unmatched()).toEqual([listed]);
    });

    it("counts a number as matched when its name also reads like a person's", () => {
      const check = createPersonCheck(new Set([idOf("Juan Dela Cruz")]));

      check.namesPerson("Juan Dela Cruz");

      expect(check.unmatched()).toEqual([]);
    });

    it("gives the same answers when a name is checked again", () => {
      const check = createPersonCheck(new Set([listed, FIRST_ID]));

      const first = [check.namesPerson(JOINED), check.unmatched()];
      const second = [check.namesPerson(JOINED), check.unmatched()];

      expect(first).toEqual([true, [FIRST_ID]]);
      expect(second).toEqual([true, [FIRST_ID]]);
    });
  });
});

describe("loadWithheldCsv", () => {
  let folder = "";

  beforeEach(() => {
    folder = mkdtempSync(join(tmpdir(), "withheld-names-"));
  });

  afterEach(() => {
    rmSync(folder, { recursive: true, force: true });
  });

  /** Writes the text to a file in the temporary folder and gives its path. */
  function fileWith(text: string): string {
    const path = join(folder, "withheld-contractors.csv");
    writeFileSync(path, text, "utf8");
    return path;
  }

  it("returns the text of the file unchanged, read as UTF-8", () => {
    const text = `${HEADER}\r\n  ${FIRST_ID} ,claude,José Peña\r\n${SECOND_ID}\r\n\r\n`;

    expect(loadWithheldCsv(fileWith(text))).toBe(text);
  });

  it.each([
    { case: "no line end", text: HEADER },
    { case: "a line end", text: `${HEADER}\n` },
    { case: "a Windows line end", text: `${HEADER}\r\n` },
    { case: "spaces around the header", text: `  ${HEADER}  \n` },
  ])("accepts a file with only the header and $case", ({ text }) => {
    expect(loadWithheldCsv(fileWith(text))).toBe(text);
  });

  it("says that the list is missing and how to build without it", () => {
    // A checkout has neither the file nor its folder.
    const path = join(folder, "private", "withheld-contractors.csv");

    expect(() => loadWithheldCsv(path)).toThrow(
      new Error(
        `The private list of withheld contractors is missing: ${path}. Restore your copy. To build without the list, create the file with only the line "contractor_id,decided_by,note".`,
      ),
    );
  });

  it.each([
    { case: "is empty", text: "" },
    {
      case: "starts with a record number",
      text: `${FIRST_ID}\n${SECOND_ID}\n`,
    },
    { case: "has another header", text: `id,decided_by,note\n${FIRST_ID}\n` },
    { case: "has a header that is cut off", text: "contractor_id,decided_by" },
    { case: "has the header on the second line", text: `\n${HEADER}\n` },
  ])("throws for a file that $case", ({ text }) => {
    const path = fileWith(text);

    expect(() => loadWithheldCsv(path)).toThrow(
      new Error(
        `The private list of withheld contractors has no header line "contractor_id,decided_by,note": ${path}`,
      ),
    );
  });

  it("throws the read error as it is when the path is a folder", () => {
    expect(() => loadWithheldCsv(folder)).toThrow(/^EISDIR/);
    expect(() => loadWithheldCsv(folder)).not.toThrow(/is missing/);
  });
});
