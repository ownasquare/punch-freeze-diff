import type { DiffEntry, DiffResult, FieldChange } from "./diff";

const FORMULA_PREFIX = /^(?:[\t\r\n]|[\t\r\n ]*[=+\-@])/u;

export function protectSpreadsheetCell(value: string): string {
  return FORMULA_PREFIX.test(value) ? `'${value}` : value;
}

function csvCell(value: string | number | undefined): string {
  const protectedValue = protectSpreadsheetCell(String(value ?? ""));
  return `"${protectedValue.replaceAll('"', '""')}"`;
}

function changeValues(changes: FieldChange[], side: "before" | "after"): string {
  return changes.map((change) => `${change.label}: ${change[side] || "—"}`).join(" | ");
}

function entryRow(entry: DiffEntry): Array<string | number | undefined> {
  return [
    entry.kind,
    entry.id,
    entry.baselineRow,
    entry.currentRow,
    entry.description,
    entry.location,
    entry.assignee,
    entry.statusBefore,
    entry.statusAfter,
    entry.changes.map((change) => change.label).join("; "),
    changeValues(entry.changes, "before"),
    changeValues(entry.changes, "after"),
  ];
}

const HEADERS = [
  "Change",
  "Item ID",
  "Baseline row",
  "Current row",
  "Description",
  "Location",
  "Assignee",
  "Baseline status",
  "Current status",
  "Changed fields",
  "Baseline values",
  "Current values",
];

export function serializeDiffCsv(result: DiffResult): string {
  return [HEADERS, ...result.entries.map(entryRow)]
    .map((row) => row.map(csvCell).join(","))
    .join("\r\n");
}
