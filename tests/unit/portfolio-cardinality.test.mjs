import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import * as lucideReact from "lucide-react";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ts from "typescript";

const root = process.cwd();
const readSource = (relativePath) => readFileSync(join(root, relativePath), "utf8");

function parseTypeScript(relativePath) {
  return ts.createSourceFile(
    relativePath,
    readSource(relativePath),
    ts.ScriptTarget.Latest,
    true,
    relativePath.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  );
}

function findInterface(sourceFile, name) {
  let match = null;
  const visit = (node) => {
    if (ts.isInterfaceDeclaration(node) && node.name.text === name) {
      match = node;
      return;
    }
    ts.forEachChild(node, visit);
  };
  visit(sourceFile);
  return match;
}

function getInterfacePropertyNames(interfaceNode) {
  return interfaceNode.members
    .filter((member) => ts.isPropertySignature(member) && ts.isIdentifier(member.name))
    .map((member) => member.name.text);
}

function getInterfaceProperty(interfaceNode, propertyName) {
  return interfaceNode.members.find(
    (member) =>
      ts.isPropertySignature(member)
      && ts.isIdentifier(member.name)
      && member.name.text === propertyName,
  );
}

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

test("retires the unused featured writing field from schema and frontmatter", () => {
  const contentConfig = readSource("src/content.config.ts");
  assert.doesNotMatch(
    contentConfig,
    /\bfeatured\s*:/,
    "src/content.config.ts must not declare an unused featured field",
  );

  const writingDir = join(root, "src/content/writing");
  const markdownFiles = readdirSync(writingDir).filter((file) => file.endsWith(".md"));
  assert.ok(markdownFiles.length > 0, "expected at least one writing markdown entry");

  for (const file of markdownFiles) {
    const content = readFileSync(join(writingDir, file), "utf8");
    const frontmatter = content.match(/^---\n([\s\S]*?)\n---/)?.[1] ?? "";
    assert.doesNotMatch(
      frontmatter,
      /^featured\s*:/m,
      `${file} frontmatter must not declare unused featured field`,
    );
  }
});

test("omits unread topics from WritingSummary while keeping article keywords and markdown topics", () => {
  const writingLib = parseTypeScript("src/lib/writing.ts");
  const writingSummary = findInterface(writingLib, "WritingSummary");
  assert.ok(writingSummary, "WritingSummary interface must exist in src/lib/writing.ts");

  const propertyNames = getInterfacePropertyNames(writingSummary);
  assert.ok(
    !propertyNames.includes("topics"),
    "WritingSummary must not carry an unread topics field",
  );

  const indexAstro = readSource("src/pages/index.astro");
  assert.doesNotMatch(
    indexAstro,
    /\btopics\s*:\s*post\.data\.topics\b/,
    "src/pages/index.astro latestWriting must not serialize unread topics",
  );
  assert.match(
    indexAstro,
    /\bkeywords\s*:\s*post\.data\.topics\b/,
    "src/pages/index.astro must preserve keywords in BlogPosting structured data",
  );

  const publicMarkdown = readSource("src/lib/public-markdown.ts");
  assert.match(
    publicMarkdown,
    /\bpost\.topics\b/,
    "src/lib/public-markdown.ts must preserve post.topics in renderWritingMarkdown",
  );
});

