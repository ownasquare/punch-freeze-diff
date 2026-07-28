import "./styles.css";
import { comparePunchCsv, type DiffEntry, type DiffResult } from "./diff";
import { serializeDiffCsv } from "./export";

type FileRole = "earlier" | "current";

type ValidationFailure = Error & {
  source?: "baseline" | "current";
  role?: "baseline" | "current";
  code?: string;
  issue?: string;
};

const requiredElement = <T extends Element>(selector: string, root: ParentNode = document): T => {
  const element = root.querySelector<T>(selector);
  if (!element) {
    throw new Error(`Missing interface element: ${selector}`);
  }
  return element;
};

const fileInputs = {
  earlier: requiredElement<HTMLInputElement>("[data-file-input='earlier']"),
  current: requiredElement<HTMLInputElement>("[data-file-input='current']"),
};

const dropZones = {
  earlier: requiredElement<HTMLElement>("[data-drop-zone='earlier']"),
  current: requiredElement<HTMLElement>("[data-drop-zone='current']"),
};

const fileCards = {
  earlier: requiredElement<HTMLElement>("[data-file-card='earlier']"),
  current: requiredElement<HTMLElement>("[data-file-card='current']"),
};

const fileTitles = {
  earlier: requiredElement<HTMLElement>("[data-file-title='earlier']"),
  current: requiredElement<HTMLElement>("[data-file-title='current']"),
};

const fileDetails = {
  earlier: requiredElement<HTMLElement>("[data-file-detail='earlier']"),
  current: requiredElement<HTMLElement>("[data-file-detail='current']"),
};

const notice = requiredElement<HTMLElement>("[data-notice]");
const swapButton = requiredElement<HTMLButtonElement>("[data-swap-files]");
const results = requiredElement<HTMLElement>("[data-results]");
const comparisonLabel = requiredElement<HTMLElement>("[data-comparison-label]");
const summary = requiredElement<HTMLUListElement>("[data-summary]");
const warnings = requiredElement<HTMLElement>("[data-warnings]");
const warningList = requiredElement<HTMLUListElement>("[data-warning-list]");
const emptyState = requiredElement<HTMLElement>("[data-empty-state]");
const changeTableWrap = requiredElement<HTMLElement>("[data-change-table-wrap]");
const changeRows = requiredElement<HTMLTableSectionElement>("[data-change-rows]");
const downloadActions = requiredElement<HTMLElement>("[data-download-actions]");

const files: Record<FileRole, File | null> = {
  earlier: null,
  current: null,
};

let latestResult: DiffResult | null = null;
let analysisSequence = 0;

const roleLabel = (role: FileRole): string => (role === "earlier" ? "earlier" : "current");

const isCsv = (file: File): boolean =>
  file.name.toLocaleLowerCase().endsWith(".csv") ||
  file.type === "text/csv" ||
  file.type === "application/csv";

const setNotice = (message: string, tone: "error" | "working" = "error"): void => {
  notice.textContent = message;
  notice.dataset.tone = tone;
  notice.hidden = false;
};

const clearNotice = (): void => {
  notice.textContent = "";
  notice.removeAttribute("data-tone");
  notice.hidden = true;
};

const resetResults = (): void => {
  latestResult = null;
  results.hidden = true;
  results.removeAttribute("aria-busy");
  summary.replaceChildren();
  warningList.replaceChildren();
  changeRows.replaceChildren();
  downloadActions.hidden = true;
};

const syncFileSurface = (role: FileRole): void => {
  const file = files[role];
  fileCards[role].classList.toggle("has-file", Boolean(file));
  fileCards[role].classList.remove("has-error");

  if (file) {
    fileTitles[role].textContent = file.name;
    fileDetails[role].textContent =
      `${role === "earlier" ? "Earlier" : "Current"} CSV ready · choose to replace`;
  } else {
    fileTitles[role].textContent = role === "earlier" ? "Choose earlier CSV" : "Choose current CSV";
    fileDetails[role].textContent = "or drop it here";
  }

  swapButton.hidden = !(files.earlier && files.current);
};

const clearRole = (role: FileRole): void => {
  files[role] = null;
  fileInputs[role].value = "";
  syncFileSurface(role);
};

const showFileFailure = (role: FileRole, message: string): void => {
  analysisSequence += 1;
  clearRole(role);
  fileCards[role].classList.add("has-error");
  resetResults();
  setNotice(message);
};

