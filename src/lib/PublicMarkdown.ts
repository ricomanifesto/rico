import type { PortfolioProject } from "@/content/portfolio";

const SITE_URL = "https://ricomanifesto.com";
const GITHUB_PROFILE_URL = "https://github.com/ricomanifesto";
const LINKEDIN_PROFILE_URL = "https://www.linkedin.com/in/ricomanifesto";
export const X_PROFILE_URL = "https://x.com/ricomanifesto";
export const X_HANDLE = "@ricomanifesto";
export const PUBLIC_PROFILE_URLS: readonly string[] = [
  GITHUB_PROFILE_URL,
  LINKEDIN_PROFILE_URL,
  X_PROFILE_URL,
  "https://peerlist.io/ricomanifesto",
  "https://www.crunchbase.com/person/michael-rico-6eb2",
  "https://gravatar.com/ricomanifesto",
  "https://dev.to/ricomanifesto",
  "https://bsky.app/profile/ricomanifesto.bsky.social",
  "https://infosec.exchange/@ricomanifesto",
];

export const SITE_TITLE = "Michael Rico | Threat Intelligence & Detection Engineering";

export const SITE_DESCRIPTION =
  "I’m Michael Rico. I build open-source security tools in Chicago. See how I evaluate AI-generated threat reports before I use them to write detections.";

const NEWSLETTER_TITLE = "Security & GRC Notes";
const NEWSLETTER_URL = "https://newsletter.ricomanifesto.com/";
const NEWSLETTER_PRIVACY_URL = "https://newsletter.ricomanifesto.com/privacy/";
const NEWSLETTER_DESCRIPTION =
  "Concise evening briefings and out-of-band flash alerts on active CVE exploitation, governance and regulatory shifts, practitioner pulse, and monitored security feeds, with links back to primary sources.";

export const SENTRYSEARCH_EVALUATION_PATH = "/projects/sentrysearch/llm-evaluation/";
const SENTRYSEARCH_EVALUATION_MARKDOWN_PATH = "/projects/sentrysearch/llm-evaluation.md";
export const SENTRYSEARCH_EVALUATION_TITLE = "Why I’d Keep the Version That Failed More Checks";
export const SENTRYSEARCH_EVALUATION_DESCRIPTION =
  "Why SentrySearch rejects a threat report rewrite that passes more checks when it introduces a blocking failure, and how its binary evaluation checks work.";
export const SENTRYSEARCH_EVALUATION_OG_IMAGE_PATH = "/images/projects/sentrysearch-llm-evaluation-og.png";
export const SENTRYSEARCH_EVALUATION_OG_IMAGE_ALT =
  "Editorial card for Why I’d Keep the Version That Failed More Checks contrasting a 3 of 6 original section kept with zero blocking failures against a 4 of 6 rewrite rejected for adding a blocking failure.";
const SENTRYSEARCH_EVALUATION_DIAGRAM_SRC = "/images/projects/sentrysearch-blocking-gate.svg";
export const SENTRYSEARCH_EVALUATION_DIAGRAM_ALT =
  "Blocking versus advisory check comparison for forensic artifacts: original 3 of 6 section kept with zero blocking failures versus rewritten 4 of 6 candidate rejected for introducing a blocking failure";
const SENTRYSEARCH_EVALUATION_CALIBRATION_DIAGRAM_SRC = "/images/projects/sentrysearch-judge-calibration.svg";
export const SENTRYSEARCH_EVALUATION_CALIBRATION_DIAGRAM_ALT =
  "Evaluator and analyst calibration comparison: separate automated gate and analyst review streams exclude unreviewed reports and isolate false-pass reports cleared by the gate and flagged by an analyst";
export const SENTRYSEARCH_EVIDENCE_REVISION = "c7631a6df777bc05948ffa2454ea9ab6625e2040";
export const SENTRYSEARCH_EVIDENCE_SHORT_REVISION = SENTRYSEARCH_EVIDENCE_REVISION.slice(0, 8);
export const SENTRYSEARCH_EVIDENCE_COMMIT_URL = `https://github.com/ricomanifesto/SentrySearch/commit/${SENTRYSEARCH_EVIDENCE_REVISION}`;

