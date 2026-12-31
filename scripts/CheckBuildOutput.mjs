import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";

import { auditArtifacts } from "./AuditArtifacts.mjs";
import { checkSiteFonts } from "./SiteFonts.mjs";

const root = process.cwd();
const dist = process.env.BUILD_OUTPUT_DIR || join(root, "dist");
const indexPath = join(dist, "index.html");
const sourceContentPath = join(root, "src", "content", "portfolio.ts");
const primitivesContract = JSON.parse(
  readFileSync(join(root, "contracts", "portfolio-primitives-v1.json"), "utf8"),
);
const expectedSurfaceContracts = primitivesContract.epistemic_surface_contracts?.rico ?? [];
const observedSurfaceContracts = new Set();

const siteUrl = "https://ricomanifesto.com";
const newsletterWritingPost = {
  slug: "how-one-security-report-can-look-like-five",
  path: join("writing", "how-one-security-report-can-look-like-five", "index.html"),
  markdownPath: join("writing", "how-one-security-report-can-look-like-five.md"),
  url: `${siteUrl}/writing/how-one-security-report-can-look-like-five/`,
  markdownUrl: `${siteUrl}/writing/how-one-security-report-can-look-like-five.md`,
  title: "How One Security Report Can Look Like Five",
  description: "I can read five different articles about a vulnerability and still have to go back to the original report to figure out what’s actually been confirmed. That’s one of the reasons I built Security & GRC Notes.",
  publishedAt: "2026-11-23",
  updatedAt: "2026-12-14",
  imagePath: "/images/writing/how-one-security-report-can-look-like-five.png",
  imageAlt: "Calm editorial header card for How One Security Report Can Look Like Five on Rico Manifesto.",
  heroImage: {
    stem: "evening-notes",
    width: 2048,
    height: 1280,
    alt: "Tabletop stone model carved into a jointed drafting slab where one dowel-pinned origin block branches across five scribed echo channels that reconverge beneath a four-pillar sluice gate along a slate conduit into a diamond tray holding jade, terracotta, ochre, and slate-cobalt note tablets.",
  },
  newsletterUrl: "https://newsletter.ricomanifesto.com/",
  newsletterPrivacyUrl: "https://newsletter.ricomanifesto.com/privacy/",
};
const architectureWritingPost = {
  slug: "what-overwriting-state-hid-in-my-security-tools",
  path: join("writing", "what-overwriting-state-hid-in-my-security-tools", "index.html"),
  markdownPath: join("writing", "what-overwriting-state-hid-in-my-security-tools.md"),
  url: `${siteUrl}/writing/what-overwriting-state-hid-in-my-security-tools/`,
  markdownUrl: `${siteUrl}/writing/what-overwriting-state-hid-in-my-security-tools.md`,
  title: "What Overwriting State Hid in My Security Tools",
  description: "Static sites look stateless, and event sourcing usually looks like extra infrastructure. Tracing what breaks when a job dies mid-request or a report gets re-evaluated pointed me to a quieter middle ground.",
  publishedAt: "2026-12-06",
  imagePath: "/images/writing/what-overwriting-state-hid-in-my-security-tools.png",
  imageAlt: "Editorial header card for What Overwriting State Hid in My Security Tools on Rico Manifesto.",
  diagrams: [
    {
      stem: "causal-state-binding",
      alt: "In-place overwrite versus same-commit event log and read view",
      width: 920,
      height: 536,
    },
    {
      stem: "pipeline-pruning",
      alt: "Causal pruning across static security pipelines",
      width: 920,
      height: 556,
    },
  ],
  commitPinnedLinks: [
    "https://github.com/ricomanifesto/SentryDigest/blob/a34f90617aa85b8cb62d38b322f583025dfd29ff/publication/src/store.ts#L8-L81",
    "https://github.com/ricomanifesto/SentryInsight/blob/a2b2bd357f10edeb1cc48f0c555dbe5a7654cdc8/scripts/check_schedule_preflight.mjs#L307-L430",
    "https://github.com/ricomanifesto/SentrySearch/blob/6f2140b3b7a5a88637f79839e501a50b32af2647/src/storage/models.py#L261-L309",
  ],
};
const removedWritingPosts = [
  {
    slug: "the-deploy-wasnt-the-proof",
    title: "The Deploy Wasn’t the Proof",
  },
  {
    slug: "i-thought-i-was-reading-a-repo",
    title: "I Thought I Was Reading a Repo",
  },
].map(({ slug, title }) => ({
  path: join("writing", slug, "index.html"),
  url: `${siteUrl}/writing/${slug}/`,
  route: `/writing/${slug}/`,
  title,
  imagePath: `/images/writing/${slug}.png`,
  brandPath: `/brand/writing/${slug}.svg`,
}));
const removedWritingMarkers = removedWritingPosts.flatMap((post) => [
  post.url,
  post.route,
  post.title,
  post.imagePath,
  post.brandPath,
]);
const projectPages = [
  {
    slug: "sentrysearch",
    name: "SentrySearch",
    title: "Threat Research Workspace",
    pageTitle: "SentrySearch | Threat research tools by Michael Rico",
    caseStudyLabel: "Project overview",
    cardSnippet: "A model can do a much better job of explaining why a registry key matters and change the key in the process.",
    claim: "I built SentrySearch to help me decide whether I had enough evidence to write a detection. The sample report passed all 28 automated checks. If you asked me whether an analyst had signed off on it, I’d have to tell you there’s no review on record.",
    htmlOpening: 'I built SentrySearch to help me decide whether I had enough evidence to write a detection. The <a href="https://sentrysearch.ricomanifesto.com/sample" target="_blank" rel="noopener noreferrer" class="project-inline-link">sample report</a> passed all 28 automated checks. If you asked me whether an analyst had signed off on it, I’d have to tell you there’s no review on record.',
    markdownOpening: "I built SentrySearch to help me decide whether I had enough evidence to write a detection. The [sample report](https://sentrysearch.ricomanifesto.com/sample) passed all 28 automated checks. If you asked me whether an analyst had signed off on it, I’d have to tell you there’s no review on record.",
    trust: "Each report keeps its source links attached, shows which automated checks passed or failed, and leaves human review status explicit rather than implying analyst sign-off.",
    repository: "https://github.com/ricomanifesto/SentrySearch",
    evidence: "/projects/sentrysearch/llm-evaluation/",
    sampleReport: "https://sentrysearch.ricomanifesto.com/sample",
    interactiveSandbox: "https://sentrysearch.ricomanifesto.com/sandbox",
    pinnedTest: "https://github.com/ricomanifesto/SentrySearch/blob/c7631a6df777bc05948ffa2454ea9ab6625e2040/tests/test_llm_evaluation.py#L775-L804",
  },
  {
    slug: "sentrydigest",
    name: "SentryDigest",
    title: "Scheduled Security Briefings",
    pageTitle: "SentryDigest | Scheduled security briefings by Michael Rico",
    caseStudyLabel: "How it works",
    cardSnippet: "pulls together security news every three hours and flags feeds that have gone quiet.",
    claim: "SentryDigest pulls from monitored security feeds and publishes a scheduled three-hour briefing with UTC timestamps, feed health checks, and an archive of past issues.",
    trust: "Feed health and source links stay visible on every issue, so readers can check what was polled and inspect retained issues in the archive.",
    repository: "https://github.com/ricomanifesto/SentryDigest",
    evidence: "https://sentrydigest.ricomanifesto.com/archive/",
  },
  {
    slug: "sentryinsight",
    name: "SentryInsight",
    title: "Active Exploitation Reports",
    pageTitle: "SentryInsight | Active CVE exploitation reports by Michael Rico",
    caseStudyLabel: "How it works",
    cardSnippet: "puts the affected products and CVEs alongside the reporting so I can check what’s been confirmed.",
    claim: "SentryInsight tracks active CVE exploitation in dated reports covering affected products, reported attack details, and linked sources. If a new run fails validation, publishing stops and the last published report stays live.",
    trust: "When the sources haven’t changed, SentryInsight checks a content fingerprint and skips the model call. If a new report fails validation, publishing stops and the last published report stays up alongside the dated report archive.",
    repository: "https://github.com/ricomanifesto/SentryInsight",
    evidence: "https://sentryinsight.ricomanifesto.com/reports/",
  },
  {
    slug: "grcinsight",
    name: "GRCInsight",
    title: "Regulatory and Compliance Reports",
    pageTitle: "GRCInsight | Regulatory and compliance control mapping by Michael Rico",
    caseStudyLabel: "How it works",
    cardSnippet: "points me to the controls I’d review, who I’d want to talk to, and the source I’d bring to that conversation.",
    claim: "GRCInsight maps regulatory and security updates to common control frameworks, attaches the source list, and logs whether recent scheduled runs were published, kept as-is, or rejected.",
    trust: "If the sources haven’t changed or the required evidence is missing, GRCInsight checks the source digest and skips the model call. The publication history shows which recent runs produced a new report, kept the previous one, or stopped short of publishing.",
    repository: "https://github.com/ricomanifesto/GRCInsight",
    evidence: "https://grcinsight.ricomanifesto.com/publication-history/",
  },
];
const sentrySearchEvidenceRevision = "c7631a6df777bc05948ffa2454ea9ab6625e2040";
const sentrySearchEvidenceShortRevision = sentrySearchEvidenceRevision.slice(0, 8);
const retiredProjectMarkers = [
  "Pinecone",
  "AWS Lambda",
  "DynamoDB",
  "hybrid retrieval",
  "hybrid search",
  "persistent reports, hybrid search",
  "daily analyst-ready briefing",
  "turns security RSS feeds into exploitation-focused threat reports",
  "turns regulatory and security feeds into audit-ready GRC intelligence",
];
const sentrySearchCaseStudy = {
  path: join("projects", "sentrysearch", "llm-evaluation", "index.html"),
  url: `${siteUrl}/projects/sentrysearch/llm-evaluation/`,
  title: "Why I’d Keep the Version That Failed More Checks",
  description: "Why SentrySearch rejects a threat report rewrite that passes more checks when it introduces a blocking failure, and how its binary evaluation checks work.",
  evidenceUrls: [
    `https://github.com/ricomanifesto/SentrySearch/blob/${sentrySearchEvidenceRevision}/tests/test_llm_evaluation.py#L775-L804`,
    `https://github.com/ricomanifesto/SentrySearch/blob/${sentrySearchEvidenceRevision}/tests/test_llm_evaluation.py#L588-L635`,
    `https://github.com/ricomanifesto/SentrySearch/blob/${sentrySearchEvidenceRevision}/src/core/validation_criteria.py#L321-L362`,
    `https://github.com/ricomanifesto/SentrySearch/blob/${sentrySearchEvidenceRevision}/src/core/validation_criteria.py#L620-L702`,
    `https://github.com/ricomanifesto/SentrySearch/blob/${sentrySearchEvidenceRevision}/src/core/validation_criteria.py#L13-L101`,
    `https://github.com/ricomanifesto/SentrySearch/blob/${sentrySearchEvidenceRevision}/src/core/section_validator.py#L561-L759`,
    `https://github.com/ricomanifesto/SentrySearch/blob/${sentrySearchEvidenceRevision}/src/core/parallel_section_validator.py#L38-L308`,
    `https://github.com/ricomanifesto/SentrySearch/blob/${sentrySearchEvidenceRevision}/src/core/eval_calibration.py#L138-L243`,
    `https://github.com/ricomanifesto/SentrySearch/blob/${sentrySearchEvidenceRevision}/src/core/markdown_generator.py#L73-L236`,
  ],
};

