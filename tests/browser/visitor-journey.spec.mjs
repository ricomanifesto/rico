import { expect, test } from "@playwright/test";

const projects = [
  {
    title: "Threat Research Workspace",
    name: "SentrySearch",
    slug: "sentrysearch",
    demoHref: "https://sentrysearch.ricomanifesto.com/",
    repoHref: "https://github.com/ricomanifesto/SentrySearch",
    caseStudyLabel: "Project overview",
    cardSnippet: "I built SentrySearch so I could check a threat report against the original research before writing a detection.",
    claim: "I built SentrySearch to help me decide whether I had enough evidence to write a detection. The sample report passed all 28 automated checks. If you asked me whether an analyst had signed off on it, I’d have to tell you there’s no review on record.",
    evidenceLabel: "How I evaluate generated threat reports",
    evidenceHref: "/projects/sentrysearch/llm-evaluation/",
    evidenceExternal: false,
    caseStudy: [
      "Threat analysts and detection engineers who want research they can check and reuse.",
      "Notes on malware, attack tools, and exposed software end up scattered across tabs and advisories, and generated summaries can sound polished while dropping or altering the details a detection depends on.",
      "Analysts get one saved threat profile with linked sources, detection ideas, and visible pass or fail section checks so weak coverage and missing human review stay in view.",
      "Each report keeps its source links attached, shows which automated checks passed or failed, and leaves human review status explicit rather than implying analyst sign-off.",
    ],
  },
  {
    title: "Scheduled Security Briefings",
    name: "SentryDigest",
    slug: "sentrydigest",
    demoHref: "https://sentrydigest.ricomanifesto.com/",
    repoHref: "https://github.com/ricomanifesto/SentryDigest",
    caseStudyLabel: "How it works",
    cardSnippet: "If I haven’t seen anything from a research team in a month, I’d like to know whether they’ve been quiet or I’ve been checking an old feed. SentryDigest pulls together security news every three hours and flags feeds that have gone quiet.",
    claim: "SentryDigest pulls from monitored security feeds and publishes a scheduled three-hour briefing with UTC timestamps, feed health checks, and an archive of past issues.",
    evidenceLabel: "Browse previous issues",
    evidenceHref: "https://sentrydigest.ricomanifesto.com/archive/",
    evidenceExternal: true,
    caseStudy: [
      "Security analysts who want a quick, repeatable check on what changed across monitored public feeds.",
      "Useful advisories get buried under duplicate coverage, stale posts, and feeds that silently stop updating.",
      "Analysts can scan one deduplicated three-hour briefing with UTC timestamps and see which monitored feeds have gone quiet.",
      "Feed health and source links stay visible on every issue, so readers can check what was polled and inspect retained issues in the archive.",
    ],
  },
  {
    title: "Active Exploitation Reports",
    name: "SentryInsight",
    slug: "sentryinsight",
    demoHref: "https://sentryinsight.ricomanifesto.com/",
    repoHref: "https://github.com/ricomanifesto/SentryInsight",
    caseStudyLabel: "How it works",
    cardSnippet: "When I’m trying to figure out which patch to look at first, I want to know who’s actually seen the vulnerability exploited. SentryInsight puts the affected products and CVEs alongside the reporting so I can check what’s been confirmed.",
    claim: "SentryInsight tracks active CVE exploitation in dated reports covering affected products, reported attack details, and linked sources. If a new run fails validation, publishing stops and the last published report stays live.",
    evidenceLabel: "Read past reports",
    evidenceHref: "https://sentryinsight.ricomanifesto.com/reports/",
    evidenceExternal: true,
    caseStudy: [
      "Threat analysts and incident responders triaging actively exploited vulnerabilities.",
      "CVE records, vendor advisories, and in-the-wild exploitation reports usually live in separate places when teams are deciding which vulnerabilities to investigate first.",
      "Responders can review affected products, CVEs, and linked exploitation reporting in one dated brief instead of stitching together separate advisories.",
      "When the sources haven’t changed, SentryInsight checks a content fingerprint and skips the model call. If a new report fails validation, publishing stops and the last published report stays up alongside the dated report archive.",
    ],
  },
  {
    title: "Regulatory and Compliance Reports",
    name: "GRCInsight",
    slug: "grcinsight",
    demoHref: "https://grcinsight.ricomanifesto.com/",
    repoHref: "https://github.com/ricomanifesto/GRCInsight",
    caseStudyLabel: "How it works",
    cardSnippet: "I can read a summary of a new requirement and still have no idea whether it applies to us. GRCInsight points me to the controls I’d review, who I’d want to talk to, and the source I’d bring to that conversation.",
    claim: "GRCInsight maps regulatory and security updates to common control frameworks, attaches the source list, and logs whether recent scheduled runs were published, kept as-is, or rejected.",
    evidenceLabel: "See what got published and what held it up",
    evidenceHref: "https://grcinsight.ricomanifesto.com/publication-history/",
    evidenceExternal: true,
    caseStudy: [
      "Security and compliance teams tracking how regulatory updates affect existing controls.",
      "New regulatory notices and security news rarely spell out which framework controls they touch or whether a report run had enough evidence to publish.",
      "Compliance teams can see which framework controls a new regulatory notice may touch, who to bring into the review, and the linked sources behind the brief, alongside the published run journal.",
      "If the sources haven’t changed or the required evidence is missing, GRCInsight checks the source digest and skips the model call. The publication history shows which recent runs produced a new report, kept the previous one, or stopped short of publishing.",
    ],
  },
];

