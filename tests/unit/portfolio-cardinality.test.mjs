import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import * as lucideReact from "lucide-react";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ts from "typescript";

const root = process.cwd();
const readSource = (relativePath) => readFileSync(join(root, relativePath), "utf8");

function loadTranspiledModule(relativePath, externals = {}) {
  const source = readSource(relativePath);
  const { outputText } = ts.transpileModule(source, {
    fileName: relativePath,
    compilerOptions: {
      jsx: ts.JsxEmit.React,
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true,
    },
  });
  const module = { exports: {} };
  const customRequire = (specifier) => {
    if (specifier in externals) {
      return externals[specifier];
    }
    throw new Error(`Unexpected runtime import "${specifier}" in ${relativePath}`);
  };
  const evaluator = new Function("require", "module", "exports", "React", outputText);
  evaluator(customRequire, module, module.exports, React);
  return module.exports;
}

test("keeps writing topics as BlogPosting keywords on the homepage", () => {
  const indexAstro = readSource("src/pages/index.astro");
  assert.match(
    indexAstro,
    /\bkeywords\s*:\s*post\.data\.topics\b/,
    "src/pages/index.astro must preserve keywords in BlogPosting structured data",
  );
});

test("renders homepage All writing link only when hasMoreWriting is true", () => {
  const { default: LatestWritingSection } = loadTranspiledModule(
    "src/components/LatestWritingSection.tsx",
    {
      react: React,
      "lucide-react": lucideReact,
    },
  );

  const samplePosts = [
    {
      title: "How One Security Report Can Look Like Five",
      description: "A short summary of security and GRC reports.",
      href: "/writing/how-one-security-report-can-look-like-five/",
      publishedAt: "2026-11-23",
      publishedLabel: "November 23, 2026",
      readingMinutes: 2,
    },
  ];

  const defaultMarkup = renderToStaticMarkup(
    React.createElement(LatestWritingSection, { posts: samplePosts }),
  );
  assert.doesNotMatch(
    defaultMarkup,
    /href="\/writing\/"/,
    "omits /writing/ archive link when hasMoreWriting is omitted",
  );
  assert.doesNotMatch(
    defaultMarkup,
    /All writing/,
    "omits All writing label when hasMoreWriting is omitted",
  );
  assert.match(defaultMarkup, /How One Security Report Can Look Like Five/);
  assert.match(defaultMarkup, /href="\/writing\/how-one-security-report-can-look-like-five\/"/);
  assert.match(
    defaultMarkup,
    /<a[^>]*href="https:\/\/newsletter\.ricomanifesto\.com\/"[^>]*class="writing-rss-link"[^>]*>[\s\S]*?Subscribe by email/,
    "renders homepage Subscribe by email link even when hasMoreWriting is omitted",
  );

  const trueMarkup = renderToStaticMarkup(
    React.createElement(LatestWritingSection, { posts: samplePosts, hasMoreWriting: true }),
  );
  assert.match(
    trueMarkup,
    /<a[^>]*href="\/writing\/"[^>]*class="writing-view-all-link"[^>]*>All writing/,
    "renders /writing/ All writing link when hasMoreWriting is true",
  );

  const indexAstro = readSource("src/pages/index.astro");
  assert.match(
    indexAstro,
    /const\s+hasMoreWriting\s*=\s*allPublishedPosts\.length\s*>\s*posts\.length\s*;/,
    "src/pages/index.astro must compute hasMoreWriting from allPublishedPosts.length > posts.length",
  );
  assert.match(
    indexAstro,
    /<Home[^>]*hasMoreWriting=\{hasMoreWriting\}/,
    "src/pages/index.astro must pass hasMoreWriting to Home",
  );
});

