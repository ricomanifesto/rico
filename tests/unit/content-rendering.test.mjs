import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import test from "node:test";
import { build } from "astro";
import ts from "typescript";

import { findExcludedMarkers } from "../../scripts/public-content-markers.mjs";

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
  "https://grcinsight.ricomanifesto.com/llms.txt",
  "https://grcinsight.ricomanifesto.com/index.md",
  "https://grcinsight.ricomanifesto.com/current-findings.json",
  "https://grcinsight.ricomanifesto.com/evidence-manifest.json",
  "https://grcinsight.ricomanifesto.com/publication-history.json",
  "https://sentrysearch.ricomanifesto.com/llms.txt",
  "https://sentrysearch.ricomanifesto.com/sample.md",
  "https://sentrysearch.ricomanifesto.com/sample",
  "https://ricomanifesto.com/rss.xml",
  "https://ricomanifesto.com/sitemap.xml",
];

function loadPublicMarkdownModule() {
  const sourcePath = join(process.cwd(), "src", "lib", "public-markdown.ts");
  const source = readFileSync(sourcePath, "utf8");
  const { outputText } = ts.transpileModule(source, {
    fileName: "src/lib/public-markdown.ts",
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true,
    },
  });
  const module = { exports: {} };
  const evaluator = new Function("require", "module", "exports", outputText);
  evaluator(
    (specifier) => {
      throw new Error(`Unexpected runtime import "${specifier}" in src/lib/public-markdown.ts`);
    },
    module,
    module.exports,
  );
  return module.exports;
}

test("exposes complete cross-portfolio machine-context endpoints in MACHINE_READABLE_ENDPOINTS", () => {
  const { MACHINE_READABLE_ENDPOINTS } = loadPublicMarkdownModule();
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
});

