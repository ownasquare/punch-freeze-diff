import { describe, expect, it } from "vitest";
import { parseCsv } from "../src/csv";
import {
  categorizeStatus,
  normalizePunchList,
  normalizeStableId,
  PunchListValidationError,
} from "../src/normalize";

function caughtError(callback: () => unknown): unknown {
  try {
    callback();
  } catch (error) {
    return error;
  }
  throw new Error("Expected callback to throw.");
}

describe("normalizePunchList", () => {
  it("recognizes stable-ID and common punch-list field aliases", () => {
    const parsed = parseCsv(
      "Punch Item ID,Issue Description,Area,Ball in Court,Punch Status\n A-01 ,Patch wall,North,Trade Co,IN-PROGRESS",
    );
    const normalized = normalizePunchList(parsed, "baseline");
    const item = normalized.items.get("a-01");

    expect(item).toMatchObject({
      id: "A-01",
      normalizedId: "a-01",
      sourceRow: 2,
      statusCategory: "open",
    });
    expect(item?.fields.description?.value).toBe("Patch wall");
    expect(item?.fields.location?.value).toBe("North");
    expect(item?.fields.assignee?.value).toBe("Trade Co");
  });

  it("fails closed when any row lacks an ID", () => {
    const error = caughtError(() =>
      normalizePunchList(parseCsv("ID,Description\nA-1,Patch\n,Paint"), "current"),
    );
    expect(error).toBeInstanceOf(PunchListValidationError);
    expect(error).toMatchObject({
      source: "current",
      issue: "missing-id",
      rows: [3],
    });
  });

  it("fails closed when normalized IDs conflict", () => {
    const error = caughtError(() =>
      normalizePunchList(parseCsv("ID,Description\nA-1,Patch\n a-1 ,Paint"), "baseline"),
    );
    expect(error).toBeInstanceOf(PunchListValidationError);
    expect(error).toMatchObject({
      source: "baseline",
      issue: "duplicate-id",
      rows: [2, 3],
      itemId: "a-1",
    });
  });

  it("requires exactly one recognized stable ID column", () => {
    expect(
      caughtError(() => normalizePunchList(parseCsv("Description\nPatch"), "baseline")),
    ).toMatchObject({ issue: "missing-id-column" });
    expect(
      caughtError(() =>
        normalizePunchList(parseCsv("ID,Item ID,Description\nA-1,A-1,Patch"), "baseline"),
      ),
    ).toMatchObject({ issue: "ambiguous-id-column" });
  });

  it.each(["Number", "#", "Task #", "Task Number", "Punch Item Number", "Punch Item No"])(
    "accepts %s as an explicit stable-ID alias",
    (alias) => {
      const normalized = normalizePunchList(parseCsv(`${alias},Description\nA-1,Patch`), "current");
      expect(normalized.items.get("a-1")?.id).toBe("A-1");
    },
  );

  it("fails closed when comparison headers normalize to the same field", () => {
    expect(
      caughtError(() =>
        normalizePunchList(
          parseCsv("ID,Description,Issue Description\nA-1,Patch,Paint"),
          "baseline",
        ),
      ),
    ).toMatchObject({
      source: "baseline",
      issue: "duplicate-header",
      rows: [1],
    });
  });
});

describe("conservative normalization", () => {
  it("normalizes ID casing and whitespace without dropping punctuation", () => {
    expect(normalizeStableId("  P- 001  ")).toBe("p- 001");
  });

  it("only classifies explicit lifecycle statuses", () => {
    expect(categorizeStatus("Completed")).toBe("closed");
    expect(categorizeStatus("RE-OPENED")).toBe("open");
    expect(categorizeStatus("Awaiting architect sign-off")).toBe("unknown");
    expect(categorizeStatus("Work complete pending review")).toBe("unknown");
  });
});
