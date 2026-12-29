import assert from "node:assert/strict";
import { existsSync, readFileSync, statSync } from "node:fs";
import { cp, mkdir, mkdtemp, readFile, readdir, rm, symlink, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import test from "node:test";
import { build } from "astro";
import ts from "typescript";

import { MACHINE_READABLE_ENDPOINTS } from "../../src/lib/PublicMarkdown.ts";
import { findExcludedMarkers } from "../../scripts/PublicContentMarkers.mjs";

const EXPECTED_PORTFOLIO_MACHINE_ENDPOINTS = [
  "https://sentrydigest.ricomanifesto.com/llms.txt",
  "https://sentrydigest.ricomanifesto.com/index.md",
  "https://sentrydigest.ricomanifesto.com/digest-bundle.json",
  "https://sentrydigest.ricomanifesto.com/feed.xml",
  "https://sentrydigest.ricomanifesto.com/news-data.json",
  "https://sentrydigest.ricomanifesto.com/sentryinsight-context.json",
  "https://sentrydigest.ricomanifesto.com/grcinsight-context.json",
  "https://sentrydigest.ricomanifesto.com/connections-30d.json",
  "https://sentrydigest.ricomanifesto.com/contracts/reporting-connections-v1.json",
  "https://sentrydigest.ricomanifesto.com/cve-signals.json",
  "https://sentrydigest.ricomanifesto.com/contracts/exploitation-signals-v1.json",
  "https://sentryinsight.ricomanifesto.com/llms.txt",
  "https://sentryinsight.ricomanifesto.com/index.md",
  "https://sentryinsight.ricomanifesto.com/current-findings.json",
  "https://sentryinsight.ricomanifesto.com/reports/index.json",
  "https://sentryinsight.ricomanifesto.com/reports/trends.json",
  "https://grcinsight.ricomanifesto.com/llms.txt",
  "https://grcinsight.ricomanifesto.com/index.md",
  "https://grcinsight.ricomanifesto.com/current-findings.json",
  "https://grcinsight.ricomanifesto.com/control-trends.json",
  "https://grcinsight.ricomanifesto.com/evidence-manifest.json",
  "https://grcinsight.ricomanifesto.com/publication-history.json",
  "https://sentrysearch.ricomanifesto.com/llms.txt",
  "https://sentrysearch.ricomanifesto.com/sample.md",
  "https://sentrysearch.ricomanifesto.com/sample",
  "https://sentrysearch.ricomanifesto.com/sandbox",
  "https://newsletter.ricomanifesto.com/llms.txt",
  "https://ricomanifesto.com/rss.xml",
  "https://ricomanifesto.com/sitemap.xml",
];

test("the public Markdown formatter has no runtime imports", () => {
  const path = "src/lib/PublicMarkdown.ts";
  const { outputText } = ts.transpileModule(readFileSync(path, "utf8"), {
    fileName: path,
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  });
  assert.deepEqual(ts.preProcessFile(outputText).importedFiles, []);
});

test("exposes complete cross-portfolio machine-context endpoints in MACHINE_READABLE_ENDPOINTS", () => {
  assert.ok(Array.isArray(MACHINE_READABLE_ENDPOINTS), "MACHINE_READABLE_ENDPOINTS must be an array");

  const urls = MACHINE_READABLE_ENDPOINTS.map((endpoint) => endpoint.url);
  assert.equal(
    new Set(urls).size,
    urls.length,
    "MACHINE_READABLE_ENDPOINTS must not contain duplicate URLs",
  );
  assert.deepEqual(
    urls,
    EXPECTED_PORTFOLIO_MACHINE_ENDPOINTS,
    "MACHINE_READABLE_ENDPOINTS must expose the complete, uniform cross-portfolio endpoint set",
  );

  for (const endpoint of MACHINE_READABLE_ENDPOINTS) {
    assert.ok(endpoint.label.trim().length > 0, `Endpoint ${endpoint.url} must have a non-empty label`);
    assert.ok(endpoint.summary.trim().length > 0, `Endpoint ${endpoint.url} must have a non-empty summary`);
    const combined = `${endpoint.label} ${endpoint.url} ${endpoint.summary}`;
    assert.doesNotMatch(combined, /\u2014|&mdash;|&#8212;|&#x2014;/i);
    assert.doesNotMatch(combined, /vercel\.app|pages\.dev|workers\.dev/i);
    assert.deepEqual(findExcludedMarkers(combined), []);
  }

  const sentryDigestIndex = MACHINE_READABLE_ENDPOINTS.find(
    (endpoint) => endpoint.url === "https://sentrydigest.ricomanifesto.com/llms.txt",
  );
  assert.ok(sentryDigestIndex, "SentryDigest LLM Context Index endpoint must exist");
  assert.match(sentryDigestIndex.summary, /active exploitation signals/i);

  const cveSignalsEndpoint = MACHINE_READABLE_ENDPOINTS.find(
    (endpoint) => endpoint.url === "https://sentrydigest.ricomanifesto.com/cve-signals.json",
  );
  assert.deepEqual(cveSignalsEndpoint, {
    label: "SentryDigest Active Exploitation Signals (JSON)",
    url: "https://sentrydigest.ricomanifesto.com/cve-signals.json",
    summary:
      "Structured JSON snapshot of multi-signal CVE exploitation tiers combining frontline MDR reporting velocity, CISA KEV, ENISA EUVD, and FIRST EPSS telemetry.",
  });

  const signalsContractEndpoint = MACHINE_READABLE_ENDPOINTS.find(
    (endpoint) => endpoint.url === "https://sentrydigest.ricomanifesto.com/contracts/exploitation-signals-v1.json",
  );
  assert.deepEqual(signalsContractEndpoint, {
    label: "SentryDigest Exploitation Signals Contract v1 (JSON)",
    url: "https://sentrydigest.ricomanifesto.com/contracts/exploitation-signals-v1.json",
    summary:
      "Versioned JSON contract defining active exploitation signal tiers, public telemetry provenance, and non-fabricated orientation boundaries across portfolio apps.",
  });

  const sentryInsightTrendsEndpoint = MACHINE_READABLE_ENDPOINTS.find(
    (endpoint) => endpoint.url === "https://sentryinsight.ricomanifesto.com/reports/trends.json",
  );
  assert.deepEqual(sentryInsightTrendsEndpoint, {
    label: "SentryInsight 30-Day Exploitation Trends (JSON)",
    url: "https://sentryinsight.ricomanifesto.com/reports/trends.json",
    summary:
      "Structured 30-day CVE recurrence, newly observed CVEs, and prior-window comparison across retained dated SentryInsight reports.",
  });

  const grcInsightIndex = MACHINE_READABLE_ENDPOINTS.find(
    (endpoint) => endpoint.url === "https://grcinsight.ricomanifesto.com/llms.txt",
  );
  assert.ok(grcInsightIndex, "GRCInsight LLM Context Index endpoint must exist");
  assert.match(grcInsightIndex.summary, /30-day control-area trends/i);

  const grcInsightControlTrendsEndpoint = MACHINE_READABLE_ENDPOINTS.find(
    (endpoint) => endpoint.url === "https://grcinsight.ricomanifesto.com/control-trends.json",
  );
  assert.deepEqual(grcInsightControlTrendsEndpoint, {
    label: "GRCInsight Control-Area Trends (JSON)",
    url: "https://grcinsight.ricomanifesto.com/control-trends.json",
    summary:
      "Structured 30-day control-area source velocity, prior-window comparison, and UTC coverage gaps across comparable GRCInsight reports.",
  });

  const newsletterIndex = MACHINE_READABLE_ENDPOINTS.find(
    (endpoint) => endpoint.url === "https://newsletter.ricomanifesto.com/llms.txt",
  );
  assert.deepEqual(newsletterIndex, {
    label: "Security & GRC Notes LLM Context Index",
    url: "https://newsletter.ricomanifesto.com/llms.txt",
    summary:
      "Machine-readable LLM context index for Security & GRC Notes covering public subscription pages, privacy posture, and upstream portfolio surfaces.",
  });
});

test("writing diagrams resolve from the source article", () => {
  const article = "src/content/writing/what-overwriting-state-hid-in-my-security-tools.md";
  const images = [...readFileSync(article, "utf8").matchAll(/^!\[.*?\]\(([^)]+)\)$/gm)];
  assert.equal(images.length, 2);
  for (const [, path] of images) {
    const file = resolve(dirname(article), path);
    assert.ok(existsSync(file), `Missing article diagram at ${path}`);
  }
});

test("serializes Writing content through the production Astro pipeline", async (t) => {
  const repoRoot = process.cwd();
  // Astro stages static output in <cwd>/.astro unless outDir is under cwd, then renames it into outDir.
  // Building under cwd keeps both sides of that rename in this workspace and on one filesystem.
  const cacheDirectory = join(repoRoot, ".cache");
  await mkdir(cacheDirectory, { recursive: true });
  const tempWorkspace = await mkdtemp(join(cacheDirectory, "content-build-"));
  const output = join(tempWorkspace, "dist");
  const fixtureDirectory = join(tempWorkspace, "src/content/writing/formatting-fixture");
  const fixturePath = join(fixtureDirectory, "notes.md");
  const draftFixturePath = join(fixtureDirectory, "unpublished-draft.md");
  const title = "Formatting < notes > & \"quotes\" 'apostrophes'";
  const slug = "formatting&notes'edition";
  const draftSlug = "unpublished-draft-note";
  const draftFixture = `---
title: Unpublished Draft Note
description: Draft entry that must stay out of llms.txt and Markdown twins.
slug: ${draftSlug}
publishedAt: 2026-01-04
topics: [Drafts]
image:
  path: /images/social-card.png
  alt: Draft notes
draft: true
---

Draft body that should never be emitted.
`;
  const fixture = `---
title: ${JSON.stringify(title)}
description: Benign punctuation and Markdown formatting.
slug: ${slug}
publishedAt: 2026-01-02
updatedAt: 2026-01-03
topics: [Formatting]
image:
  path: /images/social-card.png
  alt: Formatting notes
draft: false
---

## Markdown heading

Ordinary **text** and a [reference link](https://example.com/notes).

![Example image](/images/social-card.png)

![Fixture diagram](../../../public/images/writing/causal-state-binding.svg)

Inline <em data-formatting="inline">HTML example</em> stays text.

<div data-formatting="block">Block HTML example</div>

\`\`\`html
<strong>Fenced example</strong>
\`\`\`
`;

  try {
    await symlink(join(repoRoot, "node_modules"), join(tempWorkspace, "node_modules"));
    await symlink(join(repoRoot, "public"), join(tempWorkspace, "public"));
    for (const configFile of [
      "package.json",
      "tsconfig.json",
      "astro.config.mjs",
      "tailwind.config.ts",
      ".postcssrc.json",
    ]) {
      await cp(join(repoRoot, configFile), join(tempWorkspace, configFile));
    }
    await cp(join(repoRoot, "src"), join(tempWorkspace, "src"), { recursive: true });
    await mkdir(fixtureDirectory, { recursive: true });
    await writeFile(fixturePath, fixture, { flag: "wx" });
    await writeFile(draftFixturePath, draftFixture, { flag: "wx" });
    const repoAstroModifiedAt = () => statSync(join(repoRoot, ".astro"), { throwIfNoEntry: false })?.mtimeMs;
    const modifiedBeforeBuild = repoAstroModifiedAt();
    await build({ root: tempWorkspace, outDir: output, logLevel: "error" });
    assert.equal(
      repoAstroModifiedAt(),
      modifiedBeforeBuild,
      "Astro must stage its output inside the isolated workspace, not the live repository's .astro directory",
    );
    const repoWritingEntries = await readdir(join(repoRoot, "src/content/writing"));
    assert.equal(
      repoWritingEntries.some((entry) => entry.startsWith("formatting-fixture")),
      false,
      "Astro content rendering test must never create fixture files inside the live repository tree",
    );
    const articleDirectories = await readdir(join(output, "writing"));
    const articleDirectory = articleDirectories.find((entry) => entry.includes("formatting"));
    assert.ok(articleDirectory, "fixture article is built by the Writing route");
    const html = await readFile(join(output, "writing", articleDirectory, "index.html"), "utf8");

    await t.test("keeps Markdown and fenced examples while rendering raw HTML as text", () => {
      assert.match(html, /<h2[^>]*>Markdown heading<\/h2>/);
      assert.match(html, /<strong>text<\/strong>/);
      assert.match(html, /<a href="https:\/\/example.com\/notes">reference link<\/a>/);
      assert.match(html, /<img[^>]*alt="Example image"/);
      assert.match(
        html,
        /<picture class="writing-diagram"><source(?=[^>]*data-theme-media="dark")(?=[^>]*data-viewport-media="\(max-width: 680px\)")(?=[^>]*media="\(max-width: 680px\) and \(prefers-color-scheme: dark\)")(?=[^>]*srcset="\/images\/writing\/causal-state-binding-dark-mobile\.svg")[^>]*><source(?=[^>]*data-theme-media="dark")(?=[^>]*media="\(prefers-color-scheme: dark\)")(?=[^>]*srcset="\/images\/writing\/causal-state-binding-dark\.svg")[^>]*><source(?=[^>]*media="\(max-width: 680px\)")(?=[^>]*srcset="\/images\/writing\/causal-state-binding-mobile\.svg")[^>]*><img(?=[^>]*src="\/images\/writing\/causal-state-binding\.svg")(?=[^>]*alt="Fixture diagram")(?=[^>]*width="920")(?=[^>]*height="536")(?=[^>]*loading="lazy")(?=[^>]*decoding="async")[^>]*><\/picture>/,
      );
      assert.ok(!html.includes("data-eval-figure"), "non-upgraded writing posts keep static responsive <picture> diagrams without interactive figure controls");
      assert.ok(!/<(?:em|div) data-formatting=/.test(html), "raw inline and block HTML do not render as elements");
      assert.match(html, /&lt;em data-formatting=/);
      assert.match(html, /&lt;div data-formatting=/);
      assert.match(html, /<pre[\s\S]*Fenced example[\s\S]*<\/pre>/);
      assert.doesNotMatch(html, /<strong>Fenced example<\/strong>/);
      assert.match(html, /class="writing-newsletter-callout"/);
      assert.match(html, /<a[^>]*href="https:\/\/newsletter\.ricomanifesto\.com\/"[^>]*class="writing-newsletter-link"[^>]*>[\s\S]*?Subscribe by email/);
      assert.doesNotMatch(html, /\u2014/);
    });

    await t.test("preserves JSON values without raw HTML delimiters in structured data", () => {
      const json = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)?.[1];
      assert.ok(json, "structured data script exists");
      assert.ok(!json.includes("<"), "JSON script content has no raw less-than character");
      const article = JSON.parse(json)["@graph"].find((entry) => entry["@type"] === "BlogPosting");
      assert.equal(article.headline, title);
    });

    await t.test("escapes sitemap XML without changing the URL authority or dates", async () => {
      const sitemap = await readFile(join(output, "sitemap.xml"), "utf8");
      assert.ok(sitemap.includes("<loc>https://ricomanifesto.com/writing/formatting&amp;notes&apos;edition/</loc>"));
      assert.match(sitemap, /<lastmod>2026-01-03<\/lastmod>/);
      assert.ok(!sitemap.includes(`<loc>https://ricomanifesto.com/writing/${slug}/</loc>`));
    });

    await t.test("emits /rss.xml with Atom self-link, language, and Dublin Core authorship", async () => {
      const rssFeed = await readFile(join(output, "rss.xml"), "utf8");
      assert.ok(rssFeed.includes('xmlns:atom="http://www.w3.org/2005/Atom"'));
      assert.ok(rssFeed.includes('xmlns:dc="http://purl.org/dc/elements/1.1/"'));
      assert.ok(rssFeed.includes("<language>en-us</language>"));
      assert.ok(rssFeed.includes('<atom:link href="https://ricomanifesto.com/rss.xml" rel="self" type="application/rss+xml"'));
      assert.ok(rssFeed.includes("<dc:creator>Michael Rico</dc:creator>"));
      const items = Array.from(rssFeed.matchAll(/<item>[\s\S]*?<\/item>/g), ([entry]) => entry);
      assert.ok(items.length >= 3, "RSS feed includes published articles plus the fixture");
      for (const item of items) {
        assert.ok(item.includes("<dc:creator>Michael Rico</dc:creator>"));
      }
      assert.ok(!rssFeed.includes(draftSlug), "draft writing entries are excluded from /rss.xml");
    });

    await t.test("emits /llms.txt with canonical projects, feeds, and writing routes", async () => {
      const llms = await readFile(join(output, "llms.txt"), "utf8");
      assert.ok(llms.startsWith("# Michael Rico | Threat Intelligence & Detection Engineering\n"));
      assert.ok(llms.includes("> I’m Michael Rico. I build open-source security tools in Chicago. See how I evaluate AI-generated threat reports before I use them to write detections."));
      assert.ok(
        llms.includes(
          "Author: Michael Rico (https://ricomanifesto.com/) | GitHub: https://github.com/ricomanifesto | LinkedIn: https://www.linkedin.com/in/ricomanifesto | X: https://x.com/ricomanifesto",
        ),
      );
      assert.ok(llms.includes("## Projects"));
      assert.ok(llms.includes("## Newsletter"));
      assert.ok(llms.includes("[Security & GRC Notes](https://newsletter.ricomanifesto.com/): "));
      assert.ok(llms.includes("evening briefings and out-of-band flash alerts on active CVE exploitation"));
      assert.ok(llms.includes("https://newsletter.ricomanifesto.com/privacy/"));
      assert.ok(llms.includes("## Machine-Readable Feeds and Endpoints"));
      assert.ok(llms.includes("https://sentrydigest.ricomanifesto.com/cve-signals.json"));
      assert.ok(llms.includes("https://sentrydigest.ricomanifesto.com/contracts/exploitation-signals-v1.json"));
      assert.ok(llms.includes("https://sentryinsight.ricomanifesto.com/reports/trends.json"));
      assert.ok(llms.includes("https://grcinsight.ricomanifesto.com/control-trends.json"));
      assert.ok(llms.includes("### Just-in-Time Triage and Trend Endpoints"));
      assert.ok(llms.includes("[cve-signals.json](https://sentrydigest.ricomanifesto.com/cve-signals.json)"));
      assert.ok(llms.includes("[connections-30d.json](https://sentrydigest.ricomanifesto.com/connections-30d.json)"));
      assert.ok(llms.includes("[reports/trends.json](https://sentryinsight.ricomanifesto.com/reports/trends.json)"));
      assert.ok(llms.includes("[current-findings.json](https://grcinsight.ricomanifesto.com/current-findings.json)"));
      assert.ok(llms.includes("[control-trends.json](https://grcinsight.ricomanifesto.com/control-trends.json)"));
      assert.ok(llms.includes("[SentrySearch sample.md](https://sentrysearch.ricomanifesto.com/sample.md)"));
      assert.ok(llms.includes("[SentrySearch sandbox](https://sentrysearch.ricomanifesto.com/sandbox)"));
      assert.ok(
        llms.includes(
          "[Security & GRC Notes LLM Context Index](https://newsletter.ricomanifesto.com/llms.txt): ",
        ),
      );
      assert.ok(llms.includes("[Security & GRC Notes llms.txt](https://newsletter.ricomanifesto.com/llms.txt)"));
      assert.doesNotMatch(llms, /`https:\/\//);
      assert.ok(llms.includes("## Writing"));
      assert.ok(llms.includes("https://ricomanifesto.com/projects/sentrysearch/"));
      assert.ok(llms.includes("https://ricomanifesto.com/projects/sentrysearch.md"));
      assert.ok(llms.includes("Sample: https://sentrysearch.ricomanifesto.com/sample"));
      assert.ok(llms.includes("Sandbox: https://sentrysearch.ricomanifesto.com/sandbox"));
      assert.ok(
        llms.includes(
          "Test: https://github.com/ricomanifesto/SentrySearch/blob/c7631a6df777bc05948ffa2454ea9ab6625e2040/tests/test_llm_evaluation.py#L775-L804",
        ),
      );
      assert.ok(llms.includes("https://ricomanifesto.com/projects/sentrysearch/llm-evaluation/"));
      assert.ok(llms.includes("https://ricomanifesto.com/projects/sentrysearch/llm-evaluation.md"));
      for (const expectedEndpoint of EXPECTED_PORTFOLIO_MACHINE_ENDPOINTS) {
        assert.ok(
          llms.includes(`](${expectedEndpoint}): `),
          `/llms.txt is missing machine-readable endpoint ${expectedEndpoint}`,
        );
      }
      assert.ok(llms.includes(`https://ricomanifesto.com/writing/${slug}/`));
      assert.ok(llms.includes(`https://ricomanifesto.com/writing/${slug}.md`));
      assert.ok(llms.includes("(2026-01-02): Benign punctuation and Markdown formatting."));
      assert.ok(!llms.includes(draftSlug), "draft writing entries are excluded from /llms.txt");
      assert.ok(!llms.includes("Unpublished Draft Note"), "draft writing titles are excluded from /llms.txt");
      assert.doesNotMatch(llms, /Tech stack:|Programming languages:/i);
      assert.doesNotMatch(llms, /\u2014|&mdash;|&#8212;|&#x2014;/i);
      assert.doesNotMatch(llms, /source-backed|CVE-backed|code-backed|framework-mapped|vercel\.app|pages\.dev|workers\.dev/i);
      assert.deepEqual(findExcludedMarkers(llms), []);
    });

    await t.test("emits static Markdown twins for projects and the evaluation case study without stack inventories", async () => {
      const sentrySearchMd = await readFile(join(output, "projects", "sentrysearch.md"), "utf8");
      assert.ok(sentrySearchMd.startsWith("# SentrySearch: Threat Research Workspace\n"));
      assert.ok(sentrySearchMd.includes("- Author: [Michael Rico](https://ricomanifesto.com/)"));
      assert.ok(sentrySearchMd.includes("Canonical URL: https://ricomanifesto.com/projects/sentrysearch/"));
      assert.ok(sentrySearchMd.includes("Repository: https://github.com/ricomanifesto/SentrySearch"));
      assert.ok(sentrySearchMd.includes("Live demo: https://sentrysearch.ricomanifesto.com/"));
      assert.ok(
        sentrySearchMd.includes(
          "I built SentrySearch to help me decide whether I had enough evidence to write a detection. The [sample report](https://sentrysearch.ricomanifesto.com/sample) passed all 28 automated checks. If you asked me whether an analyst had signed off on it, I’d have to tell you there’s no review on record.",
        ),
      );
      assert.ok(!sentrySearchMd.includes("- Sample report:"), "project Markdown must avoid gratuitous third sample link in metadata");
      const sampleMatches = sentrySearchMd.match(/https:\/\/sentrysearch\.ricomanifesto\.com\/sample/g) ?? [];
      assert.equal(sampleMatches.length, 2, "SentrySearch project Markdown should include inline sample and evidence sample without 3x repetition");
      assert.ok(sentrySearchMd.includes("https://sentrysearch.ricomanifesto.com/sandbox"));
      assert.ok(sentrySearchMd.includes("tests/test_llm_evaluation.py#L775-L804"));
      assert.doesNotMatch(sentrySearchMd, /Tech stack:|Programming languages:/i);
      assert.ok(sentrySearchMd.includes("https://ricomanifesto.com/projects/sentrysearch/llm-evaluation/"));
      assert.doesNotMatch(sentrySearchMd, /\u2014|&mdash;|&#8212;|&#x2014;/i);

      const sentryDigestMd = await readFile(join(output, "projects", "sentrydigest.md"), "utf8");
      assert.ok(sentryDigestMd.startsWith("# SentryDigest: Scheduled Security Briefings\n"));
      assert.ok(sentryDigestMd.includes("- Author: [Michael Rico](https://ricomanifesto.com/)"));
      assert.doesNotMatch(sentryDigestMd, /Tech stack:|Programming languages:/i);
      assert.doesNotMatch(sentryDigestMd, /\u2014|&mdash;|&#8212;|&#x2014;/i);

      const evaluationMd = await readFile(join(output, "projects", "sentrysearch", "llm-evaluation.md"), "utf8");
      assert.ok(evaluationMd.startsWith("# Why I’d Keep the Version That Failed More Checks\n"));
      assert.ok(evaluationMd.includes("- Author: [Michael Rico](https://ricomanifesto.com/)"));
      assert.ok(evaluationMd.includes("Canonical URL: https://ricomanifesto.com/projects/sentrysearch/llm-evaluation/"));
      assert.ok(evaluationMd.includes("- Interactive sandbox: https://sentrysearch.ricomanifesto.com/sandbox"));
      assert.ok(evaluationMd.includes("c7631a6df777bc05948ffa2454ea9ab6625e2040"));
      assert.ok(!evaluationMd.includes("Evaluating Threat Research Sections in SentrySearch"));
      assert.ok(!evaluationMd.includes("Five-dimension rubric"));
      assert.ok(!evaluationMd.includes("overall quality score"));
      assert.ok(!evaluationMd.includes("## What this solves in practice"));
      assert.ok(evaluationMd.includes(
        "Evidence commit: https://github.com/ricomanifesto/SentrySearch/commit/c7631a6df777bc05948ffa2454ea9ab6625e2040\n\nThere’s a test in SentrySearch where the section on forensic artifacts passes three out of six checks.\n\nThe rewritten version passes four.",
      ));
      assert.ok(evaluationMd.includes("without introducing any new blocking failure"));
      assert.ok(!evaluationMd.includes("without increasing the number of blocking failures"));
      assert.ok(evaluationMd.includes("If I search a thousand endpoints for it and get zero results, what have I actually ruled out?"));
      assert.ok(evaluationMd.includes("## Which checks did it fail?"));
      assert.ok(evaluationMd.includes("## What I’ll let the model decide"));
      assert.ok(evaluationMd.includes("## How do I know the evaluator is any good?"));
      assert.ok(evaluationMd.includes("I’d want to know what we missed."));
      assert.ok(evaluationMd.includes("## How this is implemented in SentrySearch"));
      assert.ok(evaluationMd.includes("### The evaluation contract"));
      assert.ok(evaluationMd.includes("### Bounded parallel validation"));
      assert.ok(evaluationMd.includes("### Calibration and regression checks"));
      assert.ok(evaluationMd.includes("### Inspectable output"));
      const assertAppearsBefore = (haystack, earlier, later, message) => {
        const earlierIndex = haystack.indexOf(earlier);
        const laterIndex = haystack.indexOf(later);
        assert.notEqual(earlierIndex, -1, `Missing expected text: ${earlier}`);
        assert.notEqual(laterIndex, -1, `Missing expected text: ${later}`);
        assert.ok(earlierIndex < laterIndex, message);
      };

      assert.ok(evaluationMd.includes("`webSearchSources`"));
      assert.ok(evaluationMd.includes("`reviewable`"));
      assert.ok(evaluationMd.includes("`needs_attention`"));
      assert.ok(evaluationMd.includes("`needs_revision`"));
      assert.ok(evaluationMd.includes("`accepted`"));
      assert.ok(evaluationMd.includes("`rejected`"));
      assert.ok(!evaluationMd.includes("flagged_for_review"));
      assert.ok(evaluationMd.includes("unreviewed"));
      assert.ok(evaluationMd.includes("registry key"));
      assert.ok(evaluationMd.includes("tests/test_llm_evaluation.py#L775-L804"));
      assert.ok(evaluationMd.includes("tests/test_llm_evaluation.py#L588-L635"));
      assert.ok(evaluationMd.includes("src/core/validation_criteria.py#L321-L362"));
      assert.ok(evaluationMd.includes("src/core/validation_criteria.py#L620-L702"));
      assert.ok(evaluationMd.includes("src/core/validation_criteria.py#L13-L101"));
      assert.ok(evaluationMd.includes("src/core/section_validator.py#L561-L759"));
      assert.ok(evaluationMd.includes("src/core/parallel_section_validator.py#L38-L308"));
      assert.ok(evaluationMd.includes("src/core/eval_calibration.py#L138-L243"));
      assert.ok(evaluationMd.includes("src/core/markdown_generator.py#L73-L236"));
      const evaluationDiagrams = [
        {
          id: "blocking-gate",
          stem: "sentrysearch-blocking-gate",
          alt: "Blocking versus advisory check comparison for forensic artifacts: original 3 of 6 section kept with zero blocking failures versus rewritten 4 of 6 candidate rejected for introducing a blocking failure",
        },
        {
          id: "judge-calibration",
          stem: "sentrysearch-judge-calibration",
          alt: "Evaluator and analyst calibration comparison: separate automated gate and analyst review streams exclude unreviewed reports and isolate false-pass reports cleared by the gate and flagged by an analyst",
        },
      ];
      const buildInteractiveFigurePattern = (id, alt) => {
        const escape = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        return new RegExp(
          `<figure(?=[^>]*class="writing-diagram project-evaluation-diagram eval-figure")`
          + `(?=[^>]*data-eval-figure="${escape(id)}")`
          + `(?=[^>]*data-mode="overview")`
          + `(?=[^>]*data-playing="false")`
          + `(?=[^>]*aria-label="${escape(alt)}")[^>]*>`,
        );
      };
      for (const { stem, alt } of evaluationDiagrams) {
        assert.ok(evaluationMd.includes(`![${alt}](/images/projects/${stem}.svg)`));
      }
      assert.ok(!evaluationMd.includes("<picture"));
      assertAppearsBefore(
        evaluationMd,
        "That’s why SentrySearch keeps the original.",
        "/images/projects/sentrysearch-blocking-gate.svg",
        "Blocking-gate diagram must appear after the check-comparison paragraph in Markdown",
      );
      assertAppearsBefore(
        evaluationMd,
        "/images/projects/sentrysearch-blocking-gate.svg",
        "## What I’ll let the model decide",
        "Blocking-gate diagram must appear before the model boundary section in Markdown",
      );
      assertAppearsBefore(
        evaluationMd,
        "I’d want to know what we missed.",
        "/images/projects/sentrysearch-judge-calibration.svg",
        "Calibration diagram must appear after the evaluator quality section in Markdown",
      );
      assertAppearsBefore(
        evaluationMd,
        "/images/projects/sentrysearch-judge-calibration.svg",
        "## How this is implemented in SentrySearch",
        "Calibration diagram must appear before the technical implementation section in Markdown",
      );
      assertAppearsBefore(
        evaluationMd,
        "tests/test_llm_evaluation.py#L775-L804",
        "src/core/validation_criteria.py#L13-L101",
        "Example evidence link must appear before existing evidence links in Markdown",
      );
      assert.ok(evaluationMd.includes("What this proves and what it does not"));
      assert.doesNotMatch(evaluationMd, /\u2014|&mdash;|&#8212;|&#x2014;/i);
      assert.doesNotMatch(evaluationMd, /source-backed|CVE-backed|code-backed|framework-mapped|pages\.dev|workers\.dev/i);

      const sentrySearchHtml = await readFile(join(output, "projects", "sentrysearch", "index.html"), "utf8");
      assert.ok(sentrySearchHtml.includes('<link rel="alternate" type="text/markdown" title="Markdown version" href="/projects/sentrysearch.md">'));
      assert.ok(sentrySearchHtml.includes("<title>SentrySearch | Threat research tools by Michael Rico</title>"));
      assert.match(sentrySearchHtml, /By <a[^>]*href="\/"[^>]*rel="author"[^>]*>Michael Rico<\/a>/);
      assert.match(
        sentrySearchHtml,
        /I built SentrySearch to help me decide whether I had enough evidence to write a detection\. The <a[^>]*href="https:\/\/sentrysearch\.ricomanifesto\.com\/sample"[^>]*>sample report<\/a> passed all 28 automated checks\. If you asked me whether an analyst had signed off on it, I’d have to tell you there’s no review on record\./,
      );
      assert.ok(sentrySearchHtml.includes('href="https://sentrysearch.ricomanifesto.com/sandbox"'));
      const evaluationHtml = await readFile(join(output, "projects", "sentrysearch", "llm-evaluation", "index.html"), "utf8");
      assert.ok(evaluationHtml.includes('<link rel="alternate" type="text/markdown" title="Markdown version" href="/projects/sentrysearch/llm-evaluation.md">'));
      assert.ok(evaluationHtml.includes("<title>Why I’d Keep the Version That Failed More Checks | SentrySearch | Michael Rico</title>"));
      assert.match(evaluationHtml, /By <a[^>]*href="\/"[^>]*rel="author"[^>]*>Michael Rico<\/a>/);
      assert.ok(evaluationHtml.includes("<h1>Why I’d Keep the Version That Failed More Checks</h1>"));
      assert.ok(evaluationHtml.includes(
        '<meta name="description" content="Why SentrySearch rejects a threat report rewrite that passes more checks when it introduces a blocking failure, and how its binary evaluation checks work.">',
      ));
      assert.ok(evaluationHtml.includes(
        '<meta property="og:image" content="https://ricomanifesto.com/images/projects/sentrysearch-llm-evaluation-og.png">',
      ));
      assert.ok(evaluationHtml.includes(
        '<meta name="twitter:image" content="https://ricomanifesto.com/images/projects/sentrysearch-llm-evaluation-og.png">',
      ));
      assert.ok(!evaluationHtml.includes("<astro-island"));
      assert.equal((evaluationHtml.match(/<svg(?=[^>]*class="eval-fig-svg-desktop")[^>]*>/g) ?? []).length, 2);
      assert.equal((evaluationHtml.match(/<svg(?=[^>]*class="eval-fig-svg-mobile")[^>]*>/g) ?? []).length, 2);
      for (const { id, alt } of evaluationDiagrams) {
        assert.match(evaluationHtml, buildInteractiveFigurePattern(id, alt));
      }
      assertAppearsBefore(
        evaluationHtml,
        "That’s why SentrySearch keeps the original.",
        'data-eval-figure="blocking-gate"',
        "Blocking-gate interactive figure must appear after the check-comparison paragraph in HTML",
      );
      assertAppearsBefore(
        evaluationHtml,
        'data-eval-figure="blocking-gate"',
        "<h2>What I’ll let the model decide</h2>",
        "Blocking-gate interactive figure must appear before the model boundary section in HTML",
      );
      assertAppearsBefore(
        evaluationHtml,
        "I’d want to know what we missed.",
        'data-eval-figure="judge-calibration"',
        "Calibration interactive figure must appear after the evaluator quality section in HTML",
      );
      assertAppearsBefore(
        evaluationHtml,
        'data-eval-figure="judge-calibration"',
        "<h2>How this is implemented in SentrySearch</h2>",
        "Calibration interactive figure must appear before the technical implementation section in HTML",
      );
      assert.ok(evaluationHtml.includes(
        '<p class="project-detail-description">There’s a test in SentrySearch where the section on forensic artifacts passes three out of six checks.</p>',
      ));
      assert.ok(evaluationHtml.includes("<h2>Which checks did it fail?</h2>"));
      assert.ok(evaluationHtml.includes("<h2>What I’ll let the model decide</h2>"));
      assert.ok(evaluationHtml.includes("<h2>How do I know the evaluator is any good?</h2>"));
      assert.ok(evaluationHtml.includes("<h2>How this is implemented in SentrySearch</h2>"));
      assert.ok(evaluationHtml.includes("<h3>The evaluation contract</h3>"));
      assert.ok(evaluationHtml.includes("<h3>Bounded parallel validation</h3>"));
      assert.ok(evaluationHtml.includes("<h3>Calibration and regression checks</h3>"));
      assert.ok(evaluationHtml.includes("<h3>Inspectable output</h3>"));
      assert.ok(evaluationHtml.includes("<h2>Public implementation evidence</h2>"));
      assert.ok(evaluationHtml.includes("<h2>What this proves and what it does not</h2>"));
      assert.ok(evaluationHtml.includes("<code>needs_revision</code>"));
      assert.ok(!evaluationHtml.includes("flagged_for_review"));
      assert.ok(!evaluationHtml.includes("<h2>What this solves in practice</h2>"));
      assertAppearsBefore(
        evaluationHtml,
        "The rewritten version passes four.",
        "View SentrySearch repository",
        "Repository CTA must not interrupt the opening narrative hook",
      );
      assertAppearsBefore(
        evaluationHtml,
        "I’d want to know what we missed.",
        "<h2>How this is implemented in SentrySearch</h2>",
        "Technical implementation heading must appear after the narrative",
      );
      assert.ok(evaluationHtml.includes('href="https://sentrysearch.ricomanifesto.com/sandbox"'));
      assert.ok(evaluationHtml.includes("without introducing any new blocking failure"));
      assert.ok(!evaluationHtml.includes("without increasing the number of blocking failures"));
      assertAppearsBefore(
        evaluationHtml,
        "tests/test_llm_evaluation.py#L775-L804",
        "src/core/validation_criteria.py#L13-L101",
        "Example evidence link must appear before existing evidence links in HTML",
      );
      const indexHtml = await readFile(join(output, "index.html"), "utf8");
      assert.ok(!indexHtml.includes('type="text/markdown"'));
      assert.ok(indexHtml.includes("<title>Michael Rico | Threat Intelligence &amp; Detection Engineering</title>"));
      assert.ok(indexHtml.includes(
        '<meta name="description" content="I’m Michael Rico. I build open-source security tools in Chicago. See how I evaluate AI-generated threat reports before I use them to write detections.">',
      ));
      assert.match(
        indexHtml,
        /<meta name="twitter:card" content="summary_large_image"><meta name="twitter:site" content="@ricomanifesto"><meta name="twitter:creator" content="@ricomanifesto">/,
      );
      const indexJson = indexHtml.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)?.[1];
      assert.ok(indexJson, "homepage structured data script exists");
      const personEntity = JSON.parse(indexJson)["@graph"].find((entry) => entry["@type"] === "Person");
      assert.deepEqual(personEntity?.sameAs, [
        "https://github.com/ricomanifesto",
        "https://www.linkedin.com/in/ricomanifesto",
        "https://x.com/ricomanifesto",
      ]);
      assert.match(
        indexHtml,
        /<a(?=[^>]*href="https:\/\/x\.com\/ricomanifesto")(?=[^>]*target="_blank")(?=[^>]*rel="noopener noreferrer")[^>]*>X<\/a>/,
      );
      const aboutSection = indexHtml.match(/<section[^>]*id="about"[\s\S]*?<\/section>/)?.[0] ?? "";
      assert.match(aboutSection, /I’m based in Chicago\. One of the things I really enjoy about threat hunting is reading through someone else’s incident response write-up and asking, <em>Would we have caught it\?<\/em>/);
      assert.match(aboutSection, /Outside of work, I read a lot about geopolitics, security history, and how people make decisions with incomplete information\./);
      assert.match(
        aboutSection,
        /<a(?=[^>]*href="https:\/\/github\.com\/ricomanifesto")(?=[^>]*target="_blank")(?=[^>]*rel="noopener noreferrer")[^>]*>Michael Rico on GitHub<\/a>/,
      );
      assert.doesNotMatch(aboutSection, /aria-label="Technologies"|about-technology|<ul\b|around one rule|The projects below apply that approach/i);
      const selectedWorkSection = indexHtml.match(/<section[^>]*id="projects"[\s\S]*?<\/section>/)?.[0] ?? "";
      assert.ok(selectedWorkSection.includes('data-contract="Portfolio.SelectedWork.v1"'));
      assert.doesNotMatch(selectedWorkSection, /Connected workflow|projects-pipeline|<ol\b|project-card-tech-stack|\bBuilt with\b|Operator outcome:/i);
      assert.ok(selectedWorkSection.includes("Security &amp; GRC Notes"));
      assert.ok(selectedWorkSection.includes("one evening email</a>"));
      assert.ok(indexHtml.includes("Subscribe by email"));
      assert.match(indexHtml, /aria-label="Primary"[\s\S]*href="https:\/\/newsletter\.ricomanifesto\.com\/"[^>]*>Newsletter<\/a>/);
      assert.doesNotMatch(
        indexHtml,
        /id="working-together"|>Working together<|If you’re hiring someone to build tools for your security team/,
        "homepage must omit the removed Working together section, heading, and invitation",
      );
      for (const [slug, projectName, caseStudyLabel] of [
        ["sentrysearch", "SentrySearch", "Project overview"],
        ["sentrydigest", "SentryDigest", "How it works"],
        ["sentryinsight", "SentryInsight", "How it works"],
        ["grcinsight", "GRCInsight", "How it works"],
      ]) {
        assert.match(
          indexHtml,
          new RegExp(`<h3[^>]*class="project-card-title"[^>]*><a[^>]*href="/projects/${slug}/"[^>]*>${projectName}</a></h3>`),
        );
        assert.match(
          indexHtml,
          new RegExp(`<a(?=[^>]*href="/projects/${slug}/")(?=[^>]*aria-label="${caseStudyLabel} for ${projectName}")(?=[^>]*class="project-action-link")(?![^>]*target="_blank")[^>]*>${caseStudyLabel}</a>`),
        );
      }
    });

    await t.test("renders case study outcomes and trust contracts across project HTML pages and Markdown twins", async () => {
      const projectCases = [
        {
          slug: "sentrysearch",
          title: "SentrySearch | Threat research tools by Michael Rico",
          heading: "# SentrySearch: Threat Research Workspace",
          outcome:
            "Analysts get one saved threat profile with linked sources, detection ideas, and visible pass or fail section checks so weak coverage and missing human review stay in view.",
          trust:
            "Each report keeps its source links attached, shows which automated checks passed or failed, and leaves human review status explicit rather than implying analyst sign-off.",
        },
        {
          slug: "sentrydigest",
          title: "SentryDigest | Scheduled security briefings by Michael Rico",
          heading: "# SentryDigest: Scheduled Security Briefings",
          outcome:
            "Analysts can scan one deduplicated three-hour briefing with UTC timestamps and see which monitored feeds have gone quiet.",
          trust:
            "Feed health and source links stay visible on every issue, so readers can check what was polled and inspect retained issues in the archive.",
        },
        {
          slug: "sentryinsight",
          title: "SentryInsight | Active CVE exploitation reports by Michael Rico",
          heading: "# SentryInsight: Active Exploitation Reports",
          outcome:
            "Responders can review affected products, CVEs, and linked exploitation reporting in one dated brief instead of stitching together separate advisories.",
          trust:
            "When the sources haven’t changed, SentryInsight checks a content fingerprint and skips the model call. If a new report fails validation, publishing stops and the last published report stays up alongside the dated report archive.",
        },
        {
          slug: "grcinsight",
          title: "GRCInsight | Regulatory and compliance control mapping by Michael Rico",
          heading: "# GRCInsight: Regulatory and Compliance Reports",
          outcome:
            "Compliance teams can see which framework controls a new regulatory notice may touch, who to bring into the review, and the linked sources behind the brief, alongside the published run journal.",
          trust:
            "If the sources haven’t changed or the required evidence is missing, GRCInsight checks the source digest and skips the model call. The publication history shows which recent runs produced a new report, kept the previous one, or stopped short of publishing.",
        },
      ];

      for (const { slug, title, heading, outcome, trust } of projectCases) {
        const escapedOutcome = outcome.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const escapedTrust = trust.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const projectMd = await readFile(join(output, "projects", `${slug}.md`), "utf8");
        assert.ok(projectMd.startsWith(`${heading}\n`));
        assert.ok(projectMd.includes("- Author: [Michael Rico](https://ricomanifesto.com/)\n"));
        assert.ok(projectMd.includes(`- The outcome: ${outcome}\n`));
        assert.ok(projectMd.includes(`- Why it can be trusted: ${trust}\n`));
        assert.doesNotMatch(projectMd, /Tech stack:|Programming languages:/i);

        const projectHtml = await readFile(join(output, "projects", slug, "index.html"), "utf8");
        assert.ok(projectHtml.includes(`<title>${title}</title>`));
        assert.match(projectHtml, /By <a[^>]*href="\/"[^>]*rel="author"[^>]*>Michael Rico<\/a>/);
        assert.ok(
          projectHtml.includes(`<link rel="alternate" type="text/markdown" title="Markdown version" href="/projects/${slug}.md">`),
        );
        assert.doesNotMatch(projectHtml, /project-detail-tech|aria-label="Technologies"|programmingLanguage/i);
        assert.match(
          projectHtml,
          new RegExp(`<dt>The outcome<\\/dt>\\s*<dd>${escapedOutcome}<\\/dd>`),
        );
        assert.match(
          projectHtml,
          new RegExp(`<dt>Why it can be trusted<\\/dt>\\s*<dd>${escapedTrust}<\\/dd>`),
        );

        for (const rendered of [projectMd, projectHtml]) {
          assert.doesNotMatch(rendered, /\u2014|&mdash;|&#8212;|&#x2014;/i);
          assert.doesNotMatch(
            rendered,
            /source-backed|CVE-backed|code-backed|framework-mapped|vercel\.app|pages\.dev|workers\.dev|Pinecone|AWS Lambda|DynamoDB/i,
          );
          assert.deepEqual(findExcludedMarkers(rendered), []);
        }
      }
    });

    await t.test("emits a static Markdown twin for published writing entries and skips drafts", async () => {
      const writingMd = await readFile(join(output, "writing", `${slug}.md`), "utf8");
      assert.ok(writingMd.startsWith(`# ${title}\n`));
      assert.ok(!writingMd.startsWith("---"));
      assert.ok(writingMd.includes("\nBy Michael Rico\n"));
      assert.ok(writingMd.includes("\nPublished: 2026-01-02\n"));
      assert.ok(writingMd.includes("\nUpdated: 2026-01-03\n"));
      assert.ok(writingMd.includes(`\nCanonical URL: https://ricomanifesto.com/writing/${slug}/\n`));
      assert.ok(writingMd.includes("## Markdown heading"));
      assert.ok(writingMd.includes("Ordinary **text** and a [reference link](https://example.com/notes)."));
      assert.ok(writingMd.includes("![Fixture diagram](/images/writing/causal-state-binding.svg)"));
      assert.doesNotMatch(writingMd, /\u2014|&mdash;|&#8212;|&#x2014;/i);
      assert.ok(!existsSync(join(output, "writing", `${draftSlug}.md`)), "draft writing entry has no Markdown twin");
      assert.match(html, /<link rel="alternate" type="text\/markdown" title="Markdown version" href="\/writing\/formatting&amp;notes(?:&#39;|')edition\.md">/);
    });

    await t.test("upgrades architecture writing diagrams to interactive figures and renders lead hero media in HTML while keeping Markdown twins pure", async () => {
      const postHtml = await readFile(
        join(output, "writing", "what-overwriting-state-hid-in-my-security-tools", "index.html"),
        "utf8",
      );
      const newsletterHtml = await readFile(
        join(output, "writing", "how-one-security-report-can-look-like-five", "index.html"),
        "utf8",
      );
      const postMd = await readFile(
        join(output, "writing", "what-overwriting-state-hid-in-my-security-tools.md"),
        "utf8",
      );
      const newsletterMd = await readFile(
        join(output, "writing", "how-one-security-report-can-look-like-five.md"),
        "utf8",
      );

      const escape = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      for (const { id, alt } of [
        {
          id: "causal-state-binding",
          alt: "In-place overwrite versus same-commit event log and read view",
        },
        {
          id: "pipeline-pruning",
          alt: "Causal pruning across static security pipelines",
        },
      ]) {
        assert.match(
          postHtml,
          new RegExp(
            `<figure(?=[^>]*class="writing-diagram project-evaluation-diagram eval-figure")`
            + `(?=[^>]*data-eval-figure="${escape(id)}")`
            + `(?=[^>]*data-mode="overview")`
            + `(?=[^>]*data-playing="false")`
            + `(?=[^>]*aria-label="${escape(alt)}")[^>]*>`,
          ),
        );
      }
      assert.equal((postHtml.match(/<svg(?=[^>]*class="eval-fig-svg-desktop")[^>]*>/g) ?? []).length, 2);
      assert.equal((postHtml.match(/<svg(?=[^>]*class="eval-fig-svg-mobile")[^>]*>/g) ?? []).length, 2);
      assert.match(postHtml, /<button(?=[^>]*type="button")(?=[^>]*data-eval-action="toggle-play")[^>]*>/);
      assert.match(postHtml, /<button(?=[^>]*type="button")(?=[^>]*data-eval-action="select-overview")[^>]*>/);
      assert.match(postHtml, /<button(?=[^>]*type="button")(?=[^>]*data-eval-action="select-step")[^>]*>/);
      assert.match(postHtml, /data-eval-badge(?:\s|=|>)/);
      assert.match(postHtml, /data-eval-code(?:\s|=|>)/);
      assert.match(postHtml, /data-eval-summary(?:\s|=|>)/);
      assert.match(postHtml, /<span(?=[^>]*aria-live="polite")(?=[^>]*data-eval-announcer)[^>]*>/);
      assert.ok(!postHtml.includes('<picture class="writing-diagram"'));
      assert.doesNotMatch(postHtml, /<p>\s*<figure\b/i);
      assert.doesNotMatch(postHtml, /<p>\s*<\/p>/i);
      const articleMedia = postHtml.match(/<div class="writing-article-media">[\s\S]*?<\/div>/)?.[0] ?? "";
      assert.ok(articleMedia.includes("/images/writing/causal-state-ledger-dark-640.webp"));
      assert.ok(articleMedia.includes("/images/writing/causal-state-ledger-640.webp"));
      assert.ok(!postHtml.includes("<astro-island"));
      const newsletterMedia = newsletterHtml.match(/<div class="writing-article-media">[\s\S]*?<\/div>/)?.[0] ?? "";
      assert.ok(newsletterMedia.includes("/images/writing/evening-notes-dark-640.webp"));
      assert.ok(newsletterMedia.includes("/images/writing/evening-notes-640.webp"));
      assert.ok(newsletterMedia.includes("/images/writing/evening-notes.jpg"));
      assert.ok(newsletterMedia.includes('alt="Isometric stone model where one origin block splits into five echoed channels that reconverge through a sluice gate into a stone envelope holding jade, terracotta, ochre, and slate-cobalt notes."'));
      assert.ok(newsletterHtml.includes('<link rel="canonical" href="https://ricomanifesto.com/writing/how-one-security-report-can-look-like-five/">'));
      assert.ok(newsletterHtml.includes("<h1>How One Security Report Can Look Like Five</h1>"));
      assert.ok(!newsletterHtml.includes("data-eval-figure"));
      assert.ok(newsletterMd.startsWith("# How One Security Report Can Look Like Five\n"));
      assert.ok(newsletterMd.includes("\nCanonical URL: https://ricomanifesto.com/writing/how-one-security-report-can-look-like-five/\n"));
      assert.ok(!newsletterHtml.includes("<astro-island"));
      assert.ok(!newsletterMd.includes("<picture"));
      assert.ok(!newsletterMd.includes("writing-article-media"));
      assert.ok(!html.includes("writing-article-media"), "writing entries without heroImage omit .writing-article-media");
      assert.ok(postMd.includes("![In-place overwrite versus same-commit event log and read view](/images/writing/causal-state-binding.svg)"));
      assert.ok(postMd.includes("![Causal pruning across static security pipelines](/images/writing/pipeline-pruning.svg)"));
      assert.ok(!postMd.includes("<picture"));
      assert.ok(!postMd.includes("<figure"));
    });

    await t.test("preserves cross-surface route and date parity across HTML, Markdown twins, RSS, sitemap, and llms.txt", async () => {
      const decodeXml = (value) =>
        value
          .replace(/&amp;/g, "&")
          .replace(/&apos;/g, "'")
          .replace(/&quot;/g, '"')
          .replace(/&lt;/g, "<")
          .replace(/&gt;/g, ">");

      const collectRelativePaths = async (baseDir, prefix = "") => {
        const entries = await readdir(baseDir, { withFileTypes: true });
        const found = [];
        for (const entry of entries) {
          const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
          const full = join(baseDir, entry.name);
          if (entry.isDirectory()) {
            found.push(...(await collectRelativePaths(full, rel)));
          } else {
            found.push(rel);
          }
        }
        return found;
      };

      const writingFiles = await collectRelativePaths(join(output, "writing"));
      const htmlWritingSlugs = writingFiles
        .filter((file) => file.endsWith("/index.html"))
        .map((file) => file.slice(0, -"/index.html".length))
        .sort();
      const mdWritingSlugs = writingFiles
        .filter((file) => file.endsWith(".md"))
        .map((file) => file.slice(0, -".md".length))
        .sort();

      assert.ok(htmlWritingSlugs.length >= 3, "expected published writing HTML routes plus fixture");
      assert.deepEqual(mdWritingSlugs, htmlWritingSlugs, "writing .md twins must match writing HTML routes");

      const htmlWritingDates = new Map();
      for (const writingSlug of htmlWritingSlugs) {
        const articleHtml = await readFile(join(output, "writing", writingSlug, "index.html"), "utf8");
        const publishedMeta = articleHtml.match(/<meta\s+property="article:published_time"\s+content="(\d{4}-\d{2}-\d{2})"/i)?.[1];
        assert.ok(publishedMeta, `HTML writing route ${writingSlug} must declare article:published_time`);
        htmlWritingDates.set(writingSlug, publishedMeta);

        const articleMd = await readFile(join(output, "writing", `${writingSlug}.md`), "utf8");
        const mdPublished = articleMd.match(/^Published:\s*(\d{4}-\d{2}-\d{2})$/m)?.[1];
        assert.equal(mdPublished, publishedMeta, `Markdown twin ${writingSlug}.md date must match HTML`);
        assert.ok(
          articleMd.includes(`Canonical URL: https://ricomanifesto.com/writing/${writingSlug}/`),
          `Markdown twin ${writingSlug}.md must declare matching canonical URL`,
        );
      }

      const rssXml = await readFile(join(output, "rss.xml"), "utf8");
      const rssItems = Array.from(rssXml.matchAll(/<item>([\s\S]*?)<\/item>/g), (match) => match[1]);
      assert.equal(rssItems.length, htmlWritingSlugs.length, "RSS item count must match published HTML writing count");
      const rssDates = new Map();
      for (const item of rssItems) {
        const link = decodeXml(item.match(/<link>([^<]+)<\/link>/)?.[1] ?? "");
        const pubDateRaw = item.match(/<pubDate>([^<]+)<\/pubDate>/)?.[1] ?? "";
        const routeSlug = decodeURIComponent(
          new URL(link).pathname.replace(/^\/writing\//, "").replace(/\/$/, ""),
        );
        rssDates.set(routeSlug, new Date(pubDateRaw).toISOString().slice(0, 10));
      }
      assert.deepEqual([...rssDates.keys()].sort(), htmlWritingSlugs, "RSS slugs must match HTML writing routes");
      for (const [writingSlug, expectedDate] of htmlWritingDates) {
        assert.equal(rssDates.get(writingSlug), expectedDate, `RSS date for ${writingSlug} must match HTML`);
      }

      const sitemapXml = await readFile(join(output, "sitemap.xml"), "utf8");
      const sitemapLocs = Array.from(sitemapXml.matchAll(/<loc>([^<]+)<\/loc>/g), (match) =>
        decodeXml(match[1].trim()),
      );
      const sitemapWritingSlugs = sitemapLocs
        .map((loc) => new URL(loc).pathname)
        .filter((pathname) => pathname.startsWith("/writing/") && pathname !== "/writing/")
        .map((pathname) => decodeURIComponent(pathname.replace(/^\/writing\//, "").replace(/\/$/, "")))
        .sort();
      assert.deepEqual(sitemapWritingSlugs, htmlWritingSlugs, "sitemap writing routes must match HTML writing routes");

      const llmsTxt = await readFile(join(output, "llms.txt"), "utf8");
      const writingSection = llmsTxt.split("## Writing\n")[1] ?? "";
      const llmsWritingMatches = Array.from(
        writingSection.matchAll(
          /\(https:\/\/ricomanifesto\.com\/writing\/([^)\n]+)\/\)\s+\(\[Markdown\]\(https:\/\/ricomanifesto\.com\/writing\/([^)\n]+)\.md\)\)\s+\((\d{4}-\d{2}-\d{2})\)/g,
        ),
      );
      assert.equal(
        llmsWritingMatches.length,
        htmlWritingSlugs.length,
        "llms.txt writing entries must match published HTML writing count",
      );
      const llmsWritingDates = new Map();
      for (const [, htmlPart, mdPart, datePart] of llmsWritingMatches) {
        assert.equal(mdPart, htmlPart, "llms.txt writing HTML and Markdown twin slugs must agree");
        llmsWritingDates.set(decodeURIComponent(htmlPart), datePart);
      }
      assert.deepEqual(
        [...llmsWritingDates.keys()].sort(),
        htmlWritingSlugs,
        "llms.txt writing slugs must match HTML writing routes",
      );
      for (const [writingSlug, expectedDate] of htmlWritingDates) {
        assert.equal(llmsWritingDates.get(writingSlug), expectedDate, `llms.txt date for ${writingSlug} must match HTML`);
      }

      // Draft entries must never leak into any emitted surface.
      assert.equal(htmlWritingSlugs.includes(draftSlug), false);
      assert.equal(mdWritingSlugs.includes(draftSlug), false);
      assert.equal(rssXml.includes(draftSlug), false);
      assert.equal(sitemapXml.includes(draftSlug), false);
      assert.equal(llmsTxt.includes(draftSlug), false);

      // Project route differential parity across HTML, .md twins, sitemap.xml, and llms.txt.
      const projectFiles = await collectRelativePaths(join(output, "projects"));
      const htmlProjectRoutes = projectFiles
        .filter((file) => file.endsWith("/index.html"))
        .map((file) => `/projects/${file.slice(0, -"/index.html".length)}/`)
        .sort();
      const mdProjectRoutes = projectFiles
        .filter((file) => file.endsWith(".md"))
        .map((file) => `/projects/${file.slice(0, -".md".length)}/`)
        .sort();
      assert.ok(htmlProjectRoutes.length >= 5, "expected all project pages plus evaluation case study");
      assert.deepEqual(mdProjectRoutes, htmlProjectRoutes, "project .md twins must match project HTML routes");

      const sitemapProjectRoutes = sitemapLocs
        .map((loc) => new URL(loc).pathname)
        .filter((pathname) => pathname.startsWith("/projects/"))
        .sort();
      assert.deepEqual(sitemapProjectRoutes, htmlProjectRoutes, "sitemap project routes must match HTML project routes");

      const projectsSection = llmsTxt.split("## Projects\n")[1]?.split("\n## ")[0] ?? "";
      const llmsProjectRoutes = Array.from(
        projectsSection.matchAll(
          /\(https:\/\/ricomanifesto\.com(\/projects\/[^)\n]+\/)\)\s+\(\[Markdown\]\(https:\/\/ricomanifesto\.com(\/projects\/[^)\n]+)\.md\)\)/g,
        ),
        ([, htmlRoute, mdBase]) => {
          assert.equal(`${mdBase}/`, htmlRoute, "llms.txt project HTML and Markdown twin routes must agree");
          return htmlRoute;
        },
      ).sort();
      assert.deepEqual(llmsProjectRoutes, htmlProjectRoutes, "llms.txt project routes must match HTML project routes");

      // Footer renders the UTC copyright year consistently.
      const builtIndexHtml = await readFile(join(output, "index.html"), "utf8");
      const utcYear = String(new Date().getUTCFullYear());
      assert.ok(
        builtIndexHtml.includes(`<time dateTime="${utcYear}">${utcYear}</time>`)
          || builtIndexHtml.includes(`<time datetime="${utcYear}">${utcYear}</time>`),
        `Built index footer must render UTC year ${utcYear}`,
      );
    });
  } finally {
    await rm(tempWorkspace, { recursive: true, force: true });
  }
});