test("serializes Writing content through the production Astro pipeline", async (t) => {
  const root = process.cwd();
  await mkdir(join(root, "test-results"), { recursive: true });
  const output = await mkdtemp(join(root, "test-results", "rico-content-"));
  const fixtureDirectory = await mkdtemp(join(root, "src/content/writing/formatting-fixture-"));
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

Inline <em data-formatting="inline">HTML example</em> stays text.

<div data-formatting="block">Block HTML example</div>

\`\`\`html
<strong>Fenced example</strong>
\`\`\`
`;

  try {
    await writeFile(fixturePath, fixture, { flag: "wx" });
    await writeFile(draftFixturePath, draftFixture, { flag: "wx" });
    await build({ root, outDir: output, logLevel: "error" });
    const articleDirectories = await readdir(join(output, "writing"));
    const articleDirectory = articleDirectories.find((entry) => entry.includes("formatting"));
    assert.ok(articleDirectory, "fixture article is built by the Writing route");
    const html = await readFile(join(output, "writing", articleDirectory, "index.html"), "utf8");

    await t.test("keeps Markdown and fenced examples while rendering raw HTML as text", () => {
      assert.match(html, /<h2[^>]*>Markdown heading<\/h2>/);
      assert.match(html, /<strong>text<\/strong>/);
      assert.match(html, /<a href="https:\/\/example.com\/notes">reference link<\/a>/);
      assert.match(html, /<img[^>]*alt="Example image"/);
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

    await t.test("emits /llms.txt with canonical projects, feeds, and writing routes", async () => {
      const llms = await readFile(join(output, "llms.txt"), "utf8");
      assert.ok(llms.startsWith("# Michael Rico | Rico Manifesto\n"));
      assert.ok(llms.includes("> Michael Rico builds open-source tools and writes about threat intelligence, detection engineering, and incident readiness."));
      assert.ok(llms.includes("## Projects"));
      assert.ok(llms.includes("## Newsletter"));
      assert.ok(llms.includes("[Security & GRC Notes](https://newsletter.ricomanifesto.com/): "));
      assert.ok(llms.includes("evening briefings and out-of-band flash alerts on active CVE exploitation"));
      assert.ok(llms.includes("https://newsletter.ricomanifesto.com/privacy/"));
      assert.ok(llms.includes("## Machine-Readable Feeds and Endpoints"));
      assert.ok(llms.includes("https://sentrydigest.ricomanifesto.com/cve-signals.json"));
      assert.ok(llms.includes("https://sentrydigest.ricomanifesto.com/contracts/exploitation-signals-v1.json"));
      assert.ok(llms.includes("## Writing"));
      assert.ok(llms.includes("https://ricomanifesto.com/projects/sentrysearch/"));
      assert.ok(llms.includes("https://ricomanifesto.com/projects/sentrysearch.md"));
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
      assert.doesNotMatch(llms, /\u2014|&mdash;|&#8212;|&#x2014;/i);
      assert.doesNotMatch(llms, /source-backed|CVE-backed|code-backed|framework-mapped|vercel\.app|pages\.dev|workers\.dev/i);
      assert.deepEqual(findExcludedMarkers(llms), []);
    });

    await t.test("emits static Markdown twins for SentrySearch, single-language projects, and the evaluation case study", async () => {
      const sentrySearchMd = await readFile(join(output, "projects", "sentrysearch.md"), "utf8");
      assert.ok(sentrySearchMd.startsWith("# SentrySearch: Threat Research Workspace\n"));
      assert.ok(sentrySearchMd.includes("Canonical URL: https://ricomanifesto.com/projects/sentrysearch/"));
      assert.ok(sentrySearchMd.includes("Repository: https://github.com/ricomanifesto/SentrySearch"));
      assert.ok(sentrySearchMd.includes("Live demo: https://sentrysearch.ricomanifesto.com/"));
      assert.ok(sentrySearchMd.includes("Tech stack: Next.js, TypeScript, FastAPI, PostgreSQL, Supabase, AWS S3"));
      assert.ok(sentrySearchMd.includes("Programming languages: TypeScript, Python"));
      assert.ok(sentrySearchMd.includes("https://ricomanifesto.com/projects/sentrysearch/llm-evaluation/"));
      assert.doesNotMatch(sentrySearchMd, /\u2014|&mdash;|&#8212;|&#x2014;/i);

      const sentryDigestMd = await readFile(join(output, "projects", "sentrydigest.md"), "utf8");
      assert.ok(sentryDigestMd.startsWith("# SentryDigest: Scheduled Security Briefings\n"));
      assert.ok(sentryDigestMd.includes("Programming languages: TypeScript\n"));
      assert.doesNotMatch(sentryDigestMd, /\u2014|&mdash;|&#8212;|&#x2014;/i);

      const evaluationMd = await readFile(join(output, "projects", "sentrysearch", "llm-evaluation.md"), "utf8");
      assert.ok(evaluationMd.startsWith("# Evaluating Threat Research Sections in SentrySearch\n"));
      assert.ok(evaluationMd.includes("Canonical URL: https://ricomanifesto.com/projects/sentrysearch/llm-evaluation/"));
      assert.ok(evaluationMd.includes("c70749ffe7c1b8a38f890680187b8f3d9613f1b6"));
      assert.ok(!evaluationMd.includes("Five-dimension rubric"));
      assert.ok(!evaluationMd.includes("overall quality score"));
      assert.ok(evaluationMd.includes("## What this solves in practice"));
      assert.ok(evaluationMd.includes("What this proves and what it does not"));
      assert.doesNotMatch(evaluationMd, /\u2014|&mdash;|&#8212;|&#x2014;/i);
      assert.doesNotMatch(evaluationMd, /source-backed|CVE-backed|code-backed|framework-mapped|pages\.dev|workers\.dev/i);

      const sentrySearchHtml = await readFile(join(output, "projects", "sentrysearch", "index.html"), "utf8");
      assert.ok(sentrySearchHtml.includes('<link rel="alternate" type="text/markdown" title="Markdown version" href="/projects/sentrysearch.md">'));
      const evaluationHtml = await readFile(join(output, "projects", "sentrysearch", "llm-evaluation", "index.html"), "utf8");
      assert.ok(evaluationHtml.includes('<link rel="alternate" type="text/markdown" title="Markdown version" href="/projects/sentrysearch/llm-evaluation.md">'));
      assert.ok(evaluationHtml.includes("<h2>What this solves in practice</h2>"));
      const indexHtml = await readFile(join(output, "index.html"), "utf8");
      assert.ok(!indexHtml.includes('type="text/markdown"'));
      assert.ok(indexHtml.includes("Connected workflow"));
      assert.ok(indexHtml.includes("Security &amp; GRC Notes</a>"));
      assert.ok(indexHtml.includes("Subscribe by email"));
      assert.match(indexHtml, /aria-label="Primary"[\s\S]*href="https:\/\/newsletter\.ricomanifesto\.com\/"[^>]*>Newsletter<\/a>/);
      assert.ok(indexHtml.includes("Operator outcome:"));
      for (const [slug, projectTitle] of [
        ["sentrysearch", "Threat Research Workspace"],
        ["sentrydigest", "Scheduled Security Briefings"],
        ["sentryinsight", "Active Exploitation Reports"],
        ["grcinsight", "Regulatory and Compliance Reports"],
      ]) {
        assert.match(
          indexHtml,
          new RegExp(`<h3[^>]*class="project-card-title"[^>]*><a[^>]*href="/projects/${slug}/"[^>]*>${projectTitle}</a></h3>`),
        );
        assert.match(
          indexHtml,
          new RegExp(`<a(?=[^>]*href="/projects/${slug}/")(?=[^>]*aria-label="Case study for ${projectTitle}")(?=[^>]*class="project-action-link")(?![^>]*target="_blank")[^>]*>Case study</a>`),
        );
      }
    });

    await t.test("renders 30-day connection and active-exploitation signal outcomes and trust contracts across project HTML pages and Markdown twins", async () => {
      const projectCases = [
        {
          slug: "sentrysearch",
          heading: "# SentrySearch: Threat Research Workspace",
          outcome:
            "Analysts move from scattered advisories or cross-app briefing seeds carrying optional active-exploitation signal tiers into /generate, orienting defender hunting queries toward post-exploitation artifacts, emergency mitigations, and detection rules in one reusable threat profile where weak sections, source gaps, and post-vintage 30-day developments are flagged before detections are written.",
          trust:
            "Each report keeps its source links attached and marks failed or unevaluated section checks instead of hiding weak coverage. Cross-app active-exploitation orientation signals remain strictly non-evidential until live operational sources are captured, and post-vintage 30-day developments are surfaced alongside saved profiles as separate context rather than rewriting historical reports or disguising inferred threads as direct evidence.",
          requiredSignals: [
            "/generate",
            "active-exploitation signal tiers",
            "post-exploitation artifacts",
            "strictly non-evidential",
          ],
        },
        {
          slug: "sentrydigest",
          heading: "# SentryDigest: Scheduled Security Briefings",
          outcome:
            "Analysts start each shift with one deduplicated three-hour briefing polling 18 security news, vendor, and frontline MDR research feeds, with quiet sources flagged upfront, corroborated active exploitation signals published in cve-signals.json, and follow-up reporting linked across the last 30 days of issues.",
          trust:
            "Feed health and source links stay visible on every issue, so readers can check what was polled before sharing an item. Corroborated active exploitation signals fuse multi-publisher velocity with CISA KEV, ENISA EUVD, and FIRST EPSS telemetry without fabricating unverified severity scores. Bounded 30-day backward connections distinguish exact CVE or URL matches, citation backlinks, and distinctive-entity threads without mutating closed archives or presenting inferred threads as direct source evidence.",
          requiredSignals: [
            "18 security news, vendor, and frontline MDR research feeds",
            "cve-signals.json",
            "CISA KEV, ENISA EUVD, and FIRST EPSS",
            "without fabricating unverified severity scores",
          ],
        },
        {
          slug: "sentryinsight",
          heading: "# SentryInsight: Active Exploitation Reports",
          outcome:
            "Responders set patching order from one verified exploitation brief ingesting SentryDigest feeds and attested active exploitation signals, linking follow-up CVE and non-CVE citation threads across the prior 30 days of issues without stitching together separate advisories.",
          trust:
            "Deterministic digest and candidate-fingerprint checks skip model calls when upstream exploitation sources have not changed. Malformed multi-CVE vendor tables are isolated so unparsed version spans degrade cleanly to unresolved status instead of rejecting corroborated active-exploitation findings. Bounded 30-day backward connections keep exact CVE matches and citation backlinks separate from inferred entity threads without rewriting closed archives. If a run fails validation, publishing stops and the last verified report stays live alongside dated archives.",
          requiredSignals: [
            "SentryDigest feeds",
            "attested active exploitation signals",
            "Malformed multi-CVE vendor tables",
            "unresolved status",
          ],
        },
        {
          slug: "grcinsight",
          heading: "# GRCInsight: Regulatory and Compliance Reports",
          outcome:
            "Compliance teams prioritize actively exploited CVEs within a bounded evidence window alongside regulatory updates, mapping confirmed in-the-wild exploitation to emergency active-exploitation response controls (remediation timelines, compensating WAF or config mitigations, service restarts, and pre-patch compromise checks) and tracking cross-control shifts and citation threads across the prior 30 days of issues with an explicit source manifest and public run history.",
          trust:
            "Deterministic digest and evidence-set checks skip generative synthesis when upstream GRC or primary regulatory sources are unchanged or absent, and keep active-exploitation prioritization inside the bounded evidence window. Bounded 30-day backward connections surface prior cross-control shifts and citation links without altering closed archives or disguising inferred threads as direct regulatory evidence. The public run journal records whether each scheduled build was published, kept as-is, or refused.",
          requiredSignals: [
            "actively exploited CVEs within a bounded evidence window",
            "emergency active-exploitation response controls",
            "compensating WAF or config mitigations",
            "pre-patch compromise checks",
          ],
        },
      ];

      for (const { slug, heading, outcome, trust, requiredSignals } of projectCases) {
        const escapedOutcome = outcome.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const escapedTrust = trust.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const projectMd = await readFile(join(output, "projects", `${slug}.md`), "utf8");
        assert.ok(projectMd.startsWith(`${heading}\n`));
        assert.ok(projectMd.includes(`- The outcome: ${outcome}\n`));
        assert.ok(projectMd.includes(`- Why it can be trusted: ${trust}\n`));
        for (const signalPhrase of requiredSignals) {
          assert.ok(
            projectMd.includes(signalPhrase),
            `/projects/${slug}.md is missing active-exploitation signal phrase: ${signalPhrase}`,
          );
        }

        const projectHtml = await readFile(join(output, "projects", slug, "index.html"), "utf8");
        assert.ok(
          projectHtml.includes(`<link rel="alternate" type="text/markdown" title="Markdown version" href="/projects/${slug}.md">`),
        );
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
      assert.doesNotMatch(writingMd, /\u2014|&mdash;|&#8212;|&#x2014;/i);
      assert.ok(!existsSync(join(output, "writing", `${draftSlug}.md`)), "draft writing entry has no Markdown twin");
      assert.match(html, /<link rel="alternate" type="text\/markdown" title="Markdown version" href="\/writing\/formatting&amp;notes(?:&#39;|')edition\.md">/);
    });

    await t.test("upgrades writing SVG diagrams to 4-way responsive <picture> and renders lead hero media in HTML while keeping Markdown twins pure", async () => {
      const postHtml = await readFile(
        join(output, "writing", "what-overwriting-state-hid-in-my-security-tools", "index.html"),
        "utf8",
      );
      const newsletterHtml = await readFile(
        join(output, "writing", "sending-out-my-security-notes", "index.html"),
        "utf8",
      );
      const postMd = await readFile(
        join(output, "writing", "what-overwriting-state-hid-in-my-security-tools.md"),
        "utf8",
      );

      assert.match(
        postHtml,
        /<picture class="writing-diagram"><source(?=[^>]*data-theme-media="dark")(?=[^>]*data-viewport-media="\(max-width: 680px\)")(?=[^>]*media="\(max-width: 680px\) and \(prefers-color-scheme: dark\)")(?=[^>]*srcset="\/images\/writing\/causal-state-binding-dark-mobile\.svg")[^>]*><source(?=[^>]*data-theme-media="dark")(?=[^>]*media="\(prefers-color-scheme: dark\)")(?=[^>]*srcset="\/images\/writing\/causal-state-binding-dark\.svg")[^>]*><source(?=[^>]*media="\(max-width: 680px\)")(?=[^>]*srcset="\/images\/writing\/causal-state-binding-mobile\.svg")[^>]*><img(?=[^>]*src="\/images\/writing\/causal-state-binding\.svg")(?=[^>]*alt="In-place overwrite versus same-commit event log and read view")(?=[^>]*width="920")(?=[^>]*height="536")(?=[^>]*loading="lazy")(?=[^>]*decoding="async")[^>]*><\/picture>/,
      );
      assert.match(
        postHtml,
        /<picture class="writing-diagram"><source(?=[^>]*data-theme-media="dark")(?=[^>]*data-viewport-media="\(max-width: 680px\)")(?=[^>]*media="\(max-width: 680px\) and \(prefers-color-scheme: dark\)")(?=[^>]*srcset="\/images\/writing\/pipeline-pruning-dark-mobile\.svg")[^>]*><source(?=[^>]*data-theme-media="dark")(?=[^>]*media="\(prefers-color-scheme: dark\)")(?=[^>]*srcset="\/images\/writing\/pipeline-pruning-dark\.svg")[^>]*><source(?=[^>]*media="\(max-width: 680px\)")(?=[^>]*srcset="\/images\/writing\/pipeline-pruning-mobile\.svg")[^>]*><img(?=[^>]*src="\/images\/writing\/pipeline-pruning\.svg")(?=[^>]*alt="Causal pruning across static security pipelines")(?=[^>]*width="920")(?=[^>]*height="556")(?=[^>]*loading="lazy")(?=[^>]*decoding="async")[^>]*><\/picture>/,
      );
      const articleMedia = postHtml.match(/<div class="writing-article-media">[\s\S]*?<\/div>/)?.[0] ?? "";
      assert.ok(articleMedia.includes("/images/writing/causal-state-ledger-dark-640.webp"));
      assert.ok(articleMedia.includes("/images/writing/causal-state-ledger-640.webp"));
      assert.ok(!postHtml.includes("<astro-island"));
      assert.ok(!newsletterHtml.includes("writing-article-media"));
      assert.ok(postMd.includes("![In-place overwrite versus same-commit event log and read view](/images/writing/causal-state-binding.svg)"));
      assert.ok(postMd.includes("![Causal pruning across static security pipelines](/images/writing/pipeline-pruning.svg)"));
      assert.ok(!postMd.includes("<picture"));
    });
  } finally {
    await rm(fixtureDirectory, { recursive: true, force: true });
    await rm(output, { recursive: true, force: true });
  }
});
