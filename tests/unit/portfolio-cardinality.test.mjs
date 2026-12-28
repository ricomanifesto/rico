import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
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

  const publicMarkdown = readSource("src/lib/PublicMarkdown.ts");
  assert.match(
    publicMarkdown,
    /\bpost\.topics\b/,
    "src/lib/PublicMarkdown.ts must preserve post.topics in renderWritingMarkdown",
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
    /I’m based in Chicago\. One of the things I really enjoy about threat hunting is reading through someone else’s incident response write-up and asking, <em>Would we have caught it\?<\/em>/,
    "About must render the Chicago threat hunting opening with italic question",
  );
  assert.match(
    aboutMarkup,
    /Sometimes the detection rule is right there in the write-up\. I still have to figure out whether we log the one event it depends on\./,
    "About must render the detection logging paragraph",
  );
  assert.match(
    aboutMarkup,
    /I’d happily spend an afternoon working through that with someone\. If we have to start every investigation by tracking down the same advisories and sorting out who quoted whom, that’s the part I’d like to automate\./,
    "About must render the automation collaboration paragraph",
  );
  assert.match(
    aboutMarkup,
    /Outside of work, I read a lot about geopolitics, security history, and how people make decisions with incomplete information\./,
    "About must render the outside reading paragraph",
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

  const publicMarkdown = readSource("src/lib/PublicMarkdown.ts");
  assert.doesNotMatch(
    publicMarkdown,
    /Tech stack:|Programming languages:|\btechStack\b|\bprogrammingLanguages\b/,
    "src/lib/PublicMarkdown.ts must not emit tech stack or programming language lines",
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
    /<Home[^>]*hasMoreWriting=\{hasMoreWriting\}/,
    "src/pages/index.astro must pass hasMoreWriting to Home",
  );
  assert.doesNotMatch(
    indexAstro,
    /<Home[^>]*client:/,
    "src/pages/index.astro must keep Home server-rendered without client hydration",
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

test("renders approved homepage hero, Selected work cards, and newsletter story without Working together section", () => {
  const hero = loadTranspiledModule("src/content/hero.ts");
  const navigation = loadTranspiledModule("src/content/navigation.ts");
  const portfolio = loadTranspiledModule("src/content/portfolio.ts");

  const { default: IntroSection } = loadTranspiledModule("src/components/IntroSection.tsx", {
    react: React,
    "../content/hero": hero,
    "../content/navigation": navigation,
  });
  const introMarkup = renderToStaticMarkup(React.createElement(IntroSection));
  assert.match(introMarkup, /<h1[^>]*>I build security systems that show their work\.<\/h1>/);
  assert.match(
    introMarkup,
    /I’m Michael Rico\. I work on threat intelligence and detection engineering, and I build open-source tools for both\./,
  );
  assert.match(
    introMarkup,
    /Say I read five articles about a vulnerability being exploited\. I follow the links back to the original researcher, who’s still investigating <em>possible<\/em> exploitation\./,
  );
  assert.match(
    introMarkup,
    /Before I move that patch up the queue, <a[^>]*href="\/writing\/how-one-security-report-can-look-like-five\/"[^>]*>I’d like to know what happened to the word <em>possible<\/em>\.<\/a>/,
  );
  assert.match(introMarkup, /<a href="#projects">Selected work<\/a>/);
  assert.match(introMarkup, /<a href="\/writing\/">Writing<\/a>/);
  assert.match(introMarkup, /<a href="mailto:michaelrico124@gmail\.com">Email me<\/a>/);

  const { default: ProjectsSection } = loadTranspiledModule("src/components/ProjectsSection.tsx", {
    react: React,
    "../content/portfolio": portfolio,
  });
  const projectsMarkup = renderToStaticMarkup(React.createElement(ProjectsSection));
  assert.match(projectsMarkup, /data-contract="Portfolio\.SelectedWork\.v1"/);
  assert.doesNotMatch(projectsMarkup, /Operator outcome:/i);
  assert.match(projectsMarkup, /A model can do a much better job of explaining why a registry key matters and change the key in the process\./);
  assert.match(
    projectsMarkup,
    /href="https:\/\/github\.com\/ricomanifesto\/SentrySearch\/blob\/c7631a6df777bc05948ffa2454ea9ab6625e2040\/tests\/test_llm_evaluation\.py#L775-L804"/,
  );
  assert.match(projectsMarkup, /href="https:\/\/sentrysearch\.ricomanifesto\.com\/sample"/);
  assert.match(projectsMarkup, /href="\/projects\/sentrysearch\/llm-evaluation\/"/);
  assert.match(projectsMarkup, /href="\/projects\/sentrysearch\/"/);
  assert.match(projectsMarkup, /href="https:\/\/sentrydigest\.ricomanifesto\.com\/archive\/"/);
  assert.match(projectsMarkup, /href="https:\/\/sentryinsight\.ricomanifesto\.com\/reports\/"/);
  assert.match(projectsMarkup, /href="https:\/\/grcinsight\.ricomanifesto\.com\/publication-history\/"/);

  const lastCardIndex = projectsMarkup.lastIndexOf("</article>");
  const newsletterIndex = projectsMarkup.indexOf("Security &amp; GRC Notes");
  assert.ok(lastCardIndex > 0 && newsletterIndex > lastCardIndex, "Security & GRC Notes story must appear after the 4 project cards");
  assert.match(
    projectsMarkup,
    /I built SentryDigest, SentryInsight, and GRCInsight to spend less time checking websites\. At some point it occurred to me that I’d given myself three more websites to check\./,
  );
  assert.match(
    projectsMarkup,
    /So I put the day’s findings in <a[^>]*href="https:\/\/newsletter\.ricomanifesto\.com\/"[^>]*>one evening email<\/a>\. If nothing new passes the checks that day, there’s no email\./,
  );

  assert.equal(
    existsSync(join(root, "src/components/WorkingTogetherSection.tsx")),
    false,
    "WorkingTogetherSection component file must remain removed",
  );
  const homeSource = readSource("src/Home.tsx");
  assert.doesNotMatch(
    homeSource,
    /WorkingTogetherSection|working-together/,
    "src/Home.tsx must not import or render WorkingTogetherSection",
  );
  const indexStyles = readSource("src/index.css");
  assert.doesNotMatch(
    indexStyles,
    /\.working-together-/,
    "src/index.css must not retain .working-together-* styles",
  );

  assert.match(projectsMarkup, /aria-label="SentrySearch live site"/);
  assert.match(projectsMarkup, /aria-label="SentryDigest live site"/);
  assert.match(projectsMarkup, /aria-label="SentryInsight live site"/);
  assert.match(projectsMarkup, /aria-label="GRCInsight live site"/);

  for (const project of portfolio.projects) {
    assert.ok(
      typeof project.page.pageTitle === "string"
        && project.page.pageTitle.includes(project.page.name)
        && project.page.pageTitle.includes("Michael Rico"),
      `${project.page.slug} must define page.pageTitle with product name, purpose, and Michael Rico`,
    );

    const inlineLinks = project.card.paragraphs.flat().filter((segment) => typeof segment !== "string");
    const liveSiteLink = inlineLinks.find((link) => link.label === project.page.name);
    assert.ok(liveSiteLink, `${project.page.slug} card must include an inline live product link`);
    assert.equal(
      liveSiteLink.href,
      project.links.demo?.href,
      `${project.page.slug} inline product link must match canonical links.demo.href`,
    );
    assert.equal(
      liveSiteLink.ariaLabel,
      `${project.page.name} live site`,
      `${project.page.slug} inline product link must disambiguate its accessible name starting with its visible label`,
    );

    const cardHrefs = new Set(project.card.links.map((link) => link.href));
    assert.ok(cardHrefs.has(`/projects/${project.page.slug}/`), `${project.page.slug} card must link to canonical case study`);
    assert.ok(cardHrefs.has(project.links.repository.href), `${project.page.slug} card must link to canonical repository`);
    assert.ok(cardHrefs.has(project.page.evidence.href), `${project.page.slug} card must link to canonical evidence`);
    if (project.page.sampleReport) {
      assert.ok(cardHrefs.has(project.page.sampleReport.href), `${project.page.slug} card must link to canonical sample report`);
    }
    if (project.page.pinnedTest) {
      assert.ok(
        inlineLinks.some((link) => link.href === project.page.pinnedTest.href),
        `${project.page.slug} card must link to canonical pinned test`,
      );
    }

    const combinedCaseText = [
      project.description,
      project.page.metaDescription,
      project.page.caseStudy.audience,
      project.page.caseStudy.problem,
      project.page.caseStudy.outcome,
      project.page.caseStudy.trust,
    ].join(" ");
    assert.doesNotMatch(
      combinedCaseText,
      /verified exploitation brief|set patching order from one verified|public run history for every issue|public publication journal/i,
      `${project.page.slug} must avoid overstated claims and stiff phrasing`,
    );
  }
});
