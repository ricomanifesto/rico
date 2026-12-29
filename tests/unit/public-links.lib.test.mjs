import assert from "node:assert/strict";
import test from "node:test";

import { projects } from "../../src/content/portfolio.ts";
import { breadcrumbStructuredData } from "../../src/lib/breadcrumbs.ts";
import {
  getMarkdownTwinPath,
  renderLlmsTxt,
  renderProjectMarkdown,
  renderSentrySearchEvaluationMarkdown,
  renderWritingMarkdown,
  toAbsoluteSiteUrl,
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
