import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import ts from "typescript";

const LETTERBOX_EDGE_RATIO = 0.04;
const LETTERBOX_MAX_EDGE_RGB = 8;
const LETTERBOX_MAX_EDGE_STD_LUMA = 2.5;
const LETTERBOX_MAX_EDGE_SPREAD = 18;
const LETTERBOX_MIN_CENTER_CONTRAST = 12;
const LETTERBOX_MIN_CENTER_STD_LUMA = 8;
const PERIMETER_RING_RATIO = 0.08;
const PERIMETER_SAMPLE_WIDTH = 640;
const PERIMETER_SAMPLE_HEIGHT = 400;
const PERIMETER_MIN_HIGH_FREQ_TEXTURE = 1.1;
const PERIMETER_MIN_ADJACENT_DIFF = 1.5;
const CROSS_THEME_SAMPLE_WIDTH = 320;
const CROSS_THEME_SAMPLE_HEIGHT = 200;
const CROSS_THEME_MIN_EDGE_CORRELATION = 0.65;
const EDITORIAL_PERIMETER_DARK_MIN_LUMA = 22;
const EDITORIAL_PERIMETER_DARK_MAX_LUMA = 56;
const EDITORIAL_PERIMETER_DARK_MIN_COOL_OFFSET = 5.0;
const EDITORIAL_PERIMETER_LIGHT_MIN_LUMA = 175;
const EDITORIAL_PERIMETER_LIGHT_MIN_WARM_OFFSET = 10.0;

async function runSourceImageChecks() {
const root = process.cwd();
const componentsRoot = path.join(root, "src/components");
const portfolioPath = path.join(root, "src/content/portfolio.ts");
const projectsSectionPath = path.join(componentsRoot, "ProjectsSection.tsx");
const aboutMePath = path.join(componentsRoot, "AboutMe.tsx");
const headerPath = path.join(componentsRoot, "Header.tsx");
const projectDetailPagePath = path.join(root, "src/pages/projects/[slug].astro");
const sentrySearchEvaluationPagePath = path.join(root, "src/pages/projects/sentrysearch/llm-evaluation.astro");
const publicMarkdownPath = path.join(root, "src/lib/PublicMarkdown.ts");
const writingArticlePagePath = path.join(root, "src/pages/writing/[...slug].astro");
const faviconPath = path.join(root, "public/favicon.svg");
const portfolioSource = fs.readFileSync(portfolioPath, "utf8");
const projectsSectionSource = fs.readFileSync(projectsSectionPath, "utf8");
const aboutMeSource = fs.readFileSync(aboutMePath, "utf8");
const projectDetailPageSource = fs.readFileSync(projectDetailPagePath, "utf8");
const sentrySearchEvaluationPageSource = fs.readFileSync(sentrySearchEvaluationPagePath, "utf8");
const publicMarkdownSource = fs.readFileSync(publicMarkdownPath, "utf8");
const writingArticlePageSource = fs.readFileSync(writingArticlePagePath, "utf8");

const checks = [
  {
    label: "images use async decoding",
    pattern: /decoding="async"/,
  },
  {
    label: "images declare intrinsic dimensions",
    pattern: /width=(?:\{[^}]+\}|"[\d]+")/,
  },
  {
    label: "images declare intrinsic heights",
    pattern: /height=(?:\{[^}]+\}|"[\d]+")/,
  },
];

const failures = [];

const faviconSource = fs.readFileSync(faviconPath, "utf8");
if (!/data-mark="editorial-r-period"/.test(faviconSource)) {
  failures.push("favicon uses the editorial R period identity");
}

for (const color of ["#11151b", "#f1eee7", "#8db7df"]) {
  if (!faviconSource.includes(color)) {
    failures.push(`favicon includes the ${color} editorial palette token`);
  }
}

if (/#0a192f|#66b2ff/i.test(faviconSource)) {
  failures.push("favicon excludes the retired navy and electric-blue palette");
}

if (/\bstroke=|M11 13C|noise-to-signal/i.test(faviconSource)) {
  failures.push("favicon excludes the retired network-node geometry");
}

const socialCardPath = path.join(root, "public/brand/social-card.svg");
if (fs.existsSync(socialCardPath)) {
  const socialCardSource = fs.readFileSync(socialCardPath, "utf8");
  if (!socialCardSource.includes("Michael Rico · Rico Manifesto")) {
    failures.push('public/brand/social-card.svg includes "Michael Rico · Rico Manifesto"');
  }
  if (/Staff Threat Hunter/i.test(socialCardSource)) {
    failures.push('public/brand/social-card.svg excludes "Staff Threat Hunter"');
  }
}

const writingSocialCards = [
  { slug: "how-one-security-report-can-look-like-five", title: "How One Security Report Can Look Like Five" },
  { slug: "what-overwriting-state-hid-in-my-security-tools", title: "What Overwriting State" },
];

const writingSocialCardFiles = writingSocialCards.map(
  ({ slug }) => `brand/writing/${slug}.svg`,
);

const projectSocialCards = [
  {
    slug: "sentrysearch",
    title: "SentrySearch",
    footerLine: "THREAT PROFILES  ·  BINARY RUBRIC",
  },
  {
    slug: "sentrydigest",
    title: "SentryDigest",
    footerLine: "THREE-HOUR BRIEFINGS  ·  FEED HEALTH",
  },
  {
    slug: "sentryinsight",
    title: "SentryInsight",
    footerLine: "ACTIVE CVE EXPLOITATION  ·  FAIL-CLOSED",
  },
  {
    slug: "grcinsight",
    title: "GRCInsight",
    footerLine: "CONTROL MAPPING  ·  OUTCOME JOURNAL",
  },
];

const projectSocialCardFiles = projectSocialCards.map(
  ({ slug }) => `brand/projects/${slug}.svg`,
);

const caseStudySocialCards = [
  {
    slug: "sentrysearch-llm-evaluation",
    title: "Why I’d Keep the Version",
    footerLine: "BLOCKING GATE  ·  BINARY RUBRIC",
  },
];

const caseStudySocialCardFiles = caseStudySocialCards.map(
  ({ slug }) => `brand/projects/${slug}.svg`,
);

const projectSocialCardFooters = new Map(
  [...projectSocialCards, ...caseStudySocialCards].map(({ slug, footerLine }) => [
    `brand/projects/${slug}.svg`,
    footerLine,
  ]),
);

const socialCardTitles = new Map([
  ...writingSocialCards.map(({ slug, title }) => [`brand/writing/${slug}.svg`, title]),
  ...projectSocialCards.map(({ slug, title }) => [`brand/projects/${slug}.svg`, title]),
  ...caseStudySocialCards.map(({ slug, title }) => [`brand/projects/${slug}.svg`, title]),
]);

for (const relativeCardPath of [
  ...writingSocialCardFiles,
  ...projectSocialCardFiles,
  ...caseStudySocialCardFiles,
]) {
  const cardPath = path.join(root, "public", relativeCardPath);
  if (!fs.existsSync(cardPath)) {
    continue;
  }

  const cardName = path.basename(relativeCardPath);
  const cardSource = fs.readFileSync(cardPath, "utf8");
  const expectedTitle = socialCardTitles.get(relativeCardPath);
  if (expectedTitle && !cardSource.includes(expectedTitle)) {
    failures.push(`${cardName} includes canonical title "${expectedTitle}"`);
  }
  if (!/data-mark="editorial-r-period"/.test(cardSource)) {
    failures.push(`${cardName} uses the editorial R period identity`);
  }
  for (const color of ["#11151b", "#f1eee7", "#8db7df"]) {
    if (!cardSource.includes(color)) {
      failures.push(`${cardName} includes the ${color} editorial palette token`);
    }
  }
  if (/#0a192f|#66b2ff/i.test(cardSource)) {
    failures.push(`${cardName} excludes the retired navy and electric-blue palette`);
  }
  const expectedFooterLine = projectSocialCardFooters.get(relativeCardPath);
  if (expectedFooterLine) {
    const actualFooterLine = cardSource.match(/<text[^>]*y="510"[^>]*>([^<]+)<\/text>/)?.[1] ?? "";
    if (actualFooterLine !== expectedFooterLine) {
      failures.push(
        `${cardName} blue footer line must be "${expectedFooterLine}" without tech stack terms (found "${actualFooterLine}")`,
      );
    }
  }
  if (relativeCardPath === "brand/writing/how-one-security-report-can-look-like-five.svg") {
    if (!cardSource.includes('<title id="title">How One Security Report Can Look Like Five</title>')) {
      failures.push(`${cardName} includes exact <title> "How One Security Report Can Look Like Five"`);
    }
    if (!cardSource.includes("Security &amp; GRC Notes: evening")) {
      failures.push(`${cardName} includes evening cadence subtitle wording`);
    }
    if (!cardSource.includes("SOURCES · EVENING")) {
      failures.push(`${cardName} includes "SOURCES · EVENING" panel label`);
    }
    if (/\bdaily\b/i.test(cardSource)) {
      failures.push(`${cardName} excludes obsolete daily wording`);
    }
  }
}