interface SentrySearchNarrativeSection {
  readonly heading: string;
  readonly paragraphs: readonly string[];
}

type SentrySearchInlineSegment = string | { readonly code: string };

interface SentrySearchTechnicalSection {
  readonly heading: string;
  readonly segments: readonly SentrySearchInlineSegment[];
}

export const SENTRYSEARCH_EVALUATION_LEAD =
  "There’s a test in SentrySearch where the section on forensic artifacts passes three out of six checks.";

export const SENTRYSEARCH_EVALUATION_OPENING_PARAGRAPHS: readonly string[] = [
  "The rewritten version passes four.",
  "If SentrySearch keeps the rewrite, the test fails.",
  "Say I’m researching a malware family and the report gives me a registry key to look for. I follow the link back to the original researcher’s write-up and, sure enough, there’s the registry key.",
  "The report doesn’t do a particularly good job of explaining what finding it would tell me, so I’d like to improve that section.",
  "Now say the rewritten version does a considerably better job of explaining the significance of the registry key, but somewhere along the way, the path changes.",
  "I go back to the original research and can’t find that path anywhere.",
  "If I search a thousand endpoints for it and get zero results, what have I actually ruled out?",
];

export const SENTRYSEARCH_EVALUATION_NARRATIVE_SECTIONS: readonly SentrySearchNarrativeSection[] = [
  {
    heading: "Which checks did it fail?",
    paragraphs: [
      "One of the problems with assigning a quality score to a piece of threat research is figuring out what that score means to the person who has to use it.",
      "I’d certainly like to know what finding a particular forensic artifact tells me about a compromised machine.",
      "I’d be considerably more concerned if I couldn’t establish where the artifact came from in the first place.",
      "So I separated those two questions when evaluating reports in SentrySearch.",
      "Whether the report explains the investigative significance of an artifact is an advisory check. Whether the artifact itself is supported by the available evidence is a blocking check.",
      "In the test I mentioned earlier, the rewrite reduced the number of advisory failures from three to one, but introduced a blocking failure.",
      "That’s why SentrySearch keeps the original.",
    ],
  },
  {
    heading: "What I’ll let the model decide",
    paragraphs: [
      "There are a number of things I can check without involving another language model.",
      "I can check whether required fields are populated, whether a section contains placeholder text, and whether the evidence has already been flagged as unsuitable for operational use.",
      "Other questions require considerably more context.",
      "Does the technical description agree with the research? Is the attribution supported by the available evidence? Is the detection guidance specific enough to be useful?",
      "I have the model evaluate those questions individually. Each one either passes or fails, and the application determines what happens next.",
      "For sections eligible for a rewrite, the revised version has to pass more checks without introducing any new blocking failure.",
    ],
  },
  {
    heading: "How do I know the evaluator is any good?",
    paragraphs: [
      "This is probably the part I’d be most interested in if I were reviewing someone else’s implementation.",
      "If I’m using a language model to evaluate research generated by a language model, I’d like to know how often an analyst disagrees with it.",
      "SentrySearch records those decisions separately so I can compare the automated evaluation with the analyst’s review.",
      "The reports I’d want to look at first are the ones the automated evaluator cleared for review and an analyst subsequently flagged.",
      "I’d want to know what we missed.",
    ],
  },
];

export const SENTRYSEARCH_EVALUATION_TECHNICAL_HEADING = "How this is implemented in SentrySearch";