test("shows all project case studies as an editorial desktop sequence", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/#projects");

  await expect(page.locator("#projects .projects-pipeline")).toHaveCount(0);
  await expect(page.locator("#projects ol")).toHaveCount(0);

  const collection = page.getByTestId("project-collection");
  const cards = collection.getByRole("article");
  await expect(cards).toHaveCount(4);
  await expect(cards.first().locator(".project-card-image")).toBeInViewport();

  for (const project of projects) {
    const card = collection.getByRole("article").filter({
      has: page.getByRole("heading", { level: 3, name: project.name }),
    });
    await expect(card).toHaveCount(1);
    await expect(card.locator(".project-card-description").first()).toHaveText(project.cardSnippet);
    await expect(card).not.toContainText("Operator outcome:");
    await expect(card.locator(".project-card-tech-stack")).toHaveCount(0);
    await expect(card).not.toContainText("Built with");
    const titleLink = card.locator(".project-card-title a");
    await expect(titleLink).toHaveAttribute("href", `/projects/${project.slug}/`);
    await expect(titleLink).not.toHaveAttribute("target", "_blank");
    await expect(card.getByRole("link", { name: project.name, exact: true })).toHaveCount(1);
    const liveProductLink = card.getByRole("link", { name: `${project.name} live site`, exact: true });
    await expect(liveProductLink).toHaveAttribute("href", project.demoHref);
    await expect(liveProductLink).toHaveAttribute("target", "_blank");
    await expect(liveProductLink).toHaveAttribute("rel", "noopener noreferrer");
    const evidenceActionLink = card.getByRole("link", {
      name: `${project.evidenceLabel} for ${project.name}`,
      exact: true,
    });
    await expect(evidenceActionLink).toHaveAttribute("href", project.evidenceHref);
    const caseStudyLink = card.getByRole("link", {
      name: `${project.caseStudyLabel} for ${project.name}`,
    });
    await expect(caseStudyLink).toBeVisible();
    await expect(caseStudyLink).toHaveAttribute("href", `/projects/${project.slug}/`);
    await expect(caseStudyLink).not.toHaveAttribute("target", "_blank");
    const codeLink = card.getByRole("link", { name: `Code for ${project.name}` });
    await expect(codeLink).toBeVisible();
    await expect(codeLink).toHaveAttribute("href", project.repoHref);
  }

  const newsletterBlock = page.locator("#projects .projects-newsletter");
  await expect(newsletterBlock).toBeVisible();
  await expect(newsletterBlock.getByRole("heading", { level: 3, name: "Security & GRC Notes" })).toBeVisible();
  const newsletterLink = newsletterBlock.getByRole("link", { name: "one evening email" });
  await expect(newsletterLink).toHaveAttribute("href", "https://newsletter.ricomanifesto.com/");
  await expect(newsletterLink).toHaveAttribute("target", "_blank");
  await expect(newsletterLink).toHaveAttribute("rel", "noopener noreferrer");

  const boxes = await cards.evaluateAll((elements) => elements.map((element) => {
    const { left, top, width, height } = element.getBoundingClientRect();
    return { left, top, width, height };
  }));

  for (let index = 1; index < boxes.length; index += 1) {
    expect(boxes[index].top).toBeGreaterThan(boxes[index - 1].top + boxes[index - 1].height - 2);
    expect(Math.abs(boxes[index].left - boxes[0].left)).toBeLessThan(2);
    expect(Math.abs(boxes[index].width - boxes[0].width)).toBeLessThan(2);
  }

  const newsletterBox = await newsletterBlock.boundingBox();
  expect(newsletterBox).not.toBeNull();
  expect(newsletterBox.y).toBeGreaterThan(boxes[3].top + boxes[3].height - 2);
});

