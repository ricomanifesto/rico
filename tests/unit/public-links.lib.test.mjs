import assert from "node:assert/strict";
import test from "node:test";

import { projects } from "../../src/content/portfolio.ts";
import { breadcrumbStructuredData } from "../../src/lib/breadcrumbs.ts";
import {
  getMarkdownTwinPath,
  PUBLIC_PROFILE_URLS,
  renderLlmsTxt,
  renderProjectMarkdown,
  renderSentrySearchEvaluationMarkdown,
  renderWritingMarkdown,
  toAbsoluteSiteUrl,
  X_HANDLE,
  X_PROFILE_URL,
} from "../../src/lib/PublicMarkdown.ts";

test("breadcrumb positions start at one and only ancestors link to absolute URLs", () => {
  const trail = breadcrumbStructuredData([
    { name: "Home", path: "/" },
    { name: "Writing", path: "/writing/" },
    { name: "Article", path: "/writing/article/" },
  ]);
  assert.deepEqual(trail, {
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: "https://ricomanifesto.com/" },
      { "@type": "ListItem", position: 2, name: "Writing", item: "https://ricomanifesto.com/writing/" },
      { "@type": "ListItem", position: 3, name: "Article" },
    ],
  });
});

test("only public article and project routes receive Markdown twins", () => {
  for (const path of ["/writing/notes/one", "/projects/sample", "/projects/sentrysearch/llm-evaluation"]) {
    assert.equal(getMarkdownTwinPath(path + "/"), path + ".md");
  }
  for (const path of ["/", "/writing/", "/writing/post.md", "/projects/", "/projects/sample/other/"]) {
    assert.equal(getMarkdownTwinPath(path), null);
  }
});

test("protocol-relative paths stay on site while explicit HTTPS links are preserved", () => {
  assert.equal(toAbsoluteSiteUrl("//example.com/link"), "https://ricomanifesto.com//example.com/link");
  assert.equal(toAbsoluteSiteUrl("writing/"), "https://ricomanifesto.com/writing/");
  assert.equal(toAbsoluteSiteUrl("https://example.com/link"), "https://example.com/link");
});

const article = {
  id: "notes/one",
  title: "First note",
  description: "An example",
  publishedAt: new Date("2026-01-01"),
};

test("the writing index sorts by newest date, then ID, without reordering the input", () => {
  const entries = [
    article,
    { ...article, id: "b", publishedAt: new Date("2026-01-02") },
    { ...article, id: "a", publishedAt: new Date("2026-01-02") },
  ];
  const index = renderLlmsTxt(projects, entries);
  const writing = index.split("## Writing\n")[1];
  assert.deepEqual(writing.match(/\/writing\/[^)]+\.md/g), ["/writing/a.md", "/writing/b.md", "/writing/notes/one.md"]);
  assert.deepEqual(entries.map(({ id }) => id), ["notes/one", "b", "a"]);
});

test("renderLlmsTxt is byte-identical across all 24 permutations of articles with tied dates", () => {
  const corpus = [
    { ...article, id: "alpha", title: "Alpha", publishedAt: new Date("2026-01-02") },
    { ...article, id: "beta", title: "Beta", publishedAt: new Date("2026-01-02") },
    { ...article, id: "gamma", title: "Gamma", publishedAt: new Date("2026-01-01") },
    { ...article, id: "delta", title: "Delta", publishedAt: new Date("2026-01-03") },
  ];

  const permute = (items) => {
    if (items.length <= 1) return [items];
    const results = [];
    for (let i = 0; i < items.length; i += 1) {
      const rest = [...items.slice(0, i), ...items.slice(i + 1)];
      for (const tail of permute(rest)) {
        results.push([items[i], ...tail]);
      }
    }
    return results;
  };

  const permutations = permute(corpus);
  assert.equal(permutations.length, 24);
  const baseline = renderLlmsTxt(projects, permutations[0]);
  const writingSection = baseline.split("## Writing\n")[1];
  assert.deepEqual(writingSection.match(/\/writing\/[^)]+\.md/g), [
    "/writing/delta.md",
    "/writing/alpha.md",
    "/writing/beta.md",
    "/writing/gamma.md",
  ]);

  for (const ordering of permutations) {
    const snapshotIds = ordering.map(({ id }) => id);
    assert.equal(renderLlmsTxt(projects, ordering), baseline);
    assert.deepEqual(ordering.map(({ id }) => id), snapshotIds);
  }
});