const requiredBrandFiles = [
  "favicon.svg",
  "favicon.ico",
  "safari-pinned-tab.svg",
  "site.webmanifest",
  "brand/social-card.svg",
  ...writingSocialCardFiles,
  ...projectSocialCardFiles,
  ...caseStudySocialCardFiles,
];

const writingOgImages = writingSocialCards.map(({ slug }) => ({
  src: `images/writing/${slug}.png`,
  width: 1200,
  height: 630,
  type: "png",
  maxBytes: 200 * 1024,
  maxBitDepth: 8,
  minMeanBrightness: 12,
  maxMeanBrightness: 55,
}));

const projectOgImages = projectSocialCards.map(({ slug }) => ({
  src: `images/projects/${slug}-og.png`,
  width: 1200,
  height: 630,
  type: "png",
  maxBytes: 200 * 1024,
  maxBitDepth: 8,
  minMeanBrightness: 12,
  maxMeanBrightness: 55,
}));

const caseStudyOgImages = caseStudySocialCards.map(({ slug }) => ({
  src: `images/projects/${slug}-og.png`,
  width: 1200,
  height: 630,
  type: "png",
  maxBytes: 200 * 1024,
  maxBitDepth: 8,
  minMeanBrightness: 12,
  maxMeanBrightness: 55,
}));

const requiredBrandImages = [
  { src: "apple-touch-icon.png", width: 180, height: 180 },
  { src: "icons/icon-192.png", width: 192, height: 192 },
  { src: "icons/icon-512.png", width: 512, height: 512 },
  { src: "icons/icon-512-maskable.png", width: 512, height: 512 },
  { src: "images/social-card.png", width: 1200, height: 630 },
  ...writingOgImages.map(({ src, width, height }) => ({ src, width, height })),
  ...projectOgImages.map(({ src, width, height }) => ({ src, width, height })),
  ...caseStudyOgImages.map(({ src, width, height }) => ({ src, width, height })),
  { src: "images/profile.jpg", width: 384, height: 480 },
  { src: "images/profile-384.webp", width: 384, height: 480 },
];

const requiredEditorialDiagrams = [
  { src: "images/writing/causal-state-binding.svg", width: 920, height: 536, theme: "light", mobile: false },
  { src: "images/writing/causal-state-binding-dark.svg", width: 920, height: 536, theme: "dark", mobile: false },
  { src: "images/writing/causal-state-binding-mobile.svg", width: 380, height: 764, theme: "light", mobile: true },
  { src: "images/writing/causal-state-binding-dark-mobile.svg", width: 380, height: 764, theme: "dark", mobile: true },
  { src: "images/writing/pipeline-pruning.svg", width: 920, height: 556, theme: "light", mobile: false },
  { src: "images/writing/pipeline-pruning-dark.svg", width: 920, height: 556, theme: "dark", mobile: false },
  { src: "images/writing/pipeline-pruning-mobile.svg", width: 380, height: 724, theme: "light", mobile: true },
  { src: "images/writing/pipeline-pruning-dark-mobile.svg", width: 380, height: 724, theme: "dark", mobile: true },
  { src: "images/projects/sentrysearch-blocking-gate.svg", width: 920, height: 536, theme: "light", mobile: false, minFontSize: 11 },
  { src: "images/projects/sentrysearch-blocking-gate-dark.svg", width: 920, height: 536, theme: "dark", mobile: false, minFontSize: 11 },
  { src: "images/projects/sentrysearch-blocking-gate-mobile.svg", width: 380, height: 764, theme: "light", mobile: true, minFontSize: 12 },
  { src: "images/projects/sentrysearch-blocking-gate-dark-mobile.svg", width: 380, height: 764, theme: "dark", mobile: true, minFontSize: 12 },
  { src: "images/projects/sentrysearch-judge-calibration.svg", width: 920, height: 536, theme: "light", mobile: false, minFontSize: 11 },
  { src: "images/projects/sentrysearch-judge-calibration-dark.svg", width: 920, height: 536, theme: "dark", mobile: false, minFontSize: 11 },
  { src: "images/projects/sentrysearch-judge-calibration-mobile.svg", width: 380, height: 764, theme: "light", mobile: true, minFontSize: 12 },
  { src: "images/projects/sentrysearch-judge-calibration-dark-mobile.svg", width: 380, height: 764, theme: "dark", mobile: true, minFontSize: 12 },
];

const projectIllustrationAssets = [
  { src: "images/SentrySearch.jpg", width: 2048, height: 1280, maxBytes: 300 * 1024, theme: "light", minMeanBrightness: 180 },
  { src: "images/SentryDigest.jpg", width: 2048, height: 1280, maxBytes: 300 * 1024, theme: "light", minMeanBrightness: 180 },
  { src: "images/SentryInsight.jpg", width: 2048, height: 1280, maxBytes: 300 * 1024, theme: "light", minMeanBrightness: 180 },
  { src: "images/GRCInsight.jpg", width: 2048, height: 1280, maxBytes: 300 * 1024, theme: "light", minMeanBrightness: 180 },
];

const darkProjectIllustrationAssets = projectIllustrationAssets.map(({ src, width, height, maxBytes }) => ({
  src: src.replace(/\.jpg$/i, "-dark.jpg"),
  width,
  height,
  maxBytes,
  theme: "dark",
  maxMeanBrightness: 85,
}));

const allProjectIllustrationAssets = [
  ...projectIllustrationAssets,
  ...darkProjectIllustrationAssets,
];

const writingIllustrationAssets = [
  { src: "images/writing/causal-state-ledger.jpg", width: 2048, height: 1280, maxBytes: 300 * 1024, theme: "light", minMeanBrightness: 180 },
  { src: "images/writing/causal-state-ledger-dark.jpg", width: 2048, height: 1280, maxBytes: 300 * 1024, theme: "dark", maxMeanBrightness: 85 },
  { src: "images/writing/evening-notes.jpg", width: 2048, height: 1280, maxBytes: 300 * 1024, theme: "light", minMeanBrightness: 180 },
  { src: "images/writing/evening-notes-dark.jpg", width: 2048, height: 1280, maxBytes: 300 * 1024, theme: "dark", maxMeanBrightness: 85 },
];

const allEditorialIllustrationAssets = [
  ...allProjectIllustrationAssets,
  ...writingIllustrationAssets,
];

const editorialIllustrationWebpVariants = allEditorialIllustrationAssets.flatMap(({ src, theme }) => {
  const baseSrc = src.replace(/\.jpg$/i, "");
  return [
    { src: `${baseSrc}-640.webp`, width: 640, height: 400, type: "webp", maxBytes: 35 * 1024, theme },
    { src: `${baseSrc}-1280.webp`, width: 1280, height: 800, type: "webp", maxBytes: 85 * 1024, theme },
  ];
});

