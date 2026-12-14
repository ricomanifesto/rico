import type { PortfolioProject } from "@/content/portfolio";

export const SITE_URL = "https://ricomanifesto.com";

export const SITE_TITLE = "Michael Rico | Rico Manifesto";

export const SITE_DESCRIPTION =
  "Michael Rico builds open-source tools and writes about threat intelligence, detection engineering, and incident readiness.";

export const NEWSLETTER_TITLE = "Security & GRC Notes";
export const NEWSLETTER_URL = "https://newsletter.ricomanifesto.com/";
export const NEWSLETTER_PRIVACY_URL = "https://newsletter.ricomanifesto.com/privacy/";
export const NEWSLETTER_DESCRIPTION =
  "Concise evening briefings and out-of-band flash alerts on active CVE exploitation, governance and regulatory shifts, practitioner pulse, and monitored security feeds, with links back to primary sources.";

export const SENTRYSEARCH_EVALUATION_PATH = "/projects/sentrysearch/llm-evaluation/";
export const SENTRYSEARCH_EVALUATION_MARKDOWN_PATH = "/projects/sentrysearch/llm-evaluation.md";
export const SENTRYSEARCH_EVALUATION_TITLE = "Evaluating Threat Research Sections in SentrySearch";
export const SENTRYSEARCH_EVALUATION_DESCRIPTION =
  "How SentrySearch checks report sections with deterministic rules and binary criteria, bounds parallel enhancements, and calibrates verdicts against analyst review.";
export const SENTRYSEARCH_EVIDENCE_REVISION = "c70749ffe7c1b8a38f890680187b8f3d9613f1b6";
export const SENTRYSEARCH_EVIDENCE_SHORT_REVISION = SENTRYSEARCH_EVIDENCE_REVISION.slice(0, 8);
export const SENTRYSEARCH_EVIDENCE_COMMIT_URL =
  `https://github.com/ricomanifesto/SentrySearch/commit/${SENTRYSEARCH_EVIDENCE_REVISION}`;

export const SENTRYSEARCH_EVALUATION_EVIDENCE = [
  {
    href: `https://github.com/ricomanifesto/SentrySearch/blob/${SENTRYSEARCH_EVIDENCE_REVISION}/src/core/validation_criteria.py#L13-L101`,
    label: "Binary criterion schema and severity contract",
  },
  {
    href: `https://github.com/ricomanifesto/SentrySearch/blob/${SENTRYSEARCH_EVIDENCE_REVISION}/src/core/section_validator.py#L377-L509`,
    label: "Deterministic step checks and binary section evaluation",
  },
  {
    href: `https://github.com/ricomanifesto/SentrySearch/blob/${SENTRYSEARCH_EVIDENCE_REVISION}/src/core/parallel_section_validator.py#L36-L138`,
    label: "Bounded parallel validation and monotonic enhancement",
  },
  {
    href: `https://github.com/ricomanifesto/SentrySearch/blob/${SENTRYSEARCH_EVIDENCE_REVISION}/src/core/eval_calibration.py#L52-L158`,
    label: "Analyst calibration matrix and golden-trace regression models",
  },
  {
    href: `https://github.com/ricomanifesto/SentrySearch/blob/${SENTRYSEARCH_EVIDENCE_REVISION}/src/core/markdown_generator.py#L60-L224`,
    label: "Rendered binary gate verdict and criterion findings",
  },
] as const;

export interface MachineEndpointLink {
  readonly label: string;
  readonly url: string;
  readonly summary: string;
}