test("retires tech stack and programming language inventories across data, templates, styles, SVGs, and README", () => {
  const portfolioAst = parseTypeScript("src/content/portfolio.ts");
  const projectInterface = findInterface(portfolioAst, "PortfolioProject");
  const pageDetailsInterface = findInterface(portfolioAst, "ProjectPageDetails");

  assert.ok(projectInterface, "PortfolioProject interface must exist");
  assert.ok(pageDetailsInterface, "ProjectPageDetails interface must exist");
  assert.equal(
    findInterface(portfolioAst, "AboutContent"),
    null,
    "src/content/portfolio.ts must not retain obsolete AboutContent interface",
  );
  assert.ok(
    !getInterfacePropertyNames(projectInterface).includes("techStack"),
    "PortfolioProject must not declare techStack",
  );
  assert.ok(
    !getInterfacePropertyNames(pageDetailsInterface).includes("techStack"),
    "ProjectPageDetails must not declare techStack",
  );
  assert.ok(
    !getInterfacePropertyNames(pageDetailsInterface).includes("programmingLanguages"),
    "ProjectPageDetails must not declare programmingLanguages",
  );

  const portfolioModule = loadTranspiledModule("src/content/portfolio.ts");
  assert.equal(
    "aboutContent" in portfolioModule,
    false,
    "src/content/portfolio.ts must not export obsolete aboutContent",
  );
  const { projects } = portfolioModule;
  assert.ok(Array.isArray(projects) && projects.length === 4, "projects must contain the four portfolio projects");

  for (const project of projects) {
    assert.equal("techStack" in project, false, `${project.page.slug} must not define techStack`);
    assert.equal("techStack" in project.page, false, `${project.page.slug} must not define page.techStack`);
    assert.equal(
      "programmingLanguages" in project.page,
      false,
      `${project.page.slug} must not define page.programmingLanguages`,
    );
  }

  const navigation = loadTranspiledModule("src/content/navigation.ts");
  const { default: AboutMe } = loadTranspiledModule("src/components/AboutMe.tsx", {
    react: React,
    "../content/navigation": navigation,
  });
  const aboutMarkup = renderToStaticMarkup(React.createElement(AboutMe));
  assert.match(aboutMarkup, /<section id="about" aria-labelledby="about-heading"/);
  assert.match(aboutMarkup, /<h2 id="about-heading"[^>]*>About<\/h2>/);
  assert.doesNotMatch(aboutMarkup, /<h[13456]\b/i, "About must not introduce subheadings beyond About");
  assert.doesNotMatch(aboutMarkup, /<(?:ul|ol)\b/i, "About must not render lists");
  assert.doesNotMatch(
    aboutMarkup,
    /Technologies|about-technology|around one rule|The projects below apply that approach/i,
    "About must omit retired slogans, project previews, and technology lists",
  );
  assert.match(
    aboutMarkup,
    /I work on threat hunting, detection engineering, and incident response\. When two reports describe the same attack, I want to know whether two teams saw it or both reports point back to the same advisory\./,
    "About must render the updated personal introduction",
  );
  assert.match(
    aboutMarkup,
    /Outside of work, I read a lot about geopolitics, security history, and how software shapes decisions under uncertainty\./,
    "About must preserve the outside reading line",
  );
  assert.match(
    aboutMarkup,
    /<a(?=[^>]*href="https:\/\/github\.com\/ricomanifesto")(?=[^>]*target="_blank")(?=[^>]*rel="noopener noreferrer")[^>]*>Michael Rico on GitHub<\/a>/,
    "About must retain the accessible GitHub profile link",
  );
  assert.match(
    aboutMarkup,
    /<source\s+srcset="\/images\/profile-384\.webp"\s+type="image\/webp"\s*\/?>/i,
    "About portrait must preserve the WebP source",
  );
  assert.match(
    aboutMarkup,
    /<img(?=[^>]*src="\/images\/profile\.jpg")(?=[^>]*loading="lazy")(?=[^>]*decoding="async")(?=[^>]*fetchpriority="low")[^>]*\/?>/i,
    "About portrait must preserve fallback source and low-priority lazy loading",
  );

  const projectsSection = readSource("src/components/ProjectsSection.tsx");
  assert.doesNotMatch(
    projectsSection,
    /project-card-tech-stack|Built with|\btechStack\b/,
    "src/components/ProjectsSection.tsx must not render Built with stack lines",
  );

  const projectSlugAstro = readSource("src/pages/projects/[slug].astro");
  assert.doesNotMatch(
    projectSlugAstro,
    /project-detail-tech|programmingLanguage|\btechStack\b|aria-label="Technologies"/,
    "src/pages/projects/[slug].astro must not render stack lists or programmingLanguage JSON-LD",
  );

  const publicMarkdown = readSource("src/lib/public-markdown.ts");
  assert.doesNotMatch(
    publicMarkdown,
    /Tech stack:|Programming languages:|\btechStack\b|\bprogrammingLanguages\b/,
    "src/lib/public-markdown.ts must not emit tech stack or programming language lines",
  );

  const stylesheet = readSource("src/index.css");
  assert.doesNotMatch(
    stylesheet,
    /\.(?:about-technology-grid|about-technology-item|project-card-tech-stack|project-detail-tech)\b/,
    "src/index.css must not retain obsolete tech stack styles",
  );

  for (const [slug, expectedLine, forbiddenTerms] of [
    ["sentrysearch", "THREAT PROFILES  ·  BINARY RUBRIC", ["FASTAPI", "POSTGRESQL"]],
    ["sentrydigest", "THREE-HOUR BRIEFINGS  ·  FEED HEALTH", ["TYPESCRIPT", "EFFECT"]],
    ["sentryinsight", "ACTIVE CVE EXPLOITATION  ·  FAIL-CLOSED", ["PYTHON", "LANGGRAPH"]],
    ["grcinsight", "CONTROL MAPPING  ·  OUTCOME JOURNAL", ["PYTHON", "FASTAPI"]],
  ]) {
    const svg = readSource(`public/brand/projects/${slug}.svg`);
    const footerLine = svg.match(/<text[^>]*y="510"[^>]*>([^<]+)<\/text>/)?.[1] ?? "";
    assert.equal(
      footerLine,
      expectedLine,
      `public/brand/projects/${slug}.svg blue footer line must keep only the two descriptive terms`,
    );
    for (const term of forbiddenTerms) {
      assert.doesNotMatch(
        footerLine,
        new RegExp(`\\b${term}\\b`, "i"),
        `public/brand/projects/${slug}.svg must omit ${term} from its footer line`,
      );
    }
  }

  const readme = readSource("README.md");
  assert.doesNotMatch(
    readme,
    /plain-language description,\s*stack,/i,
    "README.md must not promise a per-project stack listing",
  );
  assert.match(readme, /^## Stack$/m, "README.md must preserve its contributor Stack section");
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

  const falseMarkup = renderToStaticMarkup(
    React.createElement(LatestWritingSection, { posts: samplePosts, hasMoreWriting: false }),
  );
  assert.doesNotMatch(
    falseMarkup,
    /href="\/writing\/"/,
    "omits /writing/ archive link when hasMoreWriting is false",
  );
  assert.doesNotMatch(
    falseMarkup,
    /All writing/,
    "omits All writing label when hasMoreWriting is false",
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
    /<App[^>]*hasMoreWriting=\{hasMoreWriting\}/,
    "src/pages/index.astro must pass hasMoreWriting to App",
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

  assert.equal(navigation.headerNavItems.length, 5);
  assert.deepEqual(navigation.headerNavItems[4], {
    label: "Newsletter",
    href: "https://newsletter.ricomanifesto.com/",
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

test("requires non-null ProjectImage on PortfolioProject and retires dead bgGradient fallback", () => {
  const portfolioAst = parseTypeScript("src/content/portfolio.ts");
  const projectInterface = findInterface(portfolioAst, "PortfolioProject");
  assert.ok(projectInterface, "PortfolioProject interface must exist");

  const propertyNames = getInterfacePropertyNames(projectInterface);
  assert.ok(
    !propertyNames.includes("bgGradient"),
    "PortfolioProject must not declare dead bgGradient field",
  );

  const imageProp = getInterfaceProperty(projectInterface, "image");
  assert.ok(imageProp?.type, "PortfolioProject must declare image");
  assert.equal(
    imageProp.type.getText(portfolioAst),
    "ProjectImage",
    "PortfolioProject.image must be required non-null ProjectImage",
  );

  const { projects } = loadTranspiledModule("src/content/portfolio.ts");
  for (const project of projects) {
    assert.equal(
      "bgGradient" in project,
      false,
      `${project.page.slug} must not carry retired bgGradient property`,
    );
    assert.ok(
      project.image && typeof project.image.src === "string" && project.image.src.length > 0,
      `${project.page.slug} must own a non-null ProjectImage`,
    );
  }

  const projectsSection = readSource("src/components/ProjectsSection.tsx");
  assert.doesNotMatch(
    projectsSection,
    /project-card-gradient|bgGradient/,
    "src/components/ProjectsSection.tsx must not retain the unreachable gradient fallback",
  );

  const stylesheet = readSource("src/index.css");
  assert.doesNotMatch(
    stylesheet,
    /\.project-card-gradient\b/,
    "src/index.css must not retain the dead .project-card-gradient rule",
  );
});
