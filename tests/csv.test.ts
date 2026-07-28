import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CsvParseError, parseCsv } from "../src/csv";

function caughtError(callback: () => unknown): unknown {
  try {
    callback();
  } catch (error) {
    return error;
  }
  throw new Error("Expected callback to throw.");
}

describe("parseCsv", () => {
  it("parses the fixture with source row numbers", () => {
    const input = readFileSync(new URL("./fixtures/baseline.csv", import.meta.url), "utf8");
    const parsed = parseCsv(input);

    expect(parsed.headers).toEqual([
      "Item ID",
      "Description",
      "Location",
      "Assigned To",
      "Status",
      "Notes",
    ]);
    expect(parsed.rows).toHaveLength(6);
    expect(parsed.rows[0]).toEqual({
      sourceRow: 2,
      values: ["P-001", "Patch wall, north side", "Unit 101", "Acme Drywall", "Open", "First walk"],
    });
  });

  it("supports a BOM, escaped quotes, quoted newlines, and CRLF records", () => {
    const parsed = parseCsv('\uFEFFID,Description\r\nA-1,"Door says ""pull""\r\nnear lobby"\r\n');

    expect(parsed.headers).toEqual(["ID", "Description"]);
    expect(parsed.rows).toEqual([
      {
        sourceRow: 2,
        values: ["A-1", 'Door says "pull"\r\nnear lobby'],
      },
    ]);
  });

  it("pads short rows and ignores blank records", () => {
    const parsed = parseCsv("ID,Description,Status\n\nA-1,Patch\n");
    expect(parsed.rows).toEqual([
      {
        sourceRow: 3,
        values: ["A-1", "Patch", ""],
      },
    ]);
  });

  it("rejects malformed quoting with a stable issue", () => {
    const error = caughtError(() => parseCsv('ID,Description\nA-1,"unfinished'));
    expect(error).toBeInstanceOf(CsvParseError);
    expect(error).toMatchObject({
      issue: "malformed-csv",
      row: 2,
    });
  });

  it("enforces byte, row, column, and cell bounds", () => {
    expect(caughtError(() => parseCsv("ID\nA", { maxBytes: 2 }))).toMatchObject({
      issue: "file-too-large",
    });
    expect(caughtError(() => parseCsv("ID\nA\nB", { maxRows: 1 }))).toMatchObject({
      issue: "too-many-rows",
    });
    expect(caughtError(() => parseCsv("ID,Description\nA,Patch", { maxColumns: 1 }))).toMatchObject(
      {
        issue: "too-many-columns",
      },
    );
    expect(caughtError(() => parseCsv("ID\nAB", { maxCellLength: 1 }))).toMatchObject({
      issue: "cell-too-large",
    });
  });
});
