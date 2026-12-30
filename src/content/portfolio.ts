/** @public The image validator checks the exported metadata contract in CheckSourceImages.mjs. */
export interface ProjectImage {
  readonly src: string;
  readonly webpSrcSet: string;
  readonly darkSrc: string;
  readonly darkWebpSrcSet: string;
  readonly ogImageSrc: string;
  readonly ogImageAlt: string;
  readonly width: number;
  readonly height: number;
  readonly alt: string;
  readonly decorative: true;
}

interface ProjectActionLink {
  readonly href: string;
  readonly external: true;
}

export interface ProjectActionLinkBehavior {
  readonly externalTarget: "_blank";
  readonly externalRel: "noopener noreferrer";
}

export interface ProjectPageLink {
  readonly href: string;
  readonly label: string;
  readonly external: boolean;
}

export type InlineCopySegment =
  | string
  | {
      readonly label: string;
      readonly href: string;
      readonly external: boolean;
      readonly ariaLabel?: string;
    };

interface ProjectCardContent {
  readonly paragraphs: readonly (readonly InlineCopySegment[])[];
  readonly links: readonly ProjectPageLink[];
}

interface ProjectCaseStudy {
  readonly audience: string;
  readonly problem: string;
  readonly outcome: string;
  readonly trust: string;
}

interface ProjectPageDetails {
  readonly slug: string;
  readonly name: string;
  readonly pageTitle: string;
  readonly metaDescription: string;
  readonly openingSegments?: readonly InlineCopySegment[];
  readonly caseStudy: ProjectCaseStudy;
  readonly sampleReport?: ProjectPageLink;
  readonly interactiveSandbox?: ProjectPageLink;
  readonly evidence: ProjectPageLink;
  readonly pinnedTest?: ProjectPageLink;
}

export interface PortfolioProject {
  readonly title: string;
  readonly description: string;
  readonly card: ProjectCardContent;
  readonly links: {
    readonly repository: ProjectActionLink;
    readonly demo: ProjectActionLink | null;
  };
  readonly image: ProjectImage;
  readonly page: ProjectPageDetails;
}

export const projectActionLinkBehavior: ProjectActionLinkBehavior = {
  externalTarget: "_blank",
  externalRel: "noopener noreferrer",
};

const sentrySearchRepo: ProjectActionLink = {
  href: "https://github.com/ricomanifesto/SentrySearch",
  external: true,
};
const sentrySearchDemo: ProjectActionLink = {
  href: "https://sentrysearch.ricomanifesto.com/",
  external: true,
};
const sentrySearchSample: ProjectPageLink = {
  href: "https://sentrysearch.ricomanifesto.com/sample",
  label: "Read the SentrySearch sample threat report",
  external: true,
};
const sentrySearchSandbox: ProjectPageLink = {
  href: "https://sentrysearch.ricomanifesto.com/sandbox",
  label: "Try the interactive review sandbox",
  external: true,
};
const sentrySearchEvidence: ProjectPageLink = {
  href: "/projects/sentrysearch/llm-evaluation/",
  label: "How I evaluate generated threat reports",
  external: false,
};
const sentrySearchPinnedTest: ProjectPageLink = {
  href: "https://github.com/ricomanifesto/SentrySearch/blob/c7631a6df777bc05948ffa2454ea9ab6625e2040/tests/test_llm_evaluation.py#L775-L804",
  label: "Inspect the test that rejects a rewrite introducing a blocking failure",
  external: true,
};

const sentryDigestRepo: ProjectActionLink = {
  href: "https://github.com/ricomanifesto/SentryDigest",
  external: true,
};
const sentryDigestDemo: ProjectActionLink = {
  href: "https://sentrydigest.ricomanifesto.com/",
  external: true,
};
const sentryDigestEvidence: ProjectPageLink = {
  href: "https://sentrydigest.ricomanifesto.com/archive/",
  label: "Browse previous issues",
  external: true,
};

const sentryInsightRepo: ProjectActionLink = {
  href: "https://github.com/ricomanifesto/SentryInsight",
  external: true,
};
const sentryInsightDemo: ProjectActionLink = {
  href: "https://sentryinsight.ricomanifesto.com/",
  external: true,
};
const sentryInsightEvidence: ProjectPageLink = {
  href: "https://sentryinsight.ricomanifesto.com/reports/",
  label: "Read past reports",
  external: true,
};