test("uses a natural vertical project sequence on mobile", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/#projects");

  const collection = page.getByTestId("project-collection");
  const cards = collection.getByRole("article");
  await expect(cards).toHaveCount(4);
  await expect(cards.first().locator(".project-card-image")).toBeInViewport();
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

    for (const link of await card.locator(".project-card-title a, .project-action-link").all()) {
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

    const extraTargets = Array.from(document.querySelectorAll([
      "#projects .projects-newsletter-title",
      "#projects .projects-newsletter-copy",
      "#projects .projects-newsletter .project-inline-link",
    ].join(",")))
      .map((element) => ({
        ratio: contrast(getComputedStyle(element).color, effectiveBackground(element)),
        text: element.textContent?.trim(),
      }));

    return [
      ...extraTargets,
      ...elements.flatMap((card) => {
        const background = effectiveBackground(card);
        return Array.from(card.querySelectorAll([
          ".project-card-title",
          ".project-card-description",
          ".project-inline-link",
          ".project-action-link",
        ].join(","))).map((element) => ({
          ratio: contrast(getComputedStyle(element).color, background),
          text: element.textContent?.trim(),
        }));
      }),
    ];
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
      "#about .about-profile-link",
      "#projects .section-title",
      "#projects .projects-newsletter-copy",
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
  const expectedProjectPaths = [
    "/projects/sentrysearch/",
    "/projects/sentrysearch/llm-evaluation/",
    "/projects/sentrydigest/",
    "/projects/sentryinsight/",
    "/projects/grcinsight/",
  ];

  expect(projectPaths).toHaveLength(5);
  expect(Array.from(new Set(homepagePaths)).sort()).toEqual([...expectedProjectPaths].sort());

  await page.getByRole("link", { name: "Project overview for SentrySearch" }).click();
  await expect(page).toHaveURL(/\/projects\/sentrysearch\/$/);
  await expect(page.getByRole("heading", { level: 1, name: "Threat Research Workspace" })).toBeVisible();
  await expect(page.locator(".project-detail-description a")).toHaveAttribute(
    "href",
    "https://sentrysearch.ricomanifesto.com/sample",
  );
  await expect(page.getByRole("link", { name: "Try the interactive review sandbox" })).toHaveAttribute(
    "href",
    "https://sentrysearch.ricomanifesto.com/sandbox",
  );
  await page.getByRole("link", { name: "How I evaluate generated threat reports for SentrySearch" }).click();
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
    await expect(page.locator(".project-detail-tech")).toHaveCount(0);
    await expect(page.getByRole("list", { name: "Technologies" })).toHaveCount(0);
    const structuredData = JSON.parse(
      await page.locator('script[type="application/ld+json"]').textContent(),
    );
    const projectSchema = structuredData["@graph"].find(
      (entry) => entry["@type"] === "SoftwareSourceCode",
    );
    expect(projectSchema).not.toHaveProperty("programmingLanguage");
    const caseStudy = page.getByRole("region", { name: "What this project changes" });
    await expect(caseStudy.getByRole("term")).toHaveText([
      "Built for",
      "The problem",
      "The outcome",
      "Why it can be trusted",
    ]);
    await expect(caseStudy.getByRole("definition")).toHaveText(project.caseStudy);
    const evidenceLink = page.getByRole("link", {
      name: `${project.evidenceLabel} for ${project.name}`,
      exact: true,
    });
    await expect(evidenceLink).toHaveText(project.evidenceLabel);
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
    name: "Why I’d Keep the Version That Failed More Checks",
  })).toBeVisible();
  await expect(page.getByRole("heading", {
    level: 2,
    name: "Which checks did it fail?",
  })).toBeVisible();
  await expect(page.getByRole("heading", {
    level: 2,
    name: "How this is implemented in SentrySearch",
  })).toBeVisible();
  await expect(page.getByRole("link", { name: "View SentrySearch repository" })).toHaveAttribute(
    "href",
    "https://github.com/ricomanifesto/SentrySearch",
  );
  await expect(page.getByRole("link", { name: "Try the interactive review sandbox" })).toHaveAttribute(
    "href",
    "https://sentrysearch.ricomanifesto.com/sandbox",
  );
  await expect(page.getByRole("link", { name: "SentrySearch case study" })).toHaveAttribute(
    "href",
    "/projects/sentrysearch/",
  );
  await expect(page.getByRole("contentinfo")).toContainText("Rico Manifesto");

  const revision = "c7631a6df777bc05948ffa2454ea9ab6625e2040";
  const vintage = page.locator(".project-evidence-vintage");
  await expect(vintage).toHaveText("Evidence pinned at c7631a6d");
  await expect(vintage.getByRole("link", {
    name: "View SentrySearch evidence revision c7631a6d",
  })).toHaveAttribute("href", `https://github.com/ricomanifesto/SentrySearch/commit/${revision}`);

  const evidenceLinks = page.locator(".project-evidence-list a");
  await expect(evidenceLinks).toHaveCount(9);
  for (const link of await evidenceLinks.all()) {
    await expect(link).toHaveAttribute(
      "href",
      /https:\/\/github\.com\/ricomanifesto\/SentrySearch\/blob\/[0-9a-f]{40}\/(?:src\/core|tests)\//,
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
    await expect(page.getByText(project.cardSnippet, { exact: true })).toBeVisible();
  }

  await page.goto("/projects/sentrysearch/llm-evaluation/");
  await expect(page.locator(".project-evidence-vintage")).toHaveText(
    "Evidence pinned at c7631a6d",
  );
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(1);
  await context.close();
});
