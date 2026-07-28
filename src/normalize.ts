import type { ParsedCsv } from "./csv";

export type PunchListSource = "baseline" | "current";
export type StatusCategory = "open" | "closed" | "unknown";
export type PunchListValidationIssue =
  | "missing-id-column"
  | "ambiguous-id-column"
  | "duplicate-header"
  | "missing-id"
  | "duplicate-id";

export class PunchListValidationError extends Error {
  readonly source: PunchListSource;
  readonly issue: PunchListValidationIssue;
  readonly rows: number[];
  readonly itemId?: string;

  constructor(
    source: PunchListSource,
    issue: PunchListValidationIssue,
    message: string,
    rows: number[] = [],
    itemId?: string,
  ) {
    super(message);
    this.name = "PunchListValidationError";
    this.source = source;
    this.issue = issue;
    this.rows = rows;
    this.itemId = itemId;
  }
}

export interface NormalizedField {
  key: string;
  label: string;
  value: string;
  comparisonValue: string;
}

export interface NormalizedPunchItem {
  id: string;
  normalizedId: string;
  sourceRow: number;
  fields: Record<string, NormalizedField>;
  statusCategory: StatusCategory;
}

export interface NormalizedPunchList {
  source: PunchListSource;
  rowCount: number;
  items: Map<string, NormalizedPunchItem>;
}

type KnownField =
  | "id"
  | "description"
  | "location"
  | "assignee"
  | "status"
  | "dueDate"
  | "category";

const FIELD_LABELS: Record<KnownField, string> = {
  id: "Item ID",
  description: "Description",
  location: "Location",
  assignee: "Assignee",
  status: "Status",
  dueDate: "Due date",
  category: "Category",
};

const HEADER_ALIASES: Record<KnownField, readonly string[]> = {
  id: [
    "id",
    "item id",
    "item number",
    "item no",
    "item #",
    "number",
    "#",
    "punch id",
    "punch item id",
    "punch item number",
    "punch item no",
    "punch number",
    "punch no",
    "issue id",
    "task id",
    "task #",
    "task number",
    "reference id",
    "record id",
  ],
  description: [
    "description",
    "item description",
    "issue",
    "issue description",
    "punch item",
    "title",
    "subject",
  ],
  location: ["location", "location detail", "room", "area", "unit", "space"],
  assignee: [
    "assignee",
    "assigned to",
    "responsible contractor",
    "responsible party",
    "contractor",
    "company",
    "ball in court",
  ],
  status: ["status", "item status", "punch status", "state"],
  dueDate: ["due date", "due", "target date", "completion date", "deadline"],
  category: ["category", "trade", "type", "discipline"],
};

const OPEN_STATUSES = new Set([
  "active",
  "in progress",
  "new",
  "not started",
  "open",
  "outstanding",
  "pending",
  "ready for review",
  "re opened",
  "reopened",
]);

const CLOSED_STATUSES = new Set([
  "accepted",
  "closed",
  "complete",
  "completed",
  "done",
  "resolved",
  "verified",
]);

function compactWhitespace(value: string): string {
  return value.normalize("NFKC").replace(/\s+/gu, " ").trim();
}

function headerToken(value: string): string {
  return compactWhitespace(value)
    .toLocaleLowerCase("en-US")
    .replace(/[_-]+/gu, " ")
    .replace(/[.:]+$/gu, "")
    .replace(/\s+/gu, " ")
    .trim();
}

function customFieldKey(header: string, index: number): string {
  const base = headerToken(header)
    .replace(/[^a-z0-9]+/gu, " ")
    .trim()
    .replace(/\s+([a-z0-9])/gu, (_, character: string) => character.toUpperCase());
  return `custom:${base || `column${index + 1}`}`;
}

function knownFieldForHeader(header: string): KnownField | undefined {
  const token = headerToken(header);
  return (Object.keys(HEADER_ALIASES) as KnownField[]).find((field) =>
    HEADER_ALIASES[field].includes(token),
  );
}