const rasterAssetBudgets = [
  { src: "images/profile.jpg", type: "jpg", maxBytes: 100 * 1024 },
  { src: "images/profile-384.webp", type: "webp", maxBytes: 25 * 1024 },
  { src: "apple-touch-icon.png", type: "png", maxBytes: 20 * 1024, maxBitDepth: 8 },
  { src: "icons/icon-192.png", type: "png", maxBytes: 20 * 1024, maxBitDepth: 8 },
  { src: "icons/icon-512.png", type: "png", maxBytes: 50 * 1024, maxBitDepth: 8 },
  { src: "icons/icon-512-maskable.png", type: "png", maxBytes: 50 * 1024, maxBitDepth: 8 },
  { src: "images/social-card.png", type: "png", maxBytes: 100 * 1024, maxBitDepth: 8 },
  ...writingOgImages.map(({ src, type, maxBytes, maxBitDepth }) => ({ src, type, maxBytes, maxBitDepth })),
  ...projectOgImages.map(({ src, type, maxBytes, maxBitDepth }) => ({ src, type, maxBytes, maxBitDepth })),
  ...caseStudyOgImages.map(({ src, type, maxBytes, maxBitDepth }) => ({ src, type, maxBytes, maxBitDepth })),
  ...allEditorialIllustrationAssets.map(({ src, maxBytes }) => ({ src, type: "jpg", maxBytes })),
  ...editorialIllustrationWebpVariants.map(({ src, type, maxBytes }) => ({ src, type, maxBytes })),
];

for (const brandFile of requiredBrandFiles) {
  if (!fs.existsSync(path.join(root, "public", brandFile))) {
    failures.push(`${brandFile}: required brand asset exists`);
  }
}

for (const diagram of requiredEditorialDiagrams) {
  const diagramPath = path.join(root, "public", diagram.src);
  if (!fs.existsSync(diagramPath)) {
    failures.push(`${diagram.src}: required editorial diagram SVG exists`);
    continue;
  }

  const diagramSource = fs.readFileSync(diagramPath, "utf8");
  const rootTag = diagramSource.match(/<svg\b[^>]*>/i)?.[0] ?? "";
  const actualWidth = Number(rootTag.match(/\bwidth="(\d+)"/i)?.[1]);
  const actualHeight = Number(rootTag.match(/\bheight="(\d+)"/i)?.[1]);

  if (actualWidth !== diagram.width || actualHeight !== diagram.height) {
    failures.push(
      `${diagram.src}: expected root <svg> dimensions ${diagram.width}x${diagram.height}, received ${actualWidth || "missing"}x${actualHeight || "missing"}`,
    );
  }

  if (diagram.theme) {
    const expectedCardFill = diagram.theme === "dark" ? "#181e26" : "#faf8f3";
    const firstRect = diagramSource.match(/<rect\b[^>]*>/i)?.[0] ?? "";
    if (!firstRect.toLowerCase().includes(`fill="${expectedCardFill}"`)) {
      failures.push(`${diagram.src}: expected ${diagram.theme} root card fill ${expectedCardFill}`);
    }
  }

  const requiredMinFontSize = diagram.minFontSize ?? (diagram.mobile ? 12 : null);
  if (requiredMinFontSize !== null) {
    const labelKind = diagram.mobile ? "mobile" : "desktop";
    const textTags = diagramSource.match(/<text\b[^>]*>/gi) ?? [];
    if (textTags.length === 0) {
      failures.push(`${diagram.src}: expected ${labelKind} diagram to declare <text> labels`);
    }
    for (const textTag of textTags) {
      const fontSizeMatch = textTag.match(/\bfont-size="([0-9.]+)"/i);
      const fontSize = fontSizeMatch ? Number(fontSizeMatch[1]) : Number.NaN;
      if (!Number.isFinite(fontSize) || fontSize < requiredMinFontSize) {
        failures.push(
          `${diagram.src}: expected every ${labelKind} <text> tag to declare font-size >= ${requiredMinFontSize}, received ${fontSizeMatch?.[1] ?? "missing"}`,
        );
      }
    }
    const tspanTags = diagramSource.match(/<tspan\b[^>]*>/gi) ?? [];
    for (const tspanTag of tspanTags) {
      const fontSizeMatch = tspanTag.match(/\bfont-size="([0-9.]+)"/i);
      if (!fontSizeMatch) {
        continue;
      }
      const fontSize = Number(fontSizeMatch[1]);
      if (!Number.isFinite(fontSize) || fontSize < requiredMinFontSize) {
        failures.push(
          `${diagram.src}: expected every ${labelKind} <tspan> declaring font-size to use >= ${requiredMinFontSize}, received ${fontSizeMatch[1]}`,
        );
      }
    }
  }

  if (/<rect\b[^>]*\brx="(?:11|12)"/i.test(diagramSource)) {
    failures.push(`${diagram.src}: excludes passive rounded pill <rect rx="11"|"12"> header chrome`);
  }

  if (
    diagram.src.startsWith("images/writing/causal-state-binding")
    && /<rect\b(?=[^>]*\bheight="18")(?=[^>]*\brx="4")[^>]*>/i.test(diagramSource)
  ) {
    failures.push(`${diagram.src}: excludes passive commit-label <rect rx="4" height="18"> background box`);
  }

  const forbiddenAllCapsHeaders = [
    "FIGURE 1 ·",
    "FIGURE 2 ·",
    "FORENSIC ARTIFACTS",
    "6 CHECKS",
    "2×2 MATRIX",
    "1 COMMIT",
    "0-TOKEN PREFLIGHT",
    "BLOCKING CHECKS",
    "ADVISORY CHECKS",
    "SEPARATE LEDGERS",
    "4 BUCKETS",
    "ANALYST DISPOSITION",
    "GATE STATUS:",
    ">GATE: ",
    "CALIBRATION RULE",
    "GATE RULE",
    "1 GIT CAS OR SQL COMMIT",
    "PRUNED · 0 TOKENS",
    ">0 TOKENS<",
    "4 / 6 PASSED",
    "3 / 6 PASSED",
  ];
  for (const forbiddenHeader of forbiddenAllCapsHeaders) {
    if (diagramSource.includes(forbiddenHeader)) {
      failures.push(`${diagram.src}: excludes all-caps micro-header "${forbiddenHeader}"`);
    }
  }

  if (diagram.src.startsWith("images/projects/sentrysearch-blocking-gate")) {
    const canonicalLabels = [
      "Concrete forensic artifacts",
      "Admissible artifact sourcing",
      "Investigative meaning explained",
      "Required fields populated",
      "No placeholder filler",
      "Multi-surface artifact coverage",
    ];
    for (const label of canonicalLabels) {
      if (!diagramSource.includes(label)) {
        failures.push(`${diagram.src}: expected canonical forensicArtifacts criterion label "${label}"`);
      }
    }
    for (const provenanceTag of [">DET<", ">LLM<"]) {
      if (!diagramSource.includes(provenanceTag)) {
        failures.push(`${diagram.src}: expected provenance micro-tag "${provenanceTag.slice(1, -1)}"`);
      }
    }
    const retiredLabels = [
      "Analyst context",
      "Detection guidance",
      "Format &amp; terminology",
      "Required fields &amp; no filler",
    ];
    for (const retiredLabel of retiredLabels) {
      if (diagramSource.includes(retiredLabel)) {
        failures.push(`${diagram.src}: excludes retired placeholder label "${retiredLabel}"`);
      }
    }
    if (!diagram.mobile) {
      for (const transitionCue of ["PASS -&gt; FAIL", "FAIL -&gt; PASS"]) {
        if (!diagramSource.includes(transitionCue)) {
          failures.push(`${diagram.src}: expected desktop transition cue "${transitionCue}"`);
        }
      }
    }
  }

  if (diagram.src.startsWith("images/projects/sentrysearch-judge-calibration")) {
    const canonicalCalibrationTokens = [
      "reviewable",
      "needs_attention",
      "accepted",
      "unreviewed",
      "true_pass",
      "false_pass",
      "false_flag",
      "true_flag",
      "needs_revision",
      "rejected",
    ];
    for (const token of canonicalCalibrationTokens) {
      if (!diagramSource.includes(token)) {
        failures.push(`${diagram.src}: expected canonical calibration token "${token}"`);
      }
    }
    for (const portTag of [">GATE<", ">REVIEW<"]) {
      if (!diagramSource.includes(portTag)) {
        failures.push(`${diagram.src}: expected directional port tag "${portTag.slice(1, -1)}"`);
      }
    }
    if (!diagram.mobile) {
      for (const desktopToken of [
        "build_judge_calibration",
        "false_pass_rate",
        "agreement_rate",
        "uncalibrated_evaluated_count",
        "false_pass_rate =",
        "false_pass / calibrated_count",
        "agreement_rate =",
      ]) {
        if (!diagramSource.includes(desktopToken)) {
          failures.push(`${diagram.src}: expected desktop calibration token "${desktopToken}"`);
        }
      }
    } else {
      for (const mobileToken of ["false_pass_rate", "agreement_rate"]) {
        if (!diagramSource.includes(mobileToken)) {
          failures.push(`${diagram.src}: expected mobile calibration token "${mobileToken}"`);
        }
      }
    }
    if (/\u2014|&mdash;|&#8212;|&#x2014;/i.test(diagramSource)) {
      failures.push(`${diagram.src}: excludes forbidden em-dash punctuation`);
    }
    if (/\b\d+(?:\.\d+)?%/.test(diagramSource)) {
      failures.push(`${diagram.src}: excludes fabricated percentage metric`);
    }
  }
}