export const SENTRYSEARCH_EVALUATION_TECHNICAL_SECTIONS: readonly SentrySearchTechnicalSection[] = [
  {
    heading: "The evaluation contract",
    segments: [
      "SentrySearch first checks for missing fields (",
      { code: "required_fields_populated" },
      ") and placeholder text (",
      { code: "no_placeholder_filler" },
      "). For ",
      { code: "webSearchSources" },
      ", it also runs ",
      { code: "evidence_admissibility_gate" },
      " when the profile includes an evidence admissibility status. The model’s response gives each criterion a ",
      { code: "PASS" },
      " or ",
      { code: "FAIL" },
      " based on a boolean value. Each criterion is either ",
      { code: "blocking" },
      " or ",
      { code: "advisory" },
      ". The application uses the results to determine the verdict and choose an action (",
      { code: "PASS" },
      ", ",
      { code: "ENHANCE" },
      ", ",
      { code: "RETRY" },
      " or ",
      { code: "UNAVAILABLE" },
      ").",
    ],
  },
  {
    heading: "Bounded parallel validation",
    segments: [
      "By default, ",
      { code: "ParallelSectionValidator" },
      " can evaluate up to three sections at a time and work on up to two rewrites at a time. It skips rewrites for sections protected by claim attribution. To replace the original, a rewrite must pass more checks without introducing any new blocking failure.",
    ],
  },
  {
    heading: "Calibration and regression checks",
    segments: [
      "The offline golden-trace tests use fixed examples to check how SentrySearch handles specific failures without making network calls. For reports with an analyst decision, ",
      { code: "build_judge_calibration" },
      " compares the automated status (",
      { code: "reviewable" },
      " or ",
      { code: "needs_attention" },
      ") with the analyst’s decision. It groups ",
      { code: "needs_revision" },
      " and ",
      { code: "rejected" },
      " together and compares them with ",
      { code: "accepted" },
      " in a 2×2 matrix. It excludes unreviewed reports when calculating agreement and false-pass rates.",
    ],
  },
  {
    heading: "Inspectable output",
    segments: [
      "The report shows how many checks passed, which findings were blocking or advisory, and the overall verdict. It also flags unverified recommendations and shows four consistency checks across sections covering the timeline, technical claims, terminology and use of evidence.",
    ],
  },
];

export const SENTRYSEARCH_EVALUATION_EVIDENCE_NOTE =
  "The test supplies the check counts for both versions. I used the registry key as an example of why those checks carry different weight.";

export const SENTRYSEARCH_EVALUATION_LIMITATIONS =
  "This page documents public code structure. It does not claim production accuracy, live reviewer agreement rates, latency improvement, cost reduction, or search performance.";

export const SENTRYSEARCH_EVALUATION_EVIDENCE = [
  {
    href: `https://github.com/ricomanifesto/SentrySearch/blob/${SENTRYSEARCH_EVIDENCE_REVISION}/tests/test_llm_evaluation.py#L775-L804`,
    label: "The test that rejects the rewrite",
  },
  {
    href: `https://github.com/ricomanifesto/SentrySearch/blob/${SENTRYSEARCH_EVIDENCE_REVISION}/tests/test_llm_evaluation.py#L588-L635`,
    label: "Test rejecting a rewrite that swaps one failed blocking criterion for another",
  },
  {
    href: `https://github.com/ricomanifesto/SentrySearch/blob/${SENTRYSEARCH_EVIDENCE_REVISION}/src/core/validation_criteria.py#L321-L362`,
    label: "Blocking and advisory checks for forensic artifacts",
  },
  {
    href: `https://github.com/ricomanifesto/SentrySearch/blob/${SENTRYSEARCH_EVIDENCE_REVISION}/src/core/validation_criteria.py#L620-L702`,
    label: "How SentrySearch compares the two versions",
  },
  {
    href: `https://github.com/ricomanifesto/SentrySearch/blob/${SENTRYSEARCH_EVIDENCE_REVISION}/src/core/validation_criteria.py#L13-L101`,
    label: "Binary criterion schema and severity contract",
  },
  {
    href: `https://github.com/ricomanifesto/SentrySearch/blob/${SENTRYSEARCH_EVIDENCE_REVISION}/src/core/section_validator.py#L561-L759`,
    label: "Deterministic step checks and binary section evaluation",
  },
  {
    href: `https://github.com/ricomanifesto/SentrySearch/blob/${SENTRYSEARCH_EVIDENCE_REVISION}/src/core/parallel_section_validator.py#L38-L308`,
    label: "Bounded parallel validation and monotonic enhancement",
  },
  {
    href: `https://github.com/ricomanifesto/SentrySearch/blob/${SENTRYSEARCH_EVIDENCE_REVISION}/src/core/eval_calibration.py#L138-L243`,
    label: "Analyst calibration matrix and golden-trace regression models",
  },
  {
    href: `https://github.com/ricomanifesto/SentrySearch/blob/${SENTRYSEARCH_EVIDENCE_REVISION}/src/core/markdown_generator.py#L73-L236`,
    label: "Rendered binary gate verdict and criterion findings",
  },
] as const;

