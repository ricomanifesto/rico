import type { PortfolioProject } from "@/content/portfolio";

export const SITE_URL = "https://ricomanifesto.com";

export const SITE_TITLE = "Michael Rico | Rico Manifesto";

export const SITE_DESCRIPTION =
  "Michael Rico builds open-source tools and writes about threat intelligence, detection engineering, and incident readiness.";

export const SENTRYSEARCH_EVALUATION_PATH = "/projects/sentrysearch/llm-evaluation/";
export const SENTRYSEARCH_EVALUATION_MARKDOWN_PATH = "/projects/sentrysearch/llm-evaluation.md";
export const SENTRYSEARCH_EVALUATION_TITLE = "Scoring Threat Research Sections in SentrySearch";
export const SENTRYSEARCH_EVALUATION_DESCRIPTION =
  "How SentrySearch scores report sections, caps parallel validation runs, and shows quality results alongside each profile.";
export const SENTRYSEARCH_EVIDENCE_REVISION = "39c86789bdca5ca0ada2161624c1831f425049c7";
export const SENTRYSEARCH_EVIDENCE_SHORT_REVISION = SENTRYSEARCH_EVIDENCE_REVISION.slice(0, 8);
export const SENTRYSEARCH_EVIDENCE_COMMIT_URL =
  `https://github.com/ricomanifesto/SentrySearch/commit/${SENTRYSEARCH_EVIDENCE_REVISION}`;

export const SENTRYSEARCH_EVALUATION_EVIDENCE = [
  {
    href: `https://github.com/ricomanifesto/SentrySearch/blob/${SENTRYSEARCH_EVIDENCE_REVISION}/src/core/section_validator.py#L266-L472`,
    label: "Section evaluation and structured results",
  },
  {
    href: `https://github.com/ricomanifesto/SentrySearch/blob/${SENTRYSEARCH_EVIDENCE_REVISION}/src/core/validation_criteria.py#L21-L259`,
    label: "Five-dimension rubric and recommendation contract",
  },
  {
    href: `https://github.com/ricomanifesto/SentrySearch/blob/${SENTRYSEARCH_EVIDENCE_REVISION}/src/core/parallel_section_validator.py#L19-L227`,
    label: "Bounded parallel validation and enhancement paths",
  },
  {
    href: `https://github.com/ricomanifesto/SentrySearch/blob/${SENTRYSEARCH_EVIDENCE_REVISION}/src/core/markdown_generator.py#L54-L115`,
    label: "Rendered quality summary and section scores",
  },
] as const;

export interface MachineEndpointLink {
  readonly label: string;
  readonly url: string;
  readonly summary: string;
}