for (const brandImage of [...requiredBrandImages, ...editorialIllustrationWebpVariants]) {
  const actualDimensions = await readImageDimensions(path.join(root, "public", brandImage.src));

  if (!actualDimensions) {
    failures.push(`${brandImage.src}: image dimensions can be read`);
    continue;
  }

  if (actualDimensions.width !== brandImage.width || actualDimensions.height !== brandImage.height) {
    failures.push(
      `${brandImage.src}: expected ${brandImage.width}x${brandImage.height}, received ${actualDimensions.width}x${actualDimensions.height}`,
    );
  }
}

for (const illustration of allEditorialIllustrationAssets) {
  const illustrationPath = path.join(root, "public", illustration.src);
  const actualDimensions = await readImageDimensions(illustrationPath);

  if (!actualDimensions) {
    failures.push(`${illustration.src}: ${illustration.theme}-theme editorial illustration dimensions can be read`);
    continue;
  }

  if (actualDimensions.width !== illustration.width || actualDimensions.height !== illustration.height) {
    failures.push(
      `${illustration.src}: expected ${illustration.width}x${illustration.height}, received ${actualDimensions.width}x${actualDimensions.height}`,
    );
  }

  const { channels } = await sharp(illustrationPath)
    .resize(64, 40, { fit: "fill" })
    .stats();
  const meanBrightness = channels
    .slice(0, 3)
    .reduce((sum, channel) => sum + channel.mean, 0) / 3;

  if (illustration.minMeanBrightness !== undefined && meanBrightness < illustration.minMeanBrightness) {
    failures.push(
      `${illustration.src}: expected a warm-ground editorial illustration (mean brightness >= ${illustration.minMeanBrightness}), received ${meanBrightness.toFixed(1)}`,
    );
  }

  if (illustration.maxMeanBrightness !== undefined && meanBrightness > illustration.maxMeanBrightness) {
    failures.push(
      `${illustration.src}: expected a dark nocturnal editorial illustration (mean brightness <= ${illustration.maxMeanBrightness}), received ${meanBrightness.toFixed(1)}`,
    );
  }
}

for (const ogImage of [...writingOgImages, ...projectOgImages, ...caseStudyOgImages]) {
  const ogPath = path.join(root, "public", ogImage.src);
  if (!fs.existsSync(ogPath)) {
    continue;
  }

  const { channels } = await sharp(ogPath)
    .resize(64, 40, { fit: "fill" })
    .stats();
  const meanBrightness = channels
    .slice(0, 3)
    .reduce((sum, channel) => sum + channel.mean, 0) / 3;

  if (meanBrightness < ogImage.minMeanBrightness || meanBrightness > ogImage.maxMeanBrightness) {
    failures.push(
      `${ogImage.src}: expected dark editorial social card luminance (${ogImage.minMeanBrightness}..${ogImage.maxMeanBrightness}), received ${meanBrightness.toFixed(1)}`,
    );
  }
}

for (const budget of rasterAssetBudgets) {
  const assetPath = path.join(root, "public", budget.src);
  const assetInfo = await readImageInfo(assetPath);

  if (!assetInfo) {
    failures.push(`${budget.src}: image format and size can be read`);
    continue;
  }

  if (assetInfo.type !== budget.type) {
    failures.push(`${budget.src}: expected ${budget.type} bytes, received ${assetInfo.type}`);
  }

  if (assetInfo.bytes > budget.maxBytes) {
    failures.push(
      `${budget.src}: ${assetInfo.bytes} bytes exceeds ${budget.maxBytes}-byte budget`,
    );
  }

  if (
    budget.maxBitDepth
    && assetInfo.pngBitDepth
    && assetInfo.pngBitDepth > budget.maxBitDepth
  ) {
    failures.push(
      `${budget.src}: ${assetInfo.pngBitDepth}-bit PNG exceeds ${budget.maxBitDepth}-bit export budget`,
    );
  }
}

const letterboxCheckedAssets = [
  "images/profile.jpg",
  "images/profile-384.webp",
  ...allEditorialIllustrationAssets.map(({ src }) => src),
  ...editorialIllustrationWebpVariants.map(({ src }) => src),
];

for (const relativeSrc of letterboxCheckedAssets) {
  const assetPath = path.join(root, "public", relativeSrc);
  if (!fs.existsSync(assetPath)) {
    continue;
  }

  const inspection = await detectBakedLetterboxBars(assetPath);
  if (inspection.detected) {
    failures.push(`${relativeSrc}: ${inspection.reason}`);
  }
}

const perimeterGroundedAssets = [
  ...allEditorialIllustrationAssets.map(({ src, theme }) => ({ src, theme })),
  ...editorialIllustrationWebpVariants.map(({ src, theme }) => ({ src, theme })),
];

for (const { src: relativeSrc, theme } of perimeterGroundedAssets) {
  const assetPath = path.join(root, "public", relativeSrc);
  if (!fs.existsSync(assetPath)) {
    continue;
  }

  const voidInspection = await detectFloatingVoidPerimeter(assetPath);
  if (voidInspection.detected) {
    failures.push(`${relativeSrc}: ${voidInspection.reason}`);
  }

  const toneInspection = await detectMismatchedEditorialPerimeterTone(assetPath, theme);
  if (toneInspection.detected) {
    failures.push(`${relativeSrc}: ${toneInspection.reason}`);
  }
}

const lightEditorialStems = allEditorialIllustrationAssets
  .filter(({ theme }) => theme === "light")
  .map(({ src }) => src.replace(/\.jpg$/i, ""));

for (const stem of lightEditorialStems) {
  for (const suffix of [".jpg", "-1280.webp", "-640.webp"]) {
    const lightSrc = `${stem}${suffix}`;
    const darkSrc = `${stem}-dark${suffix}`;
    const lightPath = path.join(root, "public", lightSrc);
    const darkPath = path.join(root, "public", darkSrc);
    if (!fs.existsSync(lightPath) || !fs.existsSync(darkPath)) {
      continue;
    }

    const driftInspection = await detectCrossThemeStructuralDrift(lightPath, darkPath);
    if (driftInspection.detected) {
      failures.push(`${lightSrc} <-> ${darkSrc}: ${driftInspection.reason}`);
    }
  }
}

if (!/<picture>[\s\S]*<source srcSet="\/images\/profile-384\.webp" type="image\/webp" \/>[\s\S]*<img[\s\S]*src="\/images\/profile\.jpg"/.test(aboutMeSource)) {
  failures.push("About profile prefers the optimized WebP with a JPEG fallback");
}

if (!/<img[\s\S]*src="\/images\/profile\.jpg"[\s\S]*fetchPriority="low"[\s\S]*\/>/.test(aboutMeSource)) {
  failures.push("About profile sets fetchPriority=\"low\" on its below-the-fold lazy image");
}

