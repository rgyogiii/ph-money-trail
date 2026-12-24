import { describe, expect, it } from "vitest";
import { parseCsv, toCsv } from "../csv";

describe("toCsv", () => {
  it("returns an empty text for no rows", () => {
    expect(toCsv([])).toBe("");
  });

  it("joins cells with commas and ends each line with a line feed", () => {
    expect(
      toCsv([
        ["a", "b"],
        ["c", "d"],
      ]),
    ).toBe("a,b\nc,d\n");
  });

  it("writes null as an empty cell and a number as its text", () => {
    expect(toCsv([[null, 1200.5, 0, null]])).toBe(",1200.5,0,\n");
  });

  it.each([
    { kind: "a comma", cell: "x, y", line: '"x, y"\n' },
    { kind: "a double quote", cell: 'say "yes"', line: '"say ""yes"""\n' },
    { kind: "a line feed", cell: "x\ny", line: '"x\ny"\n' },
    { kind: "a carriage return", cell: "x\ry", line: '"x\ry"\n' },
  ])("quotes a text that holds $kind", ({ cell, line }) => {
    expect(toCsv([[cell]])).toBe(line);
  });

  it.each([
    { cell: "=SUM(A1)", line: "'=SUM(A1)\n" },
    { cell: "+63 Builders", line: "'+63 Builders\n" },
    { cell: "-5 Builders", line: "'-5 Builders\n" },
    { cell: "@Luntian", line: "'@Luntian\n" },
    { cell: "\tLuntian", line: "'\tLuntian\n" },
  ])(
    "stops a spreadsheet from running $cell as a formula",
    ({ cell, line }) => {
      expect(toCsv([[cell]])).toBe(line);
    },
  );

  it("puts the apostrophe inside the quotes of a quoted formula text", () => {
    expect(toCsv([["=SUM(A1,B1)"]])).toBe('"\'=SUM(A1,B1)"\n');
  });

  it("does not change a negative number", () => {
    expect(toCsv([[-5]])).toBe("-5\n");
  });

  it("writes a header, a quoted office name, doubled quotes and an empty cell", () => {
    expect(
      toCsv([
        ["office", "total"],
        ["Bureau of Sample Services, Region I", 1200.5],
        ['He said "yes"', null],
      ]),
    ).toBe(
      'office,total\n"Bureau of Sample Services, Region I",1200.5\n"He said ""yes""",\n',
    );
  });
});

describe("parseCsv", () => {
  it("returns no rows for an empty text", () => {
    expect(parseCsv("")).toEqual([]);
  });

  it.each([
    { kind: "no line end", text: "a,b\nc,d" },
    { kind: "a final line feed", text: "a,b\nc,d\n" },
    { kind: "CRLF line ends", text: "a,b\r\nc,d\r\n" },
  ])("reads two rows from a text with $kind", ({ text }) => {
    expect(parseCsv(text)).toEqual([
      ["a", "b"],
      ["c", "d"],
    ]);
  });

  it("reads empty cells as empty texts", () => {
    expect(parseCsv(",b,\n")).toEqual([["", "b", ""]]);
  });

  it("reads a quoted cell with a comma, a line feed and doubled quotes", () => {
    expect(parseCsv('"x, y\nz ""w""",2\n')).toEqual([['x, y\nz "w"', "2"]]);
  });

  it("reads quoted cells across mixed line ends", () => {
    expect(parseCsv('a,b\n"x, y","He said ""yes"""\r\n1,\n')).toEqual([
      ["a", "b"],
      ["x, y", 'He said "yes"'],
      ["1", ""],
    ]);
  });

  it("gives back the texts that toCsv wrote", () => {
    const rows = [
      ["office", "note", "empty"],
      ["Bureau of Sample Services, Region I", 'He said "yes"', ""],
      ["line\nfeed", "carriage\rreturn", "both\r\nends"],
      ["", "Luntian Builders", ""],
    ];
    expect(parseCsv(toCsv(rows))).toEqual(rows);
  });
});
