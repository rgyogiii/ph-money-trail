/** One cell of a CSV row. */
export type CsvCell = string | number | null;

/** A character that a quoted cell is needed for. */
const NEEDS_QUOTES = /[",\n\r]/;

/** A first character that makes a spreadsheet read a cell as a formula. */
const FORMULA_START = /^[=+\-@\t]/;

function writeCell(cell: CsvCell): string {
  if (cell == null) return "";
  if (typeof cell === "number") return String(cell);
  let text = cell;
  // The names come from public records. A leading quote stops a spreadsheet from running one as a formula.
  if (FORMULA_START.test(text)) text = `'${text}`;
  if (!NEEDS_QUOTES.test(text)) return text;
  return `"${text.replace(/"/g, '""')}"`;
}

/**
 * Writes rows as CSV text, one line for each row.
 * @example
 * toCsv([["office", "total"], ["Bureau, Region I", 5]]) // → 'office,total\n"Bureau, Region I",5\n'
 */
export function toCsv(rows: ReadonlyArray<ReadonlyArray<CsvCell>>): string {
  let text = "";
  for (let i = 0, len = rows.length; i < len; i++) {
    const row = rows[i];
    if (row == null) continue;
    const cells: Array<string> = [];
    for (let j = 0, count = row.length; j < count; j++) {
      cells.push(writeCell(row[j] ?? null));
    }
    text += `${cells.join(",")}\n`;
  }
  return text;
}

/** Reads CSV text into rows of texts. A quoted cell can hold commas, line feeds and doubled quotes. */
export function parseCsv(text: string): Array<Array<string>> {
  const rows: Array<Array<string>> = [];
  let row: Array<string> = [];
  let cell = "";
  let quoted = false;
  // Whether the current line has any content. A line end with none adds no row.
  let started = false;
  for (let i = 0, len = text.length; i < len; i++) {
    const character = text.charAt(i);
    if (quoted) {
      if (character !== '"') cell += character;
      else if (text.charAt(i + 1) === '"') {
        cell += '"';
        i += 1;
      } else quoted = false;
      continue;
    }
    if (character === '"') {
      quoted = true;
      started = true;
    } else if (character === ",") {
      row.push(cell);
      cell = "";
      started = true;
    } else if (character === "\n" || character === "\r") {
      if (character === "\r" && text.charAt(i + 1) === "\n") i += 1;
      if (started) {
        row.push(cell);
        rows.push(row);
      }
      row = [];
      cell = "";
      started = false;
    } else {
      cell += character;
      started = true;
    }
  }
  if (started) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}