export const MACHINE_READABLE_ENDPOINTS: readonly MachineEndpointLink[] = [
  {
    label: "SentryDigest RSS Feed",
    url: "https://sentrydigest.ricomanifesto.com/feed.xml",
    summary: "Scheduled three-hour security briefing feed in RSS XML format.",
  },
  {
    label: "SentryDigest JSON Feed",
    url: "https://sentrydigest.ricomanifesto.com/news-data.json",
    summary: "Structured JSON dataset of published SentryDigest security briefing items.",
  },
  {
    label: "SentryInsight Latest Report (Markdown)",
    url: "https://sentryinsight.ricomanifesto.com/index.md",
    summary: "Latest verified active CVE exploitation report in Markdown format.",
  },
  {
    label: "SentryInsight Active CVE Findings (JSON)",
    url: "https://sentryinsight.ricomanifesto.com/current-findings.json",
    summary: "Structured JSON payload of active exploitation findings from the latest verified SentryInsight report.",
  },
  {
    label: "GRCInsight Latest Report (Markdown)",
    url: "https://grcinsight.ricomanifesto.com/index.md",
    summary: "Latest published regulatory and compliance report in Markdown format.",
  },
  {
    label: "GRCInsight Evidence Manifest (JSON)",
    url: "https://grcinsight.ricomanifesto.com/evidence-manifest.json",
    summary: "Source manifest for the published GRCInsight issue.",
  },
  {
    label: "GRCInsight Current Findings (JSON)",
    url: "https://grcinsight.ricomanifesto.com/current-findings.json",
    summary: "Structured JSON payload of current regulatory and control findings from GRCInsight.",
  },
  {
    label: "GRCInsight Publication Journal (JSON)",
    url: "https://grcinsight.ricomanifesto.com/publication-history.json",
    summary: "Machine-readable run log recording whether scheduled GRCInsight builds were published, kept as-is, or rejected.",
  },
  {
    label: "SentrySearch Public Sample Profile",
    url: "https://sentrysearch.ricomanifesto.com/sample",
    summary: "Public sample threat research profile demonstrating linked sources, detection ideas, and section scores.",
  },
  {
    label: "Rico Manifesto Writing RSS",
    url: `${SITE_URL}/rss.xml`,
    summary: "RSS feed for published notes and essays on Rico Manifesto.",
  },
  {
    label: "Rico Manifesto XML Sitemap",
    url: `${SITE_URL}/sitemap.xml`,
    summary: "Canonical XML sitemap for ricomanifesto.com.",
  },
] as const;

export interface WritingMarkdownInput {
  readonly id: string;
  readonly title: string;
  readonly description: string;
  readonly publishedAt: Date;
  readonly updatedAt?: Date;
  readonly topics?: readonly string[];
  readonly body?: string;
}

export function toAbsoluteSiteUrl(pathOrUrl: string): string {
  if (/^https?:\/\//i.test(pathOrUrl)) {
    return pathOrUrl;
  }

  const url = new URL(SITE_URL);
  url.pathname = pathOrUrl.startsWith("/") ? pathOrUrl : `/${pathOrUrl}`;
  return url.href;
}

export function formatMarkdownUrl(url: string): string {
  return url
    .replace(/ /g, "%20")
    .replace(/\(/g, "%28")
    .replace(/\)/g, "%29");
}

export function formatIsoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function getMarkdownTwinPath(canonicalPath: string): string | null {
  if (canonicalPath === SENTRYSEARCH_EVALUATION_PATH) {
    return SENTRYSEARCH_EVALUATION_MARKDOWN_PATH;
  }

  if (/^\/projects\/[^/]+\/$/.test(canonicalPath)) {
    return `${canonicalPath.slice(0, -1)}.md`;
  }

  if (canonicalPath.startsWith("/writing/") && canonicalPath !== "/writing/" && canonicalPath.endsWith("/")) {
    return `${canonicalPath.slice(0, -1)}.md`;
  }

  return null;
}

export function normalizeProgrammingLanguages(
  programmingLanguages: string | readonly string[],
): readonly string[] {
  return Array.isArray(programmingLanguages)
    ? programmingLanguages
    : [programmingLanguages as string];
}