const failures = [];

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function hasCanonicalPersonNode(node) {
  if (Array.isArray(node)) {
    return node.some(hasCanonicalPersonNode);
  }
  if (!node || typeof node !== "object") {
    return false;
  }
  const nodeType = node["@type"];
  const isPerson = nodeType === "Person"
    || (Array.isArray(nodeType) && nodeType.includes("Person"));
  if (isPerson && node["@id"] === `${siteUrl}/#michael-rico`) {
    return true;
  }
  return Object.values(node).some(hasCanonicalPersonNode);
}

function checkInteractiveFigures(html, label, figures, inspectNodes) {
  for (const { id, alt } of figures) {
    const interactiveFigurePattern = new RegExp(
      `<figure(?=[^>]*class="writing-diagram project-evaluation-diagram eval-figure")`
      + `(?=[^>]*data-eval-figure="${escapeRegExp(id)}")`
      + `(?=[^>]*data-mode="overview")`
      + `(?=[^>]*data-playing="false")`
      + `(?=[^>]*aria-label="${escapeRegExp(alt)}")[^>]*>`,
    );
    if (!interactiveFigurePattern.test(html)) {
      failures.push(`${label} is missing interactive <figure> markup for ${id}`);
    }
  }

  for (const [partLabel, pattern] of [
    ["desktop inline SVG layer", /<svg(?=[^>]*class="eval-fig-svg-desktop")[^>]*>/],
    ["mobile inline SVG layer", /<svg(?=[^>]*class="eval-fig-svg-mobile")[^>]*>/],
    ["toggle-play button control", /<button(?=[^>]*type="button")(?=[^>]*data-eval-action="toggle-play")[^>]*>/],
    ["select-overview button control", /<button(?=[^>]*type="button")(?=[^>]*data-eval-action="select-overview")[^>]*>/],
    ["select-step button control", /<button(?=[^>]*type="button")(?=[^>]*data-eval-action="select-step")[^>]*>/],
    ["live readout badge hook", /data-eval-badge(?:\s|=|>)/],
    ["live readout code hook", /data-eval-code(?:\s|=|>)/],
    ["live readout summary hook", /data-eval-summary(?:\s|=|>)/],
    ["polite live region announcer", /<span(?=[^>]*aria-live="polite")(?=[^>]*data-eval-announcer)[^>]*>/],
  ]) {
    if (!pattern.test(html)) {
      failures.push(`${label} is missing ${partLabel}`);
    }
  }

  for (const nodeId of inspectNodes) {
    if (!html.includes(`data-inspect-node="${nodeId}"`)) {
      failures.push(`${label} is missing ${nodeId} inspect target`);
    }
  }
}

