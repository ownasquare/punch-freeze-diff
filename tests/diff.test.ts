import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { comparePunchCsv, type DiffKind, PunchListInputError } from "../src/diff";

function caughtError(callback: () => unknown): unknown {
  try {
    callback();
  } catch (error) {
    return error;
  }
  throw new Error("Expected callback to throw.");
}

function fixture(name: string): string {
  return readFileSync(new URL(`./fixtures/${name}`, import.meta.url), "utf8");
}

describe("comparePunchCsv", () => {
  it("reports only material changes with conservative lifecycle labels", () => {
    const result = comparePunchCsv(fixture("baseline.csv"), fixture("current.csv"));

    expect(result.summary).toEqual({
      added: 1,
      removed: 1,
      reopened: 1,
      closed: 1,
      changed: 2,
      total: 6,
    });
    expect(result.baseline).toEqual({ rowCount: 6, usableCount: 6 });
    expect(result.current).toEqual({ rowCount: 6, usableCount: 6 });

    const byId = new Map(result.entries.map((entry) => [entry.id, entry]));
    expect(byId.get("P-001")).toMatchObject<Partial<{ kind: DiffKind }>>({ kind: "closed" });
    expect(byId.get("P-002")).toMatchObject<Partial<{ kind: DiffKind }>>({ kind: "reopened" });
    expect(byId.get("P-003")).toMatchObject({
      kind: "changed",
      baselineRow: 4,
      currentRow: 4,
      assignee: "Finish Carpentry",
    });
    expect(byId.get("P-004")).toMatchObject({ kind: "removed", currentRow: undefined });
    expect(byId.get("P-005")).toMatchObject({ kind: "added", baselineRow: undefined });
    expect(byId.get("P-007")).toMatchObject({ kind: "changed" });
    expect(byId.has("P-006")).toBe(false);
  });

  it("ignores comparison-only differences in casing and repeated whitespace", () => {
    const result = comparePunchCsv(
      "ID,Description,Status\nA-1,Patch   WALL,Open",
      "ID,Description,Status\n a-1 ,patch wall,OPEN",
    );
    expect(result.entries).toEqual([]);
    expect(result.summary.total).toBe(0);
  });

  it("does not infer lifecycle changes from an unknown starting status", () => {
    const result = comparePunchCsv("ID,Status\nA-1,Awaiting review", "ID,Status\nA-1,Closed");
    expect(result.entries[0]?.kind).toBe("changed");
  });

  it("wraps invalid-file errors with the affected source", () => {
    const currentError = caughtError(() =>
      comparePunchCsv("ID,Description\nA-1,Patch", "ID,Description\n,Paint"),
    );
    expect(currentError).toBeInstanceOf(PunchListInputError);
    expect(currentError).toMatchObject({
      source: "current",
      issue: "missing-id",
      rows: [2],
    });

    const baselineError = caughtError(() =>
      comparePunchCsv('ID,Description\nA-1,"bad', "ID,Description\nA-1,Good"),
    );
    expect(baselineError).toBeInstanceOf(PunchListInputError);
    expect(baselineError).toMatchObject({
      source: "baseline",
      issue: "malformed-csv",
      rows: [2],
    });
  });
});