if (!/<img(?=[\s\S]*src="\/images\/profile\.jpg")(?=[\s\S]*width="384")(?=[\s\S]*height="480")[\s\S]*\/>/.test(aboutMeSource)) {
  failures.push('About profile declares clean 4:5 intrinsic dimensions width="384" height="480"');
}

const projectImageInterfaceBlock = portfolioSource.match(/export interface ProjectImage \{([\s\S]*?)\}/)?.[1] ?? "";
if (
  !/readonly src:\s*string;/.test(projectImageInterfaceBlock)
  || !/readonly webpSrcSet:\s*string;/.test(projectImageInterfaceBlock)
  || !/readonly darkSrc:\s*string;/.test(projectImageInterfaceBlock)
  || !/readonly darkWebpSrcSet:\s*string;/.test(projectImageInterfaceBlock)
  || !/readonly ogImageSrc:\s*string;/.test(projectImageInterfaceBlock)
  || !/readonly ogImageAlt:\s*string;/.test(projectImageInterfaceBlock)
  || !/readonly width:\s*number;/.test(projectImageInterfaceBlock)
  || !/readonly height:\s*number;/.test(projectImageInterfaceBlock)
  || !/readonly alt:\s*string;/.test(projectImageInterfaceBlock)
  || !/readonly decorative:\s*true;/.test(projectImageInterfaceBlock)
) {
  failures.push("project images declare src, webpSrcSet, darkSrc, darkWebpSrcSet, ogImageSrc, ogImageAlt, width, height, alt, and decorative metadata");
}

if (/readonly bgImage:\s*string;/.test(portfolioSource) || /\n\s*bgImage:\s*"/.test(portfolioSource)) {
  failures.push("project data avoids bare background image strings");
}

if (!/<picture>[\s\S]*<source(?=[\s\S]*data-theme-media="dark")(?=[\s\S]*media="\(prefers-color-scheme: dark\)")(?=[\s\S]*type="image\/webp")(?=[\s\S]*srcSet=\{project\.image\.darkWebpSrcSet\})(?=[\s\S]*sizes=)[\s\S]*\/>[\s\S]*<source(?=[\s\S]*type="image\/webp")(?=[\s\S]*srcSet=\{project\.image\.webpSrcSet\})(?=[\s\S]*sizes=)[\s\S]*\/>[\s\S]*<img(?=[\s\S]*src=\{project\.image\.src\})(?=[\s\S]*alt="")(?=[\s\S]*aria-hidden="true")(?=[\s\S]*loading="lazy")(?=[\s\S]*decoding="async")(?=[\s\S]*fetchPriority="low")[\s\S]*\/>[\s\S]*<\/picture>/.test(projectsSectionSource)) {
  failures.push("project cards wrap images in theme-adaptive <picture> with dark and light WebP <source>, decorative JPEG fallback, and fetchPriority=\"low\"");
}

if (!/<picture>[\s\S]*<source(?=[\s\S]*data-theme-media="dark")(?=[\s\S]*media="\(prefers-color-scheme: dark\)")(?=[\s\S]*type="image\/webp")(?=[\s\S]*srcset=\{project\.image\.darkWebpSrcSet\})(?=[\s\S]*sizes=)[\s\S]*\/>[\s\S]*<source(?=[\s\S]*type="image\/webp")(?=[\s\S]*srcset=\{project\.image\.webpSrcSet\})(?=[\s\S]*sizes=)[\s\S]*\/>[\s\S]*<img(?=[\s\S]*src=\{project\.image\.src\})(?=[\s\S]*width=\{project\.image\.width\})(?=[\s\S]*height=\{project\.image\.height\})(?=[\s\S]*alt=\{project\.image\.alt\})(?=[\s\S]*loading="eager")(?=[\s\S]*decoding="async")(?=[\s\S]*fetchpriority="high")[\s\S]*\/>[\s\S]*<\/picture>/.test(projectDetailPageSource)) {
  failures.push("project detail pages wrap images in theme-adaptive <picture> with dark and light WebP <source>, JPEG fallback, and fetchpriority=\"high\"");
}

const writingInteractiveProsePath = path.join(componentsRoot, "WritingInteractiveProse.astro");
const writingInteractiveProseExists = fs.existsSync(writingInteractiveProsePath);
const writingInteractiveProseSource = writingInteractiveProseExists
  ? fs.readFileSync(writingInteractiveProsePath, "utf8")
  : "";
if (!writingInteractiveProseExists) {
  failures.push("src/components/WritingInteractiveProse.astro: interactive writing prose wrapper exists");
}
if (
  !/import\s+WritingInteractiveProse\s+from\s+"@\/components\/WritingInteractiveProse\.astro";/.test(writingArticlePageSource)
  || !/<WritingInteractiveProse\b/.test(writingArticlePageSource)
) {
  failures.push("src/pages/writing/[...slug].astro imports and renders <WritingInteractiveProse>");
}

const evaluationFigureComponents = [
  {
    name: "BlockingGateFigure",
    file: "BlockingGateFigure.astro",
    hostLabel: "src/pages/projects/sentrysearch/llm-evaluation.astro",
    hostSource: sentrySearchEvaluationPageSource,
  },
  {
    name: "JudgeCalibrationFigure",
    file: "JudgeCalibrationFigure.astro",
    hostLabel: "src/pages/projects/sentrysearch/llm-evaluation.astro",
    hostSource: sentrySearchEvaluationPageSource,
  },
  {
    name: "CausalStateBindingFigure",
    file: "CausalStateBindingFigure.astro",
    hostLabel: "src/components/WritingInteractiveProse.astro",
    hostSource: writingInteractiveProseSource,
  },
  {
    name: "PipelinePruningFigure",
    file: "PipelinePruningFigure.astro",
    hostLabel: "src/components/WritingInteractiveProse.astro",
    hostSource: writingInteractiveProseSource,
  },
];
for (const { name, file, hostLabel, hostSource } of evaluationFigureComponents) {
  const importPattern = new RegExp(`import\\s+${name}\\s+from\\s+"@/components/${file.replace(".", "\\.")}";`);
  const renderPattern = new RegExp(`<${name}\\s*/>`);
  if (!importPattern.test(hostSource) || !renderPattern.test(hostSource)) {
    failures.push(`${hostLabel} imports and renders <${name} />`);
  }

  const componentPath = path.join(componentsRoot, file);
  if (!fs.existsSync(componentPath)) {
    failures.push(`src/components/${file}: interactive evaluation figure component exists`);
    continue;
  }
  const componentSource = fs.readFileSync(componentPath, "utf8");
  if (!componentSource.includes("<EvaluationFigureFrame")) {
    failures.push(`src/components/${file}: wraps its inline SVGs in <EvaluationFigureFrame>`);
  }
  if (!componentSource.includes("eval-fig-svg-desktop") || !componentSource.includes("eval-fig-svg-mobile")) {
    failures.push(`src/components/${file}: declares both .eval-fig-svg-desktop and .eval-fig-svg-mobile variants`);
  }
  if (/#(?:[0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})\b/i.test(componentSource)) {
    failures.push(`src/components/${file}: uses CSS custom properties instead of hardcoded hex colors`);
  }
  if (/\u2014|&mdash;|&#8212;|&#x2014;/i.test(componentSource)) {
    failures.push(`src/components/${file}: excludes em-dashes`);
  }
}

const evaluationUsesLiteralOg = sentrySearchEvaluationPageSource.includes("/images/projects/sentrysearch-llm-evaluation-og.png");
const evaluationUsesConstantOg = /const imagePath = SENTRYSEARCH_EVALUATION_OG_IMAGE_PATH;/.test(sentrySearchEvaluationPageSource)
  && /SENTRYSEARCH_EVALUATION_OG_IMAGE_PATH\s*=\s*"\/images\/projects\/sentrysearch-llm-evaluation-og\.png"/.test(publicMarkdownSource);