test("elevates Newsletter in Header primary navigation without false-matching root path", () => {
  const navigation = loadTranspiledModule("src/content/navigation.ts");
  const headerNavLinkModule = loadTranspiledModule("src/components/HeaderNavLink.tsx", {
    react: React,
    "@/content/navigation": navigation,
  });
  const socialLinkModule = loadTranspiledModule("src/components/SocialLink.tsx", {
    react: React,
    "lucide-react": lucideReact,
    "@/content/navigation": navigation,
  });
  const themeToggleModule = loadTranspiledModule("src/components/ThemeToggle.tsx", {
    react: React,
    "lucide-react": lucideReact,
  });
  const { default: Header } = loadTranspiledModule("src/components/Header.tsx", {
    react: React,
    "@/content/navigation": navigation,
    "@/components/HeaderNavLink": headerNavLinkModule,
    "@/components/SocialLink": socialLinkModule,
    "@/components/ThemeToggle": themeToggleModule,
  });

  const homeHeader = renderToStaticMarkup(React.createElement(Header, { currentPath: "/" }));
  assert.match(
    homeHeader,
    /<a href="\/#intro" aria-current="location"[^>]*>Home<\/a>/,
    "homepage marks Home as active",
  );
  assert.match(
    homeHeader,
    /<a href="https:\/\/newsletter\.ricomanifesto\.com\/"[^>]*data-label="Newsletter"[^>]*>Newsletter<\/a>/,
    "homepage renders Newsletter in primary navigation",
  );
  assert.doesNotMatch(
    homeHeader,
    /<a href="https:\/\/newsletter\.ricomanifesto\.com\/"[^>]*aria-current="location"/,
    "homepage never falsely marks external Newsletter link as active",
  );

  const writingHeader = renderToStaticMarkup(React.createElement(Header, { currentPath: "/writing/" }));
  assert.match(
    writingHeader,
    /<a href="\/writing\/" aria-current="location"[^>]*>Writing<\/a>/,
    "writing route marks Writing as active",
  );
  assert.doesNotMatch(
    writingHeader,
    /<a href="https:\/\/newsletter\.ricomanifesto\.com\/"[^>]*aria-current="location"/,
    "writing route never marks external Newsletter link as active",
  );
});

test("renders the approved homepage hero introduction and links", () => {
  const hero = loadTranspiledModule("src/content/hero.ts");
  const navigation = loadTranspiledModule("src/content/navigation.ts");

  const { default: IntroSection } = loadTranspiledModule("src/components/IntroSection.tsx", {
    react: React,
    "../content/hero": hero,
    "../content/navigation": navigation,
  });
  const introMarkup = renderToStaticMarkup(React.createElement(IntroSection));
  assert.match(
    introMarkup,
    /I’m Michael Rico\. I work on threat intelligence and detection engineering, and I build open-source tools for both\./,
  );
  assert.match(introMarkup, /<a href="#projects">Selected work<\/a>/);
  assert.match(introMarkup, /<a href="\/writing\/">Writing<\/a>/);
  assert.match(introMarkup, /<a href="mailto:michaelrico124@gmail\.com">Email me<\/a>/);
});

test("Selected work declares the supported contract version and the check refuses any other", (t) => {
  const { default: ProjectsSection } = loadTranspiledModule("src/components/ProjectsSection.tsx", {
    "../content/portfolio": loadTranspiledModule("src/content/portfolio.ts"),
  });
  const markup = renderToStaticMarkup(React.createElement(ProjectsSection));
  const [, marker] = markup.match(/<section id="projects"[^>]* data-contract="([^"]*)"/) ?? [];
  assert.equal(marker, "Portfolio.SelectedWork.v1", "the rendered section must declare version 1");

  const workDir = mkdtempSync(join(tmpdir(), "rico-surface-"));
  t.after(() => rmSync(workDir, { recursive: true, force: true }));
  cpSync(join(root, "src"), join(workDir, "src"), { recursive: true });
  mkdirSync(join(workDir, "contracts"));
  for (const name of ["portfolio-primitives-v1.json", "portfolio-primitives-verifier-v1.py"]) {
    cpSync(join(root, "contracts", name), join(workDir, "contracts", name));
  }
  const component = join(workDir, "src/components/ProjectsSection.tsx");
  const source = readFileSync(component, "utf8");
  const checkWith = (declared) => {
    writeFileSync(component, source.replace(`data-contract="${marker}"`, declared));
    return spawnSync(process.execPath, [join(root, "scripts/CheckSurfaceContracts.mjs")], {
      cwd: workDir,
      encoding: "utf8",
    });
  };

  const supported = checkWith(`data-contract="${marker}"`);
  assert.equal(supported.status, 0, supported.stderr);
  for (const version of ["v2", "v0", "v-1", "v1.0", "v01", "v", "1", "true", ""]) {
    const refused = checkWith(`data-contract="Portfolio.SelectedWork.${version}"`);
    assert.equal(refused.status, 1, `version "${version}" must be refused`);
    assert.match(refused.stderr, /missing epistemic surface contract: Portfolio\.SelectedWork\.v1/);
  }
  assert.equal(checkWith("").status, 1, "a section without a contract must be refused");
});
