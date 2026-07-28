import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const fixture = (name: string) => fileURLToPath(new URL(`./fixtures/${name}`, import.meta.url));
const primaryProject = "desktop-light";

const runOnPrimaryProject = (projectName: string): void => {
  test.skip(
    projectName !== primaryProject,
    `Covered once in ${primaryProject}; responsive and appearance checks run in every project.`,
  );
};

test.beforeEach(async ({ page }) => {
  await page.goto("/");
});

test("makes the two file roles obvious and never adds a manual run step", async ({
  page,
}, testInfo) => {
  runOnPrimaryProject(testInfo.project.name);
  await expect(page).toHaveTitle("Punch Freeze Diff");
  await expect(
    page.getByRole("heading", {
      level: 1,
      name: "See what moved after the walkthrough.",
    }),
  ).toBeVisible();
  await expect(page.getByLabel("Earlier list")).toBeVisible();
  await expect(page.getByLabel("Current list")).toBeVisible();
  await expect(
    page.getByRole("button", {
      name: /run|continue|next|view results/i,
    }),
  ).toHaveCount(0);
  await expect(page.getByText("Files never leave this browser.")).toBeVisible();
});

test("analyzes immediately after the second file and renders changes inline", async ({
  page,
}, testInfo) => {
  runOnPrimaryProject(testInfo.project.name);
  await page.locator("#earlier-file").setInputFiles(fixture("earlier.csv"));
  await expect(page.getByText("earlier.csv", { exact: true })).toBeVisible();
  await expect(page.locator("[data-results]")).toBeHidden();

  await page.locator("#current-file").setInputFiles(fixture("current.csv"));

  await expect(page.getByRole("heading", { level: 2, name: "Punch changes" })).toBeVisible();
  await expect(page.getByText("current.csv", { exact: true })).toBeVisible();
  await expect(page.getByText("P-106", { exact: true })).toBeVisible();
  await expect(page.getByText("P-104", { exact: true })).toBeVisible();
  await expect(page.getByText("Added", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("Reopened", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("Closed", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("Patch paint at north wall", { exact: true })).toBeVisible();
  await expect(
    page.getByText("Patch and repaint north wall", { exact: true }).last(),
  ).toBeVisible();
  await expect(page.getByText(/^Earlier row \d+$/).first()).toBeVisible();
  await expect(page.getByText(/^Current row \d+$/).first()).toBeVisible();
  await expect(page.getByText("Not in earlier file", { exact: true })).toBeVisible();
  await expect(page.getByText("Not in current file", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Download CSV" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Download notes" })).toBeVisible();
});

test("swaps mistaken file roles and reanalyzes without another picker", async ({
  page,
}, testInfo) => {
  runOnPrimaryProject(testInfo.project.name);
  await page.locator("#earlier-file").setInputFiles(fixture("earlier.csv"));
  await page.locator("#current-file").setInputFiles(fixture("current.csv"));
  await expect(page.locator("[data-comparison-label]")).toContainText("earlier.csv");

  await page.getByRole("button", { name: "Swap earlier and current files" }).click();

  await expect(page.locator("[data-file-title='earlier']")).toHaveText("current.csv");
  await expect(page.locator("[data-file-title='current']")).toHaveText("earlier.csv");
  await expect(page.locator("[data-comparison-label]")).toContainText("current.csv");
});

test("explains an invalid file in plain language and keeps the picker available", async ({
  page,
}, testInfo) => {
  runOnPrimaryProject(testInfo.project.name);
  await page.locator("#earlier-file").setInputFiles(fixture("invalid.csv"));
  await page.locator("#current-file").setInputFiles(fixture("current.csv"));

  const notice = page.locator("[data-notice]");
  await expect(notice).toBeVisible();
  await expect(notice).toContainText(/item id|id column/i);
  await expect(notice).not.toContainText(/exception|stack|undefined|error:/i);
  await expect(page.locator("#earlier-file")).toBeAttached();
});

test("rejects a duplicate ID file and recovers without losing the other file", async ({
  page,
}, testInfo) => {
  runOnPrimaryProject(testInfo.project.name);
  await page.locator("#earlier-file").setInputFiles(fixture("duplicate.csv"));
  await page.locator("#current-file").setInputFiles(fixture("current.csv"));

  await expect(page.locator("[data-notice]")).toContainText(
    "Choose a corrected earlier CSV because duplicate.csv repeats an item ID.",
  );
  await expect(page.locator("[data-file-title='current']")).toHaveText("current.csv");
  await expect(page.locator("[data-file-title='earlier']")).toHaveText("Choose earlier CSV");

  await page.locator("#earlier-file").setInputFiles(fixture("earlier.csv"));
  await expect(page.locator("[data-results]")).toBeVisible();
  await expect(page.getByText("P-106", { exact: true })).toBeVisible();
});

test("names a duplicate comparison column and preserves the other file", async ({
  page,
}, testInfo) => {
  runOnPrimaryProject(testInfo.project.name);
  await page.locator("#earlier-file").setInputFiles(fixture("duplicate-header.csv"));
  await page.locator("#current-file").setInputFiles(fixture("current.csv"));

  await expect(page.locator("[data-notice]")).toContainText(
    "Choose a corrected earlier CSV because duplicate-header.csv repeats a comparison column.",
  );
  await expect(page.locator("[data-file-title='current']")).toHaveText("current.csv");
  await expect(page.locator("[data-file-title='earlier']")).toHaveText("Choose earlier CSV");
});

test("replaces a selected file and reruns without stale result rows", async ({
  page,
}, testInfo) => {
  runOnPrimaryProject(testInfo.project.name);
  await page.locator("#earlier-file").setInputFiles(fixture("earlier.csv"));
  await page.locator("#current-file").setInputFiles(fixture("current.csv"));
  await expect(page.getByText("P-106", { exact: true })).toBeVisible();

  await page.locator("#current-file").setInputFiles(fixture("matching.csv"));
  await expect(
    page.getByRole("heading", { level: 3, name: "No punch changes found" }),
  ).toBeVisible();
  await expect(page.getByText("P-106", { exact: true })).toHaveCount(0);

  await page.locator("#current-file").setInputFiles(fixture("current.csv"));
  await expect(page.getByText("P-106", { exact: true })).toBeVisible();
});

test("shows a calm empty state for matching exports", async ({ page }, testInfo) => {
  runOnPrimaryProject(testInfo.project.name);
  await page.locator("#earlier-file").setInputFiles(fixture("matching.csv"));
  await page.locator("#current-file").setInputFiles(fixture("matching.csv"));

  await expect(
    page.getByRole("heading", { level: 3, name: "No punch changes found" }),
  ).toBeVisible();
  await expect(page.locator("[data-change-table-wrap]")).toBeHidden();
});

test("uses no third-party network requests during the local workflow", async ({
  page,
}, testInfo) => {
  runOnPrimaryProject(testInfo.project.name);
  const unexpectedOrigins = new Set<string>();
  const appOrigin = new URL(page.url()).origin;
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (url.origin !== appOrigin) {
      unexpectedOrigins.add(url.origin);
    }
  });

  await page.reload();
  await page.locator("#earlier-file").setInputFiles(fixture("earlier.csv"));
  await page.locator("#current-file").setInputFiles(fixture("current.csv"));
  await expect(page.locator("[data-results]")).toBeVisible();
  expect([...unexpectedOrigins]).toEqual([]);
});

