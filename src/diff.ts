import { CsvParseError, parseCsv, type CsvParseIssue } from "./csv";
import {
  normalizePunchList,
  type NormalizedPunchItem,
  type NormalizedPunchList,
  type PunchListSource,
  PunchListValidationError,
  type PunchListValidationIssue,
} from "./normalize";

export type DiffKind = "added" | "removed" | "reopened" | "closed" | "changed";
export type PunchListInputIssue = CsvParseIssue | PunchListValidationIssue;

export class PunchListInputError extends Error {
  readonly source: PunchListSource;
  readonly issue: PunchListInputIssue;
  readonly rows: number[];
  readonly itemId?: string;

  constructor(
    source: PunchListSource,
    issue: PunchListInputIssue,
    message: string,
    rows: number[] = [],
    itemId?: string,
  ) {
    super(message);
    this.name = "PunchListInputError";
    this.source = source;
    this.issue = issue;
    this.rows = rows;
    this.itemId = itemId;
  }
}

export interface FieldChange {
  field: string;
  label: string;
  before: string;
  after: string;
}

export interface DiffEntry {
  kind: DiffKind;
  id: string;
  baselineRow?: number;
  currentRow?: number;
  description: string;
  location: string;
  assignee: string;
  statusBefore: string;
  statusAfter: string;
  changes: FieldChange[];
}

export interface ListWarning {
  kind: "unknown-columns";
  source: PunchListSource;
  message: string;
}

export interface DiffSummary {
  added: number;
  removed: number;
  reopened: number;
  closed: number;
  changed: number;
  total: number;
}

export interface DiffListMetadata {
  rowCount: number;
  usableCount: number;
}

export interface DiffResult {
  summary: DiffSummary;
  entries: DiffEntry[];
  warnings: ListWarning[];
  baseline: DiffListMetadata;
  current: DiffListMetadata;
}

function fieldValue(item: NormalizedPunchItem | undefined, key: string): string {
  return item?.fields[key]?.value ?? "";
}

function comparableFieldChanges(
  baseline: NormalizedPunchItem,
  current: NormalizedPunchItem,
): FieldChange[] {
  const fieldKeys = new Set([...Object.keys(baseline.fields), ...Object.keys(current.fields)]);
  fieldKeys.delete("id");

  return [...fieldKeys]
    .sort((left, right) => left.localeCompare(right, "en-US", { numeric: true }))
    .flatMap((key) => {
      const before = baseline.fields[key];
      const after = current.fields[key];
      if ((before?.comparisonValue ?? "") === (after?.comparisonValue ?? "")) {
        return [];
      }
      return [
        {
          field: key,
          label: after?.label ?? before?.label ?? key,
          before: before?.value ?? "",
          after: after?.value ?? "",
        },
      ];
    });
}

function makeEntry(
  kind: DiffKind,
  baseline: NormalizedPunchItem | undefined,
  current: NormalizedPunchItem | undefined,
  changes: FieldChange[] = [],
): DiffEntry {
  const preferred = current ?? baseline;
  if (!preferred) {
    throw new Error("A diff entry needs at least one source item.");
  }

  return {
    kind,
    id: preferred.id,
    baselineRow: baseline?.sourceRow,
    currentRow: current?.sourceRow,
    description: fieldValue(current, "description") || fieldValue(baseline, "description"),
    location: fieldValue(current, "location") || fieldValue(baseline, "location"),
    assignee: fieldValue(current, "assignee") || fieldValue(baseline, "assignee"),
    statusBefore: fieldValue(baseline, "status"),
    statusAfter: fieldValue(current, "status"),
    changes,
  };
}

function kindForChangedPair(
  baseline: NormalizedPunchItem,
  current: NormalizedPunchItem,
): DiffKind | undefined {
  if (baseline.statusCategory === "closed" && current.statusCategory === "open") {
    return "reopened";
  }
  if (baseline.statusCategory === "open" && current.statusCategory === "closed") {
    return "closed";
  }
  return undefined;
}

const KIND_ORDER: Record<DiffKind, number> = {
  reopened: 0,
  added: 1,
  changed: 2,
  closed: 3,
  removed: 4,
};

export function diffPunchLists(
  baseline: NormalizedPunchList,
  current: NormalizedPunchList,
): DiffResult {
  const ids = new Set([...baseline.items.keys(), ...current.items.keys()]);
  const entries: DiffEntry[] = [];

  for (const id of ids) {
    const before = baseline.items.get(id);
    const after = current.items.get(id);
    if (!before && after) {
      entries.push(makeEntry("added", undefined, after));
      continue;
    }
    if (before && !after) {
      entries.push(makeEntry("removed", before, undefined));
      continue;
    }
    if (!before || !after) {
      continue;
    }

    const changes = comparableFieldChanges(before, after);
    if (changes.length === 0) {
      continue;
    }
    const lifecycleKind = kindForChangedPair(before, after);
    entries.push(makeEntry(lifecycleKind ?? "changed", before, after, changes));
  }

  entries.sort((left, right) => {
    const kindDifference = KIND_ORDER[left.kind] - KIND_ORDER[right.kind];
    return kindDifference || left.id.localeCompare(right.id, "en-US", { numeric: true });
  });

  const summary: DiffSummary = {
    added: 0,
    removed: 0,
    reopened: 0,
    closed: 0,
    changed: 0,
    total: entries.length,
  };
  for (const entry of entries) {
    summary[entry.kind] += 1;
  }

  return {
    summary,
    entries,
    warnings: [],
    baseline: {
      rowCount: baseline.rowCount,
      usableCount: baseline.items.size,
    },
    current: {
      rowCount: current.rowCount,
      usableCount: current.items.size,
    },
  };
}

function normalizeInput(csv: string, source: PunchListSource): NormalizedPunchList {
  try {
    return normalizePunchList(parseCsv(csv), source);
  } catch (error) {
    if (error instanceof PunchListValidationError) {
      throw new PunchListInputError(
        error.source,
        error.issue,
        error.message,
        error.rows,
        error.itemId,
      );
    }
    if (error instanceof CsvParseError) {
      throw new PunchListInputError(
        source,
        error.issue,
        error.message,
        error.row === undefined ? [] : [error.row],
      );
    }
    throw error;
  }
}

export function comparePunchCsv(baselineCsv: string, currentCsv: string): DiffResult {
  const baseline = normalizeInput(baselineCsv, "baseline");
  const current = normalizeInput(currentCsv, "current");
  return diffPunchLists(baseline, current);
}