const acceptFile = (role: FileRole, file: File | undefined): void => {
  if (!file) {
    return;
  }

  if (!isCsv(file)) {
    showFileFailure(role, `Choose a CSV file for the ${roleLabel(role)} list.`);
    return;
  }

  files[role] = file;
  syncFileSurface(role);
  clearNotice();
  resetResults();
  void analyzeWhenReady();
};

const createSummaryCard = (label: string, value: number): HTMLLIElement => {
  const item = document.createElement("li");
  item.className = "summary-card";

  const count = document.createElement("span");
  count.className = "summary-value";
  count.textContent = String(value);

  const name = document.createElement("span");
  name.className = "summary-label";
  name.textContent = label;

  item.append(count, name);
  return item;
};

const friendlyKind = (kind: DiffEntry["kind"]): string =>
  ({
    added: "Added",
    removed: "Removed",
    reopened: "Reopened",
    closed: "Closed",
    changed: "Changed",
  })[kind];

const describeEntryChange = (entry: DiffEntry): string[] => {
  if (entry.changes.length > 0) {
    return entry.changes.map((change) => change.label);
  }

  if (entry.kind === "added") {
    return ["New item"];
  }
  if (entry.kind === "removed") {
    return ["No longer listed"];
  }
  if (entry.kind === "reopened") {
    return ["Status reopened"];
  }
  if (entry.kind === "closed") {
    return ["Status closed"];
  }
  return ["Recorded values changed"];
};

const createChangeRow = (entry: DiffEntry): HTMLTableRowElement => {
  const row = document.createElement("tr");

  const kindCell = document.createElement("td");
  kindCell.dataset.label = "Change";
  const kind = document.createElement("span");
  kind.className = "change-badge";
  kind.dataset.kind = entry.kind;
  kind.textContent = friendlyKind(entry.kind);
  kindCell.append(kind);

  const itemCell = document.createElement("td");
  itemCell.dataset.label = "Item";
  const id = document.createElement("span");
  id.className = "item-id";
  id.textContent = entry.id;
  itemCell.append(id);
  if (entry.description) {
    const description = document.createElement("span");
    description.className = "item-description";
    description.textContent = entry.description;
    itemCell.append(description);
  }
  if (entry.location) {
    const location = document.createElement("span");
    location.className = "item-description";
    location.textContent = entry.location;
    itemCell.append(location);
  }

  const movedCell = document.createElement("td");
  movedCell.dataset.label = "What moved";
  const moved = document.createElement("ul");
  moved.className = "field-list";
  for (const field of describeEntryChange(entry)) {
    const item = document.createElement("li");
    item.textContent = field;
    moved.append(item);
  }
  movedCell.append(moved);

  const createStateCell = (side: "earlier" | "current"): HTMLTableCellElement => {
    const cell = document.createElement("td");
    cell.className = "state-value";
    const isEarlier = side === "earlier";
    cell.dataset.label = isEarlier ? "Earlier" : "Current";
    const rowNumber = isEarlier ? entry.baselineRow : entry.currentRow;
    const isAbsent =
      (isEarlier && entry.kind === "added") || (!isEarlier && entry.kind === "removed");

    if (isAbsent) {
      const absence = document.createElement("span");
      absence.className = "absence-value";
      absence.textContent = isEarlier ? "Not in earlier file" : "Not in current file";
      cell.append(absence);
      return cell;
    }

    if (rowNumber !== undefined) {
      const provenance = document.createElement("span");
      provenance.className = "source-row";
      provenance.textContent = `${isEarlier ? "Earlier" : "Current"} row ${rowNumber}`;
      cell.append(provenance);
    }

    if (entry.changes.length > 0) {
      const values = document.createElement("dl");
      values.className = "value-list";
      for (const change of entry.changes) {
        const label = document.createElement("dt");
        label.textContent = change.label;
        const value = document.createElement("dd");
        value.textContent = (isEarlier ? change.before : change.after) || "—";
        values.append(label, value);
      }
      cell.append(values);
    } else {
      const status = document.createElement("span");
      status.className = "single-value";
      status.textContent = `Status: ${isEarlier ? entry.statusBefore || "—" : entry.statusAfter || "—"}`;
      cell.append(status);
    }

    return cell;
  };

  const earlierCell = createStateCell("earlier");
  const currentCell = createStateCell("current");

  row.append(kindCell, itemCell, movedCell, earlierCell, currentCell);
  return row;
};

const warningText = (warning: DiffResult["warnings"][number]): string => {
  if (typeof warning === "string") {
    return warning;
  }

  const record = warning as unknown as Record<string, unknown>;
  const directMessage = record.message;
  if (typeof directMessage === "string" && directMessage.trim()) {
    return directMessage;
  }

  const source = record.source === "baseline" ? "Earlier" : "Current";
  const row = typeof record.row === "number" ? ` row ${record.row}` : "";
  return `${source}${row} needs review.`;
};