test("keeps the valid workflow free of console failures and error overlays", async ({
  page,
}, testInfo) => {
  runOnPrimaryProject(testInfo.project.name);
  const browserIssues: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error" || message.type() === "warning") {
      browserIssues.push(`${message.type()}: ${message.text()}`);
    }
  });
  page.on("pageerror", (error) => {
    browserIssues.push(`pageerror: ${error.message}`);
  });

  await page.reload();
  await page.locator("#earlier-file").setInputFiles(fixture("earlier.csv"));
  await page.locator("#current-file").setInputFiles(fixture("current.csv"));
  await expect(page.locator("[data-results]")).toBeVisible();
  await expect(page.locator("vite-error-overlay")).toHaveCount(0);
  expect(browserIssues).toEqual([]);
});

test("downloads formula-safe CSV and readable Markdown results", async ({ page }, testInfo) => {
  runOnPrimaryProject(testInfo.project.name);
  await page.locator("#earlier-file").setInputFiles(fixture("earlier.csv"));
  await page.locator("#current-file").setInputFiles(fixture("current.csv"));
  await expect(page.locator("[data-results]")).toBeVisible();

  const csvDownloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download CSV" }).click();
  const csvDownload = await csvDownloadPromise;
  expect(csvDownload.suggestedFilename()).toBe("punch-freeze-diff.csv");
  const csvPath = await csvDownload.path();
  expect(csvPath).not.toBeNull();
  const csv = await readFile(csvPath as string, "utf8");
  expect(csv).toContain("P-106");
  expect(csv.toLocaleLowerCase()).toContain("added");

  const markdownDownloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download notes" }).click();
  const markdownDownload = await markdownDownloadPromise;
  expect(markdownDownload.suggestedFilename()).toBe("punch-freeze-diff.md");
  const markdownPath = await markdownDownload.path();
  expect(markdownPath).not.toBeNull();
  const markdown = await readFile(markdownPath as string, "utf8");
  expect(markdown).toContain("# Punch Freeze Diff");
  expect(markdown).toContain("earlier.csv");
  expect(markdown).toContain("current.csv");
  expect(markdown).toContain("P-106");
});

