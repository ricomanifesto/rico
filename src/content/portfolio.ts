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

export interface ProjectActionLink {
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

export interface ProjectCaseStudy {
  readonly audience: string;
  readonly problem: string;
  readonly outcome: string;
  readonly trust: string;
}

export interface ProjectPageDetails {
  readonly slug: string;
  readonly name: string;
  readonly metaDescription: string;
  readonly programmingLanguages: readonly string[];
  readonly caseStudy: ProjectCaseStudy;
  readonly sampleReport?: ProjectPageLink;
  readonly evidence: ProjectPageLink;
}

export interface PortfolioProject {
  readonly title: string;
  readonly description: string;
  readonly techStack: readonly string[];
  readonly links: {
    readonly repository: ProjectActionLink;
    readonly demo: ProjectActionLink | null;
  };
  readonly bgGradient: string;
  readonly image: ProjectImage | null;
  readonly page: ProjectPageDetails;
}

export interface AboutContent {
  readonly technologies: readonly string[];
}

export const aboutContent: AboutContent = {
  technologies: ["Python", "TypeScript", "Effect", "PostgreSQL", "FastAPI", "LangGraph"],
};

export const projectActionLinkBehavior: ProjectActionLinkBehavior = {
  externalTarget: "_blank",
  externalRel: "noopener noreferrer",
};

export const projects: readonly PortfolioProject[] = [
  {
    title: "Threat Research Workspace",
    description: "SentrySearch researches malware, attack tools, and exposed technologies, then builds reports with linked sources, detection ideas, a saved report library, and binary section checks.",
    techStack: ["Next.js", "TypeScript", "FastAPI", "PostgreSQL", "Supabase", "AWS S3"],
    links: {
      repository: {
        href: "https://github.com/ricomanifesto/SentrySearch",
        external: true,
      },
      demo: {
        href: "https://sentrysearch.ricomanifesto.com/",
        external: true,
      },
    },
    bgGradient: "from-purple-600 via-blue-600 to-cyan-600",
    image: {
      src: "/images/SentrySearch.jpg",
      webpSrcSet: "/images/SentrySearch-640.webp 640w, /images/SentrySearch-1280.webp 1280w",
      darkSrc: "/images/SentrySearch-dark.jpg",
      darkWebpSrcSet: "/images/SentrySearch-dark-640.webp 640w, /images/SentrySearch-dark-1280.webp 1280w",
      ogImageSrc: "/images/projects/sentrysearch-og.png",
      ogImageAlt: "Editorial card for SentrySearch illustrating three linked source channels feeding a threat profile card and binary pass or fail rubric gate.",
      width: 2048,
      height: 1280,
      alt: "Architectural stone model of dark-slate fragments feeding along datum-grooved tracks into a stepped cobalt-and-travertine monolith linked by a causal channel to an isolated verification cube with a cobalt inlay, representing SentrySearch's linked-source threat profiles and binary section checks.",
      decorative: true,
    },
    page: {
      slug: "sentrysearch",
      name: "SentrySearch",
      metaDescription: "SentrySearch builds security profiles with linked sources, saved reports, authenticated library search, detection ideas, and binary section checks.",
      programmingLanguages: ["TypeScript", "Python"],
      caseStudy: {
        audience: "Threat analysts and detection engineers who want research they can check and reuse.",
        problem: "Notes on malware, attack tools, and exposed software end up scattered across tabs and advisories, making them hard to verify later or turn into detections.",
        outcome: "Analysts move from scattered advisories to one reusable threat profile where weak sections, source gaps, and post-vintage 30-day developments are flagged before detections are written.",
        trust: "Each report keeps its source links attached and marks failed or unevaluated section checks instead of hiding weak coverage. Post-vintage 30-day developments are surfaced alongside saved profiles as separate context rather than rewriting historical reports or disguising inferred threads as direct evidence.",
      },
      sampleReport: {
        href: "https://sentrysearch.ricomanifesto.com/sample",
        label: "Read the SentrySearch sample threat report",
        external: true,
      },
      evidence: {
        href: "/projects/sentrysearch/llm-evaluation/",
        label: "Read the LLM evaluation case study",
        external: false,
      },
    },
  },
  {
    title: "Scheduled Security Briefings",
    description: "SentryDigest pulls from monitored security feeds and publishes a scheduled three-hour briefing with UTC timestamps, feed health checks, and an archive of past issues.",
    techStack: ["TypeScript", "Effect", "Node.js", "RSS", "GitHub Actions"],
    links: {
      repository: {
        href: "https://github.com/ricomanifesto/SentryDigest",
        external: true,
      },
      demo: {
        href: "https://sentrydigest.ricomanifesto.com/",
        external: true,
      },
    },
    bgGradient: "from-green-600 via-teal-600 to-blue-600",
    image: {
      src: "/images/SentryDigest.jpg",
      webpSrcSet: "/images/SentryDigest-640.webp 640w, /images/SentryDigest-1280.webp 1280w",
      darkSrc: "/images/SentryDigest-dark.jpg",
      darkWebpSrcSet: "/images/SentryDigest-dark-640.webp 640w, /images/SentryDigest-dark-1280.webp 1280w",
      ogImageSrc: "/images/projects/sentrydigest-og.png",
      ogImageAlt: "Editorial card for SentryDigest illustrating monitored RSS feed lanes and a quiet-source flag routed through a three-bay sluice into three deduplicated briefings.",
      width: 2048,
      height: 1280,
      alt: "Architectural stone model of scattered raw fragments passing a dark quiet-source check-bar inside a three-bay sluice gate to output three aligned mineral-jade slabs, representing SentryDigest's scheduled three-hour security briefings and feed health checks.",
      decorative: true,
    },
    page: {
      slug: "sentrydigest",
      name: "SentryDigest",
      metaDescription: "SentryDigest publishes a scheduled three-hour security briefing with UTC timestamps, feed health checks, and an archive of past issues.",
      programmingLanguages: ["TypeScript"],
      caseStudy: {
        audience: "Security analysts who want a quick, repeatable check on what changed across public feeds.",
        problem: "Useful advisories get buried under duplicate coverage, stale posts, and broken feeds, so morning triage often starts from scratch.",
        outcome: "Analysts start each shift with one deduplicated briefing instead of manually checking dozens of RSS feeds, with quiet sources flagged upfront and follow-up reporting linked across the last 30 days of issues.",
        trust: "Feed health and source links stay visible on every issue, so readers can check what was polled before sharing an item. Bounded 30-day backward connections distinguish exact CVE or URL matches, citation backlinks, and distinctive-entity threads without mutating closed archives or presenting inferred threads as direct source evidence.",
      },
      evidence: {
        href: "https://sentrydigest.ricomanifesto.com/archive/",
        label: "Browse retained digest issues",
        external: true,
      },
    },
  },
  {
    title: "Active Exploitation Reports",
    description: "SentryInsight tracks active CVE exploitation in dated reports covering affected products, attack details, and patching priorities. If a new run fails validation, the site keeps the last verified report.",
    techStack: ["Python", "TypeScript", "Effect", "LangGraph", "Pydantic", "OpenRouter"],
    links: {
      repository: {
        href: "https://github.com/ricomanifesto/SentryInsight",
        external: true,
      },
      demo: {
        href: "https://sentryinsight.ricomanifesto.com/",
        external: true,
      },
    },
    bgGradient: "from-red-600 via-pink-600 to-purple-600",
    image: {
      src: "/images/SentryInsight.jpg",
      webpSrcSet: "/images/SentryInsight-640.webp 640w, /images/SentryInsight-1280.webp 1280w",
      darkSrc: "/images/SentryInsight-dark.jpg",
      darkWebpSrcSet: "/images/SentryInsight-dark-640.webp 640w, /images/SentryInsight-dark-1280.webp 1280w",
      ogImageSrc: "/images/projects/sentryinsight-og.png",
      ogImageAlt: "Editorial card for SentryInsight illustrating a lowered fail-closed validation bar halting an invalid run while keeping the last verified CVE exploitation report live.",
      width: 2048,
      height: 1280,
      alt: "Architectural stone model of a bolted fail-closed gate bar protecting an intact datum-trimmed travertine plinth while a fractured terracotta block is halted outside, representing SentryInsight keeping the last verified CVE exploitation report when a new run fails validation.",
      decorative: true,
    },
    page: {
      slug: "sentryinsight",
      name: "SentryInsight",
      metaDescription: "SentryInsight publishes dated active exploitation reports with CVE sources, archived issues, and automatic retention of the last verified report when a run fails validation.",
      programmingLanguages: ["Python", "TypeScript"],
      caseStudy: {
        audience: "Threat analysts and incident responders triaging actively exploited vulnerabilities.",
        problem: "CVE records, vendor advisories, and in-the-wild exploitation reports usually live in separate places when teams are trying to set patching order.",
        outcome: "Responders set patching order from one verified exploitation brief that links follow-up CVE and non-CVE citation threads across the prior 30 days of issues without stitching together separate advisories.",
        trust: "Deterministic digest and candidate-fingerprint checks skip model calls when upstream exploitation sources have not changed. Bounded 30-day backward connections keep exact CVE matches and citation backlinks separate from inferred entity threads without rewriting closed archives. If a run fails validation, publishing stops and the last verified report stays live alongside dated archives.",
      },
      evidence: {
        href: "https://sentryinsight.ricomanifesto.com/reports/",
        label: "Browse dated exploitation reports",
        external: true,
      },
    },
  },
  {
    title: "Regulatory and Compliance Reports",
    description: "GRCInsight maps regulatory and security updates to common control frameworks, attaches the source list, and logs whether each run was published, kept as-is, or rejected.",
    techStack: ["Python", "TypeScript", "Effect", "FastAPI", "OpenRouter"],
    links: {
      repository: {
        href: "https://github.com/ricomanifesto/GRCInsight",
        external: true,
      },
      demo: {
        href: "https://grcinsight.ricomanifesto.com/",
        external: true,
      },
    },
    bgGradient: "from-orange-600 via-red-600 to-pink-600",
    image: {
      src: "/images/GRCInsight.jpg",
      webpSrcSet: "/images/GRCInsight-640.webp 640w, /images/GRCInsight-1280.webp 1280w",
      darkSrc: "/images/GRCInsight-dark.jpg",
      darkWebpSrcSet: "/images/GRCInsight-dark-640.webp 640w, /images/GRCInsight-dark-1280.webp 1280w",
      ogImageSrc: "/images/projects/grcinsight-og.png",
      ogImageAlt: "Editorial card for GRCInsight illustrating a regulatory notice routing grid leading into published, kept, and refused outcome lanes.",
      width: 2048,
      height: 1280,
      alt: "Architectural stone model of flat tablets routed across a control-mapping grid into forest-emerald published, ochre retained, and charcoal-terracotta refused outcome blocks, representing GRCInsight's control-framework mapping and public run outcome journal.",
      decorative: true,
    },
    page: {
      slug: "grcinsight",
      name: "GRCInsight",
      metaDescription: "GRCInsight maps regulatory and security updates to control frameworks, attaches source manifests, and logs whether each run was published, kept, or rejected.",
      programmingLanguages: ["Python", "TypeScript"],
      caseStudy: {
        audience: "Security and compliance teams tracking how regulatory updates affect existing controls.",
        problem: "New regulatory notices and security news rarely spell out which framework controls they touch or whether a report run had enough evidence to publish.",
        outcome: "Compliance teams see which existing controls are affected by new regulatory notices and track cross-control shifts and citation threads across the prior 30 days of issues, with an explicit source manifest and public run history.",
        trust: "Deterministic digest and evidence-set checks skip generative synthesis when upstream GRC or primary regulatory sources are unchanged or absent. Bounded 30-day backward connections surface prior cross-control shifts and citation links without altering closed archives or disguising inferred threads as direct regulatory evidence. The public run journal records whether each scheduled build was published, kept as-is, or refused.",
      },
      evidence: {
        href: "https://grcinsight.ricomanifesto.com/publication-history/",
        label: "Inspect the publication outcome journal",
        external: true,
      },
    },
  }
];
