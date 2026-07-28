export const DEFAULT_CSV_LIMITS = {
  maxBytes: 5 * 1024 * 1024,
  maxRows: 10_000,
  maxColumns: 128,
  maxCellLength: 32_768,
} as const;

export interface CsvLimits {
  maxBytes: number;
  maxRows: number;
  maxColumns: number;
  maxCellLength: number;
}

export type CsvParseIssue =
  | "file-too-large"
  | "too-many-rows"
  | "too-many-columns"
  | "cell-too-large"
  | "malformed-csv";

export class CsvParseError extends Error {
  readonly issue: CsvParseIssue;
  readonly row?: number;

  constructor(issue: CsvParseIssue, message: string, row?: number) {
    super(message);
    this.name = "CsvParseError";
    this.issue = issue;
    this.row = row;
  }
}

export interface CsvRow {
  sourceRow: number;
  values: string[];
}

export interface ParsedCsv {
  headers: string[];
  rows: CsvRow[];
}

interface MutableRow {
  sourceRow: number;
  values: string[];
}

function mergedLimits(overrides: Partial<CsvLimits>): CsvLimits {
  return {
    maxBytes: overrides.maxBytes ?? DEFAULT_CSV_LIMITS.maxBytes,
    maxRows: overrides.maxRows ?? DEFAULT_CSV_LIMITS.maxRows,
    maxColumns: overrides.maxColumns ?? DEFAULT_CSV_LIMITS.maxColumns,
    maxCellLength: overrides.maxCellLength ?? DEFAULT_CSV_LIMITS.maxCellLength,
  };
}

function malformed(row: number): CsvParseError {
  return new CsvParseError(
    "malformed-csv",
    "This CSV is not formatted correctly. Export it again and retry.",
    row,
  );
}

/**
 * Parses a bounded RFC 4180-style CSV string.
 *
 * Quoted commas, escaped quotes, CRLF/LF/CR records, and newlines inside quoted
 * fields are supported. Blank records are ignored after parsing.
 */
export function parseCsv(input: string, overrides: Partial<CsvLimits> = {}): ParsedCsv {
  const limits = mergedLimits(overrides);
  const csv = input.startsWith("\uFEFF") ? input.slice(1) : input;

  if (csv.length > limits.maxBytes || new TextEncoder().encode(csv).byteLength > limits.maxBytes) {
    throw new CsvParseError(
      "file-too-large",
      `This file is too large. Choose a CSV under ${Math.floor(limits.maxBytes / 1_048_576)} MB.`,
    );
  }

  if (csv.length === 0) {
    throw new CsvParseError(
      "malformed-csv",
      "This CSV is empty. Export the punch list again and retry.",
      1,
    );
  }

  const parsedRows: MutableRow[] = [];
  let row: string[] = [];
  let field = "";
  let fieldStarted = false;
  let inQuotes = false;
  let quoteClosed = false;
  let line = 1;
  let rowStartLine = 1;
  let recordHasContent = false;

  const append = (character: string): void => {
    field += character;
    fieldStarted = true;
    recordHasContent = true;
    if (field.length > limits.maxCellLength) {
      throw new CsvParseError(
        "cell-too-large",
        "One cell is too long. Shorten it and retry.",
        rowStartLine,
      );
    }
  };

  const finishField = (): void => {
    row.push(field);
    if (row.length > limits.maxColumns) {
      throw new CsvParseError(
        "too-many-columns",
        `This CSV has too many columns. Choose one with ${limits.maxColumns} or fewer.`,
        rowStartLine,
      );
    }
    field = "";
    fieldStarted = false;
    quoteClosed = false;
  };

  const finishRecord = (): void => {
    finishField();
    parsedRows.push({ sourceRow: rowStartLine, values: row });
    if (parsedRows.length > limits.maxRows + 1) {
      throw new CsvParseError(
        "too-many-rows",
        `This CSV has too many rows. Choose one with ${limits.maxRows.toLocaleString()} or fewer.`,
        rowStartLine,
      );
    }
    row = [];
    recordHasContent = false;
  };

  for (let index = 0; index < csv.length; index += 1) {
    const character = csv[index];
    if (character === undefined) {
      break;
    }

    if (inQuotes) {
      if (character === '"') {
        if (csv[index + 1] === '"') {
          append('"');
          index += 1;
        } else {
          inQuotes = false;
          quoteClosed = true;
        }
      } else {
        append(character);
        if (character === "\n") {
          line += 1;
        } else if (character === "\r") {
          if (csv[index + 1] === "\n") {
            append("\n");
            index += 1;
          }
          line += 1;
        }
      }
      continue;
    }

    if (quoteClosed && character !== "," && character !== "\n" && character !== "\r") {
      throw malformed(rowStartLine);
    }

    if (character === '"') {
      if (fieldStarted || field.length > 0) {
        throw malformed(rowStartLine);
      }
      inQuotes = true;
      fieldStarted = true;
      recordHasContent = true;
      continue;
    }

    if (character === ",") {
      finishField();
      recordHasContent = true;
      continue;
    }

    if (character === "\n" || character === "\r") {
      finishRecord();
      if (character === "\r" && csv[index + 1] === "\n") {
        index += 1;
      }
      line += 1;
      rowStartLine = line;
      continue;
    }

    append(character);
  }

  if (inQuotes) {
    throw malformed(rowStartLine);
  }

  if (recordHasContent || row.length > 0 || fieldStarted || field.length > 0) {
    finishRecord();
  }

  const nonBlankRows = parsedRows.filter((candidate) =>
    candidate.values.some((value) => value.trim().length > 0),
  );
  const headerRow = nonBlankRows[0];
  if (!headerRow || headerRow.values.every((value) => value.trim().length === 0)) {
    throw new CsvParseError(
      "malformed-csv",
      "This CSV needs a header row. Export the punch list again and retry.",
      1,
    );
  }

  const headers = headerRow.values.map((value) => value.trim());
  const rows = nonBlankRows.slice(1).map((candidate) => {
    if (candidate.values.length > headers.length) {
      throw new CsvParseError(
        "malformed-csv",
        "A row has more values than the header. Export the punch list again and retry.",
        candidate.sourceRow,
      );
    }
    return {
      sourceRow: candidate.sourceRow,
      values: [...candidate.values, ...Array(headers.length - candidate.values.length).fill("")],
    };
  });

  if (rows.length > limits.maxRows) {
    throw new CsvParseError(
      "too-many-rows",
      `This CSV has too many rows. Choose one with ${limits.maxRows.toLocaleString()} or fewer.`,
    );
  }

  return { headers, rows };
}
