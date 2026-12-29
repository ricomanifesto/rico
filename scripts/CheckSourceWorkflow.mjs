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
const { build, deploy } = workflow.jobs;
const buildSteps = build.steps;
const readOnly = { contents: "read" };

if (!isDeepStrictEqual(Object.keys(workflow.jobs).sort(), ["build", "deploy"])) {
  failures.push("Only the build and deploy jobs may participate in Pages publication");
}
for (const [name, job] of [["build", build], ["deploy", deploy]]) {
  if (!Number.isInteger(job["timeout-minutes"]) || job["timeout-minutes"] <= 0) {
    failures.push(`Pages ${name} job needs a positive timeout in minutes`);
  }
}
if (build.if !== trustedBuild) {
  failures.push("Pages build must check only same-repository pull requests or trusted main events");
}
if (!isDeepStrictEqual(workflow.permissions, readOnly)
  || !isDeepStrictEqual(build.permissions, readOnly)
  || !isDeepStrictEqual(deploy.permissions, { ...readOnly, pages: "write", "id-token": "write" })) {
  failures.push("Only the deployment job may receive Pages and identity write permissions");
}

const pinned = (action) => `${action}@${pinnedActions.get(action)}`;
const buildActions = buildSteps.filter((step) => step.uses);
if (!isDeepStrictEqual(buildActions.map((step) => step.uses), [
  pinned("actions/checkout"), pinned("actions/setup-node"), pinned("astral-sh/setup-uv"), pinned("actions/upload-pages-artifact"),
]) || deploy.steps.length !== 1 || deploy.steps[0].uses !== pinned("actions/deploy-pages")) {
  failures.push("Pages actions must run once in their designated jobs at reviewed revisions");
}
const [checkout, setup, setupUv, upload] = buildActions;
if (!isDeepStrictEqual(setupUv?.with, { version: "0.12.0", "enable-cache": false })) {
  failures.push("Pages must install the reviewed uv version");
}
if (checkout?.with?.["persist-credentials"] !== false) {
  failures.push("Checkout must not persist workflow credentials");
}
if (upload?.if !== mainEvent || deploy.if !== mainEvent || deploy.needs !== "build"
  || deploy.strategy || build.strategy || deploy.environment?.name !== "github-pages") {
  failures.push("Pages artifact upload and deployment must require a trusted main event and successful build");
}
if (upload !== buildSteps.at(-1) || !isDeepStrictEqual(upload?.with, { path: "./dist" })) {
  failures.push("Pages must upload only ./dist after all checks");
}

let previousBuildIndex = -1;
function requireBuildStep(label, matches) {
  const index = buildSteps.findIndex(matches);
  if (index <= previousBuildIndex) {
    failures.push(`Pages build command is missing or out of order: ${label}`);
    return;
  }
  const step = buildSteps[index];
  if ("if" in step || "continue-on-error" in step) {
    failures.push(`Pages build command must block on failure and run unconditionally: ${label}`);
  }
  previousBuildIndex = index;
}

for (const artifact of ["verifier", "contract"]) {
  const file = artifact === "verifier" ? "portfolio-primitives-verifier-v1.py" : "portfolio-primitives-v1.json";
  const output = `"$RUNNER_TEMP/${file}"`;
  const args = `--artifact ${artifact} --canonical-output ${output}`;
  const fetch = `if ! python3 -B scripts/verify-portfolio-primitives.py fetch ${args}; then python3 scripts/fetch-portfolio-primitives.py ${args} fi`;
  const compare = `python3 contracts/portfolio-primitives-verifier-v1.py compare --artifact ${artifact} --local-artifact contracts/${file} --canonical-artifact ${output}`;
  const command = (step) => step.run?.replaceAll("\\\n", " ").trim().replace(/\s+/g, " ");
  requireBuildStep(`Fetch canonical portfolio primitives ${artifact}`, (step) => command(step) === fetch);
  requireBuildStep(`Check portfolio primitives ${artifact} drift`, (step) => command(step) === compare);
}
for (const command of [
  "npm ci",
  "npm audit --audit-level=high",
  "uv sync --locked",
  "make check-python",
  "npx playwright install --with-deps --only-shell chromium",
  "npm run check",
]) {
  if (command === "uv sync --locked") {
    requireBuildStep("Set up uv", (step) => step.uses === pinned("astral-sh/setup-uv"));
  }
  requireBuildStep(command, (step) => step.run === command);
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
const minimumNode = packageJson.engines?.node?.replace(/^>=/, "");
if (!minimumNode || setup?.with?.["node-version"] !== minimumNode) {
  failures.push("Deployment workflow does not use the package minimum Node version");
}

for (const scriptName of ["markers", "content", "test:lib", "lint", "typecheck", "a11y", "images", "nav", "surfaces", "workflow", "browser", "build", "smoke", "check:release"]) {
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
for (const command of ["ruff format --check scripts", "ruff check scripts", "mypy", "vulture"]) {
  if (!pythonChecks.split("\n").includes(`\tuv run --locked ${command}`)) {
    failures.push(`Python checks must run the locked ${command}`);
  }
}

const fullSteps = (packageJson.scripts?.check ?? "").split("&&").map((step) => step.trim());
for (const command of [
  "npm run format:check",
  "npm run unused",
  "npm run duplicates",
  "npm run markers",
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
const releaseSteps = releaseCheck.split("&&").map((step) => step.trim()).filter(Boolean);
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