if (!evaluationUsesLiteralOg && !evaluationUsesConstantOg) {
  failures.push('src/pages/projects/sentrysearch/llm-evaluation.astro references "/images/projects/sentrysearch-llm-evaluation-og.png"');
}


if (!/\{post\.data\.heroImage && \([\s\S]*<div class="writing-article-media">[\s\S]*<picture>[\s\S]*<source(?=[^>]*data-theme-media="dark")(?=[^>]*media="\(prefers-color-scheme: dark\)")(?=[^>]*type="image\/webp")(?=[^>]*srcset=\{post\.data\.heroImage\.darkWebpSrcSet\})(?=[^>]*sizes=)[^>]*\/>[\s\S]*<source(?=[^>]*type="image\/webp")(?=[^>]*srcset=\{post\.data\.heroImage\.webpSrcSet\})(?=[^>]*sizes=)[^>]*\/>[\s\S]*<img(?=[^>]*src=\{post\.data\.heroImage\.src\})(?=[^>]*width=\{post\.data\.heroImage\.width\})(?=[^>]*height=\{post\.data\.heroImage\.height\})(?=[^>]*alt=\{post\.data\.heroImage\.alt\})(?=[^>]*loading="eager")(?=[^>]*decoding="async")(?=[^>]*fetchpriority="high")[^>]*\/>[\s\S]*<\/picture>[\s\S]*<\/div>[\s\S]*\)\}/.test(writingArticlePageSource)) {
  failures.push("writing article pages render optional post.data.heroImage inside .writing-article-media with dark and light WebP <source>, eager JPEG fallback, and fetchpriority=\"high\"");
}

const projectImages = findProjectImages(portfolioPath, portfolioSource);
if (projectImages.length !== projectIllustrationAssets.length) {
  failures.push(
    `portfolio project image metadata count (${projectImages.length}) does not match expected illustrations (${projectIllustrationAssets.length})`,
  );
}

for (const image of projectImages) {
  if (
    !image.src
    || !image.webpSrcSet
    || !image.darkSrc
    || !image.darkWebpSrcSet
    || !image.ogImageSrc
    || !image.ogImageAlt
    || image.width === null
    || image.height === null
    || image.decorative !== true
  ) {
    failures.push(`${image.src ?? "project image"}: metadata must declare src, webpSrcSet, darkSrc, darkWebpSrcSet, ogImageSrc, ogImageAlt, width, height, and decorative: true`);
    continue;
  }

  if (!image.alt || image.alt.trim().length < 20) {
    failures.push(`${image.src}: project image metadata must declare descriptive alt text (>= 20 chars)`);
  }

  if (image.ogImageAlt.trim().length < 20) {
    failures.push(`${image.src}: project image metadata must declare descriptive ogImageAlt text (>= 20 chars)`);
  }

  const expectedLightBase = image.src.replace(/\.jpg$/i, "");
  const expectedLightSrcSet = `/${expectedLightBase}-640.webp 640w, /${expectedLightBase}-1280.webp 1280w`;
  if (image.webpSrcSet !== expectedLightSrcSet) {
    failures.push(`${image.src}: webpSrcSet "${image.webpSrcSet}" does not match expected "${expectedLightSrcSet}"`);
  }

  const expectedDarkSrc = `${expectedLightBase}-dark.jpg`;
  if (image.darkSrc !== expectedDarkSrc) {
    failures.push(`${image.src}: darkSrc "/${image.darkSrc}" does not match expected "/${expectedDarkSrc}"`);
  }

  const expectedDarkBase = image.darkSrc.replace(/\.jpg$/i, "");
  const expectedDarkSrcSet = `/${expectedDarkBase}-640.webp 640w, /${expectedDarkBase}-1280.webp 1280w`;
  if (image.darkWebpSrcSet !== expectedDarkSrcSet) {
    failures.push(`${image.src}: darkWebpSrcSet "${image.darkWebpSrcSet}" does not match expected "${expectedDarkSrcSet}"`);
  }

  const actualDimensions = await readImageDimensions(path.join(root, "public", image.src));

  if (!actualDimensions) {
    failures.push(`${image.src}: image dimensions can be read`);
    continue;
  }

  if (actualDimensions.width !== image.width || actualDimensions.height !== image.height) {
    failures.push(
      `${image.src}: metadata dimensions ${image.width}x${image.height} do not match asset dimensions ${actualDimensions.width}x${actualDimensions.height}`,
    );
  }

  const darkDimensions = await readImageDimensions(path.join(root, "public", image.darkSrc));
  if (!darkDimensions) {
    failures.push(`${image.darkSrc}: dark image dimensions can be read`);
  } else if (darkDimensions.width !== image.width || darkDimensions.height !== image.height) {
    failures.push(
      `${image.darkSrc}: dark asset dimensions ${darkDimensions.width}x${darkDimensions.height} do not match metadata dimensions ${image.width}x${image.height}`,
    );
  }

  const ogDimensions = await readImageDimensions(path.join(root, "public", image.ogImageSrc));
  if (!ogDimensions) {
    failures.push(`${image.ogImageSrc}: project OG image dimensions can be read`);
  } else if (ogDimensions.width !== 1200 || ogDimensions.height !== 630) {
    failures.push(
      `${image.ogImageSrc}: expected 1200x630 project OG image, received ${ogDimensions.width}x${ogDimensions.height}`,
    );
  }
}

function walkFiles(directory) {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const entryPath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      return walkFiles(entryPath);
    }

    return entry.isFile() && entry.name.endsWith(".tsx") ? [entryPath] : [];
  });
}

for (const componentPath of walkFiles(componentsRoot)) {
  const source = fs.readFileSync(componentPath, "utf8");
  const imageTags = source.match(/<img\b[\s\S]*?\/>/g) ?? [];

  for (const imageTag of imageTags) {
    const loadingPattern = componentPath === headerPath ? /loading="eager"/ : /loading="lazy"/;

    if (!loadingPattern.test(imageTag)) {
      failures.push(
        `${path.relative(root, componentPath)}: ${componentPath === headerPath ? "above-fold images use eager loading" : "images use lazy loading"}`,
      );
    }

    if (
      componentPath === projectsSectionPath
      && /src=\{project\.bgImage\}/.test(imageTag)
      && !(/alt=""/.test(imageTag) && /aria-hidden="true"/.test(imageTag))
    ) {
      failures.push(`${path.relative(root, componentPath)}: project carousel background images are decorative`);
    }

    for (const { label, pattern } of checks) {
      if (!pattern.test(imageTag)) {
        failures.push(`${path.relative(root, componentPath)}: ${label}`);
      }
    }

    const literalImage = parseLiteralImageTag(imageTag);
    if (!literalImage) {
      continue;
    }

    const actualDimensions = await readImageDimensions(path.join(root, "public", literalImage.src));
    if (!actualDimensions) {
      failures.push(`${path.relative(root, componentPath)}: ${literalImage.src} dimensions can be read`);
      continue;
    }

    if (literalImage.width !== actualDimensions.width || literalImage.height !== actualDimensions.height) {
      failures.push(
        `${path.relative(root, componentPath)}: ${literalImage.src} attributes ${literalImage.width}x${literalImage.height} do not match asset dimensions ${actualDimensions.width}x${actualDimensions.height}`,
      );
    }
  }
}

if (failures.length > 0) {
  console.error("Source image check failed:");
  for (const failure of failures) {
    console.error(`- ${failure}`);
  }
  process.exit(1);
}

console.log("Source image check passed.");
}

function measureRegionTone(data, width, channels, x0, y0, x1, y1) {
  let sumRgb = 0;
  let sumLuma = 0;
  let sumLumaSq = 0;
  let minLuma = 255;
  let maxLuma = 0;
  let count = 0;

  for (let y = y0; y < y1; y += 1) {
    for (let x = x0; x < x1; x += 1) {
      const offset = (y * width + x) * channels;
      const r = data[offset];
      const g = data[offset + 1];
      const b = data[offset + 2];
      const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      sumRgb += (r + g + b) / 3;
      sumLuma += luma;
      sumLumaSq += luma * luma;
      if (luma < minLuma) {
        minLuma = luma;
      }
      if (luma > maxLuma) {
        maxLuma = luma;
      }
      count += 1;
    }
  }

  const meanLuma = sumLuma / count;
  const variance = Math.max(0, sumLumaSq / count - meanLuma * meanLuma);

  return {
    meanRgb: sumRgb / count,
    meanLuma,
    stdLuma: Math.sqrt(variance),
    spread: maxLuma - minLuma,
  };
}