function visibleText(html) {
  return html
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function walkFiles(path) {
  if (!existsSync(path)) {
    return [];
  }

  const entries = readdirSync(path, { withFileTypes: true });
  return entries.flatMap((entry) => {
    const entryPath = join(path, entry.name);
    return entry.isDirectory() ? walkFiles(entryPath) : [entryPath];
  });
}

function requireFile(path, label) {
  if (!existsSync(path)) {
    failures.push(`Missing ${label}: ${path}`);
    return;
  }

  if (!statSync(path).isFile()) {
    failures.push(`${label} is not a file: ${path}`);
  }
}

requireFile(indexPath, "built index");
requireFile(join(dist, "CNAME"), "GitHub Pages CNAME");
requireFile(join(dist, ".nojekyll"), "GitHub Pages nojekyll marker");
requireFile(join(dist, "favicon.svg"), "favicon");
requireFile(join(dist, "favicon.ico"), "ICO favicon");
requireFile(join(dist, "apple-touch-icon.png"), "Apple touch icon");
requireFile(join(dist, "safari-pinned-tab.svg"), "Safari pinned-tab icon");
requireFile(join(dist, "site.webmanifest"), "web app manifest");
requireFile(join(dist, "icons", "icon-192.png"), "192px install icon");
requireFile(join(dist, "icons", "icon-512.png"), "512px install icon");
requireFile(join(dist, "icons", "icon-512-maskable.png"), "512px maskable install icon");
requireFile(join(dist, "images", "profile.jpg"), "profile image");
requireFile(join(dist, "images", "profile-384.webp"), "optimized profile image");
requireFile(join(dist, "images", "social-card.png"), "social card");
requireFile(join(dist, "robots.txt"), "robots policy");
requireFile(join(dist, "llms.txt"), "LLM context index");
requireFile(join(dist, "sitemap.xml"), "XML sitemap");
requireFile(join(dist, "rss.xml"), "writing RSS feed");
requireFile(join(dist, "rss.css"), "writing RSS stylesheet");
requireFile(join(dist, "rss.js"), "writing RSS page script");
requireFile(join(dist, "privacy", "index.html"), "privacy page");
requireFile(join(dist, "writing", "index.html"), "writing archive");
requireFile(join(dist, newsletterWritingPost.path), "newsletter announcement writing article");
requireFile(
  join(dist, newsletterWritingPost.imagePath.replace(/^\//, "")),
  "newsletter announcement social image",
);
for (const suffix of [".jpg", "-640.webp", "-1280.webp", "-dark.jpg", "-dark-640.webp", "-dark-1280.webp"]) {
  requireFile(
    join(dist, "images", "writing", `${newsletterWritingPost.heroImage.stem}${suffix}`),
    `newsletter announcement lead artwork ${newsletterWritingPost.heroImage.stem}${suffix}`,
  );
}
requireFile(join(dist, architectureWritingPost.path), "architecture field note writing article");
requireFile(
  join(dist, architectureWritingPost.markdownPath),
  "architecture field note Markdown twin",
);
requireFile(
  join(dist, architectureWritingPost.imagePath.replace(/^\//, "")),
  "architecture field note social image",
);
for (const { stem } of architectureWritingPost.diagrams) {
  requireFile(join(dist, "images", "writing", `${stem}.svg`), `${stem} desktop diagram SVG`);
  requireFile(
    join(dist, "images", "writing", `${stem}-mobile.svg`),
    `${stem} mobile diagram SVG`,
  );
}

for (const removedArtifactPath of removedWritingPosts.flatMap((post) => [
  post.path,
  join("writing", `${post.slug}.md`),
  post.imagePath.replace(/^\//, ""),
  post.brandPath.replace(/^\//, ""),
])) {
  if (existsSync(join(dist, removedArtifactPath))) {
    failures.push(`Removed writing artifact is still published: ${removedArtifactPath}`);
  }
}

for (const { slug } of projectPages) {
  requireFile(join(dist, "projects", slug, "index.html"), `${slug} project page`);
  requireFile(join(dist, "projects", `${slug}.md`), `${slug} project Markdown twin`);
  requireFile(join(dist, "images", "projects", `${slug}-og.png`), `${slug} project OG card`);
}
requireFile(join(dist, sentrySearchCaseStudy.path), "SentrySearch LLM evaluation case study");
requireFile(
  join(dist, "projects", "sentrysearch", "llm-evaluation.md"),
  "SentrySearch LLM evaluation Markdown twin",
);

failures.push(...auditArtifacts(dist, walkFiles(dist), removedWritingMarkers));

if (existsSync(join(dist, "CNAME"))) {
  const cname = readFileSync(join(dist, "CNAME"), "utf8").trim();
  if (cname !== "ricomanifesto.com") {
    failures.push(`Unexpected CNAME value: ${cname}`);
  }
}

if (existsSync(indexPath)) {
  const index = readFileSync(indexPath, "utf8");
  const assetPaths = Array.from(index.matchAll(/(?:href|src)="([^"]+)"/g))
    .map((match) => match[1])
    .filter((assetPath) => assetPath.startsWith("/assets/") || assetPath === "/favicon.svg");

  for (const assetPath of assetPaths) {
    requireFile(join(dist, assetPath.replace(/^\//, "")), `referenced asset ${assetPath}`);
  }

  if (!index.includes('<header class="header-shell') || !index.includes(">Writing</h2>")) {
    failures.push("Built index is missing the server-rendered header and writing preview");
  }

  const htmlMetadataChecks = [
    {
      label: "HTML language",
      pattern: /<html\s+lang="en">/,
    },
    {
      label: "viewport metadata",
      pattern: /<meta\s+name="viewport"\s+content="width=device-width,\s*initial-scale=1\.0"\s*\/?>/,
    },
    {
      label: "description metadata",
      pattern: /<meta\s+name="description"\s+content="I’m Michael Rico\. I build open-source security tools in Chicago\. See how I evaluate AI-generated threat reports before I use them to write detections\."\s*\/?>/,
    },
    {
      label: "document title",
      pattern: /<title>Michael Rico \| Threat Intelligence &amp; Detection Engineering<\/title>/,
    },
    {
      label: "canonical URL",
      pattern: /<link\s+rel="canonical"\s+href="https:\/\/ricomanifesto\.com\/"\s*\/?>/,
    },
    {
      label: "LLM context index alternate link",
      pattern: /<link\s+rel="alternate"\s+type="text\/plain"\s+title="LLM context index"\s+href="\/llms\.txt"\s*\/?>/,
    },
    {
      label: "crawler directive",
      pattern: /<meta\s+name="robots"\s+content="index, follow, max-image-preview:large"\s*\/?>/,
    },
    {
      label: "Search Console verification",
      pattern: /<meta\s+name="google-site-verification"\s+content="riZBCn3pciK8WdJHcJRRgTNbJrqnZWq5KUkk4r3iQ5c"\s*\/?>/,
    },
    {
      label: "Open Graph title",
      pattern: /<meta\s+property="og:title"\s+content="Michael Rico \| Threat Intelligence &amp; Detection Engineering"\s*\/?>/,
    },
    {
      label: "Open Graph description",
      pattern: /<meta\s+property="og:description"\s+content="I’m Michael Rico\. I build open-source security tools in Chicago\. See how I evaluate AI-generated threat reports before I use them to write detections\."\s*\/?>/,
    },
    {
      label: "Open Graph URL",
      pattern: /<meta\s+property="og:url"\s+content="https:\/\/ricomanifesto\.com\/"\s*\/?>/,
    },
    {
      label: "Open Graph social card",
      pattern: /<meta\s+property="og:image"\s+content="https:\/\/ricomanifesto\.com\/images\/social-card\.png"\s*\/?>/,
    },
    {
      label: "Open Graph social card alt",
      pattern: /<meta\s+property="og:image:alt"\s+content="Michael Rico: security systems that show their work\."\s*\/?>/,
    },
    {
      label: "Open Graph social card dimensions",
      pattern: /<meta\s+property="og:image:width"\s+content="1200"\s*\/?>[\s\S]*<meta\s+property="og:image:height"\s+content="630"\s*\/?>/,
    },
    {
      label: "Twitter card and X handles",
      pattern: /<meta\s+name="twitter:card"\s+content="summary_large_image"\s*\/?>\s*<meta\s+name="twitter:site"\s+content="@ricomanifesto"\s*\/?>\s*<meta\s+name="twitter:creator"\s+content="@ricomanifesto"\s*\/?>/,
    },
    {
      label: "Twitter social card",
      pattern: /<meta\s+name="twitter:image"\s+content="https:\/\/ricomanifesto\.com\/images\/social-card\.png"\s*\/?>/,
    },
    {
      label: "structured data",
      pattern: /<script\s+type="application\/ld\+json">[\s\S]*?"@type":\s*"Person"[\s\S]*?"name":\s*"Michael Rico"[\s\S]*?<\/script>/,
    },
    {
      label: "Person sameAs profiles",
      pattern:
        /"sameAs":\s*\[\s*"https:\/\/github\.com\/ricomanifesto",\s*"https:\/\/www\.linkedin\.com\/in\/ricomanifesto",\s*"https:\/\/x\.com\/ricomanifesto",\s*"https:\/\/peerlist\.io\/ricomanifesto",\s*"https:\/\/www\.crunchbase\.com\/person\/michael-rico-6eb2",\s*"https:\/\/gravatar\.com\/ricomanifesto",\s*"https:\/\/dev\.to\/ricomanifesto",\s*"https:\/\/bsky\.app\/profile\/ricomanifesto\.bsky\.social",\s*"https:\/\/infosec\.exchange\/@ricomanifesto"\s*\]/,
    },
    {
      label: "ProfilePage structured data",
      pattern: /"@type":\s*"ProfilePage"/,
    },
    {
      label: "ProfilePage main entity",
      pattern: /"mainEntity":\s*\{\s*"@id":\s*"https:\/\/ricomanifesto\.com\/#michael-rico"\s*\}/,
    },
    {
      label: "SentrySearch case-study entity",
      pattern: /https:\/\/ricomanifesto\.com\/projects\/sentrysearch\/llm-evaluation\//,
    },
    {
      label: "favicon link",
      pattern: /<link\s+rel="icon"\s+type="image\/svg\+xml"\s+href="\/favicon\.svg"\s*\/?>/,
    },
    {
      label: "ICO favicon link",
      pattern: /<link\s+rel="icon"\s+href="\/favicon\.ico"\s+sizes="any"\s*\/?>/,
    },
    {
      label: "Apple touch icon link",
      pattern: /<link\s+rel="apple-touch-icon"\s+sizes="180x180"\s+href="\/apple-touch-icon\.png"\s*\/?>/,
    },
    {
      label: "Safari pinned-tab link",
      pattern: /<link\s+rel="mask-icon"\s+href="\/safari-pinned-tab\.svg"\s+color="[^"]+"\s*\/?>/,
    },
    {
      label: "web app manifest link",
      pattern: /<link\s+rel="manifest"\s+href="\/site\.webmanifest"\s*\/?>/,
    },
    {
      label: "browser theme color",
      pattern: /<meta\s+name="theme-color"\s+content="[^"]+"\s*\/?>/,
    },
    {
      label: "link prefetch module",
      pattern: /<script\s+type="module"\s+src="\/_astro\/page\.[^"]+\.js"><\/script>/,
    },
  ];

  for (const { label, pattern } of htmlMetadataChecks) {
    if (!pattern.test(index)) {
      failures.push(`Built index is missing ${label}`);
    }
  }

  if (index.includes("latestWriting")) {
    failures.push("Built index serializes latestWriting props for the client");
  }

  // Follow every script the homepage can load, so a hydrated component cannot return through an import.
  const homepageChunkUrls = new Set();
  const pendingChunks = Array.from(
    index.matchAll(/\b(?:src|href|component-url|renderer-url)="(\/[^"]+\.js)"/g),
    (match) => match[1],
  );
  const homepageScripts = Array.from(
    index.matchAll(/<script(?![^>]*\bsrc=)(?![^>]*\btype="application\/ld\+json")[^>]*>([\s\S]*?)<\/script>/g),
    (match) => ({ label: "inline script", code: match[1] }),
  );
  while (pendingChunks.length > 0) {
    const chunkUrl = pendingChunks.pop();
    if (homepageChunkUrls.has(chunkUrl)) {
      continue;
    }
    homepageChunkUrls.add(chunkUrl);
    const chunkPath = join(dist, chunkUrl.replace(/^\//, ""));
    if (!existsSync(chunkPath)) {
      failures.push(`Built index references missing script ${chunkUrl}`);
      continue;
    }
    const code = readFileSync(chunkPath, "utf8");
    homepageScripts.push({ label: chunkUrl, code });
    for (const importMatch of code.matchAll(/\b(?:from|import)\s*\(?\s*["'`]\.\/([^"'`]+\.js)["'`]/g)) {
      pendingChunks.push(`/_astro/${importMatch[1]}`);
    }
  }

  const homepageScriptBytes = homepageScripts.reduce((total, { code }) => total + Buffer.byteLength(code), 0);
  const homepageScriptByteBudget = 8 * 1024;
  if (homepageScriptBytes > homepageScriptByteBudget) {
    failures.push(
      `Homepage JavaScript is ${homepageScriptBytes} bytes before compression, over the ${homepageScriptByteBudget} byte budget`,
    );
  }
  for (const { label, code } of homepageScripts) {
    if (/hydrateRoot|Symbol\.for\(["'`]react\./.test(code)) {
      failures.push(`Homepage ${label} includes the React runtime`);
    }
  }

  const coldCaseStudySnippets = [
    "Notes on malware, attack tools, and exposed software end up scattered",
    "Each report keeps its source links attached, shows which automated checks passed or failed",
    "Security analysts who want one place to check recent security reporting",
  ];
  const clientChunks = walkFiles(join(dist, "_astro"))
    .filter((path) => path.endsWith(".js"))
    .map((path) => ({ label: relative(dist, path), code: readFileSync(path, "utf8") }));
  for (const { label, code } of [...homepageScripts, ...clientChunks]) {
    if (coldCaseStudySnippets.some((snippet) => code.includes(snippet))) {
      failures.push(`Client script ${label} leaks cold portfolio case-study prose`);
    }
  }

  if (index.includes('type="text/markdown"')) {
    failures.push("Built index unexpectedly declares a Markdown twin alternate link");
  }

  const indexVisibleText = visibleText(index);

  for (const { slug, name, caseStudyLabel, cardSnippet, evidence, sampleReport, pinnedTest } of projectPages) {
    if (index.includes(`aria-label="Inspect ${name} evidence"`)
      || index.includes(`aria-label="Read ${name} case study"`)) {
      failures.push(`Built index still shows retired ${slug} evidence or legacy case-study links`);
    }
    const expectedCaseStudyHref = `/projects/${slug}/`;
    const titleLinkPattern = new RegExp(
      `<h3[^>]*class="project-card-title"[^>]*>\\s*<a[^>]*href="${escapeRegExp(expectedCaseStudyHref)}"[^>]*>${escapeRegExp(name)}</a>\\s*</h3>`,
    );
    if (!titleLinkPattern.test(index)) {
      failures.push(`Built index is missing ${slug} project card heading link to ${expectedCaseStudyHref}`);
    }
    const actionLinkPattern = new RegExp(
      `<a(?=[^>]*href="${escapeRegExp(expectedCaseStudyHref)}")(?=[^>]*aria-label="${escapeRegExp(caseStudyLabel)} for ${escapeRegExp(name)}")(?=[^>]*class="project-action-link")(?![^>]*target="_blank")[^>]*>${escapeRegExp(caseStudyLabel)}</a>`,
    );
    if (!actionLinkPattern.test(index)) {
      failures.push(`Built index is missing internal ${slug} case-study action link to ${expectedCaseStudyHref}`);
    }
    if (!index.includes(cardSnippet)) {
      failures.push(`Built index is missing approved ${slug} homepage copy`);
    }
    if (!index.includes(`href="${evidence}"`)) {
      failures.push(`Built index is missing ${slug} direct evidence or history link ${evidence}`);
    }
    if (sampleReport && !index.includes(`href="${sampleReport}"`)) {
      failures.push(`Built index is missing ${slug} sample report link ${sampleReport}`);
    }
    if (pinnedTest && !index.includes(`href="${pinnedTest}"`)) {
      failures.push(`Built index is missing ${slug} pinned test link ${pinnedTest}`);
    }
  }

  if (index.includes("Operator outcome:")) {
    failures.push("Built index unexpectedly retains retired Operator outcome label");
  }

  if (index.includes("project-card-tech-stack") || /\bBuilt with\b/.test(indexVisibleText)) {
    failures.push("Built index unexpectedly retains project tech stack lines");
  }

  for (const marker of retiredProjectMarkers) {
    if (index.toLowerCase().includes(marker.toLowerCase())) {
      failures.push(`Built index contains retired project marker: ${marker}`);
    }
  }

  const aboutSectionHtml = index.match(/<section[^>]*id="about"[\s\S]*?<\/section>/)?.[0] ?? "";
  if (!aboutSectionHtml) {
    failures.push("Built index is missing the #about section");
  } else {
    if (/aria-label="Technologies"|about-technology|<ul\b|around one rule|The projects below apply that approach/i.test(aboutSectionHtml)) {
      failures.push("Built index About section retains retired copy or technology list markup");
    }
    for (const [label, expected] of [
      ["About Chicago threat hunting intro", "I’m based in Chicago. One of the things I really enjoy about threat hunting is reading through someone else’s incident response write-up and asking, <em>Would we have caught it?</em>"],
      ["About logging paragraph", "Sometimes the detection rule is right there in the write-up. I still have to figure out whether we log the one event it depends on."],
      ["About automation paragraph", "I’d happily spend an afternoon working through that with someone. If we have to start every investigation by tracking down the same advisories and sorting out who quoted whom, that’s the part I’d like to automate."],
      ["About outside reading copy", "Outside of work, I read a lot about geopolitics, security history, and how people make decisions with incomplete information."],
      ["About GitHub profile link", "Michael Rico on GitHub"],
    ]) {
      if (!aboutSectionHtml.includes(expected)) {
        failures.push(`Built index is missing ${label}`);
      }
    }
  }

  for (const { name } of projectPages) {
    const webpPicturePattern = new RegExp(
      `<picture>[\\s\\S]*?<source(?=[^>]*data-theme-media="dark")(?=[^>]*media="\\(prefers-color-scheme: dark\\)")(?=[^>]*type="image/webp")(?=[^>]*srcset="/images/${escapeRegExp(name)}-dark-640\\.webp 640w, /images/${escapeRegExp(name)}-dark-1280\\.webp 1280w")(?=[^>]*sizes="[^"]+")[^>]*>[\\s\\S]*?<source(?=[^>]*type="image/webp")(?=[^>]*srcset="/images/${escapeRegExp(name)}-640\\.webp 640w, /images/${escapeRegExp(name)}-1280\\.webp 1280w")(?=[^>]*sizes="[^"]+")[^>]*>[\\s\\S]*?<img(?=[^>]*src="/images/${escapeRegExp(name)}\\.jpg")(?=[^>]*loading="lazy")(?=[^>]*decoding="async")(?=[^>]*fetchpriority="low")[^>]*>[\\s\\S]*?</picture>`,
      "i",
    );
    if (!webpPicturePattern.test(index)) {
      failures.push(`Built index is missing theme-adaptive dark/light WebP <picture> with fetchpriority="low" for ${name}`);
    }
  }

  const profileLowPriorityPattern = /<img(?=[^>]*src="\/images\/profile\.jpg")(?=[^>]*loading="lazy")(?=[^>]*decoding="async")(?=[^>]*fetchpriority="low")[^>]*>/i;
  if (!profileLowPriorityPattern.test(index)) {
    failures.push('Built index About profile image is missing fetchpriority="low"');
  }

  for (const [label, expected] of [
    ["hero possible italic 1", "who’s still investigating <em>possible</em> exploitation."],
    ["hero essay link with possible italic 2", 'href="/writing/how-one-security-report-can-look-like-five/" class="hero-inline-link">I’d like to know what happened to the word <em>possible</em>.</a>'],
    ["footer newsletter link", `href="${newsletterWritingPost.newsletterUrl}"`],
    ["footer newsletter label", ">Newsletter</a>"],
    ["footer X link", 'href="https://x.com/ricomanifesto" target="_blank" rel="noopener noreferrer">X</a>'],
    ["homepage writing subscribe link", "Subscribe by email"],
    ["post-tools newsletter heading", '<h3 class="projects-newsletter-title">Security &amp; GRC Notes</h3>'],
    ["post-tools newsletter link", "one evening email</a>"],
    ["selected work surface contract", 'data-contract="Portfolio.SelectedWork.v1"'],
  ]) {
    if (!index.includes(expected)) {
      failures.push(`Built index is missing ${label}`);
    }
  }
  for (const [label, forbidden] of [
    ["removed working-together id", 'id="working-together"'],
    ["removed Working together heading", ">Working together</h2>"],
    ["removed Working together invitation", "If you’re hiring someone to build tools for your security team"],
  ]) {
    if (index.includes(forbidden)) {
      failures.push(`Built index unexpectedly contains ${label}`);
    }
  }
  if (index.includes('data-contract="Portfolio.SelectedWork.v1"')) {
    observedSurfaceContracts.add("Portfolio.SelectedWork.v1");
  }
}

const robotsPath = join(dist, "robots.txt");
if (existsSync(robotsPath)) {
  const robots = readFileSync(robotsPath, "utf8");

  for (const directive of ["User-agent: *", "Allow: /", `Sitemap: ${siteUrl}/sitemap.xml`]) {
    if (!robots.includes(directive)) {
      failures.push(`Robots policy is missing: ${directive}`);
    }
  }
}

const sitemapPath = join(dist, "sitemap.xml");
if (existsSync(sitemapPath)) {
  const sitemap = readFileSync(sitemapPath, "utf8");
  const expectedUrls = [
    `${siteUrl}/`,
    `${siteUrl}/privacy/`,
    `${siteUrl}/writing/`,
    newsletterWritingPost.url,
    architectureWritingPost.url,
    ...projectPages.map(({ slug }) => `${siteUrl}/projects/${slug}/`),
    sentrySearchCaseStudy.url,
  ];

  for (const expectedUrl of expectedUrls) {
    if (!sitemap.includes(`<loc>${expectedUrl}</loc>`)) {
      failures.push(`Sitemap is missing URL: ${expectedUrl}`);
    }
  }

  const sitemapLocs = Array.from(sitemap.matchAll(/<loc>([^<]+)<\/loc>/g), (match) => match[1].trim());
  if (sitemapLocs.length === 0) {
    failures.push("Sitemap contains no <loc> routes");
  }

  for (const loc of sitemapLocs) {
    let parsedLoc;
    try {
      parsedLoc = new URL(loc);
    } catch {
      failures.push(`Sitemap contains an invalid <loc> URL: ${loc}`);
      continue;
    }

    if (parsedLoc.origin !== siteUrl) {
      failures.push(`Sitemap <loc> uses unexpected origin: ${loc}`);
      continue;
    }

    const cleanPath = parsedLoc.pathname.replace(/^\/|\/$/g, "");
    const htmlPath = cleanPath.endsWith(".html")
      ? join(dist, cleanPath)
      : join(dist, cleanPath, "index.html");
    if (!existsSync(htmlPath)) {
      failures.push(`Sitemap route ${loc} has no built HTML file at ${relative(dist, htmlPath)}`);
      continue;
    }

    const html = readFileSync(htmlPath, "utf8");
    const jsonLdMatches = Array.from(
      html.matchAll(/<script\b[^>]*\btype=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi),
      (match) => match[1],
    );
    if (jsonLdMatches.length === 0) {
      failures.push(`Sitemap page ${loc} is missing <script type="application/ld+json">`);
      continue;
    }

    let foundCanonicalPerson = false;
    for (const rawJsonLd of jsonLdMatches) {
      let parsedJsonLd;
      try {
        parsedJsonLd = JSON.parse(rawJsonLd);
      } catch (error) {
        failures.push(`Sitemap page ${loc} has invalid JSON-LD: ${error.message}`);
        continue;
      }
      if (hasCanonicalPersonNode(parsedJsonLd)) {
        foundCanonicalPerson = true;
      }
    }

    if (!foundCanonicalPerson) {
      failures.push(
        `Sitemap page ${loc} JSON-LD is missing a typed Person node with @id "${siteUrl}/#michael-rico"`,
      );
    }
  }
}

const privacyPath = join(dist, "privacy", "index.html");
if (existsSync(privacyPath)) {
  const privacyPage = readFileSync(privacyPath, "utf8");

  if (privacyPage.includes("<astro-island")) {
    failures.push("/privacy/ unexpectedly hydrates client JavaScript");
  }
  if (privacyPage.includes('type="text/markdown"')) {
    failures.push("/privacy/ unexpectedly declares a Markdown twin alternate link");
  }

  for (const [label, expected] of [
    ["Newsletter heading", "<h2>Newsletter</h2>"],
    ["newsletter subscribe link", `href="${newsletterWritingPost.newsletterUrl}"`],
    ["newsletter privacy link", `href="${newsletterWritingPost.newsletterPrivacyUrl}"`],
    ["footer newsletter link", ">Newsletter</a>"],
    ["WebPage structured data", '"@type":"WebPage"'],
    ["Privacy WebPage @id", `"@id":"${siteUrl}/privacy/#webpage"`],
    ["BreadcrumbList structured data", '"@type":"BreadcrumbList"'],
  ]) {
    if (!privacyPage.includes(expected)) {
      failures.push(`Privacy page is missing ${label}`);
    }
  }
}

const writingArchivePath = join(dist, "writing", "index.html");
if (existsSync(writingArchivePath)) {
  const writingArchive = readFileSync(writingArchivePath, "utf8");

  if (writingArchive.includes("<astro-island")) {
    failures.push("/writing/ unexpectedly hydrates client JavaScript");
  }
  if (writingArchive.includes('type="text/markdown"')) {
    failures.push("/writing/ unexpectedly declares a Markdown twin alternate link");
  }

  for (const [label, expected] of [
    ["title", "<title>Writing | Michael Rico</title>"],
    ["heading", "<h1>Writing</h1>"],
    ["canonical URL", `<link rel="canonical" href="${siteUrl}/writing/">`],
    ["newsletter article link", `href="/writing/${newsletterWritingPost.slug}/"`],
    ["architecture field note link", `href="/writing/${architectureWritingPost.slug}/"`],
    ["RSS link", 'href="/rss.xml"'],
    ["email subscribe link", `href="${newsletterWritingPost.newsletterUrl}"`],
    ["Subscribe by email label", "Subscribe by email"],
    ["footer newsletter label", ">Newsletter</a>"],
    ["writing archive surface contract", 'data-contract="Writing.ArticleIndex.v1"'],
  ]) {
    if (!writingArchive.includes(expected)) {
      failures.push(`Writing archive is missing ${label}`);
    }
  }
  if (writingArchive.includes('data-contract="Writing.ArticleIndex.v1"')) {
    observedSurfaceContracts.add("Writing.ArticleIndex.v1");
  }
}

const newsletterWritingPostPath = join(dist, newsletterWritingPost.path);
if (existsSync(newsletterWritingPostPath)) {
  const article = readFileSync(newsletterWritingPostPath, "utf8");
  const htmlEscapedDescription = newsletterWritingPost.description.replace(/&/g, "&amp;");

  for (const [label, expected] of [
    ["title", `<title>${newsletterWritingPost.title} | Michael Rico</title>`],
    ["Open Graph title", `<meta property="og:title" content="${newsletterWritingPost.title} | Michael Rico">`],
    ["Twitter title", `<meta name="twitter:title" content="${newsletterWritingPost.title} | Michael Rico">`],
    ["heading", `<h1>${newsletterWritingPost.title}</h1>`],
    ["BlogPosting headline", `"headline":"${newsletterWritingPost.title}"`],
    ["description", newsletterWritingPost.description],
    ["article header description", `<p class="writing-article-description">${htmlEscapedDescription}</p>`],
    ["meta description", `<meta name="description" content="${htmlEscapedDescription}">`],
    ["canonical URL", `<link rel="canonical" href="${newsletterWritingPost.url}">`],
    ["article metadata", '<meta property="og:type" content="article">'],
    ["publication date", `<meta property="article:published_time" content="${newsletterWritingPost.publishedAt}">`],
    ["modified date", `<meta property="article:modified_time" content="${newsletterWritingPost.updatedAt}">`],
    ["reading time", "<span>4 min read</span>"],
    ["social image", `<meta property="og:image" content="${siteUrl}${newsletterWritingPost.imagePath}">`],
    ["social image alt", `<meta property="og:image:alt" content="${newsletterWritingPost.imageAlt}">`],
    ["BlogPosting image", `"image":"${siteUrl}${newsletterWritingPost.imagePath}"`],
    ["BlogPosting structured data", '"@type":"BlogPosting"'],
    ["newsletter subscribe link", `href="${newsletterWritingPost.newsletterUrl}"`],
    ["SentryDigest source link", 'href="https://sentrydigest.ricomanifesto.com/"'],
    ["SentryInsight source link", 'href="https://sentryinsight.ricomanifesto.com/"'],
    ["GRCInsight source link", 'href="https://grcinsight.ricomanifesto.com/"'],
    ["evening cadence wording", "goes out in the evening"],
    ["Practitioner Pulse mention", "Practitioner Pulse"],
    ["CVE telemetry signals mention", "CISA’s Known Exploited Vulnerabilities catalog, ENISA’s European Vulnerability Database, and FIRST’s Exploit Prediction Scoring System"],
    ["subscribe CTA", '<strong><a href="https://newsletter.ricomanifesto.com/">Subscribe to Security &amp; GRC Notes</a></strong>'],
  ]) {
    if (!article.includes(expected)) {
      failures.push(`Newsletter announcement article is missing ${label}`);
    }
  }

  const articleHeadings = Array.from(article.matchAll(/<h1(?:\s[^>]*)?>([^<]+)<\/h1>/g), (match) => match[1]);
  if (articleHeadings.length !== 1 || articleHeadings[0] !== newsletterWritingPost.title) {
    failures.push(`Newsletter announcement article must render exactly one <h1> matching "${newsletterWritingPost.title}"`);
  }

  for (const [label, forbidden] of [
    ["obsolete scheduled time", "8 p.m."],
    ["obsolete CTA label", "Subscribe to Security &amp; GRC Notes by email"],
    ["interactive evaluation figure markup", "data-eval-figure"],
  ]) {
    if (article.includes(forbidden)) {
      failures.push(`Newsletter announcement article unexpectedly contains ${label}`);
    }
  }

  const newsletterMediaMatch = article.match(/<div class="writing-article-media">[\s\S]*?<\/div>/);
  const { stem, width, height, alt } = newsletterWritingPost.heroImage;
  const escapedStem = escapeRegExp(stem);
  const newsletterHeroPattern = new RegExp(
    `<picture>\\s*`
    + `<source(?=[^>]*data-theme-media="dark")(?=[^>]*media="\\(prefers-color-scheme: dark\\)")(?=[^>]*type="image/webp")(?=[^>]*srcset="/images/writing/${escapedStem}-dark-640\\.webp 640w, /images/writing/${escapedStem}-dark-1280\\.webp 1280w")(?=[^>]*sizes="[^"]+")[^>]*>\\s*`
    + `<source(?=[^>]*type="image/webp")(?=[^>]*srcset="/images/writing/${escapedStem}-640\\.webp 640w, /images/writing/${escapedStem}-1280\\.webp 1280w")(?=[^>]*sizes="[^"]+")[^>]*>\\s*`
    + `<img(?=[^>]*src="/images/writing/${escapedStem}\\.jpg")(?=[^>]*width="${width}")(?=[^>]*height="${height}")(?=[^>]*alt="${escapeRegExp(alt)}")(?=[^>]*loading="eager")(?=[^>]*decoding="async")(?=[^>]*fetchpriority="high")[^>]*>\\s*`
    + `</picture>`,
  );
  if (!newsletterMediaMatch || !newsletterHeroPattern.test(newsletterMediaMatch[0])) {
    failures.push('Newsletter announcement article is missing class="writing-article-media" with dark and light evening-notes WebP sources and eager JPEG fallback');
  }
}

const newsletterWritingMarkdownPath = join(dist, newsletterWritingPost.markdownPath);
if (existsSync(newsletterWritingMarkdownPath)) {
  const markdown = readFileSync(newsletterWritingMarkdownPath, "utf8");

  if (markdown.includes("<picture")) {
    failures.push("Newsletter announcement Markdown twin unexpectedly contains raw <picture HTML");
  }

  if (!markdown.startsWith(`# ${newsletterWritingPost.title}\n`)) {
    failures.push(`Newsletter announcement Markdown twin must start with exact title heading "# ${newsletterWritingPost.title}"`);
  }

  for (const [label, expected] of [
    ["title heading", `# ${newsletterWritingPost.title}`],
    ["canonical URL", `Canonical URL: ${newsletterWritingPost.url}`],
    ["updated date", `Updated: ${newsletterWritingPost.updatedAt}`],
    ["SentryDigest pipeline URL", "https://sentrydigest.ricomanifesto.com/"],
    ["SentryInsight pipeline URL", "https://sentryinsight.ricomanifesto.com/"],
    ["GRCInsight pipeline URL", "https://grcinsight.ricomanifesto.com/"],
    ["evening cadence wording", "goes out in the evening"],
    ["Practitioner Pulse mention", "Practitioner Pulse"],
    ["CVE telemetry signals mention", "CISA’s Known Exploited Vulnerabilities catalog, ENISA’s European Vulnerability Database, and FIRST’s Exploit Prediction Scoring System"],
    ["subscribe CTA", "**[Subscribe to Security & GRC Notes](https://newsletter.ricomanifesto.com/)**"],
  ]) {
    if (!markdown.includes(expected)) {
      failures.push(`Newsletter announcement Markdown twin is missing ${label}`);
    }
  }

  for (const [label, forbidden] of [
    ["obsolete scheduled time", "8 p.m."],
    ["obsolete CTA label", "Subscribe to Security & GRC Notes by email"],
  ]) {
    if (markdown.includes(forbidden)) {
      failures.push(`Newsletter announcement Markdown twin unexpectedly contains ${label}`);
    }
  }
}

const architectureWritingPostPath = join(dist, architectureWritingPost.path);
if (existsSync(architectureWritingPostPath)) {
  const article = readFileSync(architectureWritingPostPath, "utf8");

  for (const [label, expected] of [
    ["title", `<title>${architectureWritingPost.title} | Michael Rico</title>`],
    ["heading", `<h1>${architectureWritingPost.title}</h1>`],
    ["description", architectureWritingPost.description],
    ["canonical URL", `<link rel="canonical" href="${architectureWritingPost.url}">`],
    ["article metadata", '<meta property="og:type" content="article">'],
    ["publication date", `<meta property="article:published_time" content="${architectureWritingPost.publishedAt}">`],
    ["reading time", "<span>2 min read</span>"],
    ["social image", `<meta property="og:image" content="${siteUrl}${architectureWritingPost.imagePath}">`],
    ["social image alt", `<meta property="og:image:alt" content="${architectureWritingPost.imageAlt}">`],
    ["BlogPosting image", `"image":"${siteUrl}${architectureWritingPost.imagePath}"`],
    ["BlogPosting structured data", '"@type":"BlogPosting"'],
    ...architectureWritingPost.commitPinnedLinks.map((url) => [
      `commit-pinned link ${url}`,
      `href="${url}"`,
    ]),
  ]) {
    if (!article.includes(expected)) {
      failures.push(`Architecture field note article is missing ${label}`);
    }
  }

  const articleMediaMatch = article.match(/<div class="writing-article-media">[\s\S]*?<\/div>/);
  if (
    !articleMediaMatch
    || !articleMediaMatch[0].includes("/images/writing/causal-state-ledger-dark-640.webp")
    || !articleMediaMatch[0].includes("/images/writing/causal-state-ledger-640.webp")
  ) {
    failures.push('Architecture field note article is missing class="writing-article-media" with dark and light causal-state-ledger WebP sources');
  }

  if (article.includes("<astro-island")) {
    failures.push("Architecture field note article unexpectedly contains <astro-island");
  }

  checkInteractiveFigures(
    article,
    "Architecture field note article",
    architectureWritingPost.diagrams.map(({ stem, alt }) => ({ id: stem, alt })),
    ["severed_overwrite", "atomic_commit", "host_preflight", "settled_prune"],
  );

  if (/<p>\s*<figure\b/i.test(article)) {
    failures.push("Architecture field note article wraps an interactive <figure> inside a <p> tag");
  }

  if (/<p>\s*<\/p>/i.test(article)) {
    failures.push("Architecture field note article contains an empty <p></p> tag");
  }

  if (article.includes('<picture class="writing-diagram"')) {
    failures.push('Architecture field note article still contains static <picture class="writing-diagram"> markup');
  }
}

const architectureWritingMarkdownPath = join(dist, architectureWritingPost.markdownPath);
if (existsSync(architectureWritingMarkdownPath)) {
  const markdown = readFileSync(architectureWritingMarkdownPath, "utf8");

  if (markdown.includes("<picture") || markdown.includes("<figure")) {
    failures.push("Architecture field note Markdown twin unexpectedly contains raw <picture or <figure HTML");
  }

  for (const { stem, alt } of architectureWritingPost.diagrams) {
    const expectedMarkdownImage = `![${alt}](/images/writing/${stem}.svg)`;
    if (!markdown.includes(expectedMarkdownImage)) {
      failures.push(`Architecture field note Markdown twin is missing pure Markdown image: ${expectedMarkdownImage}`);
    }
  }

  for (const url of architectureWritingPost.commitPinnedLinks) {
    if (!markdown.includes(url)) {
      failures.push(`Architecture field note Markdown twin is missing commit-pinned link: ${url}`);
    }
  }
}

const rssPath = join(dist, "rss.xml");
if (existsSync(rssPath)) {
  const rssFeed = readFileSync(rssPath, "utf8");

  for (const expected of [
    "<?xml-stylesheet",
    'href="/rss.css"',
    '<script xmlns="http://www.w3.org/1999/xhtml" src="/rss.js"/>',
    newsletterWritingPost.title,
    newsletterWritingPost.url,
    architectureWritingPost.title,
    architectureWritingPost.url,
    "<rss",
    'xmlns:atom="http://www.w3.org/2005/Atom"',
    'xmlns:dc="http://purl.org/dc/elements/1.1/"',
    "<language>en-us</language>",
    `<atom:link href="${siteUrl}/rss.xml" rel="self" type="application/rss+xml"`,
    "<dc:creator>Michael Rico</dc:creator>",
  ]) {
    if (!rssFeed.includes(expected)) {
      failures.push(`Writing RSS feed is missing: ${expected}`);
    }
  }

  const rssItems = Array.from(rssFeed.matchAll(/<item>[\s\S]*?<\/item>/g), ([entry]) => entry);
  if (rssItems.length === 0) {
    failures.push("Writing RSS feed contains no <item> entries");
  }
  for (const item of rssItems) {
    if (!item.includes("<dc:creator>Michael Rico</dc:creator>")) {
      failures.push("Writing RSS feed item is missing <dc:creator>Michael Rico</dc:creator>");
    }
  }
}

const llmsPath = join(dist, "llms.txt");
const llmsOutput = existsSync(llmsPath) ? readFileSync(llmsPath, "utf8") : "";
if (existsSync(llmsPath)) {
  const llmsExpectedEntries = [
    ["site title heading", "# Michael Rico | Threat Intelligence & Detection Engineering"],
    [
      "site summary blockquote",
      "> I’m Michael Rico. I build open-source security tools in Chicago. See how I evaluate AI-generated threat reports before I use them to write detections.",
    ],
    ["author identity", "Author: Michael Rico (https://ricomanifesto.com/) | GitHub: https://github.com/ricomanifesto | LinkedIn: https://www.linkedin.com/in/ricomanifesto | X: https://x.com/ricomanifesto"],
    ["Projects section", "## Projects"],
    ["Newsletter section", "## Newsletter"],
    [
      "Security & GRC Notes newsletter entry",
      `[Security & GRC Notes](${newsletterWritingPost.newsletterUrl})`,
    ],
    ["newsletter privacy notice URL", newsletterWritingPost.newsletterPrivacyUrl],
    ["Machine-Readable Feeds and Endpoints section", "## Machine-Readable Feeds and Endpoints"],
    ["Just-in-time triage orientation subsection", "### Just-in-Time Triage and Trend Endpoints"],
    ["Writing section", "## Writing"],
    ["SentrySearch evaluation page", sentrySearchCaseStudy.url],
    ["SentrySearch evaluation Markdown twin", `${siteUrl}/projects/sentrysearch/llm-evaluation.md`],
    ["SentrySearch sample link in project entry", "Sample: https://sentrysearch.ricomanifesto.com/sample"],
    ["SentrySearch sandbox link in project entry", "Sandbox: https://sentrysearch.ricomanifesto.com/sandbox"],
    [
      "SentrySearch pinned test link in project entry",
      `Test: https://github.com/ricomanifesto/SentrySearch/blob/${sentrySearchEvidenceRevision}/tests/test_llm_evaluation.py#L775-L804`,
    ],
    ["SentryDigest LLM context index", "https://sentrydigest.ricomanifesto.com/llms.txt"],
    ["SentryDigest latest issue Markdown twin", "https://sentrydigest.ricomanifesto.com/index.md"],
    ["SentryDigest structured digest bundle JSON", "https://sentrydigest.ricomanifesto.com/digest-bundle.json"],
    ["SentryDigest RSS feed", "https://sentrydigest.ricomanifesto.com/feed.xml"],
    ["SentryDigest JSON feed", "https://sentrydigest.ricomanifesto.com/news-data.json"],
    ["SentryDigest SentryInsight context JSON", "https://sentrydigest.ricomanifesto.com/sentryinsight-context.json"],
    ["SentryDigest GRCInsight context JSON", "https://sentrydigest.ricomanifesto.com/grcinsight-context.json"],
    ["SentryDigest 30-day prior coverage connections JSON", "https://sentrydigest.ricomanifesto.com/connections-30d.json"],
    ["SentryDigest reporting connections contract v1 JSON", "https://sentrydigest.ricomanifesto.com/contracts/reporting-connections-v1.json"],
    ["SentryDigest active exploitation signals JSON", "https://sentrydigest.ricomanifesto.com/cve-signals.json"],
    ["SentryDigest exploitation signals contract v1 JSON", "https://sentrydigest.ricomanifesto.com/contracts/exploitation-signals-v1.json"],
    ["SentryInsight LLM context index", "https://sentryinsight.ricomanifesto.com/llms.txt"],
    ["SentryInsight Markdown report", "https://sentryinsight.ricomanifesto.com/index.md"],
    ["SentryInsight current findings JSON", "https://sentryinsight.ricomanifesto.com/current-findings.json"],
    ["SentryInsight reports index JSON", "https://sentryinsight.ricomanifesto.com/reports/index.json"],
    ["SentryInsight 30-day exploitation trends JSON", "https://sentryinsight.ricomanifesto.com/reports/trends.json"],
    ["GRCInsight LLM context index", "https://grcinsight.ricomanifesto.com/llms.txt"],
    ["GRCInsight Markdown report", "https://grcinsight.ricomanifesto.com/index.md"],
    ["GRCInsight current findings JSON", "https://grcinsight.ricomanifesto.com/current-findings.json"],
    ["GRCInsight control-area trends JSON", "https://grcinsight.ricomanifesto.com/control-trends.json"],
    ["GRCInsight evidence manifest JSON", "https://grcinsight.ricomanifesto.com/evidence-manifest.json"],
    ["GRCInsight publication journal JSON", "https://grcinsight.ricomanifesto.com/publication-history.json"],
    ["SentrySearch LLM context index", "https://sentrysearch.ricomanifesto.com/llms.txt"],
    ["SentrySearch public sample Markdown twin", "https://sentrysearch.ricomanifesto.com/sample.md"],
    ["SentrySearch public sample", "https://sentrysearch.ricomanifesto.com/sample"],
    ["SentrySearch interactive sandbox", "https://sentrysearch.ricomanifesto.com/sandbox"],
    ["SentrySearch triage orientation sandbox link", "[SentrySearch sandbox](https://sentrysearch.ricomanifesto.com/sandbox)"],
    ["Security & GRC Notes LLM context index", "https://newsletter.ricomanifesto.com/llms.txt"],
    ["Security & GRC Notes triage orientation link", "[Security & GRC Notes llms.txt](https://newsletter.ricomanifesto.com/llms.txt)"],
    ["Rico Manifesto Writing RSS", `${siteUrl}/rss.xml`],
    ["Rico Manifesto XML Sitemap", `${siteUrl}/sitemap.xml`],
    ["newsletter article URL", newsletterWritingPost.url],
    [
      "newsletter article Markdown twin",
      newsletterWritingPost.markdownUrl,
    ],
    ["newsletter article date", newsletterWritingPost.publishedAt],
    ["architecture field note URL", architectureWritingPost.url],
    ["architecture field note Markdown twin", architectureWritingPost.markdownUrl],
    ["architecture field note date", architectureWritingPost.publishedAt],
  ];

  for (const { slug, claim, repository } of projectPages) {
    llmsExpectedEntries.push(
      [`${slug} canonical URL`, `${siteUrl}/projects/${slug}/`],
      [`${slug} Markdown twin`, `${siteUrl}/projects/${slug}.md`],
      [`${slug} repository URL`, repository],
      [`${slug} description`, claim],
    );
  }

  for (const [label, expected] of llmsExpectedEntries) {
    if (!llmsOutput.includes(expected)) {
      failures.push(`llms.txt is missing ${label}: ${expected}`);
    }
  }

  for (const marker of retiredProjectMarkers) {
    if (llmsOutput.toLowerCase().includes(marker.toLowerCase())) {
      failures.push(`llms.txt contains retired project marker: ${marker}`);
    }
  }

  if (/Tech stack:|Programming languages:/i.test(llmsOutput)) {
    failures.push("llms.txt unexpectedly contains tech stack or programming language listings");
  }
}

const publishedWritingArticlePaths = walkFiles(join(dist, "writing"))
  .filter((artifactPath) => artifactPath.endsWith(`${sep}index.html`) && artifactPath !== writingArchivePath)
  .sort();
const writingArchiveOutput = existsSync(writingArchivePath) ? readFileSync(writingArchivePath, "utf8") : "";
const sitemapOutput = existsSync(sitemapPath) ? readFileSync(sitemapPath, "utf8") : "";
const rssOutput = existsSync(rssPath) ? readFileSync(rssPath, "utf8") : "";
const sitemapEntries = Array.from(sitemapOutput.matchAll(/<url>[\s\S]*?<\/url>/g), ([entry]) => entry);

if (publishedWritingArticlePaths.length === 0) {
  failures.push("Writing build has no published article routes");
}

for (const articlePath of publishedWritingArticlePaths) {
  const relativeArticlePath = relative(dist, articlePath).split(sep).join("/");
  const routePath = `/${relativeArticlePath.replace(/index\.html$/, "")}`;
  const articleUrl = `${siteUrl}${routePath}`;
  const article = readFileSync(articlePath, "utf8");

  for (const [label, pattern] of [
    ["heading", /<h1(?:\s[^>]*)?>[^<]+<\/h1>/],
    ["canonical URL", new RegExp(`<link rel="canonical" href="${escapeRegExp(articleUrl)}">`)],
    ["article Open Graph type", /<meta property="og:type" content="article">/],
    ["published date", /<meta property="article:published_time" content="[^"]+">/],
    ["social image alt", /<meta property="og:image:alt" content="[^"]+">/],
    ["BlogPosting structured data", /"@type":"BlogPosting"/],
    ["visible author link", /By <a[^>]*href="\/"[^>]*rel="author"[^>]*>Michael Rico<\/a>/],
    ["post-essay newsletter callout", /class="writing-newsletter-callout"/],
    ["post-essay newsletter heading", /Security &amp; GRC Notes/],
    ["post-essay newsletter subscribe link", /<a[^>]*href="https:\/\/newsletter\.ricomanifesto\.com\/"[^>]*class="writing-newsletter-link"[^>]*>[\s\S]*?Subscribe by email/],
  ]) {
    if (!pattern.test(article)) {
      failures.push(`${routePath} is missing ${label}`);
    }
  }

  if (article.includes("<astro-island")) {
    failures.push(`${routePath} unexpectedly hydrates client JavaScript`);
  }

  const socialImageUrl = article.match(/<meta property="og:image" content="([^"]+)">/)?.[1];
  if (!socialImageUrl?.startsWith(`${siteUrl}/`)) {
    failures.push(`${routePath} does not use a first-party social image`);
  } else {
    const socialImagePath = new URL(socialImageUrl).pathname.replace(/^\//, "");
    requireFile(join(dist, socialImagePath), `${routePath} social image`);

    if (!article.includes(`"image":"${socialImageUrl}"`)) {
      failures.push(`${routePath} BlogPosting image does not match Open Graph`);
    }
  }

  if (!writingArchiveOutput.includes(`href="${routePath}"`)) {
    failures.push(`Writing archive is missing ${routePath}`);
  }

  if (!sitemapOutput.includes(`<loc>${articleUrl}</loc>`)) {
    failures.push(`Sitemap is missing ${articleUrl}`);
  } else {
    const sitemapEntry = sitemapEntries.find((entry) => entry.includes(`<loc>${articleUrl}</loc>`));
    const articleDate = article.match(/"dateModified":"([^"]+)"/)?.[1]
      ?? article.match(/"datePublished":"([^"]+)"/)?.[1];

    if (!articleDate || !sitemapEntry?.includes(`<lastmod>${articleDate}</lastmod>`)) {
      failures.push(`Sitemap modification date does not match ${routePath}`);
    }
  }

  if (!rssOutput.includes(articleUrl)) {
    failures.push(`RSS is missing ${articleUrl}`);
  }

  const articleSlug = routePath.replace(/^\/writing\/|\/$/g, "");
  const articleMarkdownPathRel = `/writing/${articleSlug}.md`;
  const articleMarkdownUrl = `${siteUrl}${articleMarkdownPathRel}`;
  const articleMarkdownPath = join(dist, "writing", `${articleSlug}.md`);
  requireFile(articleMarkdownPath, `${routePath} Markdown twin`);

  if (!article.includes(`<link rel="alternate" type="text/markdown" title="Markdown version" href="${articleMarkdownPathRel}">`)) {
    failures.push(`${routePath} is missing Markdown twin alternate link ${articleMarkdownPathRel}`);
  }

  if (existsSync(articleMarkdownPath)) {
    const articleMarkdown = readFileSync(articleMarkdownPath, "utf8");
    for (const [label, pattern] of [
      ["Markdown title heading", /^# .+/m],
      ["author attribution", /^By Michael Rico$/m],
      ["published ISO date", /^Published: \d{4}-\d{2}-\d{2}$/m],
      ["canonical URL", new RegExp(`^Canonical URL: ${escapeRegExp(articleUrl)}$`, "m")],
    ]) {
      if (!pattern.test(articleMarkdown)) {
        failures.push(`${routePath} Markdown twin is missing ${label}`);
      }
    }
  }

  if (llmsOutput && (!llmsOutput.includes(articleUrl) || !llmsOutput.includes(articleMarkdownUrl))) {
    failures.push(`llms.txt is missing ${routePath} or its Markdown twin ${articleMarkdownUrl}`);
  }
}

const caseStudyPath = join(dist, sentrySearchCaseStudy.path);
if (existsSync(caseStudyPath)) {
  const caseStudy = readFileSync(caseStudyPath, "utf8");
  const expectations = [
    ["title", `<title>${sentrySearchCaseStudy.title} | SentrySearch | Michael Rico</title>`],
    ["meta description", `<meta name="description" content="${sentrySearchCaseStudy.description}">`],
    ["heading", `<h1>${sentrySearchCaseStudy.title}</h1>`],
    ["visible author link", 'By <a href="/" rel="author" class="writing-author-link">Michael Rico</a>'],
    ["canonical URL", `rel="canonical" href="${sentrySearchCaseStudy.url}"`],
    ["Markdown twin alternate link", '<link rel="alternate" type="text/markdown" title="Markdown version" href="/projects/sentrysearch/llm-evaluation.md">'],
    ["opening lead", "There’s a test in SentrySearch where the section on forensic artifacts passes three out of six checks."],
    ["narrative checks heading", "<h2>Which checks did it fail?</h2>"],
    ["narrative model boundary heading", "<h2>What I’ll let the model decide</h2>"],
    ["narrative evaluator quality heading", "<h2>How do I know the evaluator is any good?</h2>"],
    ["technical implementation heading", "<h2>How this is implemented in SentrySearch</h2>"],
    ["evaluation contract subheading", "<h3>The evaluation contract</h3>"],
    ["bounded parallel subheading", "<h3>Bounded parallel validation</h3>"],
    ["calibration subheading", "<h3>Calibration and regression checks</h3>"],
    ["inspectable output subheading", "<h3>Inspectable output</h3>"],
    ["webSearchSources admissibility detail", "<code>webSearchSources</code>"],
    ["calibration reviewable verdict", "<code>reviewable</code>"],
    ["calibration needs_attention verdict", "<code>needs_attention</code>"],
    ["claim boundary", "What this proves and what it does not"],
    ["visible evidence vintage", `Evidence pinned at <a href="https://github.com/ricomanifesto/SentrySearch/commit/${sentrySearchEvidenceRevision}"`],
    ["short evidence revision", `>${sentrySearchEvidenceShortRevision}</code>`],
    ["structured evidence revision", `"version":"${sentrySearchEvidenceRevision}"`],
    ["structured data", 'type="application/ld+json"'],
    ["structured data OG image", `"image":"${siteUrl}/images/projects/sentrysearch-llm-evaluation-og.png"`],
    ["Open Graph case study OG card", `<meta property="og:image" content="${siteUrl}/images/projects/sentrysearch-llm-evaluation-og.png">`],
    ["Open Graph image type", '<meta property="og:image:type" content="image/png">'],
    ["Open Graph image width", '<meta property="og:image:width" content="1200">'],
    ["Open Graph image height", '<meta property="og:image:height" content="630">'],
    ["Twitter case study OG card", `<meta name="twitter:image" content="${siteUrl}/images/projects/sentrysearch-llm-evaluation-og.png">`],
    ["accessible repository link", "View SentrySearch repository"],
    ["interactive sandbox action link", 'href="https://sentrysearch.ricomanifesto.com/sandbox"'],
    ["blocker-set preservation wording", "without introducing any new blocking failure"],
  ];

  if (caseStudy.includes("<astro-island")) {
    failures.push("SentrySearch case study must not ship <astro-island> client hydration");
  }

  checkInteractiveFigures(
    caseStudy,
    "SentrySearch case study",
    [
      {
        id: "blocking-gate",
        alt: "Blocking versus advisory check comparison for forensic artifacts: original 3 of 6 section kept with zero blocking failures versus rewritten 4 of 6 candidate rejected for introducing a blocking failure",
      },
      {
        id: "judge-calibration",
        alt: "Evaluator and analyst calibration comparison: separate automated gate and analyst review streams exclude unreviewed reports and isolate false-pass reports cleared by the gate and flagged by an analyst",
      },
    ],
    ["concrete-artifacts", "false_pass", "unreviewed"],
  );

  for (const [label, expected] of [
    ["Concrete forensic artifacts label", "Concrete forensic artifacts"],
    ["build_judge_calibration label", "build_judge_calibration"],
    ["false_pass_rate label", "false_pass_rate"],
    ["uncalibrated_evaluated_count label", "uncalibrated_evaluated_count"],
  ]) {
    expectations.push([label, expected]);
  }

  for (const evidenceUrl of sentrySearchCaseStudy.evidenceUrls) {
    expectations.push(["commit-pinned public evidence", `href="${evidenceUrl}"`]);
  }

  const movingSentrySearchRef = /https:\/\/github\.com\/ricomanifesto\/SentrySearch\/blob\/(?:main|master)\//;
  if (movingSentrySearchRef.test(caseStudy)) {
    failures.push("SentrySearch case study uses a moving branch evidence link");
  }

  for (const [label, expected] of expectations) {
    if (!caseStudy.includes(expected)) {
      failures.push(`SentrySearch case study is missing ${label}`);
    }
  }
}

const caseStudyMarkdownPath = join(dist, "projects", "sentrysearch", "llm-evaluation.md");
if (existsSync(caseStudyMarkdownPath)) {
  const caseStudyMarkdown = readFileSync(caseStudyMarkdownPath, "utf8");
  const markdownExpectations = [
    ["heading", `# ${sentrySearchCaseStudy.title}`],
    ["author attribution", "- Author: [Michael Rico](https://ricomanifesto.com/)"],
    ["canonical URL", `Canonical URL: ${sentrySearchCaseStudy.url}`],
    ["opening lead", "There’s a test in SentrySearch where the section on forensic artifacts passes three out of six checks."],
    ["narrative checks heading", "## Which checks did it fail?"],
    ["blocking-gate diagram image", "![Blocking versus advisory check comparison for forensic artifacts: original 3 of 6 section kept with zero blocking failures versus rewritten 4 of 6 candidate rejected for introducing a blocking failure](/images/projects/sentrysearch-blocking-gate.svg)"],
    ["narrative model boundary heading", "## What I’ll let the model decide"],
    ["narrative evaluator quality heading", "## How do I know the evaluator is any good?"],
    ["calibration diagram image", "![Evaluator and analyst calibration comparison: separate automated gate and analyst review streams exclude unreviewed reports and isolate false-pass reports cleared by the gate and flagged by an analyst](/images/projects/sentrysearch-judge-calibration.svg)"],
    ["technical implementation heading", "## How this is implemented in SentrySearch"],
    ["evaluation contract subheading", "### The evaluation contract"],
    ["bounded parallel subheading", "### Bounded parallel validation"],
    ["calibration subheading", "### Calibration and regression checks"],
    ["inspectable output subheading", "### Inspectable output"],
    ["claim boundary", "What this proves and what it does not"],
    ["interactive sandbox metadata", "- Interactive sandbox: https://sentrysearch.ricomanifesto.com/sandbox"],
    ["blocker-set preservation wording", "without introducing any new blocking failure"],
    ["evidence revision", sentrySearchEvidenceRevision],
    ["short evidence revision", sentrySearchEvidenceShortRevision],
    ...sentrySearchCaseStudy.evidenceUrls.map((evidenceUrl) => [
      "commit-pinned public evidence",
      evidenceUrl,
    ]),
  ];

  const movingSentrySearchRef = /https:\/\/github\.com\/ricomanifesto\/SentrySearch\/blob\/(?:main|master)\//;
  if (movingSentrySearchRef.test(caseStudyMarkdown)) {
    failures.push("SentrySearch case study Markdown twin uses a moving branch evidence link");
  }

  if (caseStudyMarkdown.includes("<picture")) {
    failures.push("SentrySearch case study Markdown twin must not include <picture> markup");
  }

  for (const [label, expected] of markdownExpectations) {
    if (!caseStudyMarkdown.includes(expected)) {
      failures.push(`SentrySearch case study Markdown twin is missing ${label}`);
    }
  }
}

for (const { slug, name, title, pageTitle, claim, htmlOpening, markdownOpening, trust, repository, evidence, sampleReport, interactiveSandbox, pinnedTest } of projectPages) {
  const projectPath = join(dist, "projects", slug, "index.html");

  if (!existsSync(projectPath)) {
    continue;
  }

  const projectPage = readFileSync(projectPath, "utf8");
  const expectedCanonical = `${siteUrl}/projects/${slug}/`;

  if (projectPage.includes("<astro-island")) {
    failures.push(`/projects/${slug}/ unexpectedly hydrates client JavaScript`);
  }

  const detailWebpPattern = new RegExp(
    `<picture>[\\s\\S]*?<source(?=[^>]*data-theme-media="dark")(?=[^>]*media="\\(prefers-color-scheme: dark\\)")(?=[^>]*type="image/webp")(?=[^>]*srcset="/images/${escapeRegExp(name)}-dark-640\\.webp 640w, /images/${escapeRegExp(name)}-dark-1280\\.webp 1280w")(?=[^>]*sizes="[^"]+")[^>]*>[\\s\\S]*?<source(?=[^>]*type="image/webp")(?=[^>]*srcset="/images/${escapeRegExp(name)}-640\\.webp 640w, /images/${escapeRegExp(name)}-1280\\.webp 1280w")(?=[^>]*sizes="[^"]+")[^>]*>[\\s\\S]*?<img(?=[^>]*src="/images/${escapeRegExp(name)}\\.jpg")(?=[^>]*loading="eager")(?=[^>]*decoding="async")(?=[^>]*fetchpriority="high")[^>]*>[\\s\\S]*?</picture>`,
    "i",
  );
  if (!detailWebpPattern.test(projectPage)) {
    failures.push(`${slug} project page is missing theme-adaptive dark/light WebP <picture> with fetchpriority="high"`);
  }

  for (const [label, expected] of [
    ["title", `<title>${pageTitle}</title>`],
    ["heading", `<h1>${title}</h1>`],
    ["visible author link", 'By <a href="/" rel="author" class="writing-author-link">Michael Rico</a>'],
    ["current project opening", htmlOpening ?? claim],
    ["canonical URL", `rel="canonical" href="${expectedCanonical}"`],
    ["Open Graph project OG card", `<meta property="og:image" content="${siteUrl}/images/projects/${slug}-og.png">`],
    ["Open Graph image type", '<meta property="og:image:type" content="image/png">'],
    ["Open Graph image width", '<meta property="og:image:width" content="1200">'],
    ["Open Graph image height", '<meta property="og:image:height" content="630">'],
    ["Twitter project OG card", `<meta name="twitter:image" content="${siteUrl}/images/projects/${slug}-og.png">`],
    ["Markdown twin alternate link", `<link rel="alternate" type="text/markdown" title="Markdown version" href="/projects/${slug}.md">`],
    ["repository link", `href="${repository}"`],
    ["evidence link", `href="${evidence}"`],
    ...(sampleReport ? [["sample report link", `href="${sampleReport}"`]] : []),
    ...(interactiveSandbox ? [["interactive sandbox link", `href="${interactiveSandbox}"`]] : []),
    ...(pinnedTest ? [["pinned test link", `href="${pinnedTest}"`]] : []),
    ["structured data", 'type="application/ld+json"'],
    ["case study story surface contract", 'data-contract="Portfolio.CaseStudyStory.v1"'],
    ["evidence link surface contract", 'data-contract="Portfolio.EvidenceLink.v1"'],
  ]) {
    if (!projectPage.includes(expected)) {
      failures.push(`${slug} project page is missing ${label}`);
    }
  }
  if (trust && !new RegExp(`<dt>Why it can be trusted</dt>\\s*<dd>${escapeRegExp(trust)}</dd>`).test(projectPage)) {
    failures.push(`${slug} project page is missing current trust contract`);
  }
  if (projectPage.includes('data-contract="Portfolio.CaseStudyStory.v1"')) {
    observedSurfaceContracts.add("Portfolio.CaseStudyStory.v1");
  }
  if (projectPage.includes('data-contract="Portfolio.EvidenceLink.v1"')) {
    observedSurfaceContracts.add("Portfolio.EvidenceLink.v1");
  }

  if (projectPage.includes("project-detail-tech") || projectPage.includes('aria-label="Technologies"')) {
    failures.push(`${slug} project page unexpectedly retains technology stack markup`);
  }

  const projectStructuredDataMatch = projectPage.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
  const projectSchema = projectStructuredDataMatch
    ? JSON.parse(projectStructuredDataMatch[1])["@graph"]?.find(
      (entry) => entry["@type"] === "SoftwareSourceCode",
    )
    : null;
  if (!projectSchema || projectSchema.codeRepository !== repository) {
    failures.push(`${slug} project page structured SoftwareSourceCode metadata is missing or mismatched`);
  } else if ("programmingLanguage" in projectSchema) {
    failures.push(`${slug} project page structured data unexpectedly retains programmingLanguage`);
  }

  for (const marker of retiredProjectMarkers) {
    if (projectPage.toLowerCase().includes(marker.toLowerCase())) {
      failures.push(`${slug} project page contains retired project marker: ${marker}`);
    }
  }

  const projectMarkdownPath = join(dist, "projects", `${slug}.md`);
  if (existsSync(projectMarkdownPath)) {
    const projectMarkdown = readFileSync(projectMarkdownPath, "utf8");
    const expectedEvidenceUrl = evidence.startsWith("/") ? `${siteUrl}${evidence}` : evidence;

    for (const [label, expected] of [
      ["heading", `# ${name}: ${title}`],
      ["author attribution", "- Author: [Michael Rico](https://ricomanifesto.com/)"],
      ["canonical URL", `Canonical URL: ${expectedCanonical}`],
      ["repository link", `Repository: ${repository}`],
      ["current project opening", markdownOpening ?? claim],
      ...(trust ? [["current trust contract", `- Why it can be trusted: ${trust}`]] : []),
      ["evidence link", expectedEvidenceUrl],
      ...(sampleReport ? [["sample report link", sampleReport]] : []),
      ...(interactiveSandbox ? [["interactive sandbox link", interactiveSandbox]] : []),
      ...(pinnedTest ? [["pinned test link", pinnedTest]] : []),
    ]) {
      if (!projectMarkdown.includes(expected)) {
        failures.push(`${slug} project Markdown twin is missing ${label}`);
      }
    }

    if (/Tech stack:|Programming languages:/i.test(projectMarkdown)) {
      failures.push(`${slug} project Markdown twin unexpectedly contains tech stack or programming language lines`);
    }

    if (projectMarkdown.includes("<picture")) {
      failures.push(`${slug} project Markdown twin unexpectedly contains raw <picture HTML`);
    }

    for (const marker of retiredProjectMarkers) {
      if (projectMarkdown.toLowerCase().includes(marker.toLowerCase())) {
        failures.push(`${slug} project Markdown twin contains retired project marker: ${marker}`);
      }
    }
  }
}

if (existsSync(sourceContentPath)) {
  const sourceContent = readFileSync(sourceContentPath, "utf8");
  const imagePaths = Array.from(sourceContent.matchAll(/image:\s*\{[\s\S]*?src:\s*"([^"]+)"/g)).map(
    (match) => match[1],
  );
  const hasProjectImageMetadata = /image:\s*\{/.test(sourceContent);

  if (hasProjectImageMetadata && imagePaths.length === 0) {
    failures.push("No project images found in portfolio content");
  }

  for (const imagePath of imagePaths) {
    const relativeImage = imagePath.replace(/^\//, "");
    requireFile(join(dist, relativeImage), `project image ${imagePath}`);
    const baseImage = relativeImage.replace(/\.jpg$/i, "");
    requireFile(join(dist, `${baseImage}-640.webp`), `responsive 640w WebP for ${imagePath}`);
    requireFile(join(dist, `${baseImage}-1280.webp`), `responsive 1280w WebP for ${imagePath}`);
    requireFile(join(dist, `${baseImage}-dark.jpg`), `dark project image for ${imagePath}`);
    requireFile(join(dist, `${baseImage}-dark-640.webp`), `responsive dark 640w WebP for ${imagePath}`);
    requireFile(join(dist, `${baseImage}-dark-1280.webp`), `responsive dark 1280w WebP for ${imagePath}`);
  }
}

const builtHtmlFiles = walkFiles(dist)
  .filter((filePath) => filePath.toLowerCase().endsWith(".html"))
  .sort();
if (builtHtmlFiles.length < 9) {
  failures.push(`Expected at least 9 built HTML pages, found ${builtHtmlFiles.length}`);
}
for (const htmlPath of builtHtmlFiles) {
  const relPath = relative(dist, htmlPath).split(sep).join("/");
  const html = readFileSync(htmlPath, "utf8");
  const head = html.match(/<head\b[^>]*>([\s\S]*?)<\/head>/i)?.[1] ?? "";

  if (!/<meta\s+name="color-scheme"\s+content="light dark"\s*\/?>/.test(head)) {
    failures.push(`${relPath} is missing light/dark color-scheme meta`);
  }
  if (!head.includes('localStorage.getItem("theme")') || !head.includes("document.documentElement.dataset.theme")) {
    failures.push(`${relPath} is missing the no-flash inline theme script in <head>`);
  }
  if (!/<button\b(?=[^>]*\bid="theme-toggle")(?=[^>]*\btype="button")(?=[^>]*\baria-label="Toggle color theme")[^>]*>/.test(html)) {
    failures.push(`${relPath} is missing the accessible #theme-toggle button`);
  }
  if (html.includes("<astro-island")) {
    failures.push(`${relPath} contains an <astro-island>; every page must render without client hydration`);
  }
  if (!html.includes('localStorage.setItem("theme"')) {
    failures.push(`${relPath} is missing the theme toggle persistence script`);
  }
  if (!html.includes('source[data-theme-media="dark"]')) {
    failures.push(`${relPath} is missing the theme-adaptive <picture> media sync script`);
  }

  for (const thirdPartyFontHost of ["fonts.googleapis.com", "fonts.gstatic.com"]) {
    if (html.includes(thirdPartyFontHost)) {
      failures.push(`${relPath} still references third-party font host: ${thirdPartyFontHost}`);
    }
  }

  const preloadLinks = Array.from(head.matchAll(/<link\b[^>]*>/gi))
    .map((match) => ({ tag: match[0], index: match.index ?? -1 }))
    .filter(({ tag }) => (
      /\brel=["']preload["']/i.test(tag)
      && /\bas=["']font["']/i.test(tag)
      && /\btype=["']font\/woff2["']/i.test(tag)
      && /\bcrossorigin(?:\b|=)/i.test(tag)
    ))
    .map(({ tag, index }) => ({
      href: tag.match(/\bhref=["']([^"']+)["']/i)?.[1] ?? "",
      index,
    }))
    .filter(({ href }) => /^\/_astro\/[^"']+\.woff2$/i.test(href));

  const robotoSlabPreload = preloadLinks.find(({ href }) => /roboto-slab-latin-site-500-.*\.woff2$/i.test(href));
  const openSansPreload = preloadLinks.find(({ href }) => /open-sans-latin-site-.*\.woff2$/i.test(href));

  if (!robotoSlabPreload) {
    failures.push(`${relPath} is missing the small Roboto Slab WOFF2 preload link in <head>`);
  }
  if (!openSansPreload) {
    failures.push(`${relPath} is missing the small Open Sans WOFF2 preload link in <head>`);
  }

  const metadataIndexes = [
    head.search(/<meta\b[^>]*\bproperty=["']og:/i),
    head.search(/<meta\b[^>]*\bname=["']twitter:/i),
    head.search(/<script\b[^>]*\btype=["']application\/ld\+json["']/i),
  ].filter((index) => index >= 0);
  const firstMetadataIndex = metadataIndexes.length > 0 ? Math.min(...metadataIndexes) : -1;

  for (const { href, index } of preloadLinks) {
    requireFile(join(dist, href.replace(/^\//, "")), `${relPath} preloaded font ${href}`);
    if (firstMetadataIndex >= 0 && index > firstMetadataIndex) {
      failures.push(`${relPath} places font preload ${href} after Open Graph, Twitter, or JSON-LD metadata`);
    }
  }

  const moduleScriptSrcs = Array.from(
    html.matchAll(/<script\b(?=[^>]*\btype=["']module["'])[^>]*\bsrc=["']([^"']+)["'][^>]*>/gi),
    (match) => match[1],
  );
  const inlineModuleScripts = Array.from(
    html.matchAll(/<script\b(?=[^>]*\btype=["']module["'])(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi),
    (match) => match[1],
  );
  const hasPrefetchScript = inlineModuleScripts.some((script) => (
    script.includes("astro:page-load") && script.includes("prefetch")
  )) || moduleScriptSrcs.some((src) => {
    const assetPath = join(dist, src.replace(/^\//, ""));
    if (!existsSync(assetPath)) {
      return false;
    }
    const content = readFileSync(assetPath, "utf8");
    return content.includes("astro:page-load") && content.includes("prefetch");
  });
  if (!hasPrefetchScript) {
    failures.push(`${relPath} is missing the Astro hover/focus route prefetch script`);
  }
}

for (const [fileName, contracts] of [
  ["rss.js", [
    ["color-scheme meta", 'name="color-scheme" content="light dark"'],
    ["no-flash script", 'localStorage.getItem("theme")'],
    ["toggle button", 'id="theme-toggle"'],
    ["toggle accessible name", 'aria-label="Toggle color theme"'],
    ["persistence script", 'localStorage.setItem("theme"'],
  ]],
  ["rss.css", [
    ["dark media query", "prefers-color-scheme: dark"],
    ["light palette background", "#f3efe5"],
  ]],
]) {
  const builtPath = join(dist, fileName);
  if (!existsSync(builtPath)) continue;
  const built = readFileSync(builtPath, "utf8");
  for (const [label, expected] of contracts) {
    if (!built.includes(expected)) {
      failures.push(`Built ${fileName} is missing ${label}`);
    }
  }
}

failures.push(...checkSiteFonts(dist, walkFiles(dist)));

const builtCss = walkFiles(dist)
  .filter((filePath) => filePath.toLowerCase().endsWith(".css"))
  .map((filePath) => readFileSync(filePath, "utf8"))
  .join("\n");
for (const [label, pattern] of [
  ["light page background token", /--portfolio-page-background:\s*#f3efe5/i],
  ["light foreground token", /--portfolio-page-foreground:\s*#1a2637/i],
  ["light copy token", /--portfolio-copy:\s*#3c495b/i],
  ["light muted token", /--portfolio-muted:\s*#546072/i],
  ["light accent token", /--portfolio-accent:\s*#075caa/i],
  ["light matte token", /--portfolio-media-matte:\s*#dfd7c8/i],
  ["dark page background token", /--portfolio-page-background:\s*#11151b/i],
  ["prefers-color-scheme dark rule", /prefers-color-scheme:\s*dark/i],
  ["explicit dark theme selector", /\[data-theme=["']?dark["']?\]/i],
  ["explicit light theme selector", /\[data-theme=["']?light["']?\]/i],
]) {
  if (!pattern.test(builtCss)) {
    failures.push(`Built CSS is missing ${label}`);
  }
}

if (!Array.isArray(expectedSurfaceContracts) || expectedSurfaceContracts.length === 0) {
  failures.push("contracts/portfolio-primitives-v1.json is missing epistemic_surface_contracts.rico");
} else {
  for (const contractId of expectedSurfaceContracts) {
    if (!observedSurfaceContracts.has(contractId)) {
      failures.push(`Built output is missing epistemic surface contract: ${contractId}`);
    }
  }
}

if (failures.length > 0) {
  console.error(failures.join("\n"));
  process.exit(1);
}

console.log("Build output smoke check passed.");
