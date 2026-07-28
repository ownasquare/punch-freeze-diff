import { describe, expect, it } from "vitest";
import { comparePunchCsv } from "../src/diff";
import { protectSpreadsheetCell, serializeDiffCsv } from "../src/export";

describe("protectSpreadsheetCell", () => {
  it.each([
    "=2+2",
    "+SUM(A1:A2)",
    "-10+20",
    "@cmd",
    '  =HYPERLINK("x")',
    "\tcommand",
    "\rcommand",
    "\n=2+2",
  ])("neutralizes a formula-like value: %s", (value) => {
    expect(protectSpreadsheetCell(value)).toBe(`'${value}`);
  });

  it("leaves ordinary text unchanged", () => {
    expect(protectSpreadsheetCell("P-001")).toBe("P-001");
  });
});

describe("serializeDiffCsv", () => {
  it("quotes every field, escapes quotes, and formula-protects user values", () => {
    const result = comparePunchCsv(
      "ID,Description,Status\nA-1,Old,Open",
      'ID,Description,Status\nA-1,"=HYPERLINK(""https://example.test"")",Open',
    );
    const exported = serializeDiffCsv(result);

    expect(exported).toContain('"\'=HYPERLINK(""https://example.test"")"');
    expect(exported.split("\r\n")).toHaveLength(2);
    expect(exported).toMatch(/^"Change","Item ID","Baseline row"/u);
  });
});