export function renderLlmsTxt(
  projects: readonly PortfolioProject[],
  writingPosts: readonly WritingMarkdownInput[],
): string {
  const projectLines = projects.map((project) => {
    const canonicalUrl = formatMarkdownUrl(toAbsoluteSiteUrl(`/projects/${project.page.slug}/`));
    const markdownUrl = formatMarkdownUrl(toAbsoluteSiteUrl(`/projects/${project.page.slug}.md`));
    const linkDetails = [
      ...(project.links.demo ? [`Live: ${project.links.demo.href}`] : []),
      `Repository: ${project.links.repository.href}`,
    ].join(" | ");

    return `- [${project.page.name}: ${project.title}](${canonicalUrl}) ([Markdown](${markdownUrl})): ${project.description} Tech stack: ${project.techStack.join(", ")}. ${linkDetails}`;
  });

  const evaluationCanonicalUrl = formatMarkdownUrl(toAbsoluteSiteUrl(SENTRYSEARCH_EVALUATION_PATH));
  const evaluationMarkdownUrl = formatMarkdownUrl(toAbsoluteSiteUrl(SENTRYSEARCH_EVALUATION_MARKDOWN_PATH));
  projectLines.push(
    `- [${SENTRYSEARCH_EVALUATION_TITLE}](${evaluationCanonicalUrl}) ([Markdown](${evaluationMarkdownUrl})): ${SENTRYSEARCH_EVALUATION_DESCRIPTION} Pinned commit: ${SENTRYSEARCH_EVIDENCE_SHORT_REVISION}.`,
  );

  const endpointLines = MACHINE_READABLE_ENDPOINTS.map(
    (endpoint) => `- [${endpoint.label}](${formatMarkdownUrl(endpoint.url)}): ${endpoint.summary}`,
  );

  const sortedPosts = [...writingPosts].sort(
    (left, right) => right.publishedAt.valueOf() - left.publishedAt.valueOf() || left.id.localeCompare(right.id),
  );
  const writingLines = sortedPosts.map((post) => {
    const canonicalUrl = formatMarkdownUrl(toAbsoluteSiteUrl(`/writing/${post.id}/`));
    const markdownUrl = formatMarkdownUrl(toAbsoluteSiteUrl(`/writing/${post.id}.md`));
    const publishedDate = formatIsoDate(post.publishedAt);

    return `- [${post.title}](${canonicalUrl}) ([Markdown](${markdownUrl})) (${publishedDate}): ${post.description}`;
  });

  return [
    `# ${SITE_TITLE}`,
    "",
    `> ${SITE_DESCRIPTION}`,
    "",
    `Canonical site: ${SITE_URL}/`,
    "",
    "## Projects",
    "",
    ...projectLines,
    "",
    "## Machine-Readable Feeds and Endpoints",
    "",
    ...endpointLines,
    "",
    "## Writing",
    "",
    ...writingLines,
    "",
  ].join("\n");
}

export function renderProjectMarkdown(project: PortfolioProject): string {
  const canonicalUrl = toAbsoluteSiteUrl(`/projects/${project.page.slug}/`);
  const evidenceUrl = toAbsoluteSiteUrl(project.page.evidence.href);
  const programmingLanguages = normalizeProgrammingLanguages(project.page.programmingLanguages);
  const metadataLines = [
    `- Canonical URL: ${canonicalUrl}`,
    `- Repository: ${project.links.repository.href}`,
    ...(project.links.demo ? [`- Live demo: ${project.links.demo.href}`] : []),
    `- Tech stack: ${project.page.techStack.join(", ")}`,
    `- Programming languages: ${programmingLanguages.join(", ")}`,
  ];

  const evidenceLines = [
    `- [${project.page.evidence.label}](${formatMarkdownUrl(evidenceUrl)})`,
  ];
  if (project.page.slug === "sentrysearch") {
    evidenceLines.push(
      `- [SentrySearch LLM evaluation case study (Markdown)](${formatMarkdownUrl(toAbsoluteSiteUrl(SENTRYSEARCH_EVALUATION_MARKDOWN_PATH))})`,
    );
  }

  return [
    `# ${project.page.name}: ${project.title}`,
    "",
    ...metadataLines,
    "",
    "## Overview",
    "",
    project.description,
    "",
    "## Case Study",
    "",
    `- Built for: ${project.page.caseStudy.audience}`,
    `- The problem: ${project.page.caseStudy.problem}`,
    `- The outcome: ${project.page.caseStudy.outcome}`,
    `- Why it can be trusted: ${project.page.caseStudy.trust}`,
    "",
    "## Evidence",
    "",
    ...evidenceLines,
    "",
  ].join("\n");
}

