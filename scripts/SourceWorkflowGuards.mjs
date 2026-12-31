import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { extname, join } from "node:path";

export const LARGE_FILE_LINE_THRESHOLD = 2000;

const TRACKED_SOURCE_EXTENSIONS = new Set([".ts", ".tsx", ".astro", ".mjs", ".css", ".py"]);

const normalizePosixPath = (value) => value.replace(/\\/g, "/").replace(/^\.\//, "").replace(/\/+$/, "");

const splitChain = (script) =>
  (script ?? "")
    .split("&&")
    .map((part) => part.trim())
    .filter(Boolean);

function expandScriptCommands(scripts, entryName, seen = new Set()) {
  if (seen.has(entryName)) {
    return [];
  }
  const body = scripts?.[entryName];
  if (typeof body !== "string") {
    return [];
  }
  const nextSeen = new Set(seen);
  nextSeen.add(entryName);
  const commands = [];
  for (const step of splitChain(body)) {
    const nested = /^npm\s+run\s+([^\s]+)(?:\s+--.*)?$/.exec(step);
    if (nested && scripts?.[nested[1]]) {
      commands.push(...expandScriptCommands(scripts, nested[1], nextSeen));
    } else {
      commands.push(step);
    }
  }
  return commands;
}

function globToRegExp(pattern) {
  let expression = "^";
  for (let index = 0; index < pattern.length; index += 1) {
    const char = pattern[index];
    if (char === "*" && pattern[index + 1] === "*") {
      if (pattern[index + 2] === "/") {
        expression += "(?:.+/)?";
        index += 2;
      } else {
        expression += ".*";
        index += 1;
      }
    } else if (char === "*") {
      expression += "[^/]+";
    } else if (char === "?") {
      expression += "[^/]";
    } else {
      expression += char.replace(/[.+^${}()|[\]\\]/g, "\\$&");
    }
  }
  return new RegExp(`${expression}$`);
}

function extractNodeTestTargets(commands) {
  const targets = [];
  for (const command of commands) {
    const tokens = command.match(/(?:[^\s"']+|"[^"]*"|'[^']*')+/g) ?? [];
    const nodeIndex = tokens.findIndex((token) => token === "node");
    if (nodeIndex === -1) {
      continue;
    }
    const testFlagIndex = tokens.indexOf("--test", nodeIndex + 1);
    if (testFlagIndex === -1) {
      continue;
    }
    for (const rawToken of tokens.slice(testFlagIndex + 1)) {
      const token = rawToken.replace(/^['"]|['"]$/g, "");
      if (!token || token.startsWith("-")) {
        continue;
      }
      const normalized = normalizePosixPath(token);
      const isGlob = /[*?]/.test(normalized);
      targets.push({
        pattern: normalized,
        isGlob,
        matcher: isGlob ? globToRegExp(normalized) : null,
      });
    }
  }
  return targets;
}

export function collectTestFiles(root) {
  const testsRoot = join(root, "tests");
  if (!existsSync(testsRoot)) {
    return [];
  }
  const collected = [];
  const walk = (directory) => {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      const fullPath = join(directory, entry.name);
      const relativePath = normalizePosixPath(fullPath.slice(root.length + 1));
      if (relativePath === "tests/fixtures" || relativePath.startsWith("tests/fixtures/")) {
        continue;
      }
      if (entry.isDirectory()) {
        walk(fullPath);
      } else if (entry.isFile()) {
        collected.push(relativePath);
      }
    }
  };
  walk(testsRoot);
  return collected.sort();
}

export function checkTestReachability({ packageJson, playwrightConfig, testFiles }) {
  const failures = [];
  const scripts = packageJson?.scripts ?? {};
  const normalizedFiles = testFiles.map(normalizePosixPath);
  const unitFiles = normalizedFiles.filter((file) => file.startsWith("tests/unit/"));
  const browserFiles = normalizedFiles.filter((file) => file.startsWith("tests/browser/"));
  const orphanFiles = normalizedFiles.filter(
    (file) => !file.startsWith("tests/unit/") && !file.startsWith("tests/browser/"),
  );

  for (const file of orphanFiles) {
    failures.push(`Orphaned test file outside tests/unit/ and tests/browser/: ${file}`);
  }

  const siteCommands = expandScriptCommands(scripts, "check:site");
  const unitTargets = extractNodeTestTargets(siteCommands);

  for (const file of unitFiles) {
    const matched = unitTargets.some((target) =>
      target.isGlob ? target.matcher.test(file) : target.pattern === file,
    );
    if (!matched) {
      failures.push(`Unreachable unit test file not executed by check:site: ${file}`);
    }
  }

  for (const target of unitTargets) {
    const hit = unitFiles.some((file) =>
      target.isGlob ? target.matcher.test(file) : target.pattern === file,
    );
    if (!hit) {
      const label = target.isGlob ? "test glob matches zero files" : "references missing unit test file";
      failures.push(`check:site ${label}: ${target.pattern}`);
    }
  }

  const testDirMatch = /testDir\s*:\s*["']([^"']+)["']/.exec(playwrightConfig ?? "");
  const playwrightTestDir = testDirMatch ? normalizePosixPath(testDirMatch[1]) : null;
  if (playwrightTestDir !== "tests/browser") {
    failures.push('playwright.config.mjs must set testDir to "./tests/browser" to cover browser specs');
  }
  if (!splitChain(scripts.check).includes("npm run browser")) {
    failures.push("package.json check script must invoke npm run browser");
  }
  if (!(scripts.browser ?? "").includes("playwright test")) {
    failures.push("package.json browser script must invoke playwright test");
  }

  const browserSpecs = browserFiles.filter((file) => file.endsWith(".spec.mjs"));
  if (browserSpecs.length === 0) {
    failures.push("tests/browser/ must contain at least one .spec.mjs Playwright test");
  }
  for (const file of browserFiles) {
    if (!file.endsWith(".spec.mjs")) {
      failures.push(`Orphaned or non-spec file under tests/browser/: ${file}`);
    }
  }

  return failures;
}

export function countLines(text) {
  if (!text) {
    return 0;
  }
  const normalized = text.replace(/\r\n/g, "\n");
  const lines = normalized.split("\n");
  return normalized.endsWith("\n") ? lines.length - 1 : lines.length;
}

export function parseGitNameStatusZ(raw) {
  if (!raw) {
    return [];
  }
  const tokens = raw.split("\0");
  const changes = [];
  for (let index = 0; index < tokens.length; ) {
    const status = tokens[index];
    if (!status) {
      index += 1;
      continue;
    }
    const kind = status[0];
    if (kind === "R" || kind === "C") {
      const oldPath = tokens[index + 1];
      const newPath = tokens[index + 2];
      if (oldPath && newPath) {
        changes.push({
          status,
          oldPath: normalizePosixPath(oldPath),
          newPath: normalizePosixPath(newPath),
        });
      }
      index += 3;
    } else {
      const filePath = tokens[index + 1];
      if (filePath) {
        const normalized = normalizePosixPath(filePath);
        changes.push({
          status,
          oldPath: kind === "A" ? null : normalized,
          newPath: kind === "D" ? null : normalized,
        });
      }
      index += 2;
    }
  }
  return changes;
}

export function findLargeFileGrowths({
  changes,
  readBaseLines,
  readCurrentLines,
  threshold = LARGE_FILE_LINE_THRESHOLD,
}) {
  const findings = [];
  for (const change of changes) {
    if (!change.oldPath || !change.newPath) {
      continue;
    }
    if (!TRACKED_SOURCE_EXTENSIONS.has(extname(change.newPath).toLowerCase())) {
      continue;
    }
    const baseLines = readBaseLines(change.oldPath);
    const currentLines = readCurrentLines(change.newPath);
    if (
      !Number.isInteger(baseLines)
      || !Number.isInteger(currentLines)
      || baseLines <= threshold
      || currentLines <= baseLines
    ) {
      continue;
    }
    findings.push({
      path: change.newPath,
      oldPath: change.oldPath,
      baseLines,
      currentLines,
      delta: currentLines - baseLines,
      threshold,
    });
  }
  return findings;
}

function escapeGitHubProperty(value) {
  return String(value)
    .replace(/%/g, "%25")
    .replace(/\r/g, "%0D")
    .replace(/\n/g, "%0A")
    .replace(/:/g, "%3A")
    .replace(/,/g, "%2C");
}

export function formatLargeFileGrowthAnnotation(finding, { githubActions = false } = {}) {
  const renameNote = finding.oldPath !== finding.path ? ` (renamed from ${finding.oldPath})` : "";
  const message = `${finding.path}${renameNote} grew from ${finding.baseLines} to ${finding.currentLines} lines (+${finding.delta}; advisory threshold ${finding.threshold}). Consider decomposing before further growth.`;
  if (githubActions) {
    return `::warning file=${escapeGitHubProperty(finding.path)},title=Large file growth::${message}`;
  }
  return `[advisory] ${message}`;
}

function runGit(root, args) {
  return execFileSync("git", args, {
    cwd: root,
    encoding: "utf8",
    maxBuffer: 32 * 1024 * 1024,
    stdio: ["ignore", "pipe", "ignore"],
  });
}

function resolveDiffSpec(root, env, explicitBaseRef) {
  if (explicitBaseRef) {
    return { baseRef: explicitBaseRef, targetRef: null };
  }
  const githubBaseRef = env?.GITHUB_BASE_REF?.trim();
  if (githubBaseRef) {
    try {
      const mergeBase = runGit(root, ["merge-base", `origin/${githubBaseRef}`, "HEAD"]).trim();
      if (mergeBase) {
        return { baseRef: mergeBase, targetRef: null };
      }
    } catch {
      // Shallow clone without remote base ref; fall through to local diff.
    }
  }
  const workingTreeDiff = runGit(root, ["diff", "--name-status", "-z", "-M", "HEAD", "--"]);
  if (workingTreeDiff.length > 0) {
    return { baseRef: "HEAD", targetRef: null, rawDiff: workingTreeDiff };
  }
  try {
    runGit(root, ["rev-parse", "--verify", "HEAD~1"]);
    return { baseRef: "HEAD~1", targetRef: "HEAD" };
  } catch {
    return null;
  }
}

export function reportLargeFileGrowth({
  root,
  env = process.env,
  log = console.warn,
  baseRef,
  threshold = LARGE_FILE_LINE_THRESHOLD,
}) {
  try {
    const spec = resolveDiffSpec(root, env, baseRef);
    if (!spec) {
      return [];
    }
    const diffArgs = spec.targetRef
      ? ["diff", "--name-status", "-z", "-M", spec.baseRef, spec.targetRef, "--"]
      : ["diff", "--name-status", "-z", "-M", spec.baseRef, "--"];
    const rawDiff = spec.rawDiff ?? runGit(root, diffArgs);
    const changes = parseGitNameStatusZ(rawDiff);
    const readBaseLines = (relativePath) => {
      try {
        return countLines(runGit(root, ["show", `${spec.baseRef}:${relativePath}`]));
      } catch {
        return null;
      }
    };
    const readCurrentLines = (relativePath) => {
      try {
        if (spec.targetRef) {
          return countLines(runGit(root, ["show", `${spec.targetRef}:${relativePath}`]));
        }
        const fullPath = join(root, relativePath);
        if (!existsSync(fullPath) || !statSync(fullPath).isFile()) {
          return null;
        }
        return countLines(readFileSync(fullPath, "utf8"));
      } catch {
        return null;
      }
    };
    const findings = findLargeFileGrowths({ changes, readBaseLines, readCurrentLines, threshold });
    const githubActions = env?.GITHUB_ACTIONS === "true";
    for (const finding of findings) {
      log(formatLargeFileGrowthAnnotation(finding, { githubActions }));
    }
    return findings;
  } catch {
    return [];
  }
}
