import { expect, test } from "@playwright/test";

const projects = [
  {
    title: "Threat Research Workspace",
    name: "SentrySearch",
    slug: "sentrysearch",
    claim: "SentrySearch researches malware, attack tools, and exposed technologies, then builds reports with linked sources, detection ideas, a saved report library, and binary section checks.",
    techStack: ["Next.js", "TypeScript", "FastAPI", "PostgreSQL", "Supabase", "AWS S3"],
    programmingLanguage: ["TypeScript", "Python"],
    evidenceHref: "/projects/sentrysearch/llm-evaluation/",
    evidenceExternal: false,
    caseStudy: [
      "Threat analysts and detection engineers who want research they can check and reuse.",
      "Notes on malware, attack tools, and exposed software end up scattered across tabs and advisories, making them hard to verify later or turn into detections.",
      "Analysts move from scattered advisories or cross-app briefing seeds carrying optional active-exploitation signal tiers into /generate, orienting defender hunting queries toward post-exploitation artifacts, emergency mitigations, and detection rules in one reusable threat profile where weak sections, source gaps, and post-vintage 30-day developments are flagged before detections are written.",
      "Each report keeps its source links attached and marks failed or unevaluated section checks instead of hiding weak coverage. Cross-app active-exploitation orientation signals remain strictly non-evidential until live operational sources are captured, and post-vintage 30-day developments are surfaced alongside saved profiles as separate context rather than rewriting historical reports or disguising inferred threads as direct evidence.",
    ],
  },
  {
    title: "Scheduled Security Briefings",
    name: "SentryDigest",
    slug: "sentrydigest",
    claim: "SentryDigest pulls from monitored security feeds and publishes a scheduled three-hour briefing with UTC timestamps, feed health checks, and an archive of past issues.",
    techStack: ["TypeScript", "Effect", "Node.js", "RSS", "GitHub Actions"],
    programmingLanguage: "TypeScript",
    evidenceHref: "https://sentrydigest.ricomanifesto.com/archive/",
    evidenceExternal: true,
    caseStudy: [
      "Security analysts who want a quick, repeatable check on what changed across public feeds.",
      "Useful advisories get buried under duplicate coverage, stale posts, and broken feeds, so morning triage often starts from scratch.",
      "Analysts start each shift with one deduplicated three-hour briefing polling 18 security news, vendor, and frontline MDR research feeds, with quiet sources flagged upfront, corroborated active exploitation signals published in cve-signals.json, and follow-up reporting linked across the last 30 days of issues.",
      "Feed health and source links stay visible on every issue, so readers can check what was polled before sharing an item. Corroborated active exploitation signals fuse multi-publisher velocity with CISA KEV, ENISA EUVD, and FIRST EPSS telemetry without fabricating unverified severity scores. Bounded 30-day backward connections distinguish exact CVE or URL matches, citation backlinks, and distinctive-entity threads without mutating closed archives or presenting inferred threads as direct source evidence.",
    ],
  },
  {
    title: "Active Exploitation Reports",
    name: "SentryInsight",
    slug: "sentryinsight",
    claim: "SentryInsight tracks active CVE exploitation in dated reports covering affected products, attack details, and patching priorities. If a new run fails validation, the site keeps the last verified report.",
    techStack: ["Python", "TypeScript", "Effect", "LangGraph", "Pydantic", "OpenRouter"],
    programmingLanguage: ["Python", "TypeScript"],
    evidenceHref: "https://sentryinsight.ricomanifesto.com/reports/",
    evidenceExternal: true,
    caseStudy: [
      "Threat analysts and incident responders triaging actively exploited vulnerabilities.",
      "CVE records, vendor advisories, and in-the-wild exploitation reports usually live in separate places when teams are trying to set patching order.",
      "Responders set patching order from one verified exploitation brief ingesting SentryDigest feeds and attested active exploitation signals, linking follow-up CVE and non-CVE citation threads across the prior 30 days of issues without stitching together separate advisories.",
      "Deterministic digest and candidate-fingerprint checks skip model calls when upstream exploitation sources have not changed. Malformed multi-CVE vendor tables are isolated so unparsed version spans degrade cleanly to unresolved status instead of rejecting corroborated active-exploitation findings. Bounded 30-day backward connections keep exact CVE matches and citation backlinks separate from inferred entity threads without rewriting closed archives. If a run fails validation, publishing stops and the last verified report stays live alongside dated archives.",
    ],
  },
  {
    title: "Regulatory and Compliance Reports",
    name: "GRCInsight",
    slug: "grcinsight",
    claim: "GRCInsight maps regulatory and security updates to common control frameworks, attaches the source list, and logs whether each run was published, kept as-is, or rejected.",
    techStack: ["Python", "TypeScript", "Effect", "FastAPI", "OpenRouter"],
    programmingLanguage: ["Python", "TypeScript"],
    evidenceHref: "https://grcinsight.ricomanifesto.com/publication-history/",
    evidenceExternal: true,
    caseStudy: [
      "Security and compliance teams tracking how regulatory updates affect existing controls.",
      "New regulatory notices and security news rarely spell out which framework controls they touch or whether a report run had enough evidence to publish.",
      "Compliance teams prioritize actively exploited CVEs within a bounded evidence window alongside regulatory updates, mapping confirmed in-the-wild exploitation to emergency active-exploitation response controls (remediation timelines, compensating WAF or config mitigations, service restarts, and pre-patch compromise checks) and tracking cross-control shifts and citation threads across the prior 30 days of issues with an explicit source manifest and public run history.",
      "Deterministic digest and evidence-set checks skip generative synthesis when upstream GRC or primary regulatory sources are unchanged or absent, and keep active-exploitation prioritization inside the bounded evidence window. Bounded 30-day backward connections surface prior cross-control shifts and citation links without altering closed archives or disguising inferred threads as direct regulatory evidence. The public run journal records whether each scheduled build was published, kept as-is, or refused.",
    ],
  },
];

