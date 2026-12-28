import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join, relative } from "node:path";

const root = process.cwd();
const srcRoot = join(root, "src");
const failures = [];

const read = (path) => readFileSync(join(root, path), "utf8");
const sourceFiles = walk(srcRoot).filter((path) => /\.(astro|tsx)$/.test(path));
const source = sourceFiles.map((path) => ({ path, content: readFileSync(path, "utf8") }));
const indexPage = read("src/pages/index.astro");
const home = read("src/Home.tsx");
const about = read("src/components/AboutMe.tsx");
const projects = read("src/components/ProjectsSection.tsx");
const projectPage = read("src/pages/projects/[slug].astro");
const header = read("src/components/Header.tsx");
const themeToggle = read("src/components/ThemeToggle.tsx");
const footer = read("src/components/Footer.tsx");
const indexCss = read("src/index.css");

// This check intentionally owns source-level semantic invariants only.
// Contrast, focus visibility/order, tap targets, responsive overflow, reduced
// motion, and visitor journeys are measured in Playwright against the build.
for (const { path, content } of source) {
  if (/\btabIndex=\{[1-9]\d*\}|\btabindex=["'][1-9]\d*["']/.test(content)) {
    failures.push(`${relative(root, path)} uses a positive tabindex`);
  }

  if (/<(?:div|span)\b[^>]*\bonClick=/.test(content)) {
    failures.push(`${relative(root, path)} puts click behavior on a non-interactive element`);
  }
}

if (/outline\s*:\s*(?:none|0)\b/.test(indexCss)) {
  failures.push("src/index.css removes focus outlines");
}

for (const [label, content] of [
  ["About", about],
  ["Projects", projects],
  ["Footer", footer],
]) {
  if (content.includes("whileInView") || /initial=\{\{[^}]*opacity:\s*0/.test(content)) {
    failures.push(`${label} content is hidden until it enters the viewport`);
  }
}

for (const [label, content, required] of [
  ["index page", indexPage, "<SkipLink />"],
  ["index page", indexPage, "<Header client:idle />"],
  ["Home", home, "<main id=\"main-content\" tabIndex={-1}"],
]) {
  if (!content.includes(required)) {
    failures.push(`${label} is missing semantic shell element: ${required}`);
  }
}

for (const [label, content, id, headingId] of [
  ["About", about, "about", "about-heading"],
  ["Projects", projects, "projects", "projects-heading"],
]) {
  if (!content.includes(`id=\"${id}\"`) || !content.includes(`aria-labelledby=\"${headingId}\"`)) {
    failures.push(`${label} section is not named by its visible heading`);
  }
}

if (existsSync(join(root, "src/components/Experience.tsx"))) {
  failures.push("Retired src/components/Experience.tsx must remain removed");
}

for (const required of [
  "<article",
  'data-testid="project-collection"',
  'aria-label={`${label} for ${projectTitle}`}',
  'alt=""',
  'aria-hidden="true"',
]) {
  if (!projects.includes(required)) {
    failures.push(`Projects is missing semantic: ${required}`);
  }
}

if (!projectPage.includes('aria-label={`${project.page.evidence.label} for ${project.page.name}`}')) {
  failures.push("Project evidence links do not preserve their visible label with project-specific accessible names");
}

if (!indexCss.includes("@media (prefers-reduced-motion: reduce)")) {
  failures.push("Global styles do not declare a reduced-motion fallback");
}

if (!/prefers-reduced-motion:\s*reduce[\s\S]*scroll-behavior:\s*auto/.test(indexCss)) {
  failures.push("Reduced-motion styles do not disable smooth scrolling");
}

for (const required of [
  "<button",
  'id="theme-toggle"',
  'type="button"',
  'aria-label="Toggle color theme"',
]) {
  if (!themeToggle.includes(required)) {
    failures.push(`ThemeToggle is missing button semantic: ${required}`);
  }
}

if (!header.includes("<ThemeToggle />")) {
  failures.push("Header does not render the ThemeToggle button");
}

for (const required of [
  "@media (prefers-color-scheme: dark)",
  ':root:not([data-theme="light"])',
  'html[data-theme="dark"]',
  'html[data-theme="light"]',
]) {
  if (!indexCss.includes(required)) {
    failures.push(`Global styles do not declare theme rule: ${required}`);
  }
}

if (failures.length > 0) {
  console.error("Source accessibility check failed:");
  for (const failure of failures) {
    console.error(`- ${failure}`);
  }
  process.exit(1);
}

console.log("Source accessibility check passed.");

function walk(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    return entry.isDirectory() ? walk(path) : [path];
  });
}
