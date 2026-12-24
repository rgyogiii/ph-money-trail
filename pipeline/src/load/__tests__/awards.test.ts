import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { type DuckDBConnection, DuckDBInstance } from "@duckdb/node-api";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { type RawAward } from "../../clean/awards";
import { readRawAwards } from "../awards";

/** The columns of one line item, in the order of the table. */
const COLUMNS = {
  _source_file_id: "f1",
  award_reference_no: "A-1",
  procuring_entity_name: "Bureau of Sample Services",
  award_title: "Supply of paper",
  notice_title: "Paper notice",
  awardee_organization_name: "Mabini Hardware Trading",
  contract_amount: 125000.5,
  approved_budget: 130000,
  award_date: "2024-03-15 00:00:00",
  bid_published_date: "2024-02-01 00:00:00",
  closing_date: "2024-02-21 23:59:59",
  procurement_mode: "Public Bidding",
  award_notice_status: "Posted",
};

type Line = { [Column in keyof typeof COLUMNS]: string | number | null };

/** One line item, with the given columns replaced. */
function line(changes: Partial<Line> = {}): Line {
  return { ...COLUMNS, ...changes };
}

function literal(value: string | number | null): string {
  if (value === null) return "NULL";
  if (typeof value === "number") return String(value);
  return `'${value.replace(/'/g, "''")}'`;
}

let dir = "";
let instance: DuckDBInstance;
let connection: DuckDBConnection;

beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), "pmt-"));
  instance = await DuckDBInstance.create(":memory:");
  connection = await instance.connect();
  await connection.run(`
    CREATE TABLE rows (
      _source_file_id VARCHAR, award_reference_no VARCHAR, procuring_entity_name VARCHAR,
      award_title VARCHAR, notice_title VARCHAR, awardee_organization_name VARCHAR,
      contract_amount DECIMAL(38,4), approved_budget DECIMAL(38,4),
      award_date TIMESTAMP, bid_published_date TIMESTAMP, closing_date TIMESTAMP,
      procurement_mode VARCHAR, award_notice_status VARCHAR
    )`);
});

afterEach(() => {
  connection.closeSync();
  instance.closeSync();
  rmSync(dir, { recursive: true, force: true });
});

/** Writes the table to a Parquet file and reads its awards. */
async function readTable(): Promise<Array<RawAward>> {
  const file = join(dir, "awards.parquet");
  await connection.run(`COPY rows TO '${file}' (FORMAT parquet)`);
  const awards: Array<RawAward> = [];
  for await (const award of readRawAwards(connection, file)) awards.push(award);
  return awards;
}

async function readLines(lines: Array<Line>): Promise<Array<RawAward>> {
  for (const item of lines) {
    const values = Object.values(item).map(literal).join(", ");
    await connection.run(`INSERT INTO rows VALUES (${values})`);
  }
  return readTable();
}

describe("readRawAwards", () => {
  it("reads every field of an award", async () => {
    expect(await readLines([line()])).toEqual([
      {
        ref: "A-1",
        officeName: "Bureau of Sample Services",
        title: "Supply of paper",
        contractorName: "Mabini Hardware Trading",
        amount: 125000.5,
        approvedBudget: 130000,
        awardDate: "2024-03-15",
        publishedDate: "2024-02-01",
        closingDate: "2024-02-21",
        mode: "Public Bidding",
        status: "Posted",
        lineItems: 1,
        sourceFiles: 1,
      },
    ]);
  });

  it("keeps a null column as null", async () => {
    const empty = line({
      procuring_entity_name: null,
      award_title: null,
      notice_title: null,
      awardee_organization_name: null,
      contract_amount: null,
      approved_budget: null,
      award_date: null,
      bid_published_date: null,
      closing_date: null,
      procurement_mode: null,
      award_notice_status: null,
    });
    expect(await readLines([empty])).toEqual([
      {
        ref: "A-1",
        officeName: null,
        title: null,
        contractorName: null,
        amount: null,
        approvedBudget: null,
        awardDate: null,
        publishedDate: null,
        closingDate: null,
        mode: null,
        status: null,
        lineItems: 1,
        sourceFiles: 1,
      },
    ]);
  });

  it("uses the notice title when the award title is null", async () => {
    const awards = await readLines([line({ award_title: null })]);
    expect(awards.map((award) => award.title)).toEqual(["Paper notice"]);
  });

  it("gives no award for a row with no award reference", async () => {
    const awards = await readLines([
      line({ award_reference_no: null }),
      line(),
    ]);
    expect(awards.map((award) => award.ref)).toEqual(["A-1"]);
  });

  it("gives one award for line items in two export files", async () => {
    const awards = await readLines(
      ["f1", "f1", "f1", "f2", "f2", "f2"].map((source) =>
        line({ _source_file_id: source }),
      ),
    );
    expect(awards).toHaveLength(1);
    expect(awards[0]).toMatchObject({
      ref: "A-1",
      amount: 125000.5,
      approvedBudget: 130000,
      lineItems: 3,
      sourceFiles: 2,
    });
  });

  it("counts the line items of the export file that has the most", async () => {
    const awards = await readLines(
      ["f1", "f2", "f2", "f2", "f2"].map((source) =>
        line({ _source_file_id: source }),
      ),
    );
    expect(awards).toHaveLength(1);
    expect(awards[0]).toMatchObject({ lineItems: 4, sourceFiles: 2 });
  });

  it("sorts the awards by reference", async () => {
    const awards = await readLines(
      ["C-3", "A-1", "B-2"].map((ref) => line({ award_reference_no: ref })),
    );
    expect(awards.map((award) => award.ref)).toEqual(["A-1", "B-2", "C-3"]);
  });

  it("reads more awards than one DuckDB chunk holds", async () => {
    await connection.run(`
      INSERT INTO rows (_source_file_id, award_reference_no)
      SELECT 'f1', 'R-' || lpad(i::VARCHAR, 5, '0') FROM range(5000) AS t(i)`);
    const awards = await readTable();
    expect(awards).toHaveLength(5000);
    expect(awards[0]?.ref).toBe("R-00000");
    expect(awards[4999]?.ref).toBe("R-04999");
  });

  it("yields nothing for an empty file", async () => {
    expect(await readLines([])).toEqual([]);
  });
});