interface MachineEndpointLink {
  readonly label: string;
  readonly url: string;
  readonly summary: string;
}

export const MACHINE_READABLE_ENDPOINTS: readonly MachineEndpointLink[] = [
  {
    label: "SentryDigest LLM Context Index",
    url: "https://sentrydigest.ricomanifesto.com/llms.txt",
    summary:
      "LLM context index listing SentryDigest Markdown, structured bundle, active exploitation signals, 30-day connections, feed, and upstream context endpoints.",
  },
  {
    label: "SentryDigest Latest Issue Markdown Twin",
    url: "https://sentrydigest.ricomanifesto.com/index.md",
    summary: "Latest published three-hour security briefing rendered in Markdown format.",
  },
  {
    label: "SentryDigest Structured Digest Bundle v1",
    url: "https://sentrydigest.ricomanifesto.com/digest-bundle.json",
    summary:
      "Structured JSON bundle combining the latest SentryDigest briefing metadata, sections, and verified items.",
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
    summary:
      "Structured JSON dataset of bounded 30-day backward coverage threads linking current items to prior issues by exact CVE or URL match, citation backlink, or distinctive entity.",
  },
  {
    label: "SentryDigest Reporting Connections Contract v1 (JSON)",
    url: "https://sentrydigest.ricomanifesto.com/contracts/reporting-connections-v1.json",
    summary:
      "Versioned JSON contract defining the 30-day reporting connections schema, match classes, and epistemic boundaries across portfolio reporting apps.",
  },
  {
    label: "SentryDigest Active Exploitation Signals (JSON)",
    url: "https://sentrydigest.ricomanifesto.com/cve-signals.json",
    summary:
      "Structured JSON snapshot of multi-signal CVE exploitation tiers combining frontline MDR reporting velocity, CISA KEV, ENISA EUVD, and FIRST EPSS telemetry.",
  },
  {
    label: "SentryDigest Exploitation Signals Contract v1 (JSON)",
    url: "https://sentrydigest.ricomanifesto.com/contracts/exploitation-signals-v1.json",
    summary:
      "Versioned JSON contract defining active exploitation signal tiers, public telemetry provenance, and non-fabricated orientation boundaries across portfolio apps.",
  },
  {
    label: "SentryInsight LLM Context Index",
    url: "https://sentryinsight.ricomanifesto.com/llms.txt",
    summary:
      "LLM context index listing SentryInsight Markdown reports, active CVE findings, 30-day exploitation trends, and report archive endpoints.",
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
    label: "SentryInsight 30-Day Exploitation Trends (JSON)",
    url: "https://sentryinsight.ricomanifesto.com/reports/trends.json",
    summary:
      "Structured 30-day CVE recurrence, newly observed CVEs, and prior-window comparison across retained dated SentryInsight reports.",
  },
  {
    label: "GRCInsight LLM Context Index",
    url: "https://grcinsight.ricomanifesto.com/llms.txt",
    summary:
      "LLM context index listing GRCInsight Markdown reports, current findings, 30-day control-area trends, evidence manifests, and publication logs.",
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
    label: "GRCInsight Control-Area Trends (JSON)",
    url: "https://grcinsight.ricomanifesto.com/control-trends.json",
    summary:
      "Structured 30-day control-area source velocity, prior-window comparison, and UTC coverage gaps across comparable GRCInsight reports.",
  },
  {
    label: "GRCInsight Evidence Manifest (JSON)",
    url: "https://grcinsight.ricomanifesto.com/evidence-manifest.json",
    summary: "Source manifest for the published GRCInsight issue.",
  },
  {
    label: "GRCInsight Publication Journal (JSON)",
    url: "https://grcinsight.ricomanifesto.com/publication-history.json",
    summary:
      "Machine-readable run log recording whether scheduled GRCInsight builds were published, kept as-is, or rejected.",
  },
  {
    label: "SentrySearch LLM Context Index",
    url: "https://sentrysearch.ricomanifesto.com/llms.txt",
    summary: "LLM context index listing SentrySearch public sample routes and Markdown endpoints.",
  },
  {
    label: "SentrySearch Public Sample Profile (Markdown)",
    url: "https://sentrysearch.ricomanifesto.com/sample.md",
    summary:
      "Public sample threat research profile rendered in Markdown format with linked sources, detection ideas, and binary section checks.",
  },
  {
    label: "SentrySearch Public Sample Profile",
    url: "https://sentrysearch.ricomanifesto.com/sample",
    summary:
      "Public sample threat research profile demonstrating linked sources, detection ideas, and binary section checks.",
  },
  {
    label: "SentrySearch Interactive Review Sandbox",
    url: "https://sentrysearch.ricomanifesto.com/sandbox",
    summary:
      "Zero-account interactive review sandbox for inspecting SentrySearch binary section checks, blocking gates, and review state.",
  },
  {
    label: "Security & GRC Notes LLM Context Index",
    url: "https://newsletter.ricomanifesto.com/llms.txt",
    summary:
      "Machine-readable LLM context index for Security & GRC Notes covering public subscription pages, privacy posture, and upstream portfolio surfaces.",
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

const TRIAGE_ORIENTATION_LINES: readonly string[] = [
  "### Just-in-Time Triage and Trend Endpoints",
  "",
  "For just-in-time orientation across the public security feeds, start with structured JSON triage and trend endpoints before fetching full Markdown twins:",
  "",
  "- [cve-signals.json](https://sentrydigest.ricomanifesto.com/cve-signals.json): Active multi-publisher exploitation tiers combining frontline MDR velocity, CISA KEV, ENISA EUVD, and FIRST EPSS.",
  "- [connections-30d.json](https://sentrydigest.ricomanifesto.com/connections-30d.json): Bounded 30-day prior coverage threads linking current items to earlier SentryDigest issues.",
  "- [reports/trends.json](https://sentryinsight.ricomanifesto.com/reports/trends.json): 30-day CVE recurrence, newly observed CVEs, and prior-window comparisons across retained dated SentryInsight reports.",
  "- [current-findings.json](https://grcinsight.ricomanifesto.com/current-findings.json): Structured regulatory and control findings across ISO/IEC 27001:2022 and NIST CSF 2.0.",
  "- [control-trends.json](https://grcinsight.ricomanifesto.com/control-trends.json): 30-day control-area source velocity, prior-window comparisons, and UTC coverage gaps across comparable GRCInsight reports.",
  "- Full evidence-linked Markdown twins: [SentryDigest index.md](https://sentrydigest.ricomanifesto.com/index.md), [SentryInsight index.md](https://sentryinsight.ricomanifesto.com/index.md), [GRCInsight index.md](https://grcinsight.ricomanifesto.com/index.md), and [SentrySearch sample.md](https://sentrysearch.ricomanifesto.com/sample.md).",
  "- Interactive review sandbox: [SentrySearch sandbox](https://sentrysearch.ricomanifesto.com/sandbox) for inspecting binary section checks and blocking gates without an account.",
  "- Newsletter context index: [Security & GRC Notes llms.txt](https://newsletter.ricomanifesto.com/llms.txt) for public subscription pages, privacy posture, and upstream portfolio surfaces.",
];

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

function formatMarkdownUrl(url: string): string {
  return url.replace(/ /g, "%20").replace(/\(/g, "%28").replace(/\)/g, "%29");
}

function formatIsoDate(date: Date): string {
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
      ...(project.page.sampleReport ? [`Sample: ${toAbsoluteSiteUrl(project.page.sampleReport.href)}`] : []),
      ...(project.page.interactiveSandbox
        ? [`Sandbox: ${toAbsoluteSiteUrl(project.page.interactiveSandbox.href)}`]
        : []),
      ...(project.page.pinnedTest ? [`Test: ${toAbsoluteSiteUrl(project.page.pinnedTest.href)}`] : []),
      `Evidence: ${toAbsoluteSiteUrl(project.page.evidence.href)}`,
    ].join(" | ");

    return `- [${project.page.name}: ${project.title}](${canonicalUrl}) ([Markdown](${markdownUrl})): ${project.description} ${linkDetails}`;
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
    `Author: Michael Rico (${SITE_URL}/) | GitHub: ${GITHUB_PROFILE_URL} | LinkedIn: ${LINKEDIN_PROFILE_URL} | X: ${X_PROFILE_URL}`,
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
    ...TRIAGE_ORIENTATION_LINES,
    "",
    "## Writing",
    "",
    ...writingLines,
    "",
  ].join("\n");
}