function isBakedLetterboxEdge(edge, center) {
  const isNearBlackUniform = edge.meanRgb < LETTERBOX_MAX_EDGE_RGB
    && edge.stdLuma < LETTERBOX_MAX_EDGE_STD_LUMA
    && edge.spread < LETTERBOX_MAX_EDGE_SPREAD;
  if (!isNearBlackUniform) {
    return false;
  }

  return center.meanRgb - edge.meanRgb >= LETTERBOX_MIN_CENTER_CONTRAST
    || center.stdLuma >= LETTERBOX_MIN_CENTER_STD_LUMA;
}

export async function detectBakedLetterboxBars(imageInput) {
  const { data, info } = await sharp(imageInput, { failOn: "error" })
    .toColourspace("srgb")
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const { width, height, channels } = info;
  const stripY = Math.max(1, Math.floor(height * LETTERBOX_EDGE_RATIO));
  const stripX = Math.max(1, Math.floor(width * LETTERBOX_EDGE_RATIO));
  const cx0 = Math.floor(width * 0.2);
  const cx1 = Math.max(cx0 + 1, Math.ceil(width * 0.8));
  const cy0 = Math.floor(height * 0.2);
  const cy1 = Math.max(cy0 + 1, Math.ceil(height * 0.8));

  const stats = {
    top: measureRegionTone(data, width, channels, 0, 0, width, stripY),
    bottom: measureRegionTone(data, width, channels, 0, height - stripY, width, height),
    left: measureRegionTone(data, width, channels, 0, 0, stripX, height),
    right: measureRegionTone(data, width, channels, width - stripX, 0, width, height),
    center: measureRegionTone(data, width, channels, cx0, cy0, cx1, cy1),
  };

  const edges = ["top", "bottom", "left", "right"].filter((edgeName) =>
    isBakedLetterboxEdge(stats[edgeName], stats.center),
  );

  if (edges.length === 0) {
    return { detected: false, edges: [], reason: null, stats };
  }

  const edgeDetails = edges
    .map((edgeName) => `${edgeName} meanRGB=${stats[edgeName].meanRgb.toFixed(1)} std=${stats[edgeName].stdLuma.toFixed(1)}`)
    .join(", ");
  const reason = `baked letterbox/pillarbox border bar detected along ${edges.join(", ")} edge(s) (${edgeDetails}; center meanRGB=${stats.center.meanRgb.toFixed(1)} std=${stats.center.stdLuma.toFixed(1)})`;

  return { detected: true, edges, reason, stats };
}

export async function detectFloatingVoidPerimeter(imageInput) {
  const { data, info } = await sharp(imageInput, { failOn: "error" })
    .resize(PERIMETER_SAMPLE_WIDTH, PERIMETER_SAMPLE_HEIGHT, { fit: "fill" })
    .toColourspace("srgb")
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const { width, height, channels } = info;
  const ringX = Math.max(2, Math.floor(width * PERIMETER_RING_RATIO));
  const ringY = Math.max(2, Math.floor(height * PERIMETER_RING_RATIO));

  const luma = new Float32Array(width * height);
  for (let i = 0; i < width * height; i += 1) {
    const offset = i * channels;
    luma[i] = 0.2126 * data[offset] + 0.7152 * data[offset + 1] + 0.0722 * data[offset + 2];
  }

  let adjacentDiffSum = 0;
  let highFreqSum = 0;
  let count = 0;

  for (let y = 1; y < height - 1; y += 1) {
    for (let x = 1; x < width - 1; x += 1) {
      if (x >= ringX && x < width - ringX && y >= ringY && y < height - ringY) {
        continue;
      }
      const idx = y * width + x;
      const value = luma[idx];
      const dx = Math.abs(value - luma[idx + 1]);
      const dy = Math.abs(value - luma[idx + width]);
      adjacentDiffSum += 0.5 * (dx + dy);
      const neighborMean = 0.25 * (
        luma[idx - 1]
        + luma[idx + 1]
        + luma[idx - width]
        + luma[idx + width]
      );
      highFreqSum += Math.abs(value - neighborMean);
      count += 1;
    }
  }

  const adjacentDiff = adjacentDiffSum / count;
  const highFreqTexture = highFreqSum / count;
  const detected = highFreqTexture < PERIMETER_MIN_HIGH_FREQ_TEXTURE
    || adjacentDiff < PERIMETER_MIN_ADJACENT_DIFF;

  const metrics = { highFreqTexture, adjacentDiff };
  if (!detected) {
    return { detected: false, reason: null, metrics };
  }

  const reason = `featureless studio-void perimeter detected along outer 8% border ring (highFreqTexture=${highFreqTexture.toFixed(2)} < ${PERIMETER_MIN_HIGH_FREQ_TEXTURE} or adjacentDiff=${adjacentDiff.toFixed(2)} < ${PERIMETER_MIN_ADJACENT_DIFF})`;
  return { detected: true, reason, metrics };
}

async function computeNormalizedGradientMap(imageInput) {
  const { data, info } = await sharp(imageInput, { failOn: "error" })
    .resize(CROSS_THEME_SAMPLE_WIDTH, CROSS_THEME_SAMPLE_HEIGHT, { fit: "fill" })
    .toColourspace("srgb")
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const { width, height, channels } = info;

  const luma = new Float32Array(width * height);
  for (let i = 0; i < width * height; i += 1) {
    const offset = i * channels;
    luma[i] = 0.2126 * data[offset] + 0.7152 * data[offset + 1] + 0.0722 * data[offset + 2];
  }

  const interiorCount = (width - 2) * (height - 2);
  const gradients = new Float32Array(interiorCount);
  let sum = 0;
  let cursor = 0;

  for (let y = 1; y < height - 1; y += 1) {
    for (let x = 1; x < width - 1; x += 1) {
      const idx = y * width + x;
      const gx = luma[idx + 1] - luma[idx - 1];
      const gy = luma[idx + width] - luma[idx - width];
      const magnitude = Math.hypot(gx, gy);
      gradients[cursor] = magnitude;
      sum += magnitude;
      cursor += 1;
    }
  }

  const mean = sum / interiorCount;
  let normSq = 0;
  for (let i = 0; i < interiorCount; i += 1) {
    gradients[i] -= mean;
    normSq += gradients[i] * gradients[i];
  }

  const norm = Math.sqrt(normSq);
  if (norm < 1e-6) {
    return null;
  }

  for (let i = 0; i < interiorCount; i += 1) {
    gradients[i] /= norm;
  }

  return gradients;
}

export async function detectCrossThemeStructuralDrift(lightInput, darkInput) {
  const [lightGradients, darkGradients] = await Promise.all([
    computeNormalizedGradientMap(lightInput),
    computeNormalizedGradientMap(darkInput),
  ]);

  if (!lightGradients || !darkGradients) {
    return {
      detected: true,
      reason: `cross-theme structural registration failed because one variant has a near-zero gradient field (edgeCorrelation=0.000 < ${CROSS_THEME_MIN_EDGE_CORRELATION})`,
      metrics: { edgeCorrelation: 0 },
    };
  }

  let edgeCorrelation = 0;
  for (let i = 0; i < lightGradients.length; i += 1) {
    edgeCorrelation += lightGradients[i] * darkGradients[i];
  }

  const metrics = { edgeCorrelation };
  if (edgeCorrelation >= CROSS_THEME_MIN_EDGE_CORRELATION) {
    return { detected: false, reason: null, metrics };
  }

  const reason = `cross-theme structural drift detected between light and dark variants (edgeCorrelation=${edgeCorrelation.toFixed(3)} < ${CROSS_THEME_MIN_EDGE_CORRELATION})`;
  return { detected: true, reason, metrics };
}