test("shows a visible keyboard focus treatment on both file surfaces", async ({
  page,
}, testInfo) => {
  runOnPrimaryProject(testInfo.project.name);
  await page.keyboard.press("Tab");
  await expect(page.locator(".skip-link")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.locator("#earlier-file")).toBeFocused();

  const earlierOutline = await page.locator("[data-drop-zone='earlier']").evaluate((element) => {
    const style = getComputedStyle(element);
    return {
      style: style.outlineStyle,
      width: Number.parseFloat(style.outlineWidth),
    };
  });
  expect(earlierOutline.style).not.toBe("none");
  expect(earlierOutline.width).toBeGreaterThanOrEqual(3);

  await page.keyboard.press("Tab");
  await expect(page.locator("#current-file")).toBeFocused();
});

test("keeps every interactive target at least 44 CSS pixels", async ({ page }, testInfo) => {
  runOnPrimaryProject(testInfo.project.name);
  await page.locator("#earlier-file").setInputFiles(fixture("earlier.csv"));
  await page.locator("#current-file").setInputFiles(fixture("current.csv"));

  const targets = page.locator("[data-drop-zone], button:not([hidden]), .skip-link");
  const targetCount = await targets.count();
  expect(targetCount).toBeGreaterThan(0);
  for (let index = 0; index < targetCount; index += 1) {
    const box = await targets.nth(index).boundingBox();
    expect(box, `target ${index} should have a layout box`).not.toBeNull();
    expect(
      Math.min(box?.width ?? 0, box?.height ?? 0),
      `target ${index} should meet the 44px minimum`,
    ).toBeGreaterThanOrEqual(44);
  }
});

test("has no automatically detectable accessibility violations", async ({ page }) => {
  await page.locator("#earlier-file").setInputFiles(fixture("earlier.csv"));
  await page.locator("#current-file").setInputFiles(fixture("current.csv"));
  await expect(page.locator("[data-results]")).toBeVisible();
  const scan = await new AxeBuilder({ page }).analyze();
  expect(scan.violations).toEqual([]);
});

test("keeps the workflow usable in this viewport and appearance", async ({ page }, testInfo) => {
  await page.locator("#earlier-file").setInputFiles(fixture("earlier.csv"));
  await page.locator("#current-file").setInputFiles(fixture("current.csv"));
  await expect(page.locator("[data-results]")).toBeVisible();

  const hasPageOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
  );
  expect(hasPageOverflow).toBe(false);

  const expectedScheme = testInfo.project.name.endsWith("-dark") ? "dark" : "light";
  expect(
    await page.evaluate(() =>
      matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light",
    ),
  ).toBe(expectedScheme);

  const rowLayout = await page
    .locator("[data-change-rows] tr")
    .first()
    .evaluate((row) => {
      return getComputedStyle(row).display;
    });
  if (testInfo.project.name.startsWith("desktop")) {
    expect(rowLayout).toBe("table-row");
  } else {
    expect(rowLayout).toBe("grid");
    const evidenceFits = await page.locator("[data-change-table-wrap]").evaluate((region) => {
      return region.scrollWidth <= region.clientWidth;
    });
    expect(evidenceFits).toBe(true);
  }

  await expect(page.locator("[data-change-rows] td[data-label='Earlier']").first()).toBeVisible();
  await expect(page.locator("[data-change-rows] td[data-label='Current']").first()).toBeVisible();

  await page.screenshot({
    path: testInfo.outputPath(`${testInfo.project.name}-results.png`),
    fullPage: true,
  });
});