function renderProjectOpeningMarkdown(project: PortfolioProject): string {
  if (!project.page.openingSegments) {
    return project.description;
  }

  return project.page.openingSegments
    .map((segment) =>
      typeof segment === "string"
        ? segment
        : `[${segment.label}](${formatMarkdownUrl(toAbsoluteSiteUrl(segment.href))})`,
    )
    .join("");
}

export function renderProjectMarkdown(project: PortfolioProject): string {
  const canonicalUrl = toAbsoluteSiteUrl(`/projects/${project.page.slug}/`);
  const evidenceUrl = toAbsoluteSiteUrl(project.page.evidence.href);
  const metadataLines = [
    `- Author: [Michael Rico](${SITE_URL}/)`,
    `- Canonical URL: ${canonicalUrl}`,
    `- Repository: ${project.links.repository.href}`,
    ...(project.links.demo ? [`- Live demo: ${project.links.demo.href}`] : []),
  ];

  const evidenceLines = [
    ...(project.page.sampleReport
      ? [
          `- [${project.page.sampleReport.label}](${formatMarkdownUrl(toAbsoluteSiteUrl(project.page.sampleReport.href))})`,
        ]
      : []),
    ...(project.page.interactiveSandbox
      ? [
          `- [${project.page.interactiveSandbox.label}](${formatMarkdownUrl(toAbsoluteSiteUrl(project.page.interactiveSandbox.href))})`,
        ]
      : []),
    `- [${project.page.evidence.label}](${formatMarkdownUrl(evidenceUrl)})`,
    ...(project.page.slug === "sentrysearch"
      ? [
          `- [SentrySearch LLM evaluation case study (Markdown)](${formatMarkdownUrl(toAbsoluteSiteUrl(SENTRYSEARCH_EVALUATION_MARKDOWN_PATH))})`,
        ]
      : []),
    ...(project.page.pinnedTest
      ? [`- [${project.page.pinnedTest.label}](${formatMarkdownUrl(toAbsoluteSiteUrl(project.page.pinnedTest.href))})`]
      : []),
  ];

  return [
    `# ${project.page.name}: ${project.title}`,
    "",
    ...metadataLines,
    "",
    "## Overview",
    "",
    renderProjectOpeningMarkdown(project),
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

function renderInlineMarkdown(segments: readonly SentrySearchInlineSegment[]): string {
  return segments.map((segment) => (typeof segment === "string" ? segment : `\`${segment.code}\``)).join("");
}

export function renderSentrySearchEvaluationMarkdown(): string {
  const canonicalUrl = toAbsoluteSiteUrl(SENTRYSEARCH_EVALUATION_PATH);
  const projectCanonicalUrl = toAbsoluteSiteUrl("/projects/sentrysearch/");
  const projectMarkdownUrl = toAbsoluteSiteUrl("/projects/sentrysearch.md");
  const openingLines = [SENTRYSEARCH_EVALUATION_LEAD, ...SENTRYSEARCH_EVALUATION_OPENING_PARAGRAPHS].flatMap(
    (paragraph) => [paragraph, ""],
  );
  const evaluationDiagrams = new Map<number, { readonly alt: string; readonly src: string }>([
    [0, { alt: SENTRYSEARCH_EVALUATION_DIAGRAM_ALT, src: SENTRYSEARCH_EVALUATION_DIAGRAM_SRC }],
    [
      2,
      {
        alt: SENTRYSEARCH_EVALUATION_CALIBRATION_DIAGRAM_ALT,
        src: SENTRYSEARCH_EVALUATION_CALIBRATION_DIAGRAM_SRC,
      },
    ],
  ]);
  const narrativeLines = SENTRYSEARCH_EVALUATION_NARRATIVE_SECTIONS.flatMap((section, index) => {
    const diagram = evaluationDiagrams.get(index);
    return [
      `## ${section.heading}`,
      "",
      ...section.paragraphs.flatMap((paragraph) => [paragraph, ""]),
      ...(diagram ? [`![${diagram.alt}](${diagram.src})`, ""] : []),
    ];
  });
  const technicalLines = SENTRYSEARCH_EVALUATION_TECHNICAL_SECTIONS.flatMap((section) => [
    `### ${section.heading}`,
    "",
    renderInlineMarkdown(section.segments),
    "",
  ]);
  const evidenceLines = SENTRYSEARCH_EVALUATION_EVIDENCE.map(
    (item) => `- [${item.label}](${formatMarkdownUrl(item.href)})`,
  );

  return [
    `# ${SENTRYSEARCH_EVALUATION_TITLE}`,
    "",
    `- Author: [Michael Rico](${SITE_URL}/)`,
    `- Canonical URL: ${canonicalUrl}`,
    `- Project: [SentrySearch](${formatMarkdownUrl(projectCanonicalUrl)}) ([Markdown](${formatMarkdownUrl(projectMarkdownUrl)}))`,
    "- Repository: https://github.com/ricomanifesto/SentrySearch",
    "- Sample report: https://sentrysearch.ricomanifesto.com/sample",
    "- Interactive sandbox: https://sentrysearch.ricomanifesto.com/sandbox",
    `- Evidence revision: ${SENTRYSEARCH_EVIDENCE_REVISION} (${SENTRYSEARCH_EVIDENCE_SHORT_REVISION})`,
    `- Evidence commit: ${SENTRYSEARCH_EVIDENCE_COMMIT_URL}`,
    "",
    ...openingLines,
    ...narrativeLines,
    `## ${SENTRYSEARCH_EVALUATION_TECHNICAL_HEADING}`,
    "",
    ...technicalLines,
    "## Public implementation evidence",
    "",
    `Evidence pinned at commit ${SENTRYSEARCH_EVIDENCE_SHORT_REVISION} (${SENTRYSEARCH_EVIDENCE_COMMIT_URL}):`,
    "",
    SENTRYSEARCH_EVALUATION_EVIDENCE_NOTE,
    "",
    ...evidenceLines,
    "",
    "## What this proves and what it does not",
    "",
    SENTRYSEARCH_EVALUATION_LIMITATIONS,
    "",
  ].join("\n");
}

export function renderWritingMarkdown(post: WritingMarkdownInput): string {
  const publishedDate = formatIsoDate(post.publishedAt);
  const updatedDate = post.updatedAt ? formatIsoDate(post.updatedAt) : null;
  const canonicalUrl = toAbsoluteSiteUrl(`/writing/${post.id}/`);
  const cleanBody = (post.body ?? "")
    .replace(/^\uFEFF?---\r?\n[A-Za-z0-9_-]+:\s[\s\S]*?\r?\n---(?:\r?\n|$)/, "")
    .replace(/^(!\[[^\]\n]*\]\()\.\.\/\.\.\/\.\.\/public(\/images\/writing\/[a-z0-9-]+\.svg\))$/gm, "$1$2")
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

  return [...headerLines, ...(cleanBody ? ["", cleanBody] : []), ""].join("\n");
}