export const MACHINE_READABLE_ENDPOINTS: readonly MachineEndpointLink[] = [
  {
    label: "SentryDigest LLM Context Index",
    url: "https://sentrydigest.ricomanifesto.com/llms.txt",
    summary: "LLM context index listing SentryDigest Markdown, structured bundle, active exploitation signals, 30-day connections, feed, and upstream context endpoints.",
  },
  {
    label: "SentryDigest Latest Issue Markdown Twin",
    url: "https://sentrydigest.ricomanifesto.com/index.md",
    summary: "Latest published three-hour security briefing rendered in Markdown format.",
  },
  {
    label: "SentryDigest Structured Digest Bundle v1",
    url: "https://sentrydigest.ricomanifesto.com/digest-bundle.json",
    summary: "Structured JSON bundle combining the latest SentryDigest briefing metadata, sections, and verified items.",
  },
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
    label: "SentryDigest SentryInsight Context Snapshot (JSON)",
    url: "https://sentrydigest.ricomanifesto.com/sentryinsight-context.json",
    summary: "Structured JSON snapshot of active CVE context ingested by SentryDigest from SentryInsight.",
  },
  {
    label: "SentryDigest GRCInsight Context Snapshot (JSON)",
    url: "https://sentrydigest.ricomanifesto.com/grcinsight-context.json",
    summary: "Structured JSON snapshot of regulatory and compliance context ingested by SentryDigest from GRCInsight.",
  },
  {
    label: "SentryDigest 30-Day Prior Coverage Connections (JSON)",
    url: "https://sentrydigest.ricomanifesto.com/connections-30d.json",
    summary: "Structured JSON dataset of bounded 30-day backward coverage threads linking current items to prior issues by exact CVE or URL match, citation backlink, or distinctive entity.",
  },
  {
    label: "SentryDigest Reporting Connections Contract v1 (JSON)",
    url: "https://sentrydigest.ricomanifesto.com/contracts/reporting-connections-v1.json",
    summary: "Versioned JSON contract defining the 30-day reporting connections schema, match classes, and epistemic boundaries across portfolio reporting apps.",
  },
  {
    label: "SentryDigest Active Exploitation Signals (JSON)",
    url: "https://sentrydigest.ricomanifesto.com/cve-signals.json",
    summary: "Structured JSON snapshot of multi-signal CVE exploitation tiers combining frontline MDR reporting velocity, CISA KEV, ENISA EUVD, and FIRST EPSS telemetry.",
  },
  {
    label: "SentryDigest Exploitation Signals Contract v1 (JSON)",
    url: "https://sentrydigest.ricomanifesto.com/contracts/exploitation-signals-v1.json",
    summary: "Versioned JSON contract defining active exploitation signal tiers, public telemetry provenance, and non-fabricated orientation boundaries across portfolio apps.",
  },
  {
    label: "SentryInsight LLM Context Index",
    url: "https://sentryinsight.ricomanifesto.com/llms.txt",
    summary: "LLM context index listing SentryInsight Markdown reports, active CVE findings, and report archive endpoints.",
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
    label: "SentryInsight Report Archive Index (JSON)",
    url: "https://sentryinsight.ricomanifesto.com/reports/index.json",
    summary: "Machine-readable JSON index of published historical SentryInsight active exploitation reports.",
  },
  {
    label: "GRCInsight LLM Context Index",
    url: "https://grcinsight.ricomanifesto.com/llms.txt",
    summary: "LLM context index listing GRCInsight Markdown reports, current findings, evidence manifests, and publication logs.",
  },
  {
    label: "GRCInsight Latest Report (Markdown)",
    url: "https://grcinsight.ricomanifesto.com/index.md",
    summary: "Latest published regulatory and compliance report in Markdown format.",
  },
  {
    label: "GRCInsight Current Findings (JSON)",
    url: "https://grcinsight.ricomanifesto.com/current-findings.json",
    summary: "Structured JSON payload of current regulatory and control findings from GRCInsight.",
  },
  {
    label: "GRCInsight Evidence Manifest (JSON)",
    url: "https://grcinsight.ricomanifesto.com/evidence-manifest.json",
    summary: "Source manifest for the published GRCInsight issue.",
  },
  {
    label: "GRCInsight Publication Journal (JSON)",
    url: "https://grcinsight.ricomanifesto.com/publication-history.json",
    summary: "Machine-readable run log recording whether scheduled GRCInsight builds were published, kept as-is, or rejected.",
  },
  {
    label: "SentrySearch LLM Context Index",
    url: "https://sentrysearch.ricomanifesto.com/llms.txt",
    summary: "LLM context index listing SentrySearch public sample routes and Markdown endpoints.",
  },
  {
    label: "SentrySearch Public Sample Profile (Markdown)",
    url: "https://sentrysearch.ricomanifesto.com/sample.md",
    summary: "Public sample threat research profile rendered in Markdown format with linked sources, detection ideas, and binary section checks.",
  },
  {
    label: "SentrySearch Public Sample Profile",
    url: "https://sentrysearch.ricomanifesto.com/sample",
    summary: "Public sample threat research profile demonstrating linked sources, detection ideas, and binary section checks.",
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
    "## Newsletter",
    "",
    `- [${NEWSLETTER_TITLE}](${formatMarkdownUrl(NEWSLETTER_URL)}): ${NEWSLETTER_DESCRIPTION} Privacy notice: ${NEWSLETTER_PRIVACY_URL}`,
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
  const metadataLines = [
    `- Canonical URL: ${canonicalUrl}`,
    `- Repository: ${project.links.repository.href}`,
    ...(project.links.demo ? [`- Live demo: ${project.links.demo.href}`] : []),
    `- Tech stack: ${project.techStack.join(", ")}`,
    `- Programming languages: ${project.page.programmingLanguages.join(", ")}`,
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
    "When an analyst researches an unfamiliar malware family or attack tool, fluent model prose can hide thin sources, unsupported claims, or vague detection ideas. Checking each section against explicit pass or fail criteria and showing weak areas alongside the profile lets a reviewer spot coverage gaps before relying on the report or saving it into a shared library.",
    "",
    "## The evaluation contract",
    "",
    "Deterministic pre-judge step checks (`required_fields_populated`, `no_placeholder_filler`, and `evidence_admissibility_gate`) run before model evaluation. Each eligible profile section is then checked against named binary `PASS` or `FAIL` criteria marked `blocking` or `advisory`. Application code derives the section verdict and the `PASS`, `ENHANCE`, `RETRY`, or `UNAVAILABLE` action directly from those boolean checks rather than averaging numeric dimension scores.",
    "",
    "## Bounded parallel validation",
    "",
    "`ParallelSectionValidator` separates initial validation concurrency from enhancement concurrency so each path keeps an explicit execution bound. Claim-attributed sections stay protected from prose rewrites, and an enhanced section draft is accepted only when blocking failures do not rise and total passed checks strictly increase.",
    "",
    "## Calibration and regression checks",
    "",
    "An offline golden-trace corpus exercises concrete failure classes without live network calls. Alongside those regression checks, `build_judge_calibration` compares automated review-gate verdicts against recorded analyst dispositions (`accepted` versus `flagged_for_review`) in a 2x2 matrix to track agreement and false-pass rates.",
    "",
    "## Inspectable output",
    "",
    "Rendered profiles expose the gate verdict, passed check counts, blocking and advisory criterion findings, four binary cross-section consistency checks, and unverified recommendation notices alongside the threat profile.",
    "",
    "## Public implementation evidence",
    "",
    `Evidence pinned at commit ${SENTRYSEARCH_EVIDENCE_SHORT_REVISION} (${SENTRYSEARCH_EVIDENCE_COMMIT_URL}):`,
    "",
    ...evidenceLines,
    "",
    "## What this proves and what it does not",
    "",
    "This page documents public code structure. It does not claim production accuracy, live reviewer agreement rates, latency improvement, cost reduction, or search performance.",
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