const renderResult = (result: DiffResult): void => {
  latestResult = result;
  summary.replaceChildren(
    createSummaryCard("Total changes", result.summary.total),
    createSummaryCard("Added", result.summary.added),
    createSummaryCard("Removed", result.summary.removed),
    createSummaryCard("Reopened", result.summary.reopened),
    createSummaryCard("Closed", result.summary.closed),
    createSummaryCard("Changed", result.summary.changed),
  );

  warningList.replaceChildren();
  for (const warning of result.warnings) {
    const item = document.createElement("li");
    item.textContent = warningText(warning);
    warningList.append(item);
  }
  warnings.hidden = result.warnings.length === 0;

  changeRows.replaceChildren(...result.entries.map((entry) => createChangeRow(entry)));
  const hasChanges = result.entries.length > 0;
  emptyState.hidden = hasChanges;
  changeTableWrap.hidden = !hasChanges;
  downloadActions.hidden = false;

  comparisonLabel.textContent = `${files.earlier?.name ?? "Earlier CSV"} → ${files.current?.name ?? "Current CSV"}`;
  results.hidden = false;
  results.removeAttribute("aria-busy");
};

const sourceToRole = (source: unknown): FileRole | null => {
  if (source === "baseline" || source === "earlier") {
    return "earlier";
  }
  if (source === "current") {
    return "current";
  }
  return null;
};

const validationMessage = (error: ValidationFailure, role: FileRole, fileName: string): string => {
  const code = error.issue?.toLocaleLowerCase() ?? error.code?.toLocaleLowerCase() ?? "";
  const detail = error.message.toLocaleLowerCase();

  if (code === "duplicate-header") {
    return `Choose a corrected ${roleLabel(role)} CSV because ${fileName} repeats a comparison column.`;
  }

  if (code.includes("duplicate") || detail.includes("duplicate")) {
    return `Choose a corrected ${roleLabel(role)} CSV because ${fileName} repeats an item ID.`;
  }

  if (
    code.includes("header") ||
    code === "missing-id-column" ||
    code === "ambiguous-id-column" ||
    detail.includes("id column") ||
    detail.includes("required column")
  ) {
    return `Choose a corrected ${roleLabel(role)} CSV because ${fileName} needs one clear item ID column.`;
  }

  if (
    code === "missing_id" ||
    code === "missing-id" ||
    code.includes("blank") ||
    detail.includes("blank") ||
    detail.includes("missing item id")
  ) {
    return `Choose a corrected ${roleLabel(role)} CSV because ${fileName} has a row without an item ID.`;
  }

  return `Choose a different ${roleLabel(role)} CSV because ${fileName} could not be read as a punch list.`;
};

const readFileText = async (role: FileRole, file: File): Promise<string> => {
  try {
    return await file.text();
  } catch (caught) {
    const failure =
      caught instanceof Error
        ? (caught as ValidationFailure)
        : (new Error("The file could not be read.") as ValidationFailure);
    failure.source = role === "earlier" ? "baseline" : "current";
    throw failure;
  }
};

const analyzeWhenReady = async (): Promise<void> => {
  const earlier = files.earlier;
  const current = files.current;
  if (!earlier || !current) {
    return;
  }

  const sequence = ++analysisSequence;
  results.setAttribute("aria-busy", "true");
  setNotice("Comparing the two punch lists…", "working");

  try {
    const [earlierText, currentText] = await Promise.all([
      readFileText("earlier", earlier),
      readFileText("current", current),
    ]);
    if (sequence !== analysisSequence) {
      return;
    }

    const result = comparePunchCsv(earlierText, currentText);
    renderResult(result);
    clearNotice();
  } catch (caught) {
    if (sequence !== analysisSequence) {
      return;
    }

    const error =
      caught instanceof Error
        ? (caught as ValidationFailure)
        : (new Error("The file could not be read.") as ValidationFailure);
    const invalidRole =
      sourceToRole(error.source ?? error.role) ??
      (files.earlier === earlier && files.current === current ? "current" : "earlier");
    const invalidFile = invalidRole === "earlier" ? earlier : current;
    showFileFailure(invalidRole, validationMessage(error, invalidRole, invalidFile.name));
  }
};

