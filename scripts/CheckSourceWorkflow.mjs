import { existsSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { isDeepStrictEqual } from "node:util";
import { parse } from "yaml";

const root = process.cwd();
const read = (path) => readFileSync(join(root, path), "utf8");
const packageJson = JSON.parse(read("package.json"));
const workflow = parse(read(".github/workflows/deploy.yml"));
const playwright = read("playwright.config.mjs");
const cleanup = read("scripts/CleanTestArtifacts.mjs");
const portfolio = read("src/content/portfolio.ts");
const projectsSection = read("src/components/ProjectsSection.tsx");
const projectRoute = read("src/pages/projects/[slug].astro");
const sitemap = read("src/endpoints/Sitemap.ts");
const failures = [];

// Classification:
// - This script owns workflow wiring, canonical source ownership, and migration
//   boundaries.
// - Image files and budgets belong to CheckSourceImages.mjs.
// - Route/metadata/public-file outcomes belong to CheckBuildOutput.mjs.
// - Interaction, accessibility, contrast, focus, and layout belong to Playwright.
const pinnedActions = new Map([
  ["actions/checkout", "3d3c42e5aac5ba805825da76410c181273ba90b1"],
  ["actions/setup-node", "249970729cb0ef3589644e2896645e5dc5ba9c38"],
  ["astral-sh/setup-uv", "68559e99cc807c1eb7e9238fd43a15bba460eec2"],
  ["actions/upload-pages-artifact", "fc324d3547104276b827a68afc52ff2a11cc49c9"],
  ["actions/deploy-pages", "368f82528645a54fb793d4d04e342629a3f51346"],
]);
const mainEvent = "(github.event_name == 'push' || github.event_name == 'workflow_dispatch') && github.ref == 'refs/heads/main'";
const trustedBuild = `(github.event_name == 'pull_request' && github.event.pull_request.head.repo.full_name == github.repository) || (${mainEvent})`;
const readOnly = { contents: "read" };
const pinned = (action) => `${action}@${pinnedActions.get(action)}`;
const command = (step) => step.run?.replaceAll("\\\n", " ").trim().replace(/\s+/g, " ");
const minimumNode = packageJson.engines?.node?.replace(/^>=/, "");

const checkout = { uses: pinned("actions/checkout"), with: { "persist-credentials": false } };
const nodeSetup = [
  { uses: pinned("actions/setup-node"), with: { "node-version": minimumNode, cache: "npm" } },
  { run: "npm ci" },
];
const primitivesDrift = ["verifier", "contract"].flatMap((artifact) => {
  const file = artifact === "verifier" ? "portfolio-primitives-verifier-v1.py" : "portfolio-primitives-v1.json";
  const output = `"$RUNNER_TEMP/${file}"`;
  const args = `--artifact ${artifact} --canonical-output ${output}`;
  return [
    { run: `if ! python3 -B scripts/verify-portfolio-primitives.py fetch ${args}; then python3 scripts/fetch-portfolio-primitives.py ${args} fi` },
    { run: `python3 contracts/portfolio-primitives-verifier-v1.py compare --artifact ${artifact} --local-artifact contracts/${file} --canonical-artifact ${output}` },
  ];
});

// Every step of every check job, in order. A step with any other key, such as
// "if" or "continue-on-error", does not match.
const checkJobs = {
  build: [
    checkout,
    ...primitivesDrift,
    ...nodeSetup,
    { run: "npm audit --audit-level=high" },
    { uses: pinned("astral-sh/setup-uv"), with: { version: "0.12.0", "enable-cache": false } },
    { run: "uv sync --locked" },
    { run: "make check-python" },
    { run: "npm run check:site" },
    { uses: pinned("actions/upload-pages-artifact"), if: mainEvent, with: { path: "./dist" } },
  ],
  browser: [
    checkout,
    ...nodeSetup,
    { run: "npx playwright install --with-deps --only-shell chromium" },
    { run: "npm run browser -- --fully-parallel --shard=${{ matrix.shard }}" },
  ],
};
const checkJobNames = Object.keys(checkJobs);
const { deploy } = workflow.jobs;

if (!isDeepStrictEqual(Object.keys(workflow.jobs).sort(), [...checkJobNames, "deploy"].sort())) {
  failures.push(`Only the ${checkJobNames.join(", ")} and deploy jobs may participate in Pages publication`);
}
if (!isDeepStrictEqual(workflow.permissions, readOnly)) {
  failures.push("The workflow must default to read-only permissions");
}

for (const [name, expectedSteps] of Object.entries(checkJobs)) {
  const job = workflow.jobs[name] ?? {};
  if (job.if !== trustedBuild) {
    failures.push(`Pages ${name} job must check only same-repository pull requests or trusted main events`);
  }
  if (!isDeepStrictEqual(job.permissions, readOnly)) {
    failures.push(`Pages ${name} job must have read-only permissions`);
  }
  if ("continue-on-error" in job || "needs" in job) {
    failures.push(`Pages ${name} job must block on failure and start without waiting for another job`);
  }
  const steps = (job.steps ?? []).map(({ name: _label, ...step }) => (step.run ? { ...step, run: command(step) } : step));
  for (let index = 0; index < Math.max(steps.length, expectedSteps.length); index += 1) {
    if (!isDeepStrictEqual(steps[index], expectedSteps[index])) {
      const expected = expectedSteps[index];
      failures.push(`Pages ${name} job step ${index + 1} must be exactly the reviewed one: ${expected ? expected.run ?? expected.uses : "none"}`);
      break;
    }
  }
}

// Each shard runs its own part of the browser tests, so the list must be complete.
const shards = workflow.jobs.browser?.strategy?.matrix?.shard ?? [];
if (shards.length === 0 || !isDeepStrictEqual(workflow.jobs.browser.strategy, {
  "fail-fast": false,
  matrix: { shard: shards.map((_, index) => `${index + 1}/${shards.length}`) },
})) {
  failures.push("Browser shards must cover the whole suite exactly once");
}
if (checkJobNames.some((name) => name !== "browser" && workflow.jobs[name]?.strategy) || deploy.strategy) {
  failures.push("Only the browser job may use a matrix");
}

if (deploy.if !== mainEvent || !isDeepStrictEqual([deploy.needs].flat().sort(), [...checkJobNames].sort())
  || deploy.environment?.name !== "github-pages") {
  failures.push("Pages deployment must require a trusted main event and every successful check job");
}
if (!isDeepStrictEqual(deploy.permissions, { ...readOnly, pages: "write", "id-token": "write" })) {
  failures.push("Only the deployment job may receive Pages and identity write permissions");
}
if (deploy.steps.length !== 1 || deploy.steps[0].uses !== pinned("actions/deploy-pages")) {
  failures.push("The deployment job must only run the reviewed Pages deployment action");
}
for (const [name, job] of Object.entries(workflow.jobs)) {
  if (!Number.isInteger(job["timeout-minutes"]) || job["timeout-minutes"] <= 0) {
    failures.push(`Pages ${name} job needs a positive timeout in minutes`);
  }
}

// Workflow Lint may be skipped only when none of the files it reads changed.
const lint = parse(read(".github/workflows/workflow-lint.yml"));
const lintInputs = [".github/**", "**/action.yml", "**/action.yaml"];
if (!isDeepStrictEqual(lint.on, {
  pull_request: { paths: lintInputs },
  push: { branches: ["main"], paths: lintInputs },
  merge_group: null,
  workflow_dispatch: null,
})) {
  failures.push("Workflow Lint must run for every file it reads, in merge queues and by hand");
}
if (lint.jobs.workflows.steps.at(-1).run.trim().split("\n").at(-1) !== '"$RUNNER_TEMP/actionlint" -color') {
  failures.push("Workflow Lint must check whole workflows; other files need their path in its filter");
}

for (const scriptName of ["markers", "content", "test:lib", "lint", "typecheck", "a11y", "images", "nav", "surfaces", "workflow", "browser", "build", "smoke", "check:site", "check:release"]) {
  if (!packageJson.scripts?.[scriptName]) {
    failures.push(`package.json is missing ${scriptName} script`);
  }
}

if (packageJson.scripts?.build !== "astro build") {
  failures.push('package.json build script must remain "astro build"');
}

const makefile = read("Makefile");
if (!makefile.includes("check-all: check-python\n\tnpm run check")) {
  failures.push("Local checks must include both Python and website checks");
}
const pythonChecks = makefile.split("check-python:\n")[1]?.split("\n\n")[0] ?? "";
for (const command of ["ruff format --check scripts", "ruff check scripts", "mypy", "vulture", "python scripts/generate-site-fonts.py --check"]) {
  if (!pythonChecks.split("\n").includes(`\tuv run --locked ${command}`)) {
    failures.push(`Python checks must run the locked ${command}`);
  }
}

const splitSteps = (script) => (script ?? "").split("&&").map((step) => step.trim());
// CI runs these two commands in separate jobs, so together they must be the whole local check.
const checkParts = splitSteps(packageJson.scripts?.check);
if (!isDeepStrictEqual(checkParts, ["npm run check:site", "npm run browser"])) {
  failures.push("Full check must run exactly the site and browser checks that CI runs");
}
const siteSteps = splitSteps(packageJson.scripts?.["check:site"]);
if (!isDeepStrictEqual(siteSteps.slice(-2), ["npm run build", "npm run smoke"])) {
  failures.push("Site check must end by building dist and inspecting that build");
}
const fullSteps = [...siteSteps, "npm run browser"];
for (const command of [
  "npm run format:check",
  "npm run unused",
  "npm run duplicates",
  "npm run markers",
  "npm run brand:icons:test",
  "npm run content",
  "npm run test:lib",
  "npm run lint",
  "npm run typecheck",
  "tsc --noEmit",
  "npm run a11y",
  "npm run images",
  "npm run nav",
  "npm run surfaces",
  "npm run workflow",
  "npm run browser",
  "npm run build",
  "npm run smoke",
]) {
  if (!fullSteps.includes(command)) {
    failures.push(`Full check does not include ${command}`);
  }
}
if (fullSteps.includes("tsc --noEmit") && fullSteps.indexOf("tsc --noEmit") < fullSteps.indexOf("npm run typecheck")) {
  failures.push("Run Astro type checking before tsc so generated types are current");
}

const releaseCommands = [
  "npm run markers",
  "npm run content",
  "npm run lint",
  "npm run typecheck",
  "npm run a11y",
  "npm run images",
  "npm run nav",
  "npm run surfaces",
  "npm run workflow",
  "npm run build",
  "npm run smoke",
];
const releaseCheck = packageJson.scripts?.["check:release"] ?? "";
if (/\b(?:uv|check-python)\b/.test(releaseCheck)) {
  failures.push("Release builds must run without Python development tools");
}
const releaseSteps = splitSteps(releaseCheck).filter(Boolean);
let previousReleaseIndex = -1;
for (const command of releaseCommands) {
  const index = releaseSteps.indexOf(command);
  if (index === -1) {
    failures.push(`Release check does not include ${command}`);
  } else if (index <= previousReleaseIndex) {
    failures.push(`Release check runs ${command} out of order`);
  } else {
    previousReleaseIndex = index;
  }
}
if (releaseSteps.includes("npm run browser") || /\bbrowser\b/.test(releaseCheck)) {
  failures.push("Release check must exclude browser checks");
}

const expectedRedirects = ["sentrydigest", "sentryinsight", "grcinsight", "sentrysearch"].map((slug) => ({
  source: `/${slug}`,
  destination: `/projects/${slug}/`,
  permanent: true,
}));
expectedRedirects.push({
  source: "/sentrydigest/archive/",
  destination: "https://sentrydigest.ricomanifesto.com/archive/",
  permanent: true,
});
expectedRedirects.push({
  source: "/sentrydigest/",
  destination: "/projects/sentrydigest/",
  permanent: true,
});

const vercelConfigPath = join(root, "vercel.json");
if (!existsSync(vercelConfigPath)) {
  failures.push("Missing root vercel.json");
} else {
  try {
    const vercelConfig = JSON.parse(read("vercel.json"));
    if (vercelConfig?.buildCommand !== "npm run check:release") {
      failures.push('vercel.json buildCommand must be "npm run check:release"');
    }
    if (vercelConfig?.outputDirectory !== "dist") {
      failures.push('vercel.json outputDirectory must be "dist"');
    }
    if (!isDeepStrictEqual(vercelConfig?.redirects, expectedRedirects)) {
      failures.push("vercel.json must match the six expected permanent redirects exactly");
    }
  } catch {
    failures.push("vercel.json must be valid JSON");
  }
}

if (!packageJson.scripts.browser.includes("CleanTestArtifacts.mjs")
  || !packageJson.scripts.browser.includes("playwright test")) {
  failures.push("Browser script does not clean stale artifacts and run Playwright");
}
// CI installs the browser first, so both installs must ask for the same build.
if (!packageJson.scripts.browser.split("&&").some((step) => step.trim() === "playwright install --only-shell chromium")) {
  failures.push("Browser script must install only the Chromium headless shell");
}

for (const directory of ["test-results", "playwright-report", "blob-report"]) {
  if (!cleanup.includes(`"${directory}"`)) {
    failures.push(`Test cleanup does not remove ${directory}`);
  }
}

if (!playwright.includes('testDir: "./tests/browser"')
  || !playwright.includes('command: "npm run build && npm run preview')) {
  failures.push("Playwright does not test the built preview from tests/browser");
}

for (const [label, source, required] of [
  ["homepage projects", projectsSection, 'import { projectActionLinkBehavior, projects }'],
  ["project routes", projectRoute, 'import { projects, type PortfolioProject }'],
  ["sitemap", sitemap, 'import { projects }'],
]) {
  if (!source.includes(required)) {
    failures.push(`${label} do not use the canonical portfolio collection`);
  }
}

if (!projectRoute.includes("getStaticPaths()") || !projectRoute.includes("projects.map")) {
  failures.push("Project routes are not generated from the canonical collection");
}

if (projectsSection.includes("setInterval") || projectsSection.includes("projectCarousel")) {
  failures.push("Project collection still owns timer-driven carousel state");
}

if (!projectsSection.includes("/projects/${project.page.slug}/")) {
  failures.push("Project cards do not link to canonical /projects/<slug>/ case-study pages");
}

if (projectsSection.includes("Operator outcome:")) {
  failures.push("Project cards must not retain retired Operator outcome boilerplate");
}

if (!projectsSection.includes("projects-newsletter") || !projectsSection.includes("project.card")) {
  failures.push("Project section is missing the personal project card content or post-tools newsletter story");
}

const nestedCaseStudy = join(root, "src/pages/projects/sentrysearch/llm-evaluation.astro");
const legacyCaseStudy = join(root, "public/projects/sentrysearch/llm-evaluation/index.html");
if (!existsSync(nestedCaseStudy) || existsSync(legacyCaseStudy)) {
  failures.push("Nested SentrySearch evidence is not owned by the shared Astro route");
}

for (const removedBehavior of ["projectCarouselBehavior", "aboutBehavior", "footerBehavior"]) {
  if (portfolio.includes(removedBehavior)) {
    failures.push(`Portfolio content still freezes presentation through ${removedBehavior}`);
  }
}

for (const script of [
  "scripts/CheckSourceAccessibility.mjs",
  "scripts/CheckSourceNavigation.mjs",
  "scripts/CheckSurfaceContracts.mjs",
  "scripts/CheckSourceWorkflow.mjs",
]) {
  const scriptPath = join(root, script);
  const content = readFileSync(scriptPath, "utf8");
  if (statSync(scriptPath).size > 16 * 1024) {
    failures.push(`${script} is too large for its narrow source-level contract`);
  }
  if (/#[0-9a-f]{3,8}|font-size:\\s|padding:\\s/i.test(content)) {
    failures.push(`${script} pins cosmetic source literals`);
  }
}

if (failures.length > 0) {
  console.error("Source workflow check failed:");
  for (const failure of failures) {
    console.error(`- ${failure}`);
  }
  process.exit(1);
}

console.log("Source workflow check passed.");