function fieldDefinitions(
  headers: string[],
  source: PunchListSource,
): Array<{
  key: string;
  label: string;
  index: number;
}> {
  const known = headers.map((header) => knownFieldForHeader(header));
  const idIndexes = known.flatMap((field, index) => (field === "id" ? [index] : []));

  if (idIndexes.length === 0) {
    throw new PunchListValidationError(
      source,
      "missing-id-column",
      `The ${source} CSV needs an Item ID column. Rename the stable identifier to ID or Item ID and retry.`,
      [1],
    );
  }

  if (idIndexes.length > 1) {
    throw new PunchListValidationError(
      source,
      "ambiguous-id-column",
      `The ${source} CSV has more than one possible Item ID column. Keep one stable ID column and retry.`,
      [1],
    );
  }

  const definitions = headers.map((header, index) => {
    const knownField = known[index];
    const key = knownField ?? customFieldKey(header, index);
    const label =
      knownField === undefined
        ? compactWhitespace(header) || `Column ${index + 1}`
        : FIELD_LABELS[knownField];
    return {
      key,
      label,
      index,
    };
  });

  const keys = new Map<string, number>();
  for (const definition of definitions) {
    const existingIndex = keys.get(definition.key);
    if (existingIndex !== undefined) {
      throw new PunchListValidationError(
        source,
        "duplicate-header",
        `The ${source} CSV repeats the “${definition.label}” column. Keep one column for each field and retry.`,
        [1],
      );
    }
    keys.set(definition.key, definition.index);
  }

  return definitions;
}

export function normalizeStableId(value: string): string {
  return compactWhitespace(value).toLocaleLowerCase("en-US");
}

export function categorizeStatus(value: string): StatusCategory {
  const normalized = compactWhitespace(value).toLocaleLowerCase("en-US").replace(/[_-]+/gu, " ");
  if (OPEN_STATUSES.has(normalized)) {
    return "open";
  }
  if (CLOSED_STATUSES.has(normalized)) {
    return "closed";
  }
  return "unknown";
}

export function normalizePunchList(
  parsed: ParsedCsv,
  source: PunchListSource,
): NormalizedPunchList {
  const definitions = fieldDefinitions(parsed.headers, source);
  const idDefinition = definitions.find((definition) => definition.key === "id");
  if (!idDefinition) {
    throw new PunchListValidationError(
      source,
      "missing-id-column",
      `The ${source} CSV needs an Item ID column. Rename the stable identifier to ID or Item ID and retry.`,
      [1],
    );
  }

  const missingIdRows = parsed.rows
    .filter((row) => compactWhitespace(row.values[idDefinition.index] ?? "").length === 0)
    .map((row) => row.sourceRow);
  if (missingIdRows.length > 0) {
    throw new PunchListValidationError(
      source,
      "missing-id",
      `The ${source} CSV has ${missingIdRows.length} row${missingIdRows.length === 1 ? "" : "s"} without an Item ID. Add a stable ID or replace that file.`,
      missingIdRows,
    );
  }

  const items = new Map<string, NormalizedPunchItem>();
  for (const row of parsed.rows) {
    const fields: Record<string, NormalizedField> = {};
    for (const definition of definitions) {
      const value = (row.values[definition.index] ?? "").normalize("NFC").trim();
      fields[definition.key] = {
        key: definition.key,
        label: definition.label,
        value,
        comparisonValue: compactWhitespace(value).toLocaleLowerCase("en-US"),
      };
    }

    const id = fields.id?.value ?? "";
    const normalizedId = normalizeStableId(id);
    const existing = items.get(normalizedId);
    if (existing) {
      throw new PunchListValidationError(
        source,
        "duplicate-id",
        `The ${source} CSV repeats Item ID “${id}”. Make each Item ID unique or replace that file.`,
        [existing.sourceRow, row.sourceRow],
        id,
      );
    }

    items.set(normalizedId, {
      id,
      normalizedId,
      sourceRow: row.sourceRow,
      fields,
      statusCategory: categorizeStatus(fields.status?.value ?? ""),
    });
  }

  return {
    source,
    rowCount: parsed.rows.length,
    items,
  };
}