test("shows all project case studies as an editorial desktop sequence", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/");

  const pipeline = page.locator("#projects .projects-pipeline");
  await expect(pipeline).toBeVisible();
  const pipelineNewsletter = pipeline.getByRole("link", { name: "Security & GRC Notes" });
  await expect(pipelineNewsletter).toHaveAttribute("href", "https://newsletter.ricomanifesto.com/");
  await expect(pipelineNewsletter).toHaveAttribute("target", "_blank");
  await expect(pipelineNewsletter).toHaveAttribute("rel", "noopener noreferrer");

  const collection = page.getByTestId("project-collection");
  const cards = collection.getByRole("article");
  await expect(cards).toHaveCount(4);

  for (const project of projects) {
    const card = collection.getByRole("article").filter({
      has: page.getByRole("heading", { name: project.title }),
    });
    await expect(card).toHaveCount(1);
    await expect(card.locator(".project-card-description")).toHaveText(project.claim);
    await expect(card.locator(".project-card-outcome")).toContainText(project.caseStudy[2]);
    await expect(card.locator(".project-card-tech-stack")).toHaveText(
      `Built with ${project.techStack.join(", ")}.`,
    );
    const titleLink = card.locator(".project-card-title a");
    await expect(titleLink).toHaveAttribute("href", `/projects/${project.slug}/`);
    await expect(titleLink).not.toHaveAttribute("target", "_blank");
    const caseStudyLink = card.getByRole("link", { name: `Case study for ${project.title}` });
    await expect(caseStudyLink).toBeVisible();
    await expect(caseStudyLink).toHaveAttribute("href", `/projects/${project.slug}/`);
    await expect(caseStudyLink).not.toHaveAttribute("target", "_blank");
    await expect(card.getByRole("link", { name: "See how it works" })).toHaveCount(0);
    await expect(card.getByRole("link", { name: "Inspect the evidence" })).toHaveCount(0);
    await expect(
      card.getByRole("link", { name: `Repository for ${project.title}` }),
    ).toBeVisible();
  }

  const boxes = await cards.evaluateAll((elements) => elements.map((element) => {
    const { left, top, width, height } = element.getBoundingClientRect();
    return { left, top, width, height };
  }));

  for (let index = 1; index < boxes.length; index += 1) {
    expect(boxes[index].top).toBeGreaterThan(boxes[index - 1].top + boxes[index - 1].height - 2);
    expect(Math.abs(boxes[index].left - boxes[0].left)).toBeLessThan(2);
    expect(Math.abs(boxes[index].width - boxes[0].width)).toBeLessThan(2);
  }
});

