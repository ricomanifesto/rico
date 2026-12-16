import { existsSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { isDeepStrictEqual } from "node:util";

const root = process.cwd();
const read = (path) => readFileSync(join(root, path), "utf8");
const packageJson = JSON.parse(read("package.json"));
const workflow = read(".github/workflows/deploy.yml");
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
  ["actions/upload-pages-artifact", "fc324d3547104276b827a68afc52ff2a11cc49c9"],
  ["actions/deploy-pages", "368f82528645a54fb793d4d04e342629a3f51346"],
]);
for (const [action, revision] of pinnedActions) {
  if (!workflow.includes(`uses: ${action}@${revision}`)) {
    failures.push(`Deployment workflow must pin ${action} to its reviewed revision`);
  }
}

const mainEvent = "(github.event_name == 'push' || github.event_name == 'workflow_dispatch') && github.ref == 'refs/heads/main'";
const trustedBuild = `(github.event_name == 'pull_request' && github.event.pull_request.head.repo.full_name == github.repository) || (${mainEvent})`;
const buildJob = workflow.split("  build:\n")[1]?.split("\n  deploy:")[0] ?? "";
const deployJob = workflow.split("  deploy:\n")[1] ?? "";
for (const [name, job] of [["build", buildJob], ["deploy", deployJob]]) {
  if (!/^    timeout-minutes: [1-9]\d*$/m.test(job)) {
    failures.push(`Pages ${name} job needs a positive timeout in minutes`);
  }
}
if (!buildJob.includes(`    if: ${trustedBuild}\n`)) {
  failures.push("Pages build must check only same-repository pull requests or trusted main events");
}
const workflowPermissions = workflow.split("\npermissions:\n")[1]?.split("\n\n")[0];
if (workflowPermissions !== "  contents: read"
  || !buildJob.includes("    permissions:\n      contents: read\n")
  || /(?:pages|id-token): write/.test(buildJob)
  || !deployJob.includes("    permissions:\n      contents: read\n      pages: write\n      id-token: write\n")) {
  failures.push("Only the deployment job may receive Pages and identity write permissions");
}
if (!buildJob.includes("          persist-credentials: false\n")) {
  failures.push("Checkout must not persist workflow credentials");
}
const artifactStep = buildJob.split("      - name: Upload artifact\n")[1] ?? "";
if (!artifactStep.includes(`        if: ${mainEvent}\n`)
  || !deployJob.includes(`    if: ${mainEvent}\n`)) {
  failures.push("Pages artifact upload and deployment must require a trusted main event");
}

const buildSteps = buildJob.split("\n      - ");
let previousBuildIndex = -1;
for (const command of [
  "npm ci",
  "npm audit --audit-level=high",
  "npx playwright install --with-deps chromium",
  "npm run check",
]) {
  const index = buildSteps.findIndex((step) => step.split("\n").includes(`        run: ${command}`));
  if (index === -1 || index <= previousBuildIndex) {
    failures.push(`Pages build command is missing or out of order: ${command}`);
  } else if (/^(?:        )?(?:if|continue-on-error):/m.test(buildSteps[index])) {
    failures.push(`Pages build command must block on failure and run unconditionally: ${command}`);
  }
  previousBuildIndex = index;
}

for (const snippet of [
  "Fetch canonical portfolio primitives verifier",
  "Check portfolio primitives verifier drift",
  "Fetch canonical portfolio primitives contract",
  "Check portfolio primitives contract drift",
  "python3 contracts/portfolio-primitives-verifier-v1.py fetch",
  "python3 contracts/portfolio-primitives-verifier-v1.py compare",
]) {
  if (!buildJob.includes(snippet)) {
    failures.push(`Deployment workflow build job is missing primitives check: ${snippet}`);
  }
}

const contractDriftIndex = buildJob.indexOf("Check portfolio primitives contract drift");
const runCheckIndex = buildJob.indexOf("run: npm run check");
if (contractDriftIndex === -1 || runCheckIndex === -1 || contractDriftIndex > runCheckIndex) {
  failures.push("Check portfolio primitives contract drift must run before run: npm run check");
}

const minimumNode = packageJson.engines?.node?.replace(/^>=/, "");
if (!minimumNode || !workflow.includes(`node-version: '${minimumNode}'`)) {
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

const expectedRedirects = ["sentrydigest", "sentryinsight", "grcinsight"].map((slug) => ({
  source: `/${slug}`,
  destination: `/projects/${slug}/`,
  permanent: true,
}));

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
      failures.push("vercel.json redirects must contain only the exact permanent rules for /sentrydigest, /sentryinsight, and /grcinsight");
    }
  } catch {
    failures.push("vercel.json must be valid JSON");
  }
}

if (!packageJson.scripts.browser.includes("CleanTestArtifacts.mjs")
  || !packageJson.scripts.browser.includes("playwright test")) {
  failures.push("Browser script does not clean stale artifacts and run Playwright");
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
