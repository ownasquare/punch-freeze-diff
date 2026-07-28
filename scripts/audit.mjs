import { readFile, readdir } from "node:fs/promises";
import { extname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const rootPath = fileURLToPath(new URL("..", import.meta.url));
const ignoredDirectories = new Set([
  ".git",
  "coverage",
  "dist",
  "node_modules",
  "playwright-report",
  "test-results",
]);
const textExtensions = new Set([
  ".css",
  ".html",
  ".js",
  ".json",
  ".md",
  ".mdc",
  ".mjs",
  ".ts",
  ".toml",
  ".yml",
  ".yaml",
]);
const requiredFiles = [
  "LICENSE",
  "README.md",
  "SECURITY.md",
  "CONTRIBUTING.md",
  "CHANGELOG.md",
  "docs/product.md",
  "docs/architecture.md",
  "docs/csv-contract.md",
  "docs/interaction-rationale.md",
  "docs/monetization-hypothesis.md",
  "docs/punch-freeze-diff/completion.md",
  "docs/handoffs/continuation.md",
];
const credentialAssignment =
  /(api[_-]?key|client[_-]?secret|secret[_-]?key|access[_-]?token|private[_-]?key|password)\s*[:=]\s*['"][^'"]{8,}/giu;
const policyRules = [
  {
    name: "Cypress dependency or configuration",
    pattern: /\bcypress\b/giu,
    sourceOnly: true,
  },
  {
    name: "analytics integration",
    pattern: /(google-analytics|googletagmanager|mixpanel|posthog|amplitude)/giu,
    sourceOnly: false,
  },
  {
    name: "network API",
    pattern: /\b(fetch|XMLHttpRequest|WebSocket|EventSource)\s*\(/gu,
    sourceOnly: true,
  },
  {
    name: "placeholder marker",
    pattern: /\b(TODO|FIXME|TBD)\b/gu,
    sourceOnly: false,
  },
  {
    name: "superseded rigid UX wording",
    pattern:
      /\b(one[- ]screen|one input surface|exactly one oversized|ten[- ]second UX|10[- ]second UX|hard qualification gate)\b/giu,
    sourceOnly: false,
  },
];

async function walk(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    if (ignoredDirectories.has(entry.name)) {
      continue;
    }
    const path = join(directory, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await walk(path)));
    } else if (textExtensions.has(extname(entry.name))) {
      files.push(path);
    }
  }
  return files;
}

function isSourceFile(path) {
  const relativePath = relative(rootPath, path);
  return (
    relativePath === "index.html" ||
    relativePath === "package.json" ||
    relativePath.startsWith("src/") ||
    relativePath.startsWith("playwright/") ||
    relativePath.startsWith("tests/") ||
    relativePath.endsWith(".config.ts")
  );
}

const findings = [];
const files = await walk(rootPath);
for (const file of files) {
  const relativePath = relative(rootPath, file);
  const content = await readFile(file, "utf8");

  if (credentialAssignment.test(content)) {
    findings.push(`${relativePath}: possible credential assignment`);
  }
  credentialAssignment.lastIndex = 0;

  if (relativePath === "scripts/audit.mjs") {
    continue;
  }
  for (const rule of policyRules) {
    if (rule.sourceOnly && !isSourceFile(file)) {
      continue;
    }
    if (rule.pattern.test(content)) {
      findings.push(`${relativePath}: ${rule.name}`);
    }
    rule.pattern.lastIndex = 0;
  }
}

for (const file of requiredFiles) {
  try {
    await readFile(join(rootPath, file), "utf8");
  } catch {
    findings.push(`${file}: required file missing`);
  }
}

try {
  const license = await readFile(join(rootPath, "LICENSE"), "utf8");
  if (!license.startsWith("MIT License")) {
    findings.push("LICENSE: expected MIT license text");
  }
  const packageJson = JSON.parse(await readFile(join(rootPath, "package.json"), "utf8"));
  if (packageJson.license !== "MIT") {
    findings.push("package.json: license must be MIT");
  }
  if (Object.keys(packageJson.dependencies ?? {}).length > 0) {
    findings.push("package.json: runtime dependencies are not allowed");
  }
} catch {
  findings.push("license metadata could not be verified");
}

if (findings.length > 0) {
  throw new Error(`Project audit failed:\n${findings.map((finding) => `- ${finding}`).join("\n")}`);
}

process.stdout.write(
  `${JSON.stringify({
    ok: true,
    filesScanned: files.length,
    credentialFindings: 0,
    policyFindings: 0,
    license: "MIT",
    runtimeDependencies: 0,
  })}\n`,
);