test("uses a natural vertical project sequence on mobile", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");

  const collection = page.getByTestId("project-collection");
  const cards = collection.getByRole("article");
  await expect(cards).toHaveCount(4);
  await expect(page.getByRole("button", { name: "Previous project" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Next project" })).toHaveCount(0);

  const positions = await cards.evaluateAll((elements) => elements.map((element) => {
    const { left, top } = element.getBoundingClientRect();
    return { left, top };
  }));
  const metrics = await collection.evaluate((element) => {
    const style = getComputedStyle(element);
    return {
      clientWidth: element.clientWidth,
      scrollWidth: element.scrollWidth,
      overflowX: style.overflowX,
      scrollSnapType: style.scrollSnapType,
      documentClientWidth: document.documentElement.clientWidth,
      documentScrollWidth: document.documentElement.scrollWidth,
    };
  });

  expect(metrics.scrollWidth).toBe(metrics.clientWidth);
  expect(metrics.overflowX).not.toBe("auto");
  expect(metrics.scrollSnapType).toBe("none");
  expect(metrics.documentScrollWidth).toBe(metrics.documentClientWidth);
  expect(positions[1].top).toBeGreaterThan(positions[0].top);
  expect(positions[2].top).toBeGreaterThan(positions[1].top);
  expect(positions[3].top).toBeGreaterThan(positions[2].top);
  for (const position of positions) {
    expect(position.left).toBeGreaterThanOrEqual(0);
  }
});

test("keeps every project action tappable and project copy at readable contrast", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");

  const cards = page.getByTestId("project-collection").getByRole("article");

  for (let index = 0; index < await cards.count(); index += 1) {
    const card = cards.nth(index);
    await card.scrollIntoViewIfNeeded();

    for (const link of await card.getByRole("link").all()) {
      const box = await link.boundingBox();
      expect(box).not.toBeNull();
      expect(box.width).toBeGreaterThanOrEqual(44);
      expect(box.height).toBeGreaterThanOrEqual(44);
    }
  }

  const contrastRatios = await cards.evaluateAll((elements) => {
    const parseRgb = (value) => (value.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number);
    const luminance = (rgb) => rgb
      .map((channel) => channel / 255)
      .map((channel) => channel <= 0.04045
        ? channel / 12.92
        : ((channel + 0.055) / 1.055) ** 2.4)
      .reduce((sum, channel, index) => sum + channel * [0.2126, 0.7152, 0.0722][index], 0);
    const contrast = (foreground, background) => {
      const light = Math.max(luminance(parseRgb(foreground)), luminance(parseRgb(background)));
      const dark = Math.min(luminance(parseRgb(foreground)), luminance(parseRgb(background)));
      return (light + 0.05) / (dark + 0.05);
    };

    const effectiveBackground = (element) => {
      // Cards are transparent; measure against the first opaque ancestor background.
      for (let current = element; current; current = current.parentElement) {
        const color = getComputedStyle(current).backgroundColor;
        const alpha = color.match(/rgba\([^)]*,\s*([\d.]+)\)/);
        if (!alpha || Number(alpha[1]) > 0) {
          return color;
        }
      }
      return "rgb(255, 255, 255)";
    };

    return elements.flatMap((card) => {
      const background = effectiveBackground(card);
      return Array.from(card.querySelectorAll([
        ".project-card-name",
        ".project-card-title",
        ".project-card-description",
        ".project-card-outcome",
        ".project-card-outcome-label",
        ".project-card-tech-stack",
        ".project-action-link",
      ].join(","))).map((element) => ({
        ratio: contrast(getComputedStyle(element).color, background),
        text: element.textContent?.trim(),
      }));
    });
  });

  for (const result of contrastRatios) {
    expect(result.ratio, result.text).toBeGreaterThanOrEqual(4.5);
  }
});

test("keeps meaningful homepage content available before it enters the viewport", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto("/");

  const hiddenContent = await page.evaluate(() => {
    const selectors = [
      "#about .section-title",
      "#about .about-body-copy",
      "#about .about-technology-item",
      "#projects .section-title",
      "#projects h3",
      "#writing .section-title",
      "footer .footer-copy",
    ];

    return selectors.flatMap((selector) => Array.from(document.querySelectorAll(selector)))
      .filter((element) => getComputedStyle(element).opacity !== "1")
      .map((element) => ({
        opacity: getComputedStyle(element).opacity,
        text: element.textContent?.trim().slice(0, 80),
      }));
  });

  expect(hiddenContent).toEqual([]);
});

test("links homepage project cards to their case-study routes", async ({ page, request }) => {
  const sitemapResponse = await request.get("/sitemap.xml");
  expect(sitemapResponse.ok()).toBe(true);
  const sitemap = await sitemapResponse.text();
  const projectPaths = Array.from(sitemap.matchAll(
    /<loc>https:\/\/ricomanifesto\.com(\/projects\/[^<]+)<\/loc>/g,
  )).map((match) => match[1]);

  await page.goto("/");
  const homepagePaths = await page.locator("#projects a[href^='/projects/']").evaluateAll(
    (links) => links.map((link) => link.getAttribute("href")),
  );
  const expectedProjectPaths = projects.map((project) => `/projects/${project.slug}/`);

  expect(projectPaths).toHaveLength(5);
  expect(Array.from(new Set(homepagePaths))).toEqual(expectedProjectPaths);
  expect(homepagePaths).toHaveLength(expectedProjectPaths.length * 2);

  await page.getByRole("link", { name: "Case study for Threat Research Workspace" }).click();
  await expect(page).toHaveURL(/\/projects\/sentrysearch\/$/);
  await expect(page.getByRole("heading", { level: 1, name: "Threat Research Workspace" })).toBeVisible();
  await page.getByRole("link", { name: "Inspect SentrySearch evidence" }).click();
  await expect(page).toHaveURL(/\/projects\/sentrysearch\/llm-evaluation\/$/);
});

