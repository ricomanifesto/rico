import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

import {
  checkTestReachability,
  collectTestFiles,
  countLines,
  findLargeFileGrowths,
  formatLargeFileGrowthAnnotation,
  LARGE_FILE_LINE_THRESHOLD,
  parseGitNameStatusZ,
  reportLargeFileGrowth,
} from "../../scripts/SourceWorkflowGuards.mjs";

const repoRoot = process.cwd();
const repoPackageJson = JSON.parse(readFileSync(join(repoRoot, "package.json"), "utf8"));
const repoPlaywrightConfig = readFileSync(join(repoRoot, "playwright.config.mjs"), "utf8");

test("every repository test file under tests/ is provably reachable from check:site or Playwright", () => {
  const testFiles = collectTestFiles(repoRoot);
  assert.ok(testFiles.includes("tests/unit/ci-test-reachability.lib.test.mjs"));
  assert.ok(testFiles.includes("tests/unit/pages.test.mjs"));
  assert.ok(testFiles.includes("tests/browser/home.spec.mjs"));
  assert.equal(
    testFiles.some((file) => file.startsWith("tests/fixtures/")),
    false,
    "fixture files are data inputs, not test suites",
  );

  const failures = checkTestReachability({
    packageJson: repoPackageJson,
    playwrightConfig: repoPlaywrightConfig,
    testFiles,
  });
  assert.deepEqual(failures, []);
});

test("rejects unreferenced unit tests, nested glob escapes, and orphaned browser or root tests", () => {
  const baselineFiles = collectTestFiles(repoRoot);

  const orphanUnit = checkTestReachability({
    packageJson: repoPackageJson,
    playwrightConfig: repoPlaywrightConfig,
    testFiles: [...baselineFiles, "tests/unit/orphan.test.mjs"],
  });
  assert.ok(
    orphanUnit.some((message) => message.includes("tests/unit/orphan.test.mjs")),
    `Expected orphan unit test failure, got: ${JSON.stringify(orphanUnit)}`,
  );

  const nestedUnit = checkTestReachability({
    packageJson: repoPackageJson,
    playwrightConfig: repoPlaywrightConfig,
    testFiles: [...baselineFiles, "tests/unit/nested/hidden.lib.test.mjs"],
  });
  assert.ok(
    nestedUnit.some((message) => message.includes("tests/unit/nested/hidden.lib.test.mjs")),
    `Expected nested single-star glob escape failure, got: ${JSON.stringify(nestedUnit)}`,
  );

  const orphanRoot = checkTestReachability({
    packageJson: repoPackageJson,
    playwrightConfig: repoPlaywrightConfig,
    testFiles: [...baselineFiles, "tests/stray.test.mjs"],
  });
  assert.ok(
    orphanRoot.some((message) => message.includes("tests/stray.test.mjs")),
    `Expected root orphan test failure, got: ${JSON.stringify(orphanRoot)}`,
  );

  const nonSpecBrowser = checkTestReachability({
    packageJson: repoPackageJson,
    playwrightConfig: repoPlaywrightConfig,
    testFiles: [...baselineFiles, "tests/browser/orphan.test.mjs"],
  });
  assert.ok(
    nonSpecBrowser.some((message) => message.includes("tests/browser/orphan.test.mjs")),
    `Expected non-spec browser file failure, got: ${JSON.stringify(nonSpecBrowser)}`,
  );
});

test("rejects broken check:site references and misaligned Playwright testDir", () => {
  const baselineFiles = collectTestFiles(repoRoot);

  const missingScriptTarget = checkTestReachability({
    packageJson: {
      ...repoPackageJson,
      scripts: {
        ...repoPackageJson.scripts,
        content: "node --test tests/unit/does-not-exist.test.mjs",
      },
    },
    playwrightConfig: repoPlaywrightConfig,
    testFiles: baselineFiles,
  });
  assert.ok(
    missingScriptTarget.some((message) => message.includes("tests/unit/does-not-exist.test.mjs")),
  );
  assert.ok(
    missingScriptTarget.some((message) => message.includes("tests/unit/content-rendering.test.mjs")),
  );

  const wrongTestDir = checkTestReachability({
    packageJson: repoPackageJson,
    playwrightConfig: repoPlaywrightConfig.replace("./tests/browser", "./tests/e2e"),
    testFiles: baselineFiles,
  });
  assert.ok(wrongTestDir.some((message) => message.includes("playwright.config.mjs")));
});

test("parses rename-aware NUL-delimited git diff output and counts lines accurately", () => {
  assert.equal(countLines(""), 0);
  assert.equal(countLines("one"), 1);
  assert.equal(countLines("one\n"), 1);
  assert.equal(countLines("one\r\ntwo\r\n"), 2);

  const raw = [
    "M", "src/lib/PublicMarkdown.ts",
    "R092", "src/lib/OldName.ts", "src/lib/NewName.ts",
    "A", "src/lib/Fresh.ts",
    "D", "src/lib/Deleted.ts",
    "",
  ].join("\0");

  assert.deepEqual(parseGitNameStatusZ(raw), [
    { status: "M", oldPath: "src/lib/PublicMarkdown.ts", newPath: "src/lib/PublicMarkdown.ts" },
    { status: "R092", oldPath: "src/lib/OldName.ts", newPath: "src/lib/NewName.ts" },
    { status: "A", oldPath: null, newPath: "src/lib/Fresh.ts" },
    { status: "D", oldPath: "src/lib/Deleted.ts", newPath: null },
  ]);
});