const grcInsightRepo: ProjectActionLink = {
  href: "https://github.com/ricomanifesto/GRCInsight",
  external: true,
};
const grcInsightDemo: ProjectActionLink = {
  href: "https://grcinsight.ricomanifesto.com/",
  external: true,
};
const grcInsightEvidence: ProjectPageLink = {
  href: "https://grcinsight.ricomanifesto.com/publication-history/",
  label: "See what got published and what held it up",
  external: true,
};

export const projects: readonly PortfolioProject[] = [
  {
    title: "Threat Research Workspace",
    description:
      "I built SentrySearch to help me decide whether I had enough evidence to write a detection. The sample report passed all 28 automated checks. If you asked me whether an analyst had signed off on it, I’d have to tell you there’s no review on record.",
    card: {
      paragraphs: [
        [
          "I built ",
          {
            label: "SentrySearch",
            ariaLabel: "SentrySearch live site",
            href: sentrySearchDemo.href,
            external: true,
          },
          " so I could check a threat report against the original research before writing a detection.",
        ],
        [
          "A model can do a much better job of explaining why a registry key matters and change the key in the process. If I search a thousand machines for the wrong key and get no hits, what have I actually ruled out?",
        ],
        [
          "I can live with a clumsy explanation. I need to be able to find that key in the original research. That’s why ",
          {
            label: "one of my tests",
            ariaLabel: "one of my tests in SentrySearch",
            href: sentrySearchPinnedTest.href,
            external: true,
          },
          " fails if SentrySearch keeps the version that passed more checks.",
        ],
      ],
      links: [
        {
          label: "Read the sample report",
          href: sentrySearchSample.href,
          external: sentrySearchSample.external,
        },
        {
          label: sentrySearchEvidence.label,
          href: sentrySearchEvidence.href,
          external: sentrySearchEvidence.external,
        },
        {
          label: "Project overview",
          href: "/projects/sentrysearch/",
          external: false,
        },
        {
          label: "Code",
          href: sentrySearchRepo.href,
          external: sentrySearchRepo.external,
        },
      ],
    },
    links: {
      repository: sentrySearchRepo,
      demo: sentrySearchDemo,
    },
    image: {
      src: "/images/SentrySearch.jpg",
      webpSrcSet: "/images/SentrySearch-640.webp 640w, /images/SentrySearch-1280.webp 1280w",
      darkSrc: "/images/SentrySearch-dark.jpg",
      darkWebpSrcSet: "/images/SentrySearch-dark-640.webp 640w, /images/SentrySearch-dark-1280.webp 1280w",
      ogImageSrc: "/images/projects/sentrysearch-og.png",
      ogImageAlt:
        "Editorial card for SentrySearch illustrating three linked source channels feeding a threat profile card and binary pass or fail rubric gate.",
      width: 2048,
      height: 1280,
      alt: "Tabletop stone model carved into a jointed drafting slab where dark-slate fragments in a recessed intake trough feed along three scribed tracks into a stepped stone-and-cobalt monolith linked to a cobalt-inlaid verification cube, representing SentrySearch's linked-source threat profiles and binary section checks.",
      decorative: true,
    },
    page: {
      slug: "sentrysearch",
      name: "SentrySearch",
      pageTitle: "SentrySearch | Threat research tools by Michael Rico",
      metaDescription:
        "SentrySearch builds open-source threat research profiles with linked sources, saved reports, detection ideas, and binary section checks.",
      openingSegments: [
        "I built SentrySearch to help me decide whether I had enough evidence to write a detection. The ",
        {
          label: "sample report",
          href: sentrySearchSample.href,
          external: true,
        },
        " passed all 28 automated checks. If you asked me whether an analyst had signed off on it, I’d have to tell you there’s no review on record.",
      ],
      caseStudy: {
        audience: "Threat analysts and detection engineers who want research they can check and reuse.",
        problem:
          "Notes on malware, attack tools, and exposed software end up scattered across tabs and advisories, and generated summaries can sound polished while dropping or altering the details a detection depends on.",
        outcome:
          "Analysts get one saved threat profile with linked sources, detection ideas, and visible pass or fail section checks so weak coverage and missing human review stay in view.",
        trust:
          "Each report keeps its source links attached, shows which automated checks passed or failed, and leaves human review status explicit rather than implying analyst sign-off.",
      },
      sampleReport: sentrySearchSample,
      interactiveSandbox: sentrySearchSandbox,
      evidence: sentrySearchEvidence,
      pinnedTest: sentrySearchPinnedTest,
    },
  },
  {
    title: "Scheduled Security Briefings",
    description:
      "SentryDigest pulls from monitored security feeds and publishes a scheduled three-hour briefing with UTC timestamps, feed health checks, and an archive of past issues.",
    card: {
      paragraphs: [
        [
          "If I haven’t seen anything from a research team in a month, I’d like to know whether they’ve been quiet or I’ve been checking an old feed. ",
          {
            label: "SentryDigest",
            ariaLabel: "SentryDigest live site",
            href: sentryDigestDemo.href,
            external: true,
          },
          " pulls together security news every three hours and flags feeds that have gone quiet.",
        ],
      ],
      links: [
        {
          label: sentryDigestEvidence.label,
          href: sentryDigestEvidence.href,
          external: sentryDigestEvidence.external,
        },
        {
          label: "How it works",
          href: "/projects/sentrydigest/",
          external: false,
        },
        {
          label: "Code",
          href: sentryDigestRepo.href,
          external: sentryDigestRepo.external,
        },
      ],
    },
    links: {
      repository: sentryDigestRepo,
      demo: sentryDigestDemo,
    },
    image: {
      src: "/images/SentryDigest.jpg",
      webpSrcSet: "/images/SentryDigest-640.webp 640w, /images/SentryDigest-1280.webp 1280w",
      darkSrc: "/images/SentryDigest-dark.jpg",
      darkWebpSrcSet: "/images/SentryDigest-dark-640.webp 640w, /images/SentryDigest-dark-1280.webp 1280w",
      ogImageSrc: "/images/projects/sentrydigest-og.png",
      ogImageAlt:
        "Editorial card for SentryDigest illustrating monitored RSS feed lanes and a quiet-source flag routed through a three-bay sluice into three deduplicated briefings.",
      width: 2048,
      height: 1280,
      alt: "Tabletop stone model recessed into a jointed drafting slab where raw stone fragments in an intake basin pass an oxidized-iron quiet-source check-bar inside a three-bay sluice gate to seat three veined mineral-jade slabs in a scribed tray, representing SentryDigest's scheduled three-hour security briefings and feed health checks.",
      decorative: true,
    },
    page: {
      slug: "sentrydigest",
      name: "SentryDigest",
      pageTitle: "SentryDigest | Scheduled security briefings by Michael Rico",
      metaDescription:
        "SentryDigest publishes a scheduled three-hour security briefing with UTC timestamps, quiet-feed checks, and an archive of previous issues.",
      caseStudy: {
        audience: "Security analysts who want a quick, repeatable check on what changed across monitored public feeds.",
        problem:
          "Useful advisories get buried under duplicate coverage, stale posts, and feeds that silently stop updating.",
        outcome:
          "Analysts can scan one deduplicated three-hour briefing with UTC timestamps and see which monitored feeds have gone quiet.",
        trust:
          "Feed health and source links stay visible on every issue, so readers can check what was polled and inspect retained issues in the archive.",
      },
      evidence: sentryDigestEvidence,
    },
  },
  {
    title: "Active Exploitation Reports",
    description:
      "SentryInsight tracks active CVE exploitation in dated reports covering affected products, reported attack details, and linked sources. If a new run fails validation, publishing stops and the last published report stays live.",
    card: {
      paragraphs: [
        [
          "When I’m trying to figure out which patch to look at first, I want to know who’s actually seen the vulnerability exploited. ",
          {
            label: "SentryInsight",
            ariaLabel: "SentryInsight live site",
            href: sentryInsightDemo.href,
            external: true,
          },
          " puts the affected products and CVEs alongside the reporting so I can check what’s been confirmed.",
        ],
      ],
      links: [
        {
          label: sentryInsightEvidence.label,
          href: sentryInsightEvidence.href,
          external: sentryInsightEvidence.external,
        },
        {
          label: "How it works",
          href: "/projects/sentryinsight/",
          external: false,
        },
        {
          label: "Code",
          href: sentryInsightRepo.href,
          external: sentryInsightRepo.external,
        },
      ],
    },
    links: {
      repository: sentryInsightRepo,
      demo: sentryInsightDemo,
    },
    image: {
      src: "/images/SentryInsight.jpg",
      webpSrcSet: "/images/SentryInsight-640.webp 640w, /images/SentryInsight-1280.webp 1280w",
      darkSrc: "/images/SentryInsight-dark.jpg",
      darkWebpSrcSet: "/images/SentryInsight-dark-640.webp 640w, /images/SentryInsight-dark-1280.webp 1280w",
      ogImageSrc: "/images/projects/sentryinsight-og.png",
      ogImageAlt:
        "Editorial card for SentryInsight illustrating a lowered fail-closed validation bar halting an invalid run while keeping the last verified CVE exploitation report live.",
      width: 2048,
      height: 1280,
      alt: "Tabletop stone model recessed into a jointed drafting slab where a bolted dark-steel fail-closed gate bar across mortised stone posts protects an intact cobalt-banded travertine plinth while halting a shear-cracked terracotta block in the outer well, representing SentryInsight keeping the last verified CVE exploitation report when a new run fails validation.",
      decorative: true,
    },
    page: {
      slug: "sentryinsight",
      name: "SentryInsight",
      pageTitle: "SentryInsight | Active CVE exploitation reports by Michael Rico",
      metaDescription:
        "SentryInsight publishes dated active CVE exploitation reports with affected products, linked sources, past reports, and fail-closed validation.",
      caseStudy: {
        audience: "Threat analysts and incident responders triaging actively exploited vulnerabilities.",
        problem:
          "CVE records, vendor advisories, and in-the-wild exploitation reports usually live in separate places when teams are deciding which vulnerabilities to investigate first.",
        outcome:
          "Responders can review affected products, CVEs, and linked exploitation reporting in one dated brief instead of stitching together separate advisories.",
        trust:
          "When the sources haven’t changed, SentryInsight checks a content fingerprint and skips the model call. If a new report fails validation, publishing stops and the last published report stays up alongside the dated report archive.",
      },
      evidence: sentryInsightEvidence,
    },
  },
  {
    title: "Regulatory and Compliance Reports",
    description:
      "GRCInsight maps regulatory and security updates to common control frameworks, attaches the source list, and logs whether recent scheduled runs were published, kept as-is, or rejected.",
    card: {
      paragraphs: [
        [
          "I can read a summary of a new requirement and still have no idea whether it applies to us. ",
          {
            label: "GRCInsight",
            ariaLabel: "GRCInsight live site",
            href: grcInsightDemo.href,
            external: true,
          },
          " points me to the controls I’d review, who I’d want to talk to, and the source I’d bring to that conversation.",
        ],
      ],
      links: [
        {
          label: grcInsightEvidence.label,
          href: grcInsightEvidence.href,
          external: grcInsightEvidence.external,
        },
        {
          label: "How it works",
          href: "/projects/grcinsight/",
          external: false,
        },
        {
          label: "Code",
          href: grcInsightRepo.href,
          external: grcInsightRepo.external,
        },
      ],
    },
    links: {
      repository: grcInsightRepo,
      demo: grcInsightDemo,
    },
    image: {
      src: "/images/GRCInsight.jpg",
      webpSrcSet: "/images/GRCInsight-640.webp 640w, /images/GRCInsight-1280.webp 1280w",
      darkSrc: "/images/GRCInsight-dark.jpg",
      darkWebpSrcSet: "/images/GRCInsight-dark-640.webp 640w, /images/GRCInsight-dark-1280.webp 1280w",
      ogImageSrc: "/images/projects/grcinsight-og.png",
      ogImageAlt:
        "Editorial card for GRCInsight illustrating a regulatory notice routing grid leading into published, kept, and refused outcome lanes.",
      width: 2048,
      height: 1280,
      alt: "Tabletop stone model carved into a jointed drafting slab where five flat intake tablets route across a scribed steel-guided control matrix into forest-emerald published, raw-ochre retained, and terracotta-chamfered slate refused terminal bays, representing GRCInsight's control-framework mapping and public run outcome journal.",
      decorative: true,
    },
    page: {
      slug: "grcinsight",
      name: "GRCInsight",
      pageTitle: "GRCInsight | Regulatory and compliance control mapping by Michael Rico",
      metaDescription:
        "GRCInsight maps regulatory and security updates to control frameworks, attaches source manifests, and logs whether runs were published, kept as-is, or rejected.",
      caseStudy: {
        audience: "Security and compliance teams tracking how regulatory updates affect existing controls.",
        problem:
          "New regulatory notices and security news rarely spell out which framework controls they touch or whether a report run had enough evidence to publish.",
        outcome:
          "Compliance teams can see which framework controls a new regulatory notice may touch, who to bring into the review, and the linked sources behind the brief, alongside the published run journal.",
        trust:
          "If the sources haven’t changed or the required evidence is missing, GRCInsight checks the source digest and skips the model call. The publication history shows which recent runs produced a new report, kept the previous one, or stopped short of publishing.",
      },
      evidence: grcInsightEvidence,
    },
  },
];