for (const project of projects) {
  test(`keeps the ${project.name} case study inside the shared site shell`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`/projects/${project.slug}/`);

    await expect(page.getByRole("link", { name: "Skip to main content" })).toBeAttached();
    await expect(page.getByRole("banner")).toBeVisible();
    await expect(page.getByRole("link", { name: "Rico Manifesto", exact: true })).toBeVisible();
    await expect(page.locator("main#main-content")).toBeVisible();
    await expect(page.getByRole("heading", { level: 1, name: project.title })).toBeVisible();
    await expect(page.locator(".project-detail-description")).toHaveText(project.claim);
    await expect(page.locator(".project-detail-tech li")).toHaveText(project.techStack);
    const structuredData = JSON.parse(
      await page.locator('script[type="application/ld+json"]').textContent(),
    );
    const projectSchema = structuredData["@graph"].find(
      (entry) => entry["@type"] === "SoftwareSourceCode",
    );
    expect(projectSchema.programmingLanguage).toEqual(project.programmingLanguage);
    const caseStudy = page.getByRole("region", { name: "What this project changes" });
    await expect(caseStudy.getByRole("term")).toHaveText([
      "Built for",
      "The problem",
      "The outcome",
      "Why it can be trusted",
    ]);
    await expect(caseStudy.getByRole("definition")).toHaveText(project.caseStudy);
    const evidenceLink = page.getByRole("link", { name: `Inspect ${project.name} evidence` });
    await expect(evidenceLink).toHaveAttribute("href", project.evidenceHref);
    if (project.evidenceExternal) {
      await expect(evidenceLink).toHaveAttribute("target", "_blank");
      await expect(evidenceLink).toHaveAttribute("rel", "noopener noreferrer");
    }
    await expect(page.getByRole("contentinfo")).toContainText("Rico Manifesto");
  });
}

test("keeps the nested LLM evaluation inside the shared site shell", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/projects/sentrysearch/llm-evaluation/");

  await expect(page.getByRole("banner")).toBeVisible();
  await expect(page.getByRole("heading", {
    level: 1,
    name: "Evaluating Threat Research Sections in SentrySearch",
  })).toBeVisible();
  await expect(page.getByRole("heading", {
    level: 2,
    name: "What this solves in practice",
  })).toBeVisible();
  await expect(page.getByRole("link", { name: "SentrySearch case study" })).toHaveAttribute(
    "href",
    "/projects/sentrysearch/",
  );
  await expect(page.getByRole("contentinfo")).toContainText("Rico Manifesto");

  const revision = "c70749ffe7c1b8a38f890680187b8f3d9613f1b6";
  const vintage = page.locator(".project-evidence-vintage");
  await expect(vintage).toHaveText("Evidence pinned at c70749ff");
  await expect(vintage.getByRole("link", {
    name: "View SentrySearch evidence revision c70749ff",
  })).toHaveAttribute("href", `https://github.com/ricomanifesto/SentrySearch/commit/${revision}`);

  const evidenceLinks = page.locator(".project-evidence-list a");
  await expect(evidenceLinks).toHaveCount(5);
  for (const link of await evidenceLinks.all()) {
    await expect(link).toHaveAttribute(
      "href",
      /https:\/\/github\.com\/ricomanifesto\/SentrySearch\/blob\/[0-9a-f]{40}\/src\/core\//,
    );
    await expect(link).not.toHaveAttribute("href", /\/blob\/(?:main|master)\//);
  }
});

test("keeps project evidence usable without JavaScript", async ({ browser, baseURL }) => {
  const context = await browser.newContext({
    baseURL,
    javaScriptEnabled: false,
    viewport: { width: 390, height: 844 },
  });
  const page = await context.newPage();
  const response = await page.goto("/#projects");

  expect(response?.status()).toBe(200);
  await expect(page.getByRole("region", { name: "Selected work" })).toBeVisible();
  for (const project of projects) {
    await expect(page.getByText(project.claim, { exact: true })).toBeVisible();
  }

  await page.goto("/projects/sentrysearch/llm-evaluation/");
  await expect(page.locator(".project-evidence-vintage")).toHaveText(
    "Evidence pinned at c70749ff",
  );
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(1);
  await context.close();
});