test("flags only already->2000-LOC tracked source files that grow relative to base", () => {
  const changes = [
    { status: "M", oldPath: "src/lib/Huge.ts", newPath: "src/lib/Huge.ts" },
    { status: "R095", oldPath: "src/components/OldBig.astro", newPath: "src/components/NewBig.astro" },
    { status: "M", oldPath: "src/lib/Shrinking.ts", newPath: "src/lib/Shrinking.ts" },
    { status: "M", oldPath: "src/lib/UnderThreshold.ts", newPath: "src/lib/UnderThreshold.ts" },
    { status: "M", oldPath: "docs/LargeNotes.md", newPath: "docs/LargeNotes.md" },
    { status: "A", oldPath: null, newPath: "src/lib/BrandNewHuge.ts" },
  ];
  const baseCounts = new Map([
    ["src/lib/Huge.ts", LARGE_FILE_LINE_THRESHOLD + 10],
    ["src/components/OldBig.astro", LARGE_FILE_LINE_THRESHOLD + 50],
    ["src/lib/Shrinking.ts", LARGE_FILE_LINE_THRESHOLD + 100],
    ["src/lib/UnderThreshold.ts", LARGE_FILE_LINE_THRESHOLD],
    ["docs/LargeNotes.md", LARGE_FILE_LINE_THRESHOLD + 300],
  ]);
  const currentCounts = new Map([
    ["src/lib/Huge.ts", LARGE_FILE_LINE_THRESHOLD + 35],
    ["src/components/NewBig.astro", LARGE_FILE_LINE_THRESHOLD + 62],
    ["src/lib/Shrinking.ts", LARGE_FILE_LINE_THRESHOLD + 80],
    ["src/lib/UnderThreshold.ts", LARGE_FILE_LINE_THRESHOLD + 15],
    ["docs/LargeNotes.md", LARGE_FILE_LINE_THRESHOLD + 350],
    ["src/lib/BrandNewHuge.ts", LARGE_FILE_LINE_THRESHOLD + 400],
  ]);

  const findings = findLargeFileGrowths({
    changes,
    readBaseLines: (file) => baseCounts.get(file) ?? null,
    readCurrentLines: (file) => currentCounts.get(file) ?? null,
  });

  assert.deepEqual(findings, [
    {
      path: "src/lib/Huge.ts",
      oldPath: "src/lib/Huge.ts",
      baseLines: 2010,
      currentLines: 2035,
      delta: 25,
      threshold: 2000,
    },
    {
      path: "src/components/NewBig.astro",
      oldPath: "src/components/OldBig.astro",
      baseLines: 2050,
      currentLines: 2062,
      delta: 12,
      threshold: 2000,
    },
  ]);

  const ghaLine = formatLargeFileGrowthAnnotation(findings[1], { githubActions: true });
  assert.ok(ghaLine.startsWith("::warning file=src/components/NewBig.astro,title=Large file growth::"));
  assert.ok(ghaLine.includes("renamed from src/components/OldBig.astro"));
  assert.ok(ghaLine.includes("+12"));

  const localLine = formatLargeFileGrowthAnnotation(findings[0], { githubActions: false });
  assert.ok(localLine.startsWith("[advisory] src/lib/Huge.ts grew from 2010 to 2035 lines (+25"));
});

test("reportLargeFileGrowth detects renamed >2000-LOC growth in a real git repo and never throws outside git", (t) => {
  const scratch = mkdtempSync(join(tmpdir(), "rico-large-growth-"));
  t.after(() => rmSync(scratch, { recursive: true, force: true }));

  const nonGitLogs = [];
  assert.deepEqual(
    reportLargeFileGrowth({ root: scratch, env: {}, log: (line) => nonGitLogs.push(line) }),
    [],
  );
  assert.deepEqual(nonGitLogs, []);

  const git = (...args) =>
    execFileSync("git", args, {
      cwd: scratch,
      encoding: "utf8",
      env: {
        ...process.env,
        GIT_AUTHOR_NAME: "Test",
        GIT_AUTHOR_EMAIL: "test@example.com",
        GIT_COMMITTER_NAME: "Test",
        GIT_COMMITTER_EMAIL: "test@example.com",
      },
    });

  git("init", "-q");
  mkdirSync(join(scratch, "src"), { recursive: true });
  const initialLines = Array.from({ length: 2005 }, (_, i) => `export const v${i} = ${i};`).join("\n") + "\n";
  writeFileSync(join(scratch, "src/big.ts"), initialLines);
  git("add", "src/big.ts");
  git("commit", "-q", "-m", "initial");

  git("mv", "src/big.ts", "src/big-renamed.ts");
  writeFileSync(
    join(scratch, "src/big-renamed.ts"),
    `${initialLines}export const added1 = 1;\nexport const added2 = 2;\n`,
  );

  const ghaWarnings = [];
  const findings = reportLargeFileGrowth({
    root: scratch,
    env: { GITHUB_ACTIONS: "true" },
    log: (line) => ghaWarnings.push(line),
    baseRef: "HEAD",
  });

  assert.equal(findings.length, 1);
  assert.equal(findings[0].oldPath, "src/big.ts");
  assert.equal(findings[0].path, "src/big-renamed.ts");
  assert.equal(findings[0].baseLines, 2005);
  assert.equal(findings[0].currentLines, 2007);
  assert.equal(findings[0].delta, 2);
  assert.equal(ghaWarnings.length, 1);
  assert.ok(ghaWarnings[0].startsWith("::warning file=src/big-renamed.ts,title=Large file growth::"));
});
