import assert from "node:assert/strict";
import { existsSync, statSync } from "node:fs";
import { cp, mkdir, mkdtemp, readFile, readdir, rm, symlink, writeFile } from "node:fs/promises";
import { join } from "node:path";
import test from "node:test";
import { build } from "astro";

import { MACHINE_READABLE_ENDPOINTS } from "../../src/lib/PublicMarkdown.ts";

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

test("exposes complete cross-portfolio machine-context endpoints in MACHINE_READABLE_ENDPOINTS", () => {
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

    await t.test("links triage endpoints from /llms.txt", async () => {
      const llms = await readFile(join(output, "llms.txt"), "utf8");
      assert.ok(llms.includes("[cve-signals.json](https://sentrydigest.ricomanifesto.com/cve-signals.json)"));
      assert.ok(llms.includes("[connections-30d.json](https://sentrydigest.ricomanifesto.com/connections-30d.json)"));
      assert.ok(llms.includes("[reports/trends.json](https://sentryinsight.ricomanifesto.com/reports/trends.json)"));
      assert.ok(llms.includes("[current-findings.json](https://grcinsight.ricomanifesto.com/current-findings.json)"));
      assert.ok(llms.includes("[control-trends.json](https://grcinsight.ricomanifesto.com/control-trends.json)"));
      assert.doesNotMatch(llms, /`https:\/\//);
      assert.ok(llms.includes("[SentrySearch sample.md](https://sentrysearch.ricomanifesto.com/sample.md)"));
    });

    await t.test("keeps the live demo line and evaluation diagram placement in Markdown twins", async () => {
      const sentrySearchMd = await readFile(join(output, "projects", "sentrysearch.md"), "utf8");
      assert.ok(sentrySearchMd.includes("Live demo: https://sentrysearch.ricomanifesto.com/"));

      const evaluationMd = await readFile(join(output, "projects", "sentrysearch", "llm-evaluation.md"), "utf8");
      const assertAppearsBefore = (haystack, earlier, later, message) => {
        const earlierIndex = haystack.indexOf(earlier);
        const laterIndex = haystack.indexOf(later);
        assert.notEqual(earlierIndex, -1, `Missing expected text: ${earlier}`);
        assert.notEqual(laterIndex, -1, `Missing expected text: ${later}`);
        assert.ok(earlierIndex < laterIndex, message);
      };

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
    });

    await t.test("renders case study outcomes in project Markdown twins", async () => {
      const projectCases = [
        {
          slug: "sentrysearch",
          outcome:
            "Analysts get one saved threat profile with linked sources, detection ideas, and visible pass or fail section checks so weak coverage and missing human review stay in view.",
        },
        {
          slug: "sentrydigest",
          outcome:
            "Analysts can scan one deduplicated three-hour briefing with UTC timestamps and see which monitored feeds have gone quiet.",
        },
        {
          slug: "sentryinsight",
          outcome:
            "Responders can review affected products, CVEs, and linked exploitation reporting in one dated brief instead of stitching together separate advisories.",
        },
        {
          slug: "grcinsight",
          outcome:
            "Compliance teams can see which framework controls a new regulatory notice may touch, who to bring into the review, and the linked sources behind the brief, alongside the published run journal.",
        },
      ];

      for (const { slug, outcome } of projectCases) {
        const projectMd = await readFile(join(output, "projects", `${slug}.md`), "utf8");
        assert.ok(projectMd.includes(`- The outcome: ${outcome}\n`));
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