export async function detectMismatchedEditorialPerimeterTone(imageInput, theme) {
  if (theme !== "dark" && theme !== "light") {
    throw new Error(`Unsupported editorial illustration theme "${theme}"`);
  }

  const { data, info } = await sharp(imageInput, { failOn: "error" })
    .resize(PERIMETER_SAMPLE_WIDTH, PERIMETER_SAMPLE_HEIGHT, { fit: "fill" })
    .toColourspace("srgb")
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const { width, height, channels } = info;
  const ringX = Math.max(2, Math.floor(width * PERIMETER_RING_RATIO));
  const ringY = Math.max(2, Math.floor(height * PERIMETER_RING_RATIO));

  let redSum = 0;
  let greenSum = 0;
  let blueSum = 0;
  let lumaSum = 0;
  let count = 0;

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (x >= ringX && x < width - ringX && y >= ringY && y < height - ringY) {
        continue;
      }
      const offset = (y * width + x) * channels;
      const r = data[offset];
      const g = data[offset + 1];
      const b = data[offset + 2];
      redSum += r;
      greenSum += g;
      blueSum += b;
      lumaSum += 0.2126 * r + 0.7152 * g + 0.0722 * b;
      count += 1;
    }
  }

  const meanRed = redSum / count;
  const meanGreen = greenSum / count;
  const meanBlue = blueSum / count;
  const meanLuma = lumaSum / count;
  const coolOffset = meanBlue - meanRed;
  const warmOffset = meanRed - meanBlue;
  const metrics = { meanRed, meanGreen, meanBlue, meanLuma, coolOffset, warmOffset };

  if (theme === "dark") {
    const lumaInRange = meanLuma >= EDITORIAL_PERIMETER_DARK_MIN_LUMA
      && meanLuma <= EDITORIAL_PERIMETER_DARK_MAX_LUMA;
    const coolEnough = coolOffset >= EDITORIAL_PERIMETER_DARK_MIN_COOL_OFFSET;
    if (lumaInRange && coolEnough) {
      return { detected: false, reason: null, metrics };
    }
    const reason = `mismatched dark editorial perimeter tone along outer 8% border ring (meanLuma=${meanLuma.toFixed(1)}, expected ${EDITORIAL_PERIMETER_DARK_MIN_LUMA}..${EDITORIAL_PERIMETER_DARK_MAX_LUMA}; coolOffset=${coolOffset.toFixed(1)}, expected >= ${EDITORIAL_PERIMETER_DARK_MIN_COOL_OFFSET.toFixed(1)})`;
    return { detected: true, reason, metrics };
  }

  const lightLumaOk = meanLuma >= EDITORIAL_PERIMETER_LIGHT_MIN_LUMA;
  const warmEnough = warmOffset >= EDITORIAL_PERIMETER_LIGHT_MIN_WARM_OFFSET;
  if (lightLumaOk && warmEnough) {
    return { detected: false, reason: null, metrics };
  }

  const reason = `mismatched light editorial perimeter tone along outer 8% border ring (meanLuma=${meanLuma.toFixed(1)}, expected >= ${EDITORIAL_PERIMETER_LIGHT_MIN_LUMA}; warmOffset=${warmOffset.toFixed(1)}, expected >= ${EDITORIAL_PERIMETER_LIGHT_MIN_WARM_OFFSET.toFixed(1)})`;
  return { detected: true, reason, metrics };
}

function findProjectImages(portfolioPath, source) {
  const sourceFile = ts.createSourceFile(portfolioPath, source, ts.ScriptTarget.Latest, true);
  const images = [];

  function visit(node) {
    if (
      ts.isPropertyAssignment(node) &&
      propertyNameText(node.name) === "image" &&
      ts.isObjectLiteralExpression(node.initializer)
    ) {
      const src = stringProperty(node.initializer, "src");
      const webpSrcSet = stringProperty(node.initializer, "webpSrcSet");
      const darkSrc = stringProperty(node.initializer, "darkSrc");
      const darkWebpSrcSet = stringProperty(node.initializer, "darkWebpSrcSet");
      const ogImageSrc = stringProperty(node.initializer, "ogImageSrc");
      const ogImageAlt = stringProperty(node.initializer, "ogImageAlt");
      const width = numberProperty(node.initializer, "width");
      const height = numberProperty(node.initializer, "height");
      const alt = stringProperty(node.initializer, "alt");
      const decorative = booleanProperty(node.initializer, "decorative");

      images.push({
        src: src ? src.replace(/^\//, "") : null,
        webpSrcSet,
        darkSrc: darkSrc ? darkSrc.replace(/^\//, "") : null,
        darkWebpSrcSet,
        ogImageSrc: ogImageSrc ? ogImageSrc.replace(/^\//, "") : null,
        ogImageAlt,
        width,
        height,
        alt,
        decorative,
      });
    }

    ts.forEachChild(node, visit);
  }

  visit(sourceFile);
  return images;
}

function stringProperty(objectLiteral, propertyName) {
  const property = findProperty(objectLiteral, propertyName);

  if (!property || !ts.isStringLiteral(property.initializer)) {
    return null;
  }

  return property.initializer.text;
}

function numberProperty(objectLiteral, propertyName) {
  const property = findProperty(objectLiteral, propertyName);

  if (!property || !ts.isNumericLiteral(property.initializer)) {
    return null;
  }

  return Number(property.initializer.text);
}

function booleanProperty(objectLiteral, propertyName) {
  const property = findProperty(objectLiteral, propertyName);

  if (!property || property.initializer.kind !== ts.SyntaxKind.TrueKeyword) {
    return null;
  }

  return true;
}

function findProperty(objectLiteral, propertyName) {
  return objectLiteral.properties.find(
    (property) =>
      ts.isPropertyAssignment(property) &&
      propertyNameText(property.name) === propertyName,
  );
}

function propertyNameText(name) {
  if (ts.isIdentifier(name) || ts.isStringLiteral(name) || ts.isNumericLiteral(name)) {
    return name.text;
  }

  return null;
}

function parseLiteralImageTag(imageTag) {
  const src = imageTag.match(/\bsrc="([^"]+)"/)?.[1];
  const width = readNumericJsxAttribute(imageTag, "width");
  const height = readNumericJsxAttribute(imageTag, "height");

  if (!src || !width || !height || !src.startsWith("/")) {
    return null;
  }

  return {
    src: src.replace(/^\//, ""),
    width,
    height,
  };
}

function readNumericJsxAttribute(source, attributeName) {
  const attributeMatch = source.match(new RegExp(`\\b${attributeName}=(?:"(\\d+)"|\\{(\\d+)\\})`));
  const value = attributeMatch?.[1] ?? attributeMatch?.[2];

  return value ? Number(value) : null;
}

async function readImageDimensions(imagePath) {
  const imageInfo = await readImageInfo(imagePath);

  return imageInfo
    ? {
      width: imageInfo.width,
      height: imageInfo.height,
    }
    : null;
}

async function readImageInfo(imagePath) {
  if (!fs.existsSync(imagePath)) {
    return null;
  }

  try {
    const imageBuffer = fs.readFileSync(imagePath);
    const metadata = await sharp(imageBuffer, { failOn: "error" }).metadata();
    if (!metadata.width || !metadata.height || !metadata.format) {
      return null;
    }

    return {
      width: metadata.width,
      height: metadata.height,
      type: metadata.format === "jpeg" ? "jpg" : metadata.format,
      bytes: imageBuffer.byteLength,
      pngBitDepth: metadata.format === "png" ? imageBuffer[24] : null,
    };
  } catch {
    return null;
  }
}

const currentScriptPath = fileURLToPath(import.meta.url);

function resolveCanonicalPath(targetPath) {
  try {
    return fs.realpathSync(targetPath);
  } catch {
    return path.resolve(targetPath);
  }
}

if (process.argv[1] && resolveCanonicalPath(process.argv[1]) === resolveCanonicalPath(currentScriptPath)) {
  await runSourceImageChecks();
}