export function renderSentrySearchEvaluationMarkdown(): string {
  const canonicalUrl = toAbsoluteSiteUrl(SENTRYSEARCH_EVALUATION_PATH);
  const projectCanonicalUrl = toAbsoluteSiteUrl("/projects/sentrysearch/");
  const projectMarkdownUrl = toAbsoluteSiteUrl("/projects/sentrysearch.md");
  const evidenceLines = SENTRYSEARCH_EVALUATION_EVIDENCE.map(
    (item) => `- [${item.label}](${formatMarkdownUrl(item.href)})`,
  );

  return [
    `# ${SENTRYSEARCH_EVALUATION_TITLE}`,
    "",
    `- Canonical URL: ${canonicalUrl}`,
    `- Project: [SentrySearch](${formatMarkdownUrl(projectCanonicalUrl)}) ([Markdown](${formatMarkdownUrl(projectMarkdownUrl)}))`,
    "- Repository: https://github.com/ricomanifesto/SentrySearch",
    `- Evidence revision: ${SENTRYSEARCH_EVIDENCE_REVISION} (${SENTRYSEARCH_EVIDENCE_SHORT_REVISION})`,
    `- Evidence commit: ${SENTRYSEARCH_EVIDENCE_COMMIT_URL}`,
    "",
    SENTRYSEARCH_EVALUATION_DESCRIPTION,
    "",
    "## What this solves in practice",
    "",
    "When an analyst researches an unfamiliar malware family or attack tool, fluent model prose can hide thin sources, unsupported claims, or vague detection ideas. Scoring each section separately and showing weak areas alongside the profile lets a reviewer spot coverage gaps before relying on the report or saving it into a shared library.",
    "",
    "## The evaluation contract",
    "",
    "Each eligible profile section is evaluated across five named dimensions: completeness, technical accuracy, source quality, actionability, and relevance. The evaluator returns structured scores, missing information, weak areas, technical issues, recommended improvements, and a PASS, ENHANCE, or RETRY recommendation.",
    "",
    "## Bounded parallel validation",
    "",
    "The parallel validator separates initial validation from enhancement work and gives each path its own concurrency limit. This makes the execution boundary visible in code instead of hiding it inside an unbounded batch.",
    "",
    "## Inspectable output",
    "",
    "The report renderer exposes an overall quality score, section counts, per-section scores, recommendations, and a cross-section consistency result. Those fields make the evaluation output reviewable alongside the threat profile.",
    "",
    "## Public implementation evidence",
    "",
    `Evidence pinned at commit ${SENTRYSEARCH_EVIDENCE_SHORT_REVISION} (${SENTRYSEARCH_EVIDENCE_COMMIT_URL}):`,
    "",
    ...evidenceLines,
    "",
    "## What this proves and what it does not",
    "",
    "This page documents public code structure. It does not claim production accuracy, reviewer agreement, latency improvement, cost reduction, or search performance.",
    "",
  ].join("\n");
}

export function renderWritingMarkdown(post: WritingMarkdownInput): string {
  const publishedDate = formatIsoDate(post.publishedAt);
  const updatedDate = post.updatedAt ? formatIsoDate(post.updatedAt) : null;
  const canonicalUrl = toAbsoluteSiteUrl(`/writing/${post.id}/`);
  const cleanBody = (post.body ?? "")
    .replace(/^\uFEFF?---\r?\n[A-Za-z0-9_-]+:\s[\s\S]*?\r?\n---(?:\r?\n|$)/, "")
    .trim();

  const headerLines = [
    `# ${post.title}`,
    "",
    "By Michael Rico",
    `Published: ${publishedDate}`,
    ...(updatedDate ? [`Updated: ${updatedDate}`] : []),
    `Canonical URL: ${canonicalUrl}`,
    ...(post.topics && post.topics.length > 0 ? [`Topics: ${post.topics.join(", ")}`] : []),
  ];

  return [
    ...headerLines,
    ...(cleanBody ? ["", cleanBody] : []),
    "",
  ].join("\n");
}
