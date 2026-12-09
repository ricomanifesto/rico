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

export interface ProjectInterfaceDiagram {
  readonly src: string;
  readonly mobileSrc: string;
  readonly width: number;
  readonly height: number;
  readonly mobileWidth: number;
  readonly mobileHeight: number;
  readonly alt: string;
  readonly caption: string;
}

export interface ProjectPageDetails {
  readonly slug: string;
  readonly name: string;
  readonly metaDescription: string;
  readonly programmingLanguages: readonly string[];
  readonly caseStudy: ProjectCaseStudy;
  readonly interfaceDiagram: ProjectInterfaceDiagram;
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
  readonly image: ProjectImage;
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
        outcome: "Analysts move from scattered advisories or cross-app briefing seeds carrying optional active-exploitation signal tiers into /generate, orienting defender hunting queries toward post-exploitation artifacts, emergency mitigations, and detection rules in one reusable threat profile where weak sections, source gaps, and post-vintage 30-day developments are flagged before detections are written.",
        trust: "Each report keeps its source links attached and marks failed or unevaluated section checks instead of hiding weak coverage. Cross-app active-exploitation orientation signals remain strictly non-evidential until live operational sources are captured, and post-vintage 30-day developments are surfaced alongside saved profiles as separate context rather than rewriting historical reports or disguising inferred threads as direct evidence.",
      },
      interfaceDiagram: {
        src: "/images/projects/sentrysearch-interface.svg",
        mobileSrc: "/images/projects/sentrysearch-interface-mobile.svg",
        width: 920,
        height: 476,
        mobileWidth: 460,
        mobileHeight: 688,
        alt: "SentrySearch threat profile verification interface showing a Cobalt Strike header with a Passed rubric badge, binary section checks (required_fields_populated PASS, evidence_admissibility_gate PASS, blocking failures 0), attributed finding and detection guidance rows citing cobaltstrike.com and attack.mitre.org, and a separate post-vintage 30-day developments context strip.",
        caption: "Close-crop of the SentrySearch profile verification surface: deterministic pre-judge checks, attributed finding and detection rows, and a separate post-vintage 30-day developments strip that leaves saved profiles untouched.",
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
        outcome: "Analysts start each shift with one deduplicated three-hour briefing polling 18 security news, vendor, and frontline MDR research feeds, with quiet sources flagged upfront, corroborated active exploitation signals published in cve-signals.json, and follow-up reporting linked across the last 30 days of issues.",
        trust: "Feed health and source links stay visible on every issue, so readers can check what was polled before sharing an item. Corroborated active exploitation signals fuse multi-publisher velocity with CISA KEV, ENISA EUVD, and FIRST EPSS telemetry without fabricating unverified severity scores. Bounded 30-day backward connections distinguish exact CVE or URL matches, citation backlinks, and distinctive-entity threads without mutating closed archives or presenting inferred threads as direct source evidence.",
      },
      interfaceDiagram: {
        src: "/images/projects/sentrydigest-interface.svg",
        mobileSrc: "/images/projects/sentrydigest-interface-mobile.svg",
        width: 920,
        height: 484,
        mobileWidth: 460,
        mobileHeight: 736,
        alt: "SentryDigest scheduled briefing triage interface showing feed health across 7 active feeds with 3 quiet sources flagged and UTC timestamps, three operator scan lanes for Incident watch, Vulnerability triage, and Governance watch, and a 30-day connection trail separating exact CVE or URL citations from inferred entity threads.",
        caption: "Close-crop of the SentryDigest three-hour briefing surface: visible feed health and quiet-source flags, three operator scan lanes, and a 30-day connection trail that separates exact CVE or URL citations from entity threads.",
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
        outcome: "Responders set patching order from one verified exploitation brief ingesting SentryDigest feeds and attested active exploitation signals, linking follow-up CVE and non-CVE citation threads across the prior 30 days of issues without stitching together separate advisories.",
        trust: "Deterministic digest and candidate-fingerprint checks skip model calls when upstream exploitation sources have not changed. Malformed multi-CVE vendor tables are isolated so unparsed version spans degrade cleanly to unresolved status instead of rejecting corroborated active-exploitation findings. Bounded 30-day backward connections keep exact CVE matches and citation backlinks separate from inferred entity threads without rewriting closed archives. If a run fails validation, publishing stops and the last verified report stays live alongside dated archives.",
      },
      interfaceDiagram: {
        src: "/images/projects/sentryinsight-interface.svg",
        mobileSrc: "/images/projects/sentryinsight-interface-mobile.svg",
        width: 920,
        height: 484,
        mobileWidth: 460,
        mobileHeight: 724,
        alt: "SentryInsight dated exploitation report interface showing an On This Page section rail, an Exploitation Report executive summary, CVE reporting history date backlinks, and a fail-closed status notice stating that unconfirmed active exploitation remains labeled unknown and failed validation runs keep the last verified report live.",
        caption: "Close-crop of the SentryInsight exploitation report surface: section rail, executive triage summary, 30-day CVE reporting history backlinks, and the fail-closed status notice keeping unconfirmed exploitation labeled unknown.",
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
        outcome: "Compliance teams prioritize actively exploited CVEs within a bounded evidence window alongside regulatory updates, mapping confirmed in-the-wild exploitation to emergency active-exploitation response controls (remediation timelines, compensating WAF or config mitigations, service restarts, and pre-patch compromise checks) and tracking cross-control shifts and citation threads across the prior 30 days of issues with an explicit source manifest and public run history.",
        trust: "Deterministic digest and evidence-set checks skip generative synthesis when upstream GRC or primary regulatory sources are unchanged or absent, and keep active-exploitation prioritization inside the bounded evidence window. Bounded 30-day backward connections surface prior cross-control shifts and citation links without altering closed archives or disguising inferred threads as direct regulatory evidence. The public run journal records whether each scheduled build was published, kept as-is, or refused.",
      },
      interfaceDiagram: {
        src: "/images/projects/grcinsight-interface.svg",
        mobileSrc: "/images/projects/grcinsight-interface-mobile.svg",
        width: 920,
        height: 504,
        mobileWidth: 460,
        mobileHeight: 768,
        alt: "GRCInsight editorial compliance briefing interface showing a GRC Intelligence Report four-column count strip for Findings, High Priority, Control Areas, and Sources Reviewed, an ISO/IEC 27001:2022 and NIST CSF 2.0 control mapping row with [1]; [7] source receipt links and Earlier coverage first-citation tracking, and a Publication History ledger showing Published, Kept as-is, and Refused run dispositions.",
        caption: "Close-crop of the GRCInsight editorial compliance briefing: summary counts, ISO/IEC 27001:2022 and NIST CSF 2.0 control mappings with source receipts and earlier-coverage tracking, and the public Publication History run ledger.",
      },
      evidence: {
        href: "https://grcinsight.ricomanifesto.com/publication-history/",
        label: "Inspect the publication outcome journal",
        external: true,
      },
    },
  }
];