const setInputFiles = (role: FileRole, file: File | null): void => {
  if (!file || typeof DataTransfer === "undefined") {
    fileInputs[role].value = "";
    return;
  }

  const transfer = new DataTransfer();
  transfer.items.add(file);
  fileInputs[role].files = transfer.files;
};

for (const role of ["earlier", "current"] as const) {
  fileInputs[role].addEventListener("change", () => {
    acceptFile(role, fileInputs[role].files?.[0]);
  });

  for (const eventName of ["dragenter", "dragover"] as const) {
    dropZones[role].addEventListener(eventName, (event) => {
      event.preventDefault();
      dropZones[role].classList.add("is-dragging");
    });
  }

  for (const eventName of ["dragleave", "drop"] as const) {
    dropZones[role].addEventListener(eventName, (event) => {
      event.preventDefault();
      dropZones[role].classList.remove("is-dragging");
    });
  }

  dropZones[role].addEventListener("drop", (event) => {
    acceptFile(role, event.dataTransfer?.files[0]);
  });
}

swapButton.addEventListener("click", () => {
  if (!files.earlier || !files.current) {
    return;
  }

  analysisSequence += 1;
  const previousEarlier = files.earlier;
  files.earlier = files.current;
  files.current = previousEarlier;
  setInputFiles("earlier", files.earlier);
  setInputFiles("current", files.current);
  syncFileSurface("earlier");
  syncFileSurface("current");
  resetResults();
  clearNotice();
  void analyzeWhenReady();
});

const escapeMarkdown = (value: string): string =>
  value.replaceAll("\\", "\\\\").replaceAll("|", "\\|").replaceAll("\n", " ");

const serializeMarkdown = (
  result: DiffResult,
  earlierName: string,
  currentName: string,
): string => {
  const lines = [
    "# Punch Freeze Diff",
    "",
    `- Earlier: ${escapeMarkdown(earlierName)}`,
    `- Current: ${escapeMarkdown(currentName)}`,
    `- Total changes: ${result.summary.total}`,
    `- Added: ${result.summary.added}`,
    `- Removed: ${result.summary.removed}`,
    `- Reopened: ${result.summary.reopened}`,
    `- Closed: ${result.summary.closed}`,
    `- Changed: ${result.summary.changed}`,
    "",
  ];

  if (result.entries.length === 0) {
    lines.push("No punch changes found.");
  } else {
    lines.push(
      "| Change | Item | Description | Location | Source rows | What moved | Earlier values | Current values |",
      "| --- | --- | --- | --- | --- | --- | --- | --- |",
    );
    for (const entry of result.entries) {
      const sourceRows = [
        entry.baselineRow === undefined
          ? "Not in earlier file"
          : `Earlier row ${entry.baselineRow}`,
        entry.currentRow === undefined ? "Not in current file" : `Current row ${entry.currentRow}`,
      ].join("; ");
      const earlierValues =
        entry.kind === "added"
          ? "Not in earlier file"
          : entry.changes.length > 0
            ? entry.changes.map((change) => `${change.label}: ${change.before || "—"}`).join("; ")
            : `Status: ${entry.statusBefore || "—"}`;
      const currentValues =
        entry.kind === "removed"
          ? "Not in current file"
          : entry.changes.length > 0
            ? entry.changes.map((change) => `${change.label}: ${change.after || "—"}`).join("; ")
            : `Status: ${entry.statusAfter || "—"}`;
      lines.push(
        [
          friendlyKind(entry.kind),
          entry.id,
          entry.description || "—",
          entry.location || "—",
          sourceRows,
          describeEntryChange(entry).join(", "),
          earlierValues,
          currentValues,
        ]
          .map((value) => escapeMarkdown(value))
          .join(" | ")
          .replace(/^/, "| ")
          .replace(/$/, " |"),
      );
    }
  }

  lines.push(
    "",
    "_This compares recorded CSV values. It does not decide whether a change is valid, owed, complete, or contractually in scope._",
    "",
  );
  return lines.join("\n");
};

const downloadText = (text: string, fileName: string, type: string): void => {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
};

for (const button of document.querySelectorAll<HTMLButtonElement>("[data-download]")) {
  button.addEventListener("click", () => {
    if (!latestResult || !files.earlier || !files.current) {
      return;
    }

    if (button.dataset.download === "csv") {
      downloadText(
        serializeDiffCsv(latestResult),
        "punch-freeze-diff.csv",
        "text/csv;charset=utf-8",
      );
      return;
    }

    downloadText(
      serializeMarkdown(latestResult, files.earlier.name, files.current.name),
      "punch-freeze-diff.md",
      "text/markdown;charset=utf-8",
    );
  });
}