test("exposes canonical public profile constants and includes X in the llms.txt author line", () => {
  assert.equal(X_PROFILE_URL, "https://x.com/ricomanifesto");
  assert.equal(X_HANDLE, "@ricomanifesto");
  assert.deepEqual(PUBLIC_PROFILE_URLS, [
    "https://github.com/ricomanifesto",
    "https://www.linkedin.com/in/ricomanifesto",
    "https://x.com/ricomanifesto",
  ]);
  const index = renderLlmsTxt(projects, []);
  assert.ok(
    index.includes(
      "Author: Michael Rico (https://ricomanifesto.com/) | GitHub: https://github.com/ricomanifesto | LinkedIn: https://www.linkedin.com/in/ricomanifesto | X: https://x.com/ricomanifesto",
    ),
  );
  assert.ok(
    index.includes(
      "[SentryInsight 30-Day Exploitation Trends (JSON)](https://sentryinsight.ricomanifesto.com/reports/trends.json): ",
    ),
  );
  assert.ok(
    index.includes(
      "[GRCInsight Control-Area Trends (JSON)](https://grcinsight.ricomanifesto.com/control-trends.json): ",
    ),
  );
  assert.ok(index.includes("### Just-in-Time Triage and Trend Endpoints"));
  assert.ok(index.includes("[reports/trends.json](https://sentryinsight.ricomanifesto.com/reports/trends.json)"));
  assert.ok(index.includes("[control-trends.json](https://grcinsight.ricomanifesto.com/control-trends.json)"));
  assert.ok(
    index.includes(
      "[Security & GRC Notes LLM Context Index](https://newsletter.ricomanifesto.com/llms.txt): ",
    ),
  );
  assert.ok(index.includes("[Security & GRC Notes llms.txt](https://newsletter.ricomanifesto.com/llms.txt)"));
  assert.doesNotMatch(index, /`https:\/\//);
});

test("writing exports strip initial metadata while retaining thematic breaks and optional fields", () => {
  const exported = renderWritingMarkdown({
    ...article,
    updatedAt: new Date("2026-01-02"),
    topics: ["One", "Two"],
    body: "\uFEFF---\r\ntitle: hidden\r\n---\r\nIntro\n---\nEnd",
  });
  assert.doesNotMatch(exported, /hidden/);
  assert.match(exported, /Updated: 2026-01-02\n/);
  assert.ok(exported.endsWith("Topics: One, Two\n\nIntro\n---\nEnd\n"));
  assert.doesNotMatch(renderWritingMarkdown(article), /Updated:|Topics:|undefined/);
});

test("project exports keep repository evidence without a demo and link both sides of the case study", () => {
  const search = projects.find((project) => project.page.slug === "sentrysearch");
  const example = {
    ...search,
    links: { repository: search.links.repository },
    page: {
      ...search.page,
      slug: "example",
      openingSegments: undefined,
      sampleReport: undefined,
      interactiveSandbox: undefined,
      pinnedTest: undefined,
    },
  };
  const markdown = renderProjectMarkdown(example);
  assert.ok(markdown.includes(example.links.repository.href));
  assert.ok(markdown.includes(example.description));
  assert.doesNotMatch(markdown, /Live demo:|llm-evaluation\.md|\/sandbox/);
  assert.doesNotMatch(renderLlmsTxt([example], []), /Live:|Sample:|Sandbox:|Test:/);
  const searchMarkdown = renderProjectMarkdown(search);
  assert.ok(searchMarkdown.includes("/projects/sentrysearch/llm-evaluation.md)"));
  assert.ok(searchMarkdown.includes("https://sentrysearch.ricomanifesto.com/sandbox)"));
  assert.ok(renderLlmsTxt([search], []).includes("Sandbox: https://sentrysearch.ricomanifesto.com/sandbox"));
  const evaluationMarkdown = renderSentrySearchEvaluationMarkdown();
  assert.ok(evaluationMarkdown.includes("/projects/sentrysearch.md)"));
  assert.ok(evaluationMarkdown.includes("- Interactive sandbox: https://sentrysearch.ricomanifesto.com/sandbox"));
  assert.ok(evaluationMarkdown.includes("/images/projects/sentrysearch-blocking-gate.svg)"));
  assert.ok(evaluationMarkdown.includes("/images/projects/sentrysearch-judge-calibration.svg)"));
});
