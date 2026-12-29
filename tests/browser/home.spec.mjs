import { devices, expect, test } from "@playwright/test";

async function expectDecodedSrc(img, pattern) {
  await img.scrollIntoViewIfNeeded();
  await expect.poll(() => img.evaluate((el) => ({
    complete: el.complete,
    naturalWidth: el.naturalWidth,
    currentSrc: el.currentSrc,
  }))).toMatchObject({
    complete: true,
    currentSrc: expect.stringMatching(pattern),
  });
  expect(await img.evaluate((el) => el.naturalWidth)).toBeGreaterThan(0);
}

test("renders the complete personal heading in initial HTML", async ({ request }) => {
  const response = await request.get("/");
  const html = await response.text();
  const heading = html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)?.[1] ?? "";
  const visibleText = heading
    .replace(/<[^>]*aria-hidden=["']true["'][^>]*>[\s\S]*?<\/[^>]+>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&#x27;|&#39;|&apos;/gi, "'")
    .replace(/\s+/g, " ")
    .trim();

  expect(response.ok()).toBe(true);
  expect(visibleText).toBe("I build security systems that show their work.");
});

test("exposes mobile primary navigation from shared section links", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");

  const mobileNav = page.getByRole("navigation", { name: "Mobile primary" });
  await expect(mobileNav).toBeVisible();
  await expect(mobileNav.getByRole("list")).toBeVisible();
  await expect(mobileNav.getByRole("listitem")).toHaveCount(5);
  await expect(mobileNav.getByRole("link", { name: "Home" })).toHaveAttribute("href", "/#intro");
  await expect(mobileNav.getByRole("link", { name: "About" })).toHaveAttribute("href", "/#about");
  await expect(mobileNav.getByRole("link", { name: "Projects" })).toHaveAttribute("href", "/#projects");
  await expect(mobileNav.getByRole("link", { name: "Writing" })).toHaveAttribute("href", "/writing/");
  await expect(mobileNav.getByRole("link", { name: "Newsletter" })).toHaveAttribute(
    "href",
    "https://newsletter.ricomanifesto.com/",
  );

  for (const linkName of ["Home", "About", "Projects", "Writing", "Newsletter"]) {
    const box = await mobileNav.getByRole("link", { name: linkName }).boundingBox();

    expect(box).not.toBeNull();
    expect(box.width).toBeGreaterThanOrEqual(44);
    expect(box.height).toBeGreaterThanOrEqual(44);
  }

  await mobileNav.getByRole("link", { name: "Home" }).click();
  await expect.poll(() => page.evaluate(() => {
    const headerBottom = document.querySelector("header")?.getBoundingClientRect().bottom ?? 0;
    const headingTop = document.querySelector("#intro h1")?.getBoundingClientRect().top ?? 0;

    return headingTop - headerBottom;
  })).toBeGreaterThanOrEqual(-1);

  for (const { linkName, sectionId } of [
    { linkName: "About", sectionId: "about" },
    { linkName: "Projects", sectionId: "projects" },
  ]) {
    await mobileNav.getByRole("link", { name: linkName }).click();

    await expect.poll(() => page.evaluate((targetSectionId) => {
      const headerBottom = document.querySelector("header")?.getBoundingClientRect().bottom ?? 0;
      const sectionTop = document.getElementById(targetSectionId)?.getBoundingClientRect().top ?? 0;

      return sectionTop - headerBottom;
    }, sectionId)).toBeGreaterThanOrEqual(-1);
  }
});

test("exposes desktop primary navigation with an accessible name", async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.goto("/");

  const desktopNav = page.getByRole("navigation", { name: "Primary" });
  await expect(desktopNav).toBeVisible();
  await expect(desktopNav.getByRole("link", { name: "Home" })).toHaveAttribute("href", "/#intro");
  await expect(desktopNav.getByRole("link", { name: "About" })).toHaveAttribute("href", "/#about");
  await expect(desktopNav.getByRole("link", { name: "Projects" })).toHaveAttribute("href", "/#projects");
  await expect(desktopNav.getByRole("link", { name: "Writing" })).toHaveAttribute("href", "/writing/");
  await expect(desktopNav.getByRole("link", { name: "Newsletter" })).toHaveAttribute(
    "href",
    "https://newsletter.ricomanifesto.com/",
  );
  for (const linkName of ["Home", "About", "Projects", "Writing", "Newsletter"]) {
    const box = await desktopNav.getByRole("link", { name: linkName }).boundingBox();

    expect(box).not.toBeNull();
    expect(box.width).toBeGreaterThanOrEqual(44);
    expect(box.height).toBeGreaterThanOrEqual(44);
  }
  const headerBox = await page.locator("header.header-shell").boundingBox();
  expect(headerBox).not.toBeNull();
  expect(headerBox.height).toBeLessThanOrEqual(70);
  await expect(page.getByRole("link", { name: "Email", exact: true })).toHaveAttribute(
    "href",
    "mailto:michaelrico124@gmail.com",
  );
});

test("marks the active desktop section in primary navigation", async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.goto("/");

  const desktopNav = page.getByRole("navigation", { name: "Primary" });
  const homeLink = desktopNav.getByRole("link", { name: "Home" });
  const aboutLink = desktopNav.getByRole("link", { name: "About" });
  const projectsLink = desktopNav.getByRole("link", { name: "Projects" });
  const newsletterLink = desktopNav.getByRole("link", { name: "Newsletter" });

  await expect(homeLink).toHaveAttribute("aria-current", "location");
  await expect(aboutLink).not.toHaveAttribute("aria-current", "location");
  await expect(newsletterLink).not.toHaveAttribute("aria-current", "location");

  await aboutLink.click();
  await expect(aboutLink).toHaveAttribute("aria-current", "location");
  await expect(homeLink).not.toHaveAttribute("aria-current", "location");

  await projectsLink.click();
  await expect(projectsLink).toHaveAttribute("aria-current", "location");
  await expect(aboutLink).not.toHaveAttribute("aria-current", "location");
  await expect(projectsLink).toHaveCSS("font-weight", "700");
});

test("marks the active mobile section in primary navigation", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");

  const mobileNav = page.getByRole("navigation", { name: "Mobile primary" });
  const homeLink = mobileNav.getByRole("link", { name: "Home" });
  const aboutLink = mobileNav.getByRole("link", { name: "About" });
  const newsletterLink = mobileNav.getByRole("link", { name: "Newsletter" });

  await expect(homeLink).toHaveAttribute("aria-current", "location");
  await expect(aboutLink).not.toHaveAttribute("aria-current", "location");
  await expect(newsletterLink).not.toHaveAttribute("aria-current", "location");

  await aboutLink.click();
  await expect(aboutLink).toHaveAttribute("aria-current", "location");
  await expect(homeLink).not.toHaveAttribute("aria-current", "location");
  await expect(aboutLink).toHaveCSS("font-weight", "700");
});

test("marks direct section links as active after page load", async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.goto("/#about");

  const desktopNav = page.getByRole("navigation", { name: "Primary" });
  const homeLink = desktopNav.getByRole("link", { name: "Home" });
  const aboutLink = desktopNav.getByRole("link", { name: "About" });

  await expect(aboutLink).toHaveAttribute("aria-current", "location");
  await expect(homeLink).not.toHaveAttribute("aria-current", "location");
});

test("ignores malformed section fragments without crashing the header", async ({ page }) => {
  const pageErrors = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));

  await page.goto("/#foo%5D");

  await expect(page.getByRole("banner")).toBeVisible();
  expect(pageErrors).toEqual([]);
});

test("keeps hero contact CTA accessible and easy to tap", async ({ page }) => {
  await page.goto("/");

  const heroSection = page.locator("#intro");
  const contactLink = heroSection.getByRole("link", { name: "Email me" });
  await expect(contactLink).toBeVisible();
  await expect(contactLink).toHaveAttribute("href", "mailto:michaelrico124@gmail.com");

  const box = await contactLink.boundingBox();

  expect(box).not.toBeNull();
  expect(box.width).toBeGreaterThanOrEqual(44);
  expect(box.height).toBeGreaterThanOrEqual(44);

  const essayLink = heroSection.getByRole("link", {
    name: "I’d like to know what happened to the word possible.",
  });
  await expect(essayLink).toBeVisible();
  await expect(essayLink).toHaveAttribute(
    "href",
    "/writing/how-one-security-report-can-look-like-five/",
  );
  await expect(heroSection.locator("em")).toHaveText(["possible", "possible"]);
});

test("links to Michael Rico's GitHub profile from the About section", async ({ page }) => {
  await page.goto("/");

  const aboutSection = page.getByRole("region", { name: "About" });
  const githubProfileLink = aboutSection.getByRole("link", { name: "Michael Rico on GitHub" });

  await expect(githubProfileLink).toBeVisible();
  await expect(githubProfileLink).toHaveAttribute("href", "https://github.com/ricomanifesto");
  await expect(githubProfileLink).toHaveAttribute("target", "_blank");
  await expect(githubProfileLink).toHaveAttribute("rel", "noopener noreferrer");
});

test("keeps mobile hero content visible before the next section", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");

  const heroSection = page.locator("#intro");
  const heading = page.getByRole("heading", { name: "I build security systems that show their work." });
  const subtitle = heroSection.getByText(
    "I’m Michael Rico. I work on threat intelligence and detection engineering, and I build open-source tools for both.",
  );
  const body = heroSection.getByText(
    "Say I read five articles about a vulnerability being exploited. I follow the links back to the original researcher, who’s still investigating possible exploitation.",
  );
  const followup = heroSection.getByText(
    "Before I move that patch up the queue, I’d like to know what happened to the word possible.",
  );
  const contactLink = heroSection.getByRole("link", { name: "Email me" });

  await expect(heading).toBeVisible();
  await expect(subtitle).toBeVisible();
  await expect(body).toBeVisible();
  await expect(followup).toBeVisible();
  await expect(contactLink).toBeVisible();
  await expect(body).toHaveCSS("opacity", "1");

  const layout = await page.evaluate(() => {
    const heading = document.querySelector("#intro h1");
    const paragraphs = Array.from(document.querySelectorAll("#intro p"));
    const contactLink = document.querySelector("#intro a[href^='mailto:']");
    const aboutSection = document.getElementById("about");

    const toBox = (element) => {
      const rect = element?.getBoundingClientRect();

      return rect
        ? {
          top: rect.top,
          bottom: rect.bottom,
        }
        : null;
    };

    return {
      viewportHeight: window.innerHeight,
      heading: toBox(heading),
      subtitle: toBox(paragraphs[0]),
      body: toBox(paragraphs[1]),
      followup: toBox(paragraphs[2]),
      contactLink: toBox(contactLink),
      aboutSection: toBox(aboutSection),
    };
  });

  expect(layout.heading).not.toBeNull();
  expect(layout.subtitle).not.toBeNull();
  expect(layout.body).not.toBeNull();
  expect(layout.followup).not.toBeNull();
  expect(layout.contactLink).not.toBeNull();
  expect(layout.aboutSection).not.toBeNull();
  expect(layout.heading.top).toBeGreaterThanOrEqual(96);
  expect(layout.heading.bottom).toBeLessThan(layout.subtitle.top);
  expect(layout.subtitle.bottom).toBeLessThan(layout.body.top);
  expect(layout.body.bottom).toBeLessThan(layout.followup.top);
  expect(layout.followup.bottom).toBeLessThan(layout.contactLink.top);
  expect(layout.contactLink.bottom).toBeLessThanOrEqual(layout.viewportHeight);
  expect(layout.contactLink.bottom).toBeLessThanOrEqual(layout.aboutSection.top);
});

test("keeps the tablet transition from the hero to About compact", async ({ page }) => {
  await page.setViewportSize({ width: 888, height: 1280 });
  await page.goto("/");

  const transition = await page.evaluate(() => {
    const heroLinks = document.querySelector("#intro .hero-links")?.getBoundingClientRect();
    const aboutHeading = document.querySelector("#about .section-title")?.getBoundingClientRect();

    return {
      gap: heroLinks && aboutHeading ? aboutHeading.top - heroLinks.bottom : null,
    };
  });

  expect(transition.gap).not.toBeNull();
  expect(transition.gap).toBeGreaterThanOrEqual(48);
  expect(transition.gap).toBeLessThanOrEqual(160);
});

async function readOpeningMetrics(page, viewport) {
  await page.setViewportSize(viewport);
  await page.goto("/");
  await page.evaluate(() => document.fonts.ready);
  return page.evaluate(() => {
    const readLines = (selector) => {
      const element = document.querySelector(selector);
      if (!element) {
        return [];
      }
      const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
      const range = document.createRange();
      const lines = [];
      let lastTop = null;
      let prevEndedWithSpace = false;
      let node = walker.nextNode();
      while (node) {
        const text = node.textContent ?? "";
        for (const { 0: word, index } of text.matchAll(/\S+/g)) {
          range.setStart(node, index);
          range.setEnd(node, index + word.length);
          const { top } = range.getBoundingClientRect();
          if (lastTop === null || Math.abs(top - lastTop) > 4) {
            lines.push(word);
            lastTop = top;
          } else {
            const separated = index > 0 ? /\s/.test(text[index - 1]) : prevEndedWithSpace;
            lines[lines.length - 1] += separated ? ` ${word}` : word;
          }
        }
        prevEndedWithSpace = /\s$/.test(text);
        node = walker.nextNode();
      }
      return lines;
    };
    const header = document.querySelector("header").getBoundingClientRect();
    const headline = document.querySelector("#intro .hero-headline");
    const aboutHeading = document.querySelector("#about .section-title");
    const aboutRect = aboutHeading.getBoundingClientRect();
    return {
      viewportHeight: window.innerHeight,
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      headerClearance: headline.getBoundingClientRect().top - header.bottom,
      headlineSize: parseFloat(getComputedStyle(headline).fontSize),
      aboutSize: parseFloat(getComputedStyle(aboutHeading).fontSize),
      gapToAbout: aboutRect.top - document.querySelector("#intro .hero-links").getBoundingClientRect().bottom,
      aboutBottom: aboutRect.bottom,
      headlineLines: readLines("#intro .hero-headline"),
      bodyLines: readLines("#intro .hero-body:nth-of-type(2)"),
      followupLines: readLines("#intro .hero-body:nth-of-type(3)"),
    };
  });
}

test("keeps desktop opening balanced on two lines with a smooth transition into About", async ({ page }) => {
  for (const viewport of [
    { width: 1280, height: 800 },
    { width: 1366, height: 768 },
    { width: 1440, height: 900 },
  ]) {
    const m = await readOpeningMetrics(page, viewport);
    expect(m.headlineLines).toEqual(["I build security systems", "that show their work."]);
    expect(m.bodyLines.join(" ")).toContain("investigating possible exploitation.");
    expect(m.followupLines.join(" ")).toContain("what happened to the word possible.");
    expect(m.overflow).toBe(0);
    expect(m.headerClearance).toBeGreaterThan(0);
    expect(m.headlineSize).toBeGreaterThan(m.aboutSize * 1.15);
    expect(m.gapToAbout).toBeGreaterThan(0);
    expect(m.aboutBottom).toBeLessThanOrEqual(m.viewportHeight);
  }
  const at899 = await readOpeningMetrics(page, { width: 899, height: 1280 });
  const at900 = await readOpeningMetrics(page, { width: 900, height: 1280 });
  for (const m of [at899, at900]) {
    expect(m.headerClearance).toBeGreaterThan(0);
    expect(m.gapToAbout).toBeGreaterThan(0);
    expect(m.aboutBottom).toBeLessThanOrEqual(m.viewportHeight);
  }
  expect(Math.abs(at900.gapToAbout - at899.gapToAbout)).toBeLessThanOrEqual(40);
});

test("keeps mobile opening lines compact and balanced without overflow", async ({ page }) => {
  for (const [viewport, maxLines, checkLast, minClearance] of [
    [{ width: 390, height: 844 }, 3, true, 12],
    [{ width: 320, height: 640 }, 4, false, 12],
    [{ width: 305, height: 640 }, 4, false, 12],
  ]) {
    const m = await readOpeningMetrics(page, viewport);
    expect(m.overflow).toBe(0);
    expect(m.headerClearance).toBeGreaterThanOrEqual(minClearance);
    expect(m.headlineSize).toBeGreaterThan(m.aboutSize * 1.15);
    expect(m.headlineLines.length).toBeLessThanOrEqual(maxLines);
    expect(m.bodyLines.join(" ")).toContain("investigating possible exploitation.");
    expect(m.followupLines.join(" ")).toContain("what happened to the word possible.");
    if (checkLast) {
      expect(m.headlineLines.at(-1).split(" ").length).toBeGreaterThanOrEqual(2);
      expect(m.bodyLines.at(-1).split(" ").length).toBeGreaterThanOrEqual(3);
    }
    const introLinks = page.locator("#intro .hero-links a");
    await expect(introLinks).toHaveCount(3);
    for (const link of await introLinks.all()) {
      await expect(link).toBeVisible();
      const box = await link.boundingBox();
      expect(box.width).toBeGreaterThanOrEqual(44);
      expect(box.height).toBeGreaterThanOrEqual(44);
      expect(box.y + box.height).toBeLessThanOrEqual(viewport.height);
    }
  }
});

test("keeps mobile opening links in view at 320x640 with wider paragraph metrics", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("/");
  await page.evaluate(() => document.fonts.ready);
  await page.addStyleTag({
    content: "#intro .hero-introduction, #intro .hero-body { letter-spacing: 0.03em; }",
  });

  const introLinks = page.locator("#intro .hero-links a");
  await expect(introLinks).toHaveCount(3);
  for (const link of await introLinks.all()) {
    await expect(link).toBeVisible();
    const box = await link.boundingBox();
    expect(box.width).toBeGreaterThanOrEqual(44);
    expect(box.height).toBeGreaterThanOrEqual(44);
    expect(box.y + box.height).toBeLessThanOrEqual(640);
  }
});

test("pairs the navbar wordmark with the personal mark", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");

  const brandLink = page.getByRole("link", { name: "Rico Manifesto", exact: true });
  const brandMark = brandLink.locator("img.header-brand-mark");
  const brandLabel = brandLink.locator("span");

  await expect(brandLink).toBeVisible();
  await expect(brandMark).toBeVisible();
  await expect(brandMark).toHaveAttribute("src", "/favicon.svg");
  await expect(brandMark).toHaveAttribute("alt", "");
  await expect(brandMark).toHaveAttribute("aria-hidden", "true");
  await expect(brandLink).toHaveCSS("white-space", "nowrap");
  expect((await brandLabel.boundingBox())?.height).toBeLessThanOrEqual(24);
});

test("presents About as a compact personal introduction with an aligned portrait across viewports", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/#about");

  const aboutSection = page.getByRole("region", { name: "About" });
  await expect(aboutSection.getByRole("heading")).toHaveCount(1);
  await expect(aboutSection.getByRole("heading", { level: 2, name: "About" })).toBeVisible();
  await expect(aboutSection.getByRole("list")).toHaveCount(0);
  await expect(aboutSection.getByText(
    "I’m based in Chicago. One of the things I really enjoy about threat hunting is reading through someone else’s incident response write-up and asking, Would we have caught it?",
  )).toBeVisible();
  await expect(aboutSection.locator("em")).toHaveText("Would we have caught it?");
  await expect(aboutSection.getByText(
    "Sometimes the detection rule is right there in the write-up. I still have to figure out whether we log the one event it depends on.",
  )).toBeVisible();
  await expect(aboutSection.getByText(
    "I’d happily spend an afternoon working through that with someone. If we have to start every investigation by tracking down the same advisories and sorting out who quoted whom, that’s the part I’d like to automate.",
  )).toBeVisible();
  await expect(aboutSection.getByText(
    "Outside of work, I read a lot about geopolitics, security history, and how people make decisions with incomplete information.",
  )).toBeVisible();
  await expect(aboutSection).not.toContainText("around one rule");
  await expect(aboutSection).not.toContainText("The projects below apply that approach");

  const githubLink = aboutSection.getByRole("link", { name: "Michael Rico on GitHub" });
  await expect(githubLink).toHaveAttribute("href", "https://github.com/ricomanifesto");
  await expect(githubLink).toHaveAttribute("target", "_blank");
  await expect(githubLink).toHaveAttribute("rel", "noopener noreferrer");
  const githubBox = await githubLink.boundingBox();
  expect(githubBox).not.toBeNull();
  expect(githubBox.height).toBeGreaterThanOrEqual(44);

  const portrait = aboutSection.locator("img.about-profile-surface");
  await portrait.scrollIntoViewIfNeeded();
  await expect(portrait).toBeVisible();
  await expect.poll(() => portrait.evaluate((el) => el.complete && el.naturalWidth > 0)).toBe(true);

  const desktopGeometry = await page.evaluate(() => {
    const heading = document.querySelector("#about #about-heading")?.getBoundingClientRect();
    const copy = document.querySelector("#about .about-copy")?.getBoundingClientRect();
    const img = document.querySelector("#about img.about-profile-surface")?.getBoundingClientRect();
    const link = document.querySelector("#about .about-profile-link")?.getBoundingClientRect();
    return {
      heading,
      copy,
      img,
      link,
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    };
  });

  expect(desktopGeometry.overflow).toBe(0);
  expect(desktopGeometry.copy.top - desktopGeometry.heading.bottom).toBeLessThanOrEqual(32);
  expect(desktopGeometry.img.left).toBeGreaterThan(desktopGeometry.copy.right);
  expect(desktopGeometry.img.left - desktopGeometry.copy.right).toBeLessThanOrEqual(80);
  expect(Math.abs(desktopGeometry.img.top - desktopGeometry.heading.top)).toBeLessThanOrEqual(24);
  expect(desktopGeometry.link.top).toBeGreaterThan(desktopGeometry.heading.bottom);
  expect(Math.abs((desktopGeometry.img.width / desktopGeometry.img.height) - 0.8)).toBeLessThan(0.05);

  for (const viewport of [
    { width: 390, height: 844 },
    { width: 320, height: 740 },
  ]) {
    await page.setViewportSize(viewport);
    await page.goto("/#about");
    await expect(portrait).toBeVisible();

    const mobileGeometry = await page.evaluate(() => {
      const heading = document.querySelector("#about #about-heading")?.getBoundingClientRect();
      const copy = document.querySelector("#about .about-copy")?.getBoundingClientRect();
      const img = document.querySelector("#about img.about-profile-surface")?.getBoundingClientRect();
      return {
        heading,
        copy,
        img,
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      };
    });

    expect(mobileGeometry.overflow).toBe(0);
    expect(mobileGeometry.img.top).toBeLessThan(mobileGeometry.copy.top);
    expect(mobileGeometry.img.bottom).toBeLessThanOrEqual(mobileGeometry.copy.top + 4);
    expect(mobileGeometry.img.left).toBeGreaterThan(mobileGeometry.heading.right - 2);
    expect(mobileGeometry.copy.top - mobileGeometry.heading.bottom).toBeLessThanOrEqual(32);
    expect(Math.abs((mobileGeometry.img.width / mobileGeometry.img.height) - 0.8)).toBeLessThan(0.05);
  }
});

test("keeps header social links easy to tap on mobile", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const socialNav = page.getByRole("navigation", { name: "Social links" });

  for (const linkName of ["Email", "GitHub", "LinkedIn"]) {
    const link = socialNav.getByRole("link", { name: linkName, exact: true });
    const box = await link.boundingBox();

    await expect(link).toBeVisible();
    expect(box).not.toBeNull();
    expect(box.width).toBeGreaterThanOrEqual(44);
    expect(box.height).toBeGreaterThanOrEqual(44);
  }
});

test("exposes header social links as semantic navigation", async ({ page }) => {
  await page.goto("/");

  const socialNav = page.getByRole("navigation", { name: "Social links" });
  await expect(socialNav).toBeVisible();
  await expect(socialNav.getByRole("list")).toBeVisible();
  await expect(socialNav.getByRole("listitem")).toHaveCount(3);
  await expect(socialNav.getByRole("link", { name: "Email" })).toHaveAttribute(
    "href",
    "mailto:michaelrico124@gmail.com",
  );
  await expect(socialNav.getByRole("link", { name: "GitHub" })).toHaveAttribute(
    "href",
    "https://github.com/ricomanifesto",
  );
  await expect(socialNav.getByRole("link", { name: "LinkedIn" })).toHaveAttribute(
    "href",
    "https://www.linkedin.com/in/ricomanifesto",
  );
});

test("opens external portfolio links with safe new-tab attributes", async ({ page }) => {
  await page.goto("/");
  const socialNav = page.getByRole("navigation", { name: "Social links" });

  for (const linkName of ["GitHub", "LinkedIn"]) {
    const link = socialNav.getByRole("link", { name: linkName, exact: true });

    await expect(link).toHaveAttribute("target", "_blank");
    await expect(link).toHaveAttribute("rel", "noopener noreferrer");
  }

  await page.getByRole("link", { name: "Projects" }).click();

  for (const linkName of [
    "Read the sample report for SentrySearch",
    "Code for SentrySearch",
  ]) {
    const link = page.getByRole("link", { name: linkName });

    await expect(link).toHaveAttribute("target", "_blank");
    await expect(link).toHaveAttribute("rel", "noopener noreferrer");
  }

  await expect(page.locator("#working-together")).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Working together" })).toHaveCount(0);
  await expect(page.locator("body")).not.toContainText(
    "If you’re hiring someone to build tools for your security team",
  );
});

test("keeps the mobile header inside narrow viewports", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto("/");

  const viewportMetrics = await page.evaluate(() => ({
    clientWidth: document.documentElement.clientWidth,
    scrollWidth: document.documentElement.scrollWidth,
  }));

  expect(viewportMetrics.scrollWidth).toBe(viewportMetrics.clientWidth);
  const socialNav = page.getByRole("navigation", { name: "Social links" });

  for (const linkName of ["Email", "GitHub", "LinkedIn"]) {
    const box = await socialNav.getByRole("link", { name: linkName, exact: true }).boundingBox();

    expect(box).not.toBeNull();
    expect(box.x).toBeGreaterThanOrEqual(-0.5);
    expect(box.x + box.width).toBeLessThanOrEqual(viewportMetrics.clientWidth + 0.5);
  }
});

test("keeps the mobile header through tablet widths", async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 900 });
  await page.goto("/");

  await expect(page.getByRole("navigation", { name: "Mobile primary" })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Primary", exact: true })).toBeHidden();

  const clientWidth = await page.evaluate(() => document.documentElement.clientWidth);
  const socialNav = page.getByRole("navigation", { name: "Social links" });
  for (const linkName of ["Email", "GitHub", "LinkedIn"]) {
    const box = await socialNav.getByRole("link", { name: linkName, exact: true }).boundingBox();

    expect(box).not.toBeNull();
    expect(box.x).toBeGreaterThanOrEqual(-0.5);
    expect(box.x + box.width).toBeLessThanOrEqual(clientWidth + 0.5);
  }

  await page.getByRole("navigation", { name: "Mobile primary" }).getByRole("link", { name: "About" }).click();
  const tabletSectionPositions = await page.evaluate(() => ({
    headerBottom: document.querySelector("header")?.getBoundingClientRect().bottom ?? 0,
    aboutTop: document.querySelector("#about")?.getBoundingClientRect().top ?? 0,
  }));
  expect(tabletSectionPositions.aboutTop).toBeGreaterThanOrEqual(tabletSectionPositions.headerBottom - 1);
});

test("keeps every mobile nav rail item reachable without page overflow", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto("/");

  const mobileNav = page.getByRole("navigation", { name: "Mobile primary" });
  await expect(mobileNav).toBeVisible();

  for (const linkName of ["Home", "About", "Projects", "Writing", "Newsletter"]) {
    const link = mobileNav.getByRole("link", { name: linkName });

    await link.scrollIntoViewIfNeeded();
    await expect(link).toBeVisible();

    const metrics = await link.evaluate((element) => {
      const documentElement = document.documentElement;
      const box = element.getBoundingClientRect();

      return {
        clientWidth: documentElement.clientWidth,
        scrollWidth: documentElement.scrollWidth,
        left: box.left,
        right: box.right,
      };
    });

    expect(metrics.scrollWidth).toBe(metrics.clientWidth);
    expect(metrics.left).toBeGreaterThanOrEqual(-0.5);
    expect(metrics.right).toBeLessThanOrEqual(metrics.clientWidth + 0.5);
  }
});

test("omits the experience section, employer names, and em-dashes from the homepage", async ({ page, request }) => {
  const response = await request.get("/");
  const html = await response.text();
  expect(html).not.toContain("Staff Threat Hunter");
  expect(html).not.toContain("jobTitle");

  await page.goto("/");

  await expect(page.locator("#experience")).toHaveCount(0);
  await expect(page.locator('a[href="/#experience"]')).toHaveCount(0);

  const visibleText = await page.evaluate(() => document.body.innerText);
  for (const forbidden of ["SentinelOne", "Uber", "Dell Secureworks", "Staff Threat Hunter", "\u2014"]) {
    expect(visibleText).not.toContain(forbidden);
  }

  const structuredDataText = await page.locator('script[type="application/ld+json"]').textContent();
  expect(structuredDataText).not.toContain("Staff Threat Hunter");
  expect(structuredDataText).not.toContain("jobTitle");
  const structuredData = JSON.parse(structuredDataText);
  const person = structuredData["@graph"].find((entry) => entry["@type"] === "Person");
  expect(person).toBeDefined();
  expect(person).not.toHaveProperty("jobTitle");
});

test("renders visible focus for keyboard navigation controls", async ({ page }) => {
  for (const { colorScheme, expectedOutline } of [
    { colorScheme: "dark", expectedOutline: "rgb(185, 217, 245)" },
    { colorScheme: "light", expectedOutline: "rgb(7, 92, 170)" },
  ]) {
    await page.emulateMedia({ colorScheme });
    await page.goto("/");

    await page.keyboard.press("Tab");
    const skipLink = page.getByRole("link", { name: "Skip to main content" });
    await expect(skipLink).toBeFocused();
    await expect(skipLink).toHaveCSS("background-color", "rgb(5, 7, 10)");
    await expect(skipLink).toHaveCSS("outline-color", expectedOutline);
    await expect(skipLink).toHaveCSS("outline-offset", "4px");

    await page.keyboard.press("Tab");
    const brandLink = page.getByRole("link", { name: "Rico Manifesto", exact: true });
    await expect(brandLink).toBeFocused();
    await expect(brandLink).toHaveCSS("outline-style", "solid");
    await expect(brandLink).toHaveCSS("outline-color", expectedOutline);

    const themeToggle = page.getByRole("button", { name: "Toggle color theme" });
    await themeToggle.focus();
    await expect(themeToggle).toBeFocused();
    await expect(themeToggle).toHaveCSS("outline-style", "solid");
    await expect(themeToggle).toHaveCSS("outline-color", expectedOutline);

    const emailLink = page.locator("#intro").getByRole("link", { name: "Email me" });
    await emailLink.focus();
    await expect(emailLink).toBeFocused();
    await expect(emailLink).toHaveCSS("outline-style", "solid");

    const heroEssayLink = page.locator("#intro .hero-inline-link");
    await heroEssayLink.focus();
    await expect(heroEssayLink).toBeFocused();
    await expect(heroEssayLink).toHaveCSS("outline-style", "solid");
    await expect(heroEssayLink).toHaveCSS("outline-color", expectedOutline);

    const aboutGithubLink = page.getByRole("link", { name: "Michael Rico on GitHub" });
    await aboutGithubLink.focus();
    await expect(aboutGithubLink).toBeFocused();
    await expect(aboutGithubLink).toHaveCSS("outline-style", "solid");
    await expect(aboutGithubLink).toHaveCSS("outline-color", expectedOutline);

    await page.getByRole("link", { name: "Projects" }).click();
    await page.keyboard.press("Tab");
    const firstProjectTitleLink = page.locator("#projects .project-card-title a").first();
    await firstProjectTitleLink.focus();
    await expect(firstProjectTitleLink).toBeFocused();
    await expect(firstProjectTitleLink).toHaveCSS("outline-style", "solid");

    const firstProjectCaseStudyLink = page.getByRole("link", {
      name: "Project overview for SentrySearch",
    });
    await firstProjectCaseStudyLink.focus();
    await expect(firstProjectCaseStudyLink).toBeFocused();
    await expect(firstProjectCaseStudyLink).toHaveCSS("outline-style", "solid");

    const firstProjectLink = page.getByRole("link", {
      name: "Code for SentrySearch",
    });
    await firstProjectLink.focus();
    await expect(firstProjectLink).toBeFocused();
    await expect(firstProjectLink).toHaveCSS("outline-style", "solid");
  }
});

test("moves focus to main content when the skip link is activated", async ({ page }) => {
  await page.goto("/");

  const skipLink = page.getByRole("link", { name: "Skip to main content" });
  await page.keyboard.press("Tab");
  await expect(skipLink).toBeFocused();

  await page.keyboard.press("Enter");
  await expect(page.locator("main#main-content")).toBeFocused();
});

for (const width of [390, 1280]) {
  test(`features the SentrySearch essay first in both Writing lists at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    const title = "Why I’d Keep the Version That Failed More Checks";
    const path = "/projects/sentrysearch/llm-evaluation/";
    const url = `https://ricomanifesto.com${path}`;
    for (const [route, region] of [["/", "Writing"], ["/writing/", "Writing archive"]]) {
      await page.goto(route);
      const articles = page.getByRole("region", { name: region, exact: true }).getByRole("article");
      const first = articles.first();
      await expect(first.getByRole("heading")).toHaveText(title);
      await expect(first.getByRole("link", { name: title, exact: true })).toHaveAttribute("href", path);
      await expect(first.getByRole("link", { name: `Read ${title}` })).toHaveAttribute("href", path);
      await expect(first).toContainText(/Featured\s*·\s*[1-9]\d* min read/);
      await expect(first.locator("time")).toHaveCount(0);
      await expect(first.locator("p")).toContainText("If SentrySearch keeps the rewrite, the test fails.");
      await expect(articles.getByRole("heading", { name: title })).toHaveCount(1);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);

      const graph = JSON.parse(await page.locator('script[type="application/ld+json"]').textContent())["@graph"];
      if (route === "/") {
        await expect(articles).toHaveCount(3);
        expect(graph.filter((item) => item.url === url)).toEqual([
          expect.objectContaining({ "@type": "Article", "@id": `${url}#article` }),
        ]);
      } else {
        await expect(first.getByRole("listitem")).toHaveText([
          "AI Evaluation", "Detection Engineering", "Security Engineering",
        ]);
        const collection = graph.find((item) => item["@type"] === "CollectionPage");
        const links = await articles.getByRole("heading").locator("a").evaluateAll(
          (nodes) => nodes.map((node) => node.getAttribute("href")),
        );
        expect(collection.mainEntity.itemListElement).toEqual(links.map((href, index) => ({
          "@type": "ListItem", position: index + 1, url: `https://ricomanifesto.com${href}`,
        })));
      }
    }
  });
}

test("links the homepage to the first-party article", async ({ page }) => {
  await page.goto("/");

  const writingSection = page.getByRole("region", { name: "Writing" });
  await expect(writingSection).toBeVisible();
  await expect(writingSection.getByRole("link", { name: "All writing" })).toHaveCount(0);
  await expect(writingSection.getByRole("link", { name: "Subscribe by email" })).toHaveAttribute(
    "href",
    "https://newsletter.ricomanifesto.com/",
  );
  await expect(
    writingSection.getByRole("heading", { level: 3, name: "I Thought I Was Reading a Repo" }),
  ).toHaveCount(0);
  await expect(
    writingSection.getByRole("heading", { level: 3, name: "What Overwriting State Hid in My Security Tools" }),
  ).toBeVisible();
  await expect(
    writingSection.getByRole("link", { name: "Read What Overwriting State Hid in My Security Tools" }),
  ).toHaveAttribute("href", "/writing/what-overwriting-state-hid-in-my-security-tools/");
  await expect(
    writingSection.getByRole("heading", { level: 3, name: "How One Security Report Can Look Like Five" }),
  ).toBeVisible();
  await expect(
    writingSection.getByRole("link", { name: "Read How One Security Report Can Look Like Five" }),
  ).toHaveAttribute("href", "/writing/how-one-security-report-can-look-like-five/");

  const structuredData = JSON.parse(
    await page.locator('script[type="application/ld+json"]').textContent(),
  );
  expect(structuredData["@graph"].some(
    (entry) => entry["@id"] === "https://ricomanifesto.com/writing/i-thought-i-was-reading-a-repo/#article",
  )).toBe(false);
  const architectureBlogPosting = structuredData["@graph"].find(
    (entry) => entry["@id"] === "https://ricomanifesto.com/writing/what-overwriting-state-hid-in-my-security-tools/#article",
  );
  expect(architectureBlogPosting).toMatchObject({
    url: "https://ricomanifesto.com/writing/what-overwriting-state-hid-in-my-security-tools/",
    headline: "What Overwriting State Hid in My Security Tools",
    image: "https://ricomanifesto.com/images/writing/what-overwriting-state-hid-in-my-security-tools.png",
    datePublished: "2026-12-06",
  });
  const newsletterBlogPosting = structuredData["@graph"].find(
    (entry) => entry["@id"] === "https://ricomanifesto.com/writing/how-one-security-report-can-look-like-five/#article",
  );
  expect(newsletterBlogPosting).toMatchObject({
    url: "https://ricomanifesto.com/writing/how-one-security-report-can-look-like-five/",
    headline: "How One Security Report Can Look Like Five",
    image: "https://ricomanifesto.com/images/writing/how-one-security-report-can-look-like-five.png",
    datePublished: "2026-11-23",
    dateModified: "2026-12-14",
  });
});

test("serves the writing archive as crawlable HTML", async ({ page }) => {
  const response = await page.goto("/writing/");

  expect(response?.status()).toBe(200);
  await expect(page.getByRole("heading", { level: 1, name: "Writing" })).toBeVisible();
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    "href",
    "https://ricomanifesto.com/writing/",
  );
  await expect(page.getByRole("link", { name: "Subscribe via RSS" })).toHaveAttribute("href", "/rss.xml");
  await expect(page.getByRole("link", { name: "Subscribe by email" })).toHaveAttribute(
    "href",
    "https://newsletter.ricomanifesto.com/",
  );
  await expect(
    page.getByRole("link", { name: "Read What Overwriting State Hid in My Security Tools" }),
  ).toHaveAttribute("href", "/writing/what-overwriting-state-hid-in-my-security-tools/");
  await expect(
    page.getByRole("link", { name: "Read How One Security Report Can Look Like Five" }),
  ).toHaveAttribute("href", "/writing/how-one-security-report-can-look-like-five/");
  await expect(
    page.getByRole("link", { name: "Read I Thought I Was Reading a Repo" }),
  ).toHaveCount(0);

  const desktopNav = page.getByRole("navigation", { name: "Primary" });
  await expect(desktopNav.getByRole("link", { name: "Writing" })).toHaveAttribute(
    "aria-current",
    "location",
  );
});

test("exposes the Writing hierarchy as visible and structured breadcrumbs", async ({ page }) => {
  for (const { href, currentName, expectedItems } of [
    { href: "/writing/", currentName: "Writing", expectedItems: 2 },
    {
      href: "/writing/what-overwriting-state-hid-in-my-security-tools/",
      currentName: "What Overwriting State Hid in My Security Tools",
      expectedItems: 3,
    },
    {
      href: "/writing/how-one-security-report-can-look-like-five/",
      currentName: "How One Security Report Can Look Like Five",
      expectedItems: 3,
    },
  ]) {
    await page.goto(href);

    const breadcrumbs = page.getByRole("navigation", { name: "Breadcrumb" });
    await expect(breadcrumbs).toBeVisible();
    await expect(breadcrumbs.getByRole("link", { name: "Home" })).toHaveAttribute("href", "/");
    await expect(breadcrumbs.getByText(currentName, { exact: true })).toHaveAttribute("aria-current", "page");

    const structuredData = JSON.parse(
      await page.locator('script[type="application/ld+json"]').textContent(),
    );
    const graph = structuredData["@graph"] ?? [structuredData];
    const breadcrumbList = graph.find((entry) => entry["@type"] === "BreadcrumbList");
    expect(breadcrumbList.itemListElement).toHaveLength(expectedItems);
  }
});

test("keeps Writing content below the tablet header", async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 900 });

  for (const { href, selector } of [
    { href: "/writing/", selector: ".writing-eyebrow" },
    {
      href: "/writing/what-overwriting-state-hid-in-my-security-tools/",
      selector: ".writing-article",
    },
    {
      href: "/writing/how-one-security-report-can-look-like-five/",
      selector: ".writing-article",
    },
  ]) {
    await page.goto(href);
    await expect(page.getByRole("navigation", { name: "Mobile primary" })).toBeVisible();

    const positions = await page.evaluate((contentSelector) => {
      const header = document.querySelector(".header-shell");
      const content = document.querySelector(contentSelector);

      return {
        headerBottom: header?.getBoundingClientRect().bottom ?? 0,
        contentTop: content?.getBoundingClientRect().top ?? 0,
      };
    }, selector);

    expect(positions.contentTop).toBeGreaterThanOrEqual(positions.headerBottom);
  }
});

test("does not publish the removed writing articles or their assets", async ({ request }) => {
  for (const path of [
    "/writing/the-deploy-wasnt-the-proof/",
    "/images/writing/the-deploy-wasnt-the-proof.png",
    "/brand/writing/the-deploy-wasnt-the-proof.svg",
    "/writing/i-thought-i-was-reading-a-repo/",
    "/images/writing/i-thought-i-was-reading-a-repo.png",
    "/brand/writing/i-thought-i-was-reading-a-repo.svg",
  ]) {
    const response = await request.get(path);
    expect(response.status()).toBe(404);
  }
});

test("serves the newsletter announcement article with metadata and subscribe link", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const response = await page.goto("/writing/how-one-security-report-can-look-like-five/");

  expect(response?.status()).toBe(200);
  await expect(page.locator("astro-island")).toHaveCount(0);
  await expect(page).toHaveTitle("How One Security Report Can Look Like Five | Michael Rico");
  await expect(page.getByRole("heading", { level: 1, name: "How One Security Report Can Look Like Five" })).toBeVisible();
  await expect(page.locator(".writing-article-description")).toHaveText(
    "I can read five different articles about a vulnerability and still have to go back to the original report to figure out what’s actually been confirmed. That’s one of the reasons I built Security & GRC Notes.",
  );
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    "href",
    "https://ricomanifesto.com/writing/how-one-security-report-can-look-like-five/",
  );
  await expect(page.locator('meta[property="og:type"]')).toHaveAttribute("content", "article");
  await expect(page.locator('meta[property="article:published_time"]')).toHaveAttribute(
    "content",
    "2026-11-23",
  );
  await expect(page.locator('meta[property="article:modified_time"]')).toHaveAttribute(
    "content",
    "2026-12-14",
  );
  await expect(page.getByText("4 min read", { exact: true })).toBeVisible();
  await expect(page.locator('meta[property="article:author"]')).toHaveAttribute(
    "content",
    "https://ricomanifesto.com/",
  );
  await expect(page.locator('meta[property="article:tag"]')).toHaveCount(3);
  expect(await page.locator('meta[property="article:tag"]').evaluateAll(
    (elements) => elements.map((element) => element.getAttribute("content")),
  )).toEqual([
    "Cybersecurity",
    "Threat intelligence",
    "Newsletter",
  ]);
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
    "content",
    "https://ricomanifesto.com/images/writing/how-one-security-report-can-look-like-five.png",
  );
  await expect(page.locator('meta[property="og:image:alt"]')).toHaveAttribute(
    "content",
    "Calm editorial header card for How One Security Report Can Look Like Five on Rico Manifesto.",
  );
  const structuredData = JSON.parse(
    await page.locator('script[type="application/ld+json"]').textContent(),
  );
  const blogPosting = structuredData["@graph"].find((entry) => entry["@type"] === "BlogPosting");
  expect(blogPosting.headline).toBe("How One Security Report Can Look Like Five");
  expect(blogPosting.image).toBe(
    "https://ricomanifesto.com/images/writing/how-one-security-report-can-look-like-five.png",
  );
  expect(blogPosting.dateModified).toBe("2026-12-14");
  await expect(page.getByRole("link", { name: "Michael Rico", exact: true })).toHaveAttribute("href", "/");
  await expect(page.getByRole("link", { name: "Michael Rico", exact: true })).toHaveAttribute("rel", "author");
  await expect(page.getByRole("link", { name: "Security & GRC Notes", exact: true })).toHaveAttribute(
    "href",
    "https://newsletter.ricomanifesto.com/",
  );
  await expect(
    page.getByRole("link", { name: "Subscribe to Security & GRC Notes", exact: true }),
  ).toHaveAttribute("href", "https://newsletter.ricomanifesto.com/");
  await expect(page.locator(".writing-prose")).toContainText("goes out in the evening");
  await expect(page.locator(".writing-prose")).not.toContainText("8 p.m.");
  await expect(page.getByRole("link", { name: "SentryDigest" })).toHaveAttribute(
    "href",
    "https://sentrydigest.ricomanifesto.com/",
  );
  await expect(page.getByRole("link", { name: "SentryInsight" })).toHaveAttribute(
    "href",
    "https://sentryinsight.ricomanifesto.com/",
  );
  await expect(page.getByRole("link", { name: "GRCInsight" })).toHaveAttribute(
    "href",
    "https://grcinsight.ricomanifesto.com/",
  );
  const callout = page.locator(".writing-newsletter-callout");
  await expect(callout).toBeVisible();
  await expect(callout.getByRole("heading", { level: 2, name: "Security & GRC Notes" })).toBeVisible();
  const calloutCopy = callout.locator(".writing-newsletter-copy");
  await expect(calloutCopy).toHaveText(
    "I’m often just as interested in the discussion that follows an advisory as I am in the advisory itself. You can get both in my evening email, along with regulatory updates and links to the original sources.",
  );
  await expect(calloutCopy).not.toContainText("practitioner pulse");
  await expect(calloutCopy).not.toContainText("security radar");
  const calloutNote = callout.locator(".writing-newsletter-note");
  await expect(calloutNote).toHaveText(
    "It’s free. I don’t track opens or clicks. You can unsubscribe at any time.",
  );
  const calloutSubscribeLink = callout.getByRole("link", { name: "Subscribe by email" });
  await expect(calloutSubscribeLink).toHaveAttribute("href", "https://newsletter.ricomanifesto.com/");
  const calloutBox = await calloutSubscribeLink.boundingBox();
  expect(calloutBox).not.toBeNull();
  expect(calloutBox.width).toBeGreaterThanOrEqual(44);
  expect(calloutBox.height).toBeGreaterThanOrEqual(44);

  const viewportMetrics = await page.evaluate(() => ({
    clientWidth: document.documentElement.clientWidth,
    scrollWidth: document.documentElement.scrollWidth,
  }));
  expect(viewportMetrics.scrollWidth).toBe(viewportMetrics.clientWidth);
});

test("renders the newsletter announcement lead artwork across dark/light theme switching and zero-JS", async ({ page, browser, baseURL }) => {
  const route = "/writing/how-one-security-report-can-look-like-five/";
  const expectedAlt = "Isometric stone model where one origin block splits into five echoed channels that reconverge through a sluice gate into a stone envelope holding jade, terracotta, ochre, and slate-cobalt notes.";
  const darkPattern = /\/images\/writing\/evening-notes-dark-(?:640|1280)\.webp$/;
  const lightPattern = /\/images\/writing\/evening-notes-(?:640|1280)\.webp$/;

  await page.emulateMedia({ colorScheme: "dark" });

  for (const viewport of [
    { width: 1280, height: 900 },
    { width: 390, height: 844 },
  ]) {
    await page.setViewportSize(viewport);
    const response = await page.goto(route);
    expect(response?.status()).toBe(200);

    await expect(page.locator("astro-island")).toHaveCount(0);
    const media = page.locator(".writing-article-media");
    await expect(media).toHaveCount(1);
    const picture = media.locator("picture");
    await expect(picture.locator('source[data-theme-media="dark"]')).toHaveAttribute(
      "srcset",
      "/images/writing/evening-notes-dark-640.webp 640w, /images/writing/evening-notes-dark-1280.webp 1280w",
    );
    await expect(picture.locator("source:not([data-theme-media])")).toHaveAttribute(
      "srcset",
      "/images/writing/evening-notes-640.webp 640w, /images/writing/evening-notes-1280.webp 1280w",
    );

    const heroImg = picture.locator("img");
    await expect(heroImg).toBeVisible();
    await expect(heroImg).toHaveAttribute("src", "/images/writing/evening-notes.jpg");
    await expect(heroImg).toHaveAttribute("width", "2048");
    await expect(heroImg).toHaveAttribute("height", "1280");
    await expect(heroImg).toHaveAttribute("alt", expectedAlt);
    await expect(heroImg).toHaveAttribute("loading", "eager");
    await expect(heroImg).toHaveAttribute("decoding", "async");
    await expect(heroImg).toHaveAttribute("fetchpriority", "high");

    await expectDecodedSrc(heroImg, darkPattern);

    await page.locator("#theme-toggle").click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    await expectDecodedSrc(heroImg, lightPattern);

    await page.locator("#theme-toggle").click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await expectDecodedSrc(heroImg, darkPattern);

    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth),
    ).toBe(0);
  }

  for (const { colorScheme, expectedPattern } of [
    { colorScheme: "light", expectedPattern: lightPattern },
    { colorScheme: "dark", expectedPattern: darkPattern },
  ]) {
    const noJsContext = await browser.newContext({
      baseURL,
      colorScheme,
      javaScriptEnabled: false,
      viewport: { width: 390, height: 844 },
    });
    try {
      const noJsPage = await noJsContext.newPage();
      const response = await noJsPage.goto(route);
      expect(response?.status()).toBe(200);
      const heroImg = noJsPage.locator(".writing-article-media picture img");
      await expect(heroImg).toBeVisible();
      await expectDecodedSrc(heroImg, expectedPattern);
    } finally {
      await noJsContext.close();
    }
  }
});

test("renders the architecture field note with adaptive dark/light surface, lead media, interactive causal figures, and zero-JS support", async ({ page, browser, baseURL }) => {
  const route = "/writing/what-overwriting-state-hid-in-my-security-tools/";
  const expectedFigures = [
    { id: "causal-state-binding", expectedSteps: 4 },
    { id: "pipeline-pruning", expectedSteps: 5 },
  ];

  const measureContrast = async (locator) => locator.evaluate((element) => {
    const parseRgb = (color) => {
      const match = color.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([0-9.]+))?\)/);
      if (!match) {
        return null;
      }
      return {
        r: Number(match[1]),
        g: Number(match[2]),
        b: Number(match[3]),
        a: match[4] === undefined ? 1 : Number(match[4]),
      };
    };
    const channelLuminance = (value) => {
      const srgb = value / 255;
      return srgb <= 0.03928 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
    };
    const relativeLuminance = ({ r, g, b }) => (
      0.2126 * channelLuminance(r)
      + 0.7152 * channelLuminance(g)
      + 0.0722 * channelLuminance(b)
    );

    const foreground = parseRgb(getComputedStyle(element).color);
    let background = null;
    let current = element;
    while (current) {
      const candidate = parseRgb(getComputedStyle(current).backgroundColor);
      if (candidate && candidate.a > 0) {
        background = candidate;
        break;
      }
      current = current.parentElement;
    }

    const fgLum = relativeLuminance(foreground);
    const bgLum = relativeLuminance(background);
    return (Math.max(fgLum, bgLum) + 0.05) / (Math.min(fgLum, bgLum) + 0.05);
  });

  const assertButtonsMeetTouchTarget = async (figures) => {
    for (let idx = 0; idx < expectedFigures.length; idx += 1) {
      const buttons = figures.nth(idx).locator(".eval-figure-btn");
      const count = await buttons.count();
      expect(count).toBeGreaterThanOrEqual(6);
      for (let btnIdx = 0; btnIdx < count; btnIdx += 1) {
        const btn = buttons.nth(btnIdx);
        if (await btn.isVisible()) {
          const box = await btn.boundingBox();
          expect(box).not.toBeNull();
          expect(box.width).toBeGreaterThanOrEqual(43.5);
          expect(box.height).toBeGreaterThanOrEqual(43.5);
        }
      }
    }
  };

  for (const { viewport, isMobile, checkContrast } of [
    { viewport: { width: 1280, height: 900 }, isMobile: false, checkContrast: true },
    { viewport: { width: 390, height: 844 }, isMobile: true, checkContrast: false },
    { viewport: { width: 320, height: 740 }, isMobile: true, checkContrast: false },
  ]) {
    await page.setViewportSize(viewport);
    await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
    const response = await page.goto(route);

    expect(response?.status()).toBe(200);
    await page.evaluate(() => {
      localStorage.removeItem("theme");
    });
    await page.reload();
    await page.evaluate(() => document.fonts.ready);

    await expect(page.locator("astro-island")).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Skip to main content" })).toBeAttached();
    await expect(page.getByRole("banner")).toBeVisible();
    await expect(page.locator("main#main-content")).toBeVisible();
    await expect(
      page.getByRole("heading", { level: 1, name: "What Overwriting State Hid in My Security Tools" }),
    ).toBeVisible();
    await expect(page.getByText("2 min read", { exact: true })).toBeVisible();
    await expect(page.getByRole("contentinfo")).toContainText("Rico Manifesto");

    const article = page.locator(".writing-article");
    await expect(article).toHaveCSS("background-color", "rgb(24, 30, 38)");

    if (checkContrast) {
      for (const target of [
        article.locator("h1"),
        page.locator(".writing-prose p").first(),
        page.locator(".writing-prose a").first(),
      ]) {
        expect(await measureContrast(target)).toBeGreaterThanOrEqual(4.5);
      }
    }

    const heroImg = page.locator(".writing-article-media picture img");
    await expectDecodedSrc(heroImg, /\/images\/writing\/causal-state-ledger-dark-(?:640|1280)\.webp$/);

    const figures = page.locator(".writing-prose figure.eval-figure[data-eval-figure]");
    await expect(figures).toHaveCount(2);

    for (let index = 0; index < expectedFigures.length; index += 1) {
      const { id, expectedSteps } = expectedFigures[index];
      const figure = figures.nth(index);
      await expect(figure).toBeVisible();
      await expect(figure).toHaveAttribute("data-eval-figure", id);
      await expect(figure).toHaveAttribute("data-js-ready", "true");

      const figBox = await figure.boundingBox();
      expect(figBox).not.toBeNull();
      expect(figBox.width).toBeGreaterThan(0);
      expect(figBox.height).toBeGreaterThan(0);
      expect(figBox.x).toBeGreaterThanOrEqual(-1);
      expect(figBox.x + figBox.width).toBeLessThanOrEqual(viewport.width + 1);

      if (isMobile) {
        await expect(figure.locator(".eval-fig-svg-mobile")).toBeVisible();
        await expect(figure.locator(".eval-fig-svg-desktop")).toBeHidden();
        await expect(figure.locator(".eval-figure-chip-mobile")).toBeVisible();
        await expect(figure.locator(".eval-figure-chip-desktop")).toBeHidden();
      } else {
        await expect(figure.locator(".eval-fig-svg-desktop")).toBeVisible();
        await expect(figure.locator(".eval-fig-svg-mobile")).toBeHidden();
        await expect(figure.locator(".eval-figure-chip-desktop")).toBeVisible();
        await expect(figure.locator(".eval-figure-chip-mobile")).toBeHidden();

        const playBox = await figure.locator('[data-eval-action="toggle-play"]').boundingBox();
        const lastStepBox = await figure.locator('[data-eval-action="select-step"]').last().boundingBox();
        expect(playBox).not.toBeNull();
        expect(lastStepBox).not.toBeNull();
        expect(Math.abs(playBox.y - lastStepBox.y)).toBeLessThanOrEqual(2);
      }

      await figure.locator(".eval-figure-controls").evaluate((el) => el.scrollIntoView({ block: "center" }));
      const overviewBtn = figure.locator('[data-eval-action="select-overview"]');
      await overviewBtn.click();
      await expect(figure).toHaveAttribute("data-mode", "overview");
      const overviewBox = await figure.boundingBox();
      expect(overviewBox).not.toBeNull();
      const overviewHeight = overviewBox.height;

      const stepButtons = figure.locator('[data-eval-action="select-step"]');
      await expect(stepButtons).toHaveCount(expectedSteps);
      for (let stepIdx = 0; stepIdx < expectedSteps; stepIdx += 1) {
        await stepButtons.nth(stepIdx).click();
        await expect(figure).toHaveAttribute("data-active-step", String(stepIdx + 1));
        const stepBox = await figure.boundingBox();
        expect(stepBox).not.toBeNull();
        expect(Math.abs(stepBox.height - overviewHeight)).toBeLessThanOrEqual(1);
      }

      await overviewBtn.click();
      await expect(figure).toHaveAttribute("data-mode", "overview");
    }

    await assertButtonsMeetTouchTarget(figures);

    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth),
    ).toBe(0);

    await page.locator("#theme-toggle").click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    await expect(article).toHaveCSS("background-color", "rgb(250, 248, 243)");

    if (checkContrast) {
      for (const target of [
        article.locator("h1"),
        page.locator(".writing-prose p").first(),
        page.locator(".writing-prose a").first(),
      ]) {
        expect(await measureContrast(target)).toBeGreaterThanOrEqual(4.5);
      }
    }

    await expectDecodedSrc(heroImg, /\/images\/writing\/causal-state-ledger-(?:640|1280)\.webp$/);
    await assertButtonsMeetTouchTarget(figures);

    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth),
    ).toBe(0);
  }

  // Interactive walkthrough, reduced-motion guard, node inspection, keyboard navigation, and theme persistence
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
  await page.goto(route);
  await page.evaluate(() => {
    localStorage.removeItem("theme");
  });
  await page.reload();

  const reducedFig1 = page.locator('figure.eval-figure[data-eval-figure="causal-state-binding"]');
  await expect(reducedFig1).toHaveAttribute("data-js-ready", "true");
  await reducedFig1.evaluate((el) => el.scrollIntoView({ block: "center" }));
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  await expect(reducedFig1).toHaveAttribute("data-playing", "false");
  await expect(reducedFig1).toHaveAttribute("data-mode", "overview");

  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "no-preference" });
  await page.goto(route);
  const fig1 = page.locator('figure.eval-figure[data-eval-figure="causal-state-binding"]');
  const fig2 = page.locator('figure.eval-figure[data-eval-figure="pipeline-pruning"]');
  await expect(fig1).toHaveAttribute("data-js-ready", "true");
  await expect(fig2).toHaveAttribute("data-js-ready", "true");

  await fig1.evaluate((el) => el.scrollIntoView({ block: "center" }));
  await expect(fig1).toHaveAttribute("data-playing", "true");
  await expect(fig1).toHaveAttribute("data-active-step", "1");
  await expect(fig1.locator('[data-eval-action="toggle-play"]')).toHaveAttribute("aria-pressed", "true");
  await expect(fig1.locator("[data-eval-play-label]")).toHaveText("Pause");

  await fig1.locator('[data-eval-action="select-step"][data-step-index="2"]').click();
  await expect(fig1).toHaveAttribute("data-playing", "false");
  await expect(fig1).toHaveAttribute("data-mode", "focused");
  await expect(fig1).toHaveAttribute("data-active-step", "3");
  await expect(fig1.locator('.eval-fig-svg-desktop [data-fig-target="wire-severed-binding"]').first()).toHaveAttribute(
    "data-target-state",
    "active",
  );
  await expect(fig1.locator('.eval-fig-svg-desktop [data-fig-target="atomic-commit-box"]').first()).toHaveAttribute(
    "data-target-state",
    "active",
  );
  await expect(fig1.locator('.eval-fig-svg-desktop [data-fig-target="left-step1"]').first()).toHaveAttribute(
    "data-target-state",
    "dim",
  );

  expect(await fig1.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe("rgb(24, 30, 38)");
  await page.locator("#theme-toggle").click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await expect(fig1).toHaveAttribute("data-active-step", "3");
  await expect(fig1).toHaveAttribute("data-mode", "focused");
  expect(await fig1.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe("rgb(250, 248, 243)");

  await page.locator("#theme-toggle").click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(fig1).toHaveAttribute("data-active-step", "3");
  await expect(fig1).toHaveAttribute("data-mode", "focused");
  expect(await fig1.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe("rgb(24, 30, 38)");

  await fig2.evaluate((el) => el.scrollIntoView({ block: "center" }));
  const settledPruneTarget = fig2.locator('.eval-fig-svg-desktop [data-inspect-node="settled_prune"]');
  await settledPruneTarget.click();
  await expect(fig2).toHaveAttribute("data-active-node", "settled_prune");
  await expect(fig2).toHaveAttribute("data-mode", "focused");
  await expect(fig2.locator('.eval-fig-svg-desktop [data-fig-target="node-outcome-skip"]').first()).toHaveAttribute(
    "data-target-state",
    "active",
  );
  await expect(fig2.locator('.eval-fig-svg-desktop [data-fig-target="node-outcome-synthesize"]').first()).toHaveAttribute(
    "data-target-state",
    "dim",
  );

  await settledPruneTarget.click();
  await expect(fig2).toHaveAttribute("data-mode", "overview");

  await fig2.locator('[data-eval-action="select-overview"]').focus();
  await page.keyboard.press("ArrowRight");
  await expect(fig2).toHaveAttribute("data-active-step", "1");

  const hostPreflightTarget = fig2.locator('.eval-fig-svg-desktop [data-inspect-node="host_preflight"]').first();
  await hostPreflightTarget.focus();
  await page.keyboard.press("Enter");
  await expect(fig2).toHaveAttribute("data-active-node", "host_preflight");

  for (const { colorScheme, expectedBg } of [
    { colorScheme: "light", expectedBg: "rgb(250, 248, 243)" },
    { colorScheme: "dark", expectedBg: "rgb(24, 30, 38)" },
  ]) {
    const noJsContext = await browser.newContext({
      baseURL,
      colorScheme,
      javaScriptEnabled: false,
      viewport: { width: 390, height: 844 },
    });
    try {
      const noJsPage = await noJsContext.newPage();
      const response = await noJsPage.goto(route);
      expect(response?.status()).toBe(200);
      await expect(
        noJsPage.getByRole("heading", { level: 1, name: "What Overwriting State Hid in My Security Tools" }),
      ).toBeVisible();
      await expect(noJsPage.locator(".writing-article")).toHaveCSS("background-color", expectedBg);
      const noJsFigures = noJsPage.locator(".writing-prose figure.eval-figure[data-eval-figure]");
      await expect(noJsFigures).toHaveCount(2);

      for (let index = 0; index < expectedFigures.length; index += 1) {
        const figure = noJsFigures.nth(index);
        await expect(figure).toHaveAttribute("data-eval-figure", expectedFigures[index].id);
        expect(await figure.getAttribute("data-js-ready")).toBeNull();
        await expect(figure.locator(".eval-figure-controls")).toBeHidden();
        await expect(figure.locator(".eval-figure-readout")).toBeHidden();
        await expect(figure.locator(".eval-fig-svg-desktop")).toBeHidden();
        const mobileSvg = figure.locator(".eval-fig-svg-mobile");
        await expect(mobileSvg).toBeVisible();
        const svgBox = await mobileSvg.boundingBox();
        expect(svgBox).not.toBeNull();
        expect(svgBox.width).toBeGreaterThan(0);
        expect(svgBox.height).toBeGreaterThan(0);
      }

      const noJsOverflow = await noJsPage.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(noJsOverflow).toBe(0);
    } finally {
      await noJsContext.close();
    }
  }
});

test("keeps newsletter entry points accessible across writing, footer, and privacy pages", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });

  const measureContrast = async (locator) => locator.evaluate((element) => {
    const parseRgb = (color) => {
      const match = color.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([0-9.]+))?\)/);
      if (!match) {
        return null;
      }
      return {
        r: Number(match[1]),
        g: Number(match[2]),
        b: Number(match[3]),
        a: match[4] === undefined ? 1 : Number(match[4]),
      };
    };
    const channelLuminance = (value) => {
      const srgb = value / 255;
      return srgb <= 0.03928 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
    };
    const relativeLuminance = ({ r, g, b }) => (
      0.2126 * channelLuminance(r)
      + 0.7152 * channelLuminance(g)
      + 0.0722 * channelLuminance(b)
    );

    const foreground = parseRgb(getComputedStyle(element).color);
    let background = null;
    let current = element;
    while (current) {
      const candidate = parseRgb(getComputedStyle(current).backgroundColor);
      if (candidate && candidate.a > 0) {
        background = candidate;
        break;
      }
      current = current.parentElement;
    }

    const fgLum = relativeLuminance(foreground);
    const bgLum = relativeLuminance(background);
    return (Math.max(fgLum, bgLum) + 0.05) / (Math.min(fgLum, bgLum) + 0.05);
  });

  for (const colorScheme of ["dark", "light"]) {
    await page.emulateMedia({ colorScheme });
    await page.goto("/writing/");
    const emailLink = page.getByRole("link", { name: "Subscribe by email" });
    const rssLink = page.getByRole("link", { name: "Subscribe via RSS" });
    const footer = page.getByRole("contentinfo");
    const footerNewsletter = footer.getByRole("link", { name: "Newsletter" });
    const footerX = footer.getByRole("link", { name: "X", exact: true });
    const footerPrivacy = footer.getByRole("link", { name: "Privacy" });

    await expect(emailLink).toHaveAttribute("href", "https://newsletter.ricomanifesto.com/");
    await expect(footerNewsletter).toHaveAttribute("href", "https://newsletter.ricomanifesto.com/");
    await expect(footerX).toHaveAttribute("href", "https://x.com/ricomanifesto");
    await expect(footerPrivacy).toHaveAttribute("href", "/privacy/");

    for (const link of [rssLink, emailLink, footerNewsletter, footerX, footerPrivacy]) {
      const box = await link.boundingBox();
      expect(box).not.toBeNull();
      expect(box.width).toBeGreaterThanOrEqual(44);
      expect(box.height).toBeGreaterThanOrEqual(44);
      expect(await measureContrast(link)).toBeGreaterThanOrEqual(4.5);
    }

    const writingOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(writingOverflow).toBeLessThanOrEqual(1);

    await page.goto("/writing/how-one-security-report-can-look-like-five/");
    const essayCallout = page.locator(".writing-newsletter-callout");
    const essayEmailLink = essayCallout.getByRole("link", { name: "Subscribe by email" });
    await expect(essayEmailLink).toHaveAttribute("href", "https://newsletter.ricomanifesto.com/");
    const essayEmailBox = await essayEmailLink.boundingBox();
    expect(essayEmailBox).not.toBeNull();
    expect(essayEmailBox.width).toBeGreaterThanOrEqual(44);
    expect(essayEmailBox.height).toBeGreaterThanOrEqual(44);
    expect(await measureContrast(essayEmailLink)).toBeGreaterThanOrEqual(4.5);
  }

  await page.goto("/privacy/");
  await expect(page.locator("astro-island")).toHaveCount(0);
  await expect(page.getByRole("heading", { level: 2, name: "Newsletter" })).toBeVisible();
  await expect(page.getByRole("link", { name: "newsletter privacy notice" })).toHaveAttribute(
    "href",
    "https://newsletter.ricomanifesto.com/privacy/",
  );
});

test("publishes the newsletter article in the writing RSS feed", async ({ request }) => {
  const response = await request.get("/rss.xml");

  expect(response.status()).toBe(200);
  expect(response.headers()["content-type"]).toContain("xml");
  const body = await response.text();
  expect(body).toMatch(/<\?xml-stylesheet (?=[^?]*href="\/rss\.css")[^?]*\?>/);
  expect(body).not.toContain("xsl");
  expect(body).toContain('<script xmlns="http://www.w3.org/1999/xhtml" src="/rss.js"/>');
  expect(body).toContain('xmlns:atom="http://www.w3.org/2005/Atom"');
  expect(body).toContain('xmlns:dc="http://purl.org/dc/elements/1.1/"');
  expect(body).toContain("<language>en-us</language>");
  expect(body).toContain('<atom:link href="https://ricomanifesto.com/rss.xml" rel="self" type="application/rss+xml"');
  expect(body).toContain("<dc:creator>Michael Rico</dc:creator>");
  expect(body).not.toContain("I Thought I Was Reading a Repo");
  expect(body).not.toContain("https://ricomanifesto.com/writing/i-thought-i-was-reading-a-repo/");
  expect(body).toContain("How One Security Report Can Look Like Five");
  expect(body).toContain("https://ricomanifesto.com/writing/how-one-security-report-can-look-like-five/");
  expect(body).not.toContain("The Deploy Wasn’t the Proof");
  expect(body).not.toContain("https://ricomanifesto.com/writing/the-deploy-wasnt-the-proof/");

  for (const path of ["/rss.css", "/rss.js"]) {
    expect((await request.get(path)).status()).toBe(200);
  }
});

for (const width of [390]) {
  test(`serves the privacy page without an analytics beacon at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto("/privacy/");
    await expect(page.getByRole("heading", { level: 1, name: "Privacy" })).toBeVisible();
    await expect(page.getByText("I don't run analytics or track visitors on this site.", { exact: true })).toBeVisible();
    await expect(page.locator('script[src="/analytics.js"], script[src*="cloudflareinsights.com"], script[data-cf-beacon]')).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });
}

test("publishes content-backed modification dates for Writing routes", async ({ request }) => {
  const response = await request.get("/sitemap.xml");

  expect(response.status()).toBe(200);
  expect(response.headers()["content-type"]).toContain("xml");
  const body = await response.text();
  for (const [url, lastModified] of [
    ["https://ricomanifesto.com/writing/", "2026-12-14"],
    ["https://ricomanifesto.com/writing/what-overwriting-state-hid-in-my-security-tools/", "2026-12-06"],
    ["https://ricomanifesto.com/writing/how-one-security-report-can-look-like-five/", "2026-12-14"],
  ]) {
    const entry = Array.from(body.matchAll(/<url>[\s\S]*?<\/url>/g), ([match]) => match)
      .find((candidate) => candidate.includes(`<loc>${url}</loc>`));
    expect(entry).toContain(`<lastmod>${lastModified}</lastmod>`);
  }
  expect(body).not.toContain("https://ricomanifesto.com/writing/the-deploy-wasnt-the-proof/");
  expect(body).not.toContain("https://ricomanifesto.com/writing/i-thought-i-was-reading-a-repo/");
});

test("renders the RSS feed as an understandable subscription page", async ({ page }) => {
  const response = await page.goto("/rss.xml");

  expect(response?.status()).toBe(200);
  await expect(page.getByRole("heading", { level: 1, name: "Subscribe to Rico Manifesto Writing" })).toBeVisible();
  await expect(page.getByText("23 Nov 2026", { exact: true })).toBeVisible();
  await expect(page.getByText("11 Aug 2026", { exact: true })).toHaveCount(0);
  await expect(page.getByText("13 Aug 2026", { exact: true })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "The Deploy Wasn’t the Proof" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "How One Security Report Can Look Like Five" })).toHaveAttribute(
    "href",
    "https://ricomanifesto.com/writing/how-one-security-report-can-look-like-five/",
  );
  await expect(page.getByRole("link", { name: "I Thought I Was Reading a Repo" })).toHaveCount(0);
  const rssToggle = page.getByRole("button", { name: "Toggle color theme" });
  await expect(rssToggle).toBeVisible();
  const rssBox = await rssToggle.boundingBox();
  expect(rssBox).not.toBeNull();
  expect(rssBox.width).toBeGreaterThanOrEqual(44);
  expect(rssBox.height).toBeGreaterThanOrEqual(44);
});

test("fits the RSS page to a phone and keeps the chosen theme", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, ...devices["Pixel 7"], colorScheme: "light" });
  const page = await context.newPage();
  await page.goto("/rss.xml");

  await expect(page).toHaveTitle("Rico Manifesto Writing | RSS");
  expect(await page.evaluate(() => window.innerWidth)).toBe(412);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

  const root = page.locator(":root");
  await expect(root).toHaveCSS("background-color", "rgb(243, 239, 229)");
  await page.getByRole("button", { name: "Toggle color theme" }).click();
  await expect(root).toHaveCSS("background-color", "rgb(17, 21, 27)");

  await page.addInitScript(() => {
    document.addEventListener("DOMContentLoaded", () => {
      window.themeBeforeRender = [document.documentElement.localName, document.documentElement.getAttribute("data-theme")];
    });
  });
  await page.reload();
  await expect(root).toHaveCSS("background-color", "rgb(17, 21, 27)");
  expect(await page.evaluate(() => window.themeBeforeRender)).toEqual(["rss", "dark"]);
  await context.close();
});

test("keeps the RSS feed readable without JavaScript", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto("/rss.xml");

  const title = page.locator("channel > title");
  await expect(title).toBeVisible();
  await expect(title).toHaveCSS("display", "block");
  await expect(page.locator("item > link").first()).toBeVisible();
  await expect(page.locator("item > guid").first()).toBeHidden();
  await context.close();
});

for (const { slug, heading, pageTitle, repository } of [
  {
    slug: "sentrysearch",
    heading: "Threat Research Workspace",
    pageTitle: "SentrySearch | Threat research tools by Michael Rico",
    repository: "https://github.com/ricomanifesto/SentrySearch",
  },
  {
    slug: "sentrydigest",
    heading: "Scheduled Security Briefings",
    pageTitle: "SentryDigest | Scheduled security briefings by Michael Rico",
    repository: "https://github.com/ricomanifesto/SentryDigest",
  },
  {
    slug: "sentryinsight",
    heading: "Active Exploitation Reports",
    pageTitle: "SentryInsight | Active CVE exploitation reports by Michael Rico",
    repository: "https://github.com/ricomanifesto/SentryInsight",
  },
  {
    slug: "grcinsight",
    heading: "Regulatory and Compliance Reports",
    pageTitle: "GRCInsight | Regulatory and compliance control mapping by Michael Rico",
    repository: "https://github.com/ricomanifesto/GRCInsight",
  },
]) {
  test(`serves the ${slug} project route as crawlable HTML`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const response = await page.goto(`/projects/${slug}/index.html`);

    expect(response?.status()).toBe(200);
    await expect(page).toHaveTitle(pageTitle);
    await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();
    await expect(page.getByRole("link", { name: "Michael Rico", exact: true })).toHaveAttribute("href", "/");
    await expect(page.getByRole("link", { name: "Michael Rico", exact: true })).toHaveAttribute("rel", "author");
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      "href",
      `https://ricomanifesto.com/projects/${slug}/`,
    );
    await expect(page.getByRole("link", { name: "View repository" })).toHaveAttribute(
      "href",
      repository,
    );
    await expect(page.getByRole("navigation", { name: "Project navigation" })).toBeVisible();
    await expect(page.locator(".project-detail-tech")).toHaveCount(0);

    const structuredData = JSON.parse(
      await page.locator('script[type="application/ld+json"]').textContent(),
    );
    const projectSchema = structuredData["@graph"].find(
      (entry) => entry["@type"] === "SoftwareSourceCode",
    );
    expect(projectSchema.author).toMatchObject({
      "@type": "Person",
      "@id": "https://ricomanifesto.com/#michael-rico",
      name: "Michael Rico",
      url: "https://ricomanifesto.com/",
    });
    expect(projectSchema).not.toHaveProperty("programmingLanguage");

    const mainBox = await page.locator("main").boundingBox();
    expect(mainBox).not.toBeNull();
    expect(mainBox.x).toBeGreaterThanOrEqual(-0.5);
    expect(mainBox.x + mainBox.width).toBeLessThanOrEqual(390.5);
  });
}

test("serves the SentrySearch LLM evaluation case study as crawlable HTML", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const response = await page.goto("/projects/sentrysearch/llm-evaluation/index.html");

  expect(response?.status()).toBe(200);
  await expect(page).toHaveTitle("Why I’d Keep the Version That Failed More Checks | SentrySearch | Michael Rico");
  await expect(page.getByRole("link", { name: "Michael Rico", exact: true })).toHaveAttribute("href", "/");
  await expect(page.getByRole("link", { name: "Michael Rico", exact: true })).toHaveAttribute("rel", "author");
  await expect(
    page.getByRole("heading", { level: 1, name: "Why I’d Keep the Version That Failed More Checks" }),
  ).toBeVisible();
  await expect(page.locator(".project-detail-description")).toHaveText(
    "There’s a test in SentrySearch where the section on forensic artifacts passes three out of six checks.",
  );
  await expect(page.getByRole("heading", { level: 2, name: "Which checks did it fail?" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 2, name: "What I’ll let the model decide" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 2, name: "How do I know the evaluator is any good?" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 2, name: "How this is implemented in SentrySearch" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 3, name: "The evaluation contract" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 2, name: "What this proves and what it does not" })).toBeVisible();
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    "href",
    "https://ricomanifesto.com/projects/sentrysearch/llm-evaluation/",
  );
  await expect(page.getByRole("link", { name: "View SentrySearch repository" })).toHaveAttribute(
    "href",
    "https://github.com/ricomanifesto/SentrySearch",
  );
  const evidenceRevision = "c7631a6df777bc05948ffa2454ea9ab6625e2040";
  const evidenceVintage = page.locator(".project-evidence-vintage");
  await expect(evidenceVintage).toHaveText("Evidence pinned at c7631a6d");
  await expect(evidenceVintage.getByRole("link", {
    name: "View SentrySearch evidence revision c7631a6d",
  })).toHaveAttribute(
    "href",
    `https://github.com/ricomanifesto/SentrySearch/commit/${evidenceRevision}`,
  );
  const evidenceLinks = page.locator(".project-evidence-list a");
  await expect(evidenceLinks).toHaveCount(9);
  const evidenceHrefs = await evidenceLinks.evaluateAll((links) => (
    links.map((link) => link.getAttribute("href"))
  ));
  expect(evidenceHrefs.slice(0, 4)).toEqual([
    `https://github.com/ricomanifesto/SentrySearch/blob/${evidenceRevision}/tests/test_llm_evaluation.py#L775-L804`,
    `https://github.com/ricomanifesto/SentrySearch/blob/${evidenceRevision}/tests/test_llm_evaluation.py#L588-L635`,
    `https://github.com/ricomanifesto/SentrySearch/blob/${evidenceRevision}/src/core/validation_criteria.py#L321-L362`,
    `https://github.com/ricomanifesto/SentrySearch/blob/${evidenceRevision}/src/core/validation_criteria.py#L620-L702`,
  ]);
  expect(evidenceHrefs.every((href) => (
    /^https:\/\/github\.com\/ricomanifesto\/SentrySearch\/blob\/[0-9a-f]{40}\/(?:src\/core|tests)\//.test(href)
  ))).toBe(true);
  expect(evidenceHrefs.some((href) => /\/blob\/(?:main|master)\//.test(href))).toBe(false);

  const structuredData = JSON.parse(
    await page.locator('script[type="application/ld+json"]').textContent(),
  );
  const articleSchema = structuredData["@graph"].find((entry) => entry["@type"] === "Article");
  expect(articleSchema.headline).toBe("Why I’d Keep the Version That Failed More Checks");
  expect(articleSchema.image).toBe("https://ricomanifesto.com/images/projects/sentrysearch-llm-evaluation-og.png");
  expect(articleSchema.about.version).toBe(evidenceRevision);
  expect(articleSchema.citation).toHaveLength(9);
  expect(articleSchema.author).toMatchObject({
    "@type": "Person",
    "@id": "https://ricomanifesto.com/#michael-rico",
    name: "Michael Rico",
    url: "https://ricomanifesto.com/",
  });
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
    "content",
    "https://ricomanifesto.com/images/projects/sentrysearch-llm-evaluation-og.png",
  );
  await expect(page.locator('meta[name="twitter:image"]')).toHaveAttribute(
    "content",
    "https://ricomanifesto.com/images/projects/sentrysearch-llm-evaluation-og.png",
  );

  const mainBox = await page.locator("main").boundingBox();
  expect(mainBox).not.toBeNull();
  expect(mainBox.x).toBeGreaterThanOrEqual(-0.5);
  expect(mainBox.x + mainBox.width).toBeLessThanOrEqual(390.5);
});

test("renders the SentrySearch LLM evaluation diagrams, opening hook, mobile evidence links, and code chips", async ({ page, browser, baseURL }) => {
  const route = "/projects/sentrysearch/llm-evaluation/";
  const figureSpecs = [
    {
      id: "blocking-gate",
      afterHeading: "Which checks did it fail?",
      beforeHeading: "What I’ll let the model decide",
    },
    {
      id: "judge-calibration",
      afterHeading: "How do I know the evaluator is any good?",
      beforeHeading: "How this is implemented in SentrySearch",
    },
  ];

  const measureContrast = async (locator) => locator.evaluate((element) => {
    const parseRgb = (color) => {
      const match = color.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([0-9.]+))?\)/);
      if (!match) {
        return null;
      }
      return {
        r: Number(match[1]),
        g: Number(match[2]),
        b: Number(match[3]),
        a: match[4] === undefined ? 1 : Number(match[4]),
      };
    };
    const channelLuminance = (value) => {
      const srgb = value / 255;
      return srgb <= 0.03928 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
    };
    const relativeLuminance = ({ r, g, b }) => (
      0.2126 * channelLuminance(r)
      + 0.7152 * channelLuminance(g)
      + 0.0722 * channelLuminance(b)
    );

    const foreground = parseRgb(getComputedStyle(element).color);
    let background = null;
    let current = element;
    while (current) {
      const candidate = parseRgb(getComputedStyle(current).backgroundColor);
      if (candidate && candidate.a > 0) {
        background = candidate;
        break;
      }
      current = current.parentElement;
    }

    const fgLum = relativeLuminance(foreground);
    const bgLum = relativeLuminance(background);
    return (Math.max(fgLum, bgLum) + 0.05) / (Math.min(fgLum, bgLum) + 0.05);
  });

  const assertVisibleControlsAccessible = async (figures) => {
    for (const [idx] of figureSpecs.entries()) {
      const buttons = figures.nth(idx).locator(".eval-figure-btn");
      const count = await buttons.count();
      expect(count).toBeGreaterThanOrEqual(6);
      for (let btnIdx = 0; btnIdx < count; btnIdx += 1) {
        const btn = buttons.nth(btnIdx);
        if (await btn.isVisible()) {
          const box = await btn.boundingBox();
          expect(box).not.toBeNull();
          expect(box.width).toBeGreaterThanOrEqual(44);
          expect(box.height).toBeGreaterThanOrEqual(44);
          await expect.poll(() => measureContrast(btn)).toBeGreaterThanOrEqual(4.5);
        }
      }
    }
  };

  for (const viewport of [
    { width: 1440, height: 900 },
    { width: 390, height: 844 },
  ]) {
    await page.setViewportSize(viewport);
    await page.emulateMedia({ colorScheme: "light", reducedMotion: "reduce" });
    const response = await page.goto(route);
    expect(response?.status()).toBe(200);
    await expect(page.locator("astro-island")).toHaveCount(0);

    const leadBox = await page.locator(".project-detail-description").boundingBox();
    const hookBox = await page
      .locator(".project-detail-prose p", { hasText: "If SentrySearch keeps the rewrite, the test fails." })
      .boundingBox();
    expect(leadBox).not.toBeNull();
    expect(hookBox).not.toBeNull();
    expect(leadBox.y + leadBox.height).toBeLessThanOrEqual(viewport.height);
    expect(hookBox.y + hookBox.height).toBeLessThanOrEqual(viewport.height);

    const figures = page.locator("figure.project-evaluation-diagram[data-eval-figure]");
    await expect(figures).toHaveCount(2);
    for (const [idx, spec] of figureSpecs.entries()) {
      const figure = figures.nth(idx);
      await expect(figure).toHaveAttribute("data-eval-figure", spec.id);
      await expect(figure).toHaveAttribute("data-js-ready", "true");
      const afterHeadingBox = await page
        .getByRole("heading", { level: 2, name: spec.afterHeading })
        .boundingBox();
      const diagramBox = await figure.boundingBox();
      const beforeHeadingBox = await page
        .getByRole("heading", { level: 2, name: spec.beforeHeading })
        .boundingBox();
      expect(afterHeadingBox).not.toBeNull();
      expect(diagramBox).not.toBeNull();
      expect(beforeHeadingBox).not.toBeNull();
      expect(afterHeadingBox.y + afterHeadingBox.height).toBeLessThanOrEqual(diagramBox.y + 1);
      expect(diagramBox.y + diagramBox.height).toBeLessThanOrEqual(beforeHeadingBox.y + 1);
    }

    const activeSvgSelector = viewport.width >= 680 ? ".eval-fig-svg-desktop" : ".eval-fig-svg-mobile";
    const ruleBarGeometry = await figures.nth(0).locator(`${activeSvgSelector} [data-fig-target="gate-rule-bar"]`).evaluate((group) => {
      const containerRect = group.querySelector("rect")?.getBoundingClientRect();
      const texts = Array.from(group.querySelectorAll("text")).map((node) => {
        const rect = node.getBoundingClientRect();
        return {
          text: node.textContent?.trim() ?? "",
          left: rect.left,
          right: rect.right,
          top: rect.top,
          bottom: rect.bottom,
        };
      });
      return {
        container: containerRect ? {
          left: containerRect.left,
          right: containerRect.right,
          top: containerRect.top,
          bottom: containerRect.bottom,
        } : null,
        texts,
      };
    });
    expect(ruleBarGeometry.container).not.toBeNull();
    expect(ruleBarGeometry.texts.length).toBeGreaterThanOrEqual(2);
    for (const textBox of ruleBarGeometry.texts) {
      expect(textBox.left).toBeGreaterThanOrEqual(ruleBarGeometry.container.left + 2);
      expect(textBox.right).toBeLessThanOrEqual(ruleBarGeometry.container.right - 2);
      expect(textBox.top).toBeGreaterThanOrEqual(ruleBarGeometry.container.top);
      expect(textBox.bottom).toBeLessThanOrEqual(ruleBarGeometry.container.bottom);
    }
  }

  for (const { viewport, isMobile, checkDetails, checkZeroCls } of [
    {
      viewport: { width: 1280, height: 900 },
      isMobile: false,
      checkDetails: true,
      checkZeroCls: true,
    },
    {
      viewport: { width: 390, height: 844 },
      isMobile: true,
      checkDetails: false,
      checkZeroCls: true,
    },
    {
      viewport: { width: 320, height: 740 },
      isMobile: true,
      checkDetails: false,
      checkZeroCls: false,
    },
  ]) {
    await page.setViewportSize(viewport);
    await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
    const response = await page.goto(route);
    expect(response?.status()).toBe(200);
    await page.evaluate(() => {
      localStorage.removeItem("theme");
    });
    await page.reload();
    await page.evaluate(() => document.fonts.ready);

    const figures = page.locator("figure.project-evaluation-diagram[data-eval-figure]");
    await expect(figures).toHaveCount(2);
    for (const [idx, { id }] of figureSpecs.entries()) {
      const figure = figures.nth(idx);
      await expect(figure).toHaveAttribute("data-eval-figure", id);
      await expect(figure).toHaveAttribute("data-js-ready", "true");
      if (isMobile) {
        await expect(figure.locator(".eval-fig-svg-mobile")).toBeVisible();
        await expect(figure.locator(".eval-fig-svg-desktop")).toBeHidden();
        await expect(figure.locator(".eval-figure-chip-mobile")).toBeVisible();
        await expect(figure.locator(".eval-figure-chip-desktop")).toBeHidden();
      } else {
        await expect(figure.locator(".eval-fig-svg-desktop")).toBeVisible();
        await expect(figure.locator(".eval-fig-svg-mobile")).toBeHidden();
        await expect(figure.locator(".eval-figure-chip-desktop")).toBeVisible();
        await expect(figure.locator(".eval-figure-chip-mobile")).toBeHidden();
      }

      if (checkZeroCls) {
        await figure.locator(".eval-figure-controls").evaluate((el) => el.scrollIntoView({ block: "center" }));
        const overviewBtn = figure.locator('[data-eval-action="select-overview"]');
        await overviewBtn.click();
        await expect(figure).toHaveAttribute("data-mode", "overview");
        const overviewBox = await figure.boundingBox();
        expect(overviewBox).not.toBeNull();
        const overviewHeight = overviewBox.height;

        const stepButtons = figure.locator('[data-eval-action="select-step"]');
        const stepCount = await stepButtons.count();
        expect(stepCount).toBeGreaterThanOrEqual(4);
        for (let stepIdx = 0; stepIdx < stepCount; stepIdx += 1) {
          await stepButtons.nth(stepIdx).click();
          await expect(figure).toHaveAttribute("data-active-step", String(stepIdx + 1));
          const stepBox = await figure.boundingBox();
          expect(stepBox).not.toBeNull();
          expect(Math.abs(stepBox.height - overviewHeight)).toBeLessThanOrEqual(1);
        }

        await overviewBtn.click();
        await expect(figure).toHaveAttribute("data-mode", "overview");
      }
    }

    await assertVisibleControlsAccessible(figures);

    const codeChip = page.locator(".project-detail-prose p:not(.project-evidence-vintage) code").first();
    if (checkDetails) {
      const darkChipBg = await codeChip.evaluate((el) => getComputedStyle(el).backgroundColor);
      expect(darkChipBg).not.toBe("rgba(0, 0, 0, 0)");
      expect(darkChipBg).not.toBe("transparent");
      expect(await measureContrast(codeChip)).toBeGreaterThanOrEqual(4.5);
    }

    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth),
    ).toBe(0);

    await page.locator("#theme-toggle").click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    await assertVisibleControlsAccessible(figures);

    if (checkDetails) {
      const lightChipBg = await codeChip.evaluate((el) => getComputedStyle(el).backgroundColor);
      expect(lightChipBg).not.toBe("rgba(0, 0, 0, 0)");
      expect(lightChipBg).not.toBe("transparent");
      expect(await measureContrast(codeChip)).toBeGreaterThanOrEqual(4.5);
    }

    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth),
    ).toBe(0);
  }

  // Interactive walkthrough, reduced-motion guard, node inspection, keyboard, and theme persistence
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
  await page.goto(route);
  await page.evaluate(() => {
    localStorage.removeItem("theme");
  });
  await page.reload();

  const reducedFig1 = page.locator('figure.project-evaluation-diagram[data-eval-figure="blocking-gate"]');
  await expect(reducedFig1).toHaveAttribute("data-js-ready", "true");
  await reducedFig1.evaluate((el) => el.scrollIntoView({ block: "center" }));
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  await expect(reducedFig1).toHaveAttribute("data-playing", "false");
  await expect(reducedFig1).toHaveAttribute("data-mode", "overview");

  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "no-preference" });
  await page.goto(route);
  const fig1 = page.locator('figure.project-evaluation-diagram[data-eval-figure="blocking-gate"]');
  const fig2 = page.locator('figure.project-evaluation-diagram[data-eval-figure="judge-calibration"]');
  await expect(fig1).toHaveAttribute("data-js-ready", "true");
  await expect(fig2).toHaveAttribute("data-js-ready", "true");

  await fig1.evaluate((el) => el.scrollIntoView({ block: "center" }));
  await expect(fig1).toHaveAttribute("data-playing", "true");
  await expect(fig1).toHaveAttribute("data-active-step", "1");
  await expect(fig1.locator('[data-eval-action="toggle-play"]')).toHaveAttribute("aria-pressed", "true");
  await expect(fig1.locator("[data-eval-play-label]")).toHaveText("Pause");

  await fig1.locator('[data-eval-action="select-step"][data-step-index="2"]').click();
  await expect(fig1).toHaveAttribute("data-playing", "false");
  await expect(fig1).toHaveAttribute("data-mode", "focused");
  await expect(fig1).toHaveAttribute("data-active-step", "3");
  await expect(fig1.locator('.eval-fig-svg-desktop [data-fig-target="row-concrete-artifacts"]').first()).toHaveAttribute(
    "data-target-state",
    "active",
  );
  await expect(fig1.locator('.eval-fig-svg-desktop [data-fig-target="row-no-filler"]').first()).toHaveAttribute(
    "data-target-state",
    "dim",
  );
  await expect(fig1.locator("[data-eval-badge]")).toContainText("STEP 3 OF 4");

  expect(await fig1.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe("rgb(24, 30, 38)");
  await page.locator("#theme-toggle").click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await expect(fig1).toHaveAttribute("data-active-step", "3");
  await expect(fig1).toHaveAttribute("data-mode", "focused");
  expect(await fig1.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe("rgb(250, 248, 243)");

  await page.locator("#theme-toggle").click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(fig1).toHaveAttribute("data-active-step", "3");
  await expect(fig1).toHaveAttribute("data-mode", "focused");
  expect(await fig1.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe("rgb(24, 30, 38)");

  await fig2.evaluate((el) => el.scrollIntoView({ block: "center" }));
  const falsePassCell = fig2.locator('.eval-fig-svg-desktop [data-inspect-node="false_pass"]');
  await falsePassCell.click();
  await expect(fig2).toHaveAttribute("data-active-node", "false_pass");
  await expect(fig2).toHaveAttribute("data-mode", "focused");
  await expect(fig2.locator('.eval-fig-svg-desktop [data-fig-target~="cell-false-pass"]')).toHaveAttribute(
    "data-target-state",
    "active",
  );
  await expect(fig2.locator('.eval-fig-svg-desktop [data-fig-target~="cell-true-pass"]')).toHaveAttribute(
    "data-target-state",
    "dim",
  );
  await expect(fig2.locator("[data-eval-badge]")).toHaveText("MATRIX CELL · INSPECT FIRST");

  await falsePassCell.click();
  await expect(fig2).toHaveAttribute("data-mode", "overview");

  await fig2.locator('[data-eval-action="select-overview"]').focus();
  await page.keyboard.press("ArrowRight");
  await expect(fig2).toHaveAttribute("data-active-step", "1");

  const unreviewedTarget = fig2.locator('.eval-fig-svg-desktop [data-inspect-node="unreviewed"]').first();
  await unreviewedTarget.focus();
  await page.keyboard.press("Enter");
  await expect(fig2).toHaveAttribute("data-active-node", "unreviewed");

  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ colorScheme: "light", reducedMotion: "reduce" });
  await page.goto(route);
  const wrappedEvidenceLink = page.locator(".project-evidence-list a", {
    hasText: "Blocking and advisory checks for forensic artifacts",
  });
  await expect(wrappedEvidenceLink).toHaveText("Blocking and advisory checks for forensic artifacts");
  const linkGeometry = await wrappedEvidenceLink.evaluate((link) => {
    const linkRect = link.getBoundingClientRect();
    const lineRects = Array.from(link.getClientRects()).filter(
      (rect) => rect.width > 0 && rect.height > 0,
    );
    const distinctLineTops = [];
    for (const rect of lineRects) {
      if (!distinctLineTops.some((top) => Math.abs(top - rect.top) < 4)) {
        distinctLineTops.push(rect.top);
      }
    }
    const lastLineTop = Math.max(...lineRects.map((rect) => rect.top));
    const lastLineRect = lineRects
      .filter((rect) => Math.abs(rect.top - lastLineTop) < 4)
      .reduce((acc, rect) => ({
        top: Math.min(acc.top, rect.top),
        left: Math.min(acc.left, rect.left),
        right: Math.max(acc.right, rect.right),
        bottom: Math.max(acc.bottom, rect.bottom),
      }));
    const svg = link.querySelector("svg");
    const tail = link.querySelector(".project-evidence-tail");
    const svgRect = svg ? svg.getBoundingClientRect() : null;
    let lastWordRight = null;
    if (tail) {
      const textNode = Array.from(tail.childNodes).find(
        (node) => node.nodeType === Node.TEXT_NODE && node.textContent && node.textContent.trim().length > 0,
      );
      if (textNode) {
        const range = document.createRange();
        range.selectNodeContents(textNode);
        lastWordRight = range.getBoundingClientRect().right;
      }
    }
    return {
      lineCount: distinctLineTops.length,
      linkRight: linkRect.right,
      lastLineRect,
      svgRect: svgRect ? {
        top: svgRect.top,
        left: svgRect.left,
        right: svgRect.right,
        bottom: svgRect.bottom,
      } : null,
      lastWordRight,
    };
  });
  expect(linkGeometry.lineCount).toBeGreaterThanOrEqual(2);
  expect(linkGeometry.svgRect).not.toBeNull();
  expect(Math.abs(linkGeometry.svgRect.top - linkGeometry.lastLineRect.top)).toBeLessThan(10);
  expect(linkGeometry.lastWordRight).not.toBeNull();
  expect(linkGeometry.svgRect.left).toBeGreaterThanOrEqual(linkGeometry.lastWordRight - 1);
  expect(linkGeometry.svgRect.left - linkGeometry.lastWordRight).toBeLessThanOrEqual(12);
  if (linkGeometry.lastLineRect.right < linkGeometry.linkRight - 20) {
    expect(linkGeometry.svgRect.right).toBeLessThan(linkGeometry.linkRight - 10);
  }

  for (const colorScheme of ["light", "dark"]) {
    const noJsContext = await browser.newContext({
      baseURL,
      colorScheme,
      javaScriptEnabled: false,
      viewport: { width: 390, height: 844 },
    });
    try {
      const noJsPage = await noJsContext.newPage();
      const response = await noJsPage.goto(route);
      expect(response?.status()).toBe(200);
      const noJsFigures = noJsPage.locator("figure.project-evaluation-diagram[data-eval-figure]");
      await expect(noJsFigures).toHaveCount(2);
      for (const [idx, spec] of figureSpecs.entries()) {
        const figure = noJsFigures.nth(idx);
        await expect(figure).toHaveAttribute("data-eval-figure", spec.id);
        expect(await figure.getAttribute("data-js-ready")).toBeNull();
        await expect(figure.locator(".eval-figure-controls")).toBeHidden();
        await expect(figure.locator(".eval-figure-readout")).toBeHidden();
        await expect(figure.locator(".eval-fig-svg-desktop")).toBeHidden();
        const mobileSvg = figure.locator(".eval-fig-svg-mobile");
        await expect(mobileSvg).toBeVisible();
        const svgBox = await mobileSvg.boundingBox();
        expect(svgBox).not.toBeNull();
        expect(svgBox.width).toBeGreaterThan(0);
        expect(svgBox.height).toBeGreaterThan(0);
      }
      const noJsOverflow = await noJsPage.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(noJsOverflow).toBe(0);
    } finally {
      await noJsContext.close();
    }
  }
});

test("supports system theme, explicit toggle persistence, contrast, and 320px layout across pages", async ({ page }) => {
  const measureElementContrast = async (locator) => locator.evaluate((element) => {
    const parseRgb = (color) => {
      const match = color.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([0-9.]+))?\)/);
      if (!match) return null;
      return {
        r: Number(match[1]),
        g: Number(match[2]),
        b: Number(match[3]),
        a: match[4] === undefined ? 1 : Number(match[4]),
      };
    };
    const channel = (v) => {
      const s = v / 255;
      return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    };
    const lum = ({ r, g, b }) => 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
    const fg = parseRgb(getComputedStyle(element).color);
    let bg = null;
    let cur = element;
    while (cur) {
      const c = parseRgb(getComputedStyle(cur).backgroundColor);
      if (c && c.a > 0) {
        bg = c;
        break;
      }
      cur = cur.parentElement;
    }
    const l1 = lum(fg);
    const l2 = lum(bg);
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  });

  await page.setViewportSize({ width: 320, height: 740 });
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");
  await expect(page.locator("body")).toHaveCSS("background-color", "rgb(17, 21, 27)");

  const toggle = page.getByRole("button", { name: "Toggle color theme" });
  await expect(toggle).toBeVisible();
  const box = await toggle.boundingBox();
  expect(box).not.toBeNull();
  expect(box.width).toBeGreaterThanOrEqual(44);
  expect(box.height).toBeGreaterThanOrEqual(44);
  expect(box.x + box.width).toBeLessThanOrEqual(320.5);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);

  for (const target of [
    { locator: page.locator(".hero-headline"), min: 4.5 },
    { locator: page.locator(".hero-body").first(), min: 4.5 },
    { locator: page.locator(".hero-inline-link"), min: 4.5 },
    { locator: page.locator(".hero-links a").first(), min: 4.5 },
    { locator: page.locator("#about .about-body-copy").first(), min: 4.5 },
    { locator: page.locator("#about .about-profile-link"), min: 4.5 },
    { locator: page.locator(".footer-copy"), min: 4.5 },
    { locator: toggle, min: 3.0 },
  ]) {
    expect(await measureElementContrast(target.locator)).toBeGreaterThanOrEqual(target.min);
  }

  await toggle.click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await expect(page.locator("body")).toHaveCSS("background-color", "rgb(243, 239, 229)");
  // Let the links' short colour transition settle before measuring contrast.
  await expect(page.locator(".hero-links a").first()).toHaveCSS("color", "rgb(7, 92, 170)");
  expect(await page.evaluate(() => localStorage.getItem("theme"))).toBe("light");

  for (const target of [
    { locator: page.locator(".hero-headline"), min: 4.5 },
    { locator: page.locator(".hero-body").first(), min: 4.5 },
    { locator: page.locator(".hero-inline-link"), min: 4.5 },
    { locator: page.locator(".hero-links a").first(), min: 4.5 },
    { locator: page.locator("#about .about-body-copy").first(), min: 4.5 },
    { locator: page.locator("#about .about-profile-link"), min: 4.5 },
    { locator: page.locator(".footer-copy"), min: 4.5 },
    { locator: toggle, min: 3.0 },
  ]) {
    expect(await measureElementContrast(target.locator)).toBeGreaterThanOrEqual(target.min);
  }

  for (const route of [
    "/writing/",
    "/writing/what-overwriting-state-hid-in-my-security-tools/",
    "/writing/how-one-security-report-can-look-like-five/",
    "/projects/sentrysearch/",
    "/projects/sentrysearch/llm-evaluation/",
    "/privacy/",
  ]) {
    await page.goto(route);
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    await expect(page.locator("body")).toHaveCSS("background-color", "rgb(243, 239, 229)");
    await expect(page.getByRole("button", { name: "Toggle color theme" })).toBeVisible();
    await expect(page.locator("astro-island")).toHaveCount(0);
  }

  await page.getByRole("button", { name: "Toggle color theme" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  expect(await page.evaluate(() => localStorage.getItem("theme"))).toBe("dark");
});

test("switches project illustration <picture> WebP sources across dark system preference and live #theme-toggle", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.emulateMedia({ colorScheme: "dark" });

  await page.goto("/");
  const homeImg = page.locator("#projects .project-card-media picture img").first();
  await homeImg.scrollIntoViewIfNeeded();
  await expect.poll(() => homeImg.evaluate((el) => ({
    complete: el.complete,
    naturalWidth: el.naturalWidth,
    currentSrc: el.currentSrc,
  }))).toMatchObject({
    complete: true,
    currentSrc: expect.stringMatching(/\/images\/SentrySearch-dark-(?:640|1280)\.webp$/),
  });
  expect(await homeImg.evaluate((el) => el.naturalWidth)).toBeGreaterThan(0);

  const toggle = page.getByRole("button", { name: "Toggle color theme" });
  await toggle.click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await expect.poll(() => homeImg.evaluate((el) => ({
    complete: el.complete,
    naturalWidth: el.naturalWidth,
    currentSrc: el.currentSrc,
  }))).toMatchObject({
    complete: true,
    currentSrc: expect.stringMatching(/\/images\/SentrySearch-(?:640|1280)\.webp$/),
  });
  expect(await homeImg.evaluate((el) => el.naturalWidth)).toBeGreaterThan(0);

  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await expect(page.locator("astro-island:not([ssr])")).toHaveCount(1);
  await homeImg.scrollIntoViewIfNeeded();
  await expect.poll(() => homeImg.evaluate((el) => ({
    complete: el.complete,
    naturalWidth: el.naturalWidth,
    currentSrc: el.currentSrc,
  }))).toMatchObject({
    complete: true,
    currentSrc: expect.stringMatching(/\/images\/SentrySearch-(?:640|1280)\.webp$/),
  });
  expect(await homeImg.evaluate((el) => el.naturalWidth)).toBeGreaterThan(0);

  await toggle.click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect.poll(() => homeImg.evaluate((el) => ({
    complete: el.complete,
    naturalWidth: el.naturalWidth,
    currentSrc: el.currentSrc,
  }))).toMatchObject({
    complete: true,
    currentSrc: expect.stringMatching(/\/images\/SentrySearch-dark-(?:640|1280)\.webp$/),
  });
  expect(await homeImg.evaluate((el) => el.naturalWidth)).toBeGreaterThan(0);

  await page.evaluate(() => localStorage.removeItem("theme"));
  await page.goto("/projects/sentrysearch/");
  await expect(page.locator("astro-island")).toHaveCount(0);

  const detailImg = page.locator(".project-detail-media picture img");
  await expect.poll(() => detailImg.evaluate((el) => ({
    complete: el.complete,
    naturalWidth: el.naturalWidth,
    currentSrc: el.currentSrc,
  }))).toMatchObject({
    complete: true,
    currentSrc: expect.stringMatching(/\/images\/SentrySearch-dark-(?:640|1280)\.webp$/),
  });
  expect(await detailImg.evaluate((el) => el.naturalWidth)).toBeGreaterThan(0);

  const detailToggle = page.getByRole("button", { name: "Toggle color theme" });
  await detailToggle.click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await expect.poll(() => detailImg.evaluate((el) => ({
    complete: el.complete,
    naturalWidth: el.naturalWidth,
    currentSrc: el.currentSrc,
  }))).toMatchObject({
    complete: true,
    currentSrc: expect.stringMatching(/\/images\/SentrySearch-(?:640|1280)\.webp$/),
  });
  expect(await detailImg.evaluate((el) => el.naturalWidth)).toBeGreaterThan(0);

  await detailToggle.click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect.poll(() => detailImg.evaluate((el) => ({
    complete: el.complete,
    naturalWidth: el.naturalWidth,
    currentSrc: el.currentSrc,
  }))).toMatchObject({
    complete: true,
    currentSrc: expect.stringMatching(/\/images\/SentrySearch-dark-(?:640|1280)\.webp$/),
  });
  expect(await detailImg.evaluate((el) => el.naturalWidth)).toBeGreaterThan(0);
});

test("serves project OG cards and an image-free evidence section across viewports and zero-JS mobile", async ({ page, request, browser, baseURL }) => {
  const projectSlugs = ["sentrysearch", "sentrydigest", "sentryinsight", "grcinsight"];

  for (const slug of projectSlugs) {
    const ogResponse = await request.get(`/images/projects/${slug}-og.png`);
    expect(ogResponse.status()).toBe(200);

    for (const viewport of [
      { width: 1280, height: 900 },
      { width: 390, height: 844 },
      { width: 320, height: 740 },
    ]) {
      await page.setViewportSize(viewport);
      const response = await page.goto(`/projects/${slug}/`);
      expect(response?.status()).toBe(200);
      await expect(page.locator("astro-island")).toHaveCount(0);
      await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
        "content",
        `https://ricomanifesto.com/images/projects/${slug}-og.png`,
      );
      await expect(page.locator('meta[property="og:image:type"]')).toHaveAttribute("content", "image/png");
      await expect(page.locator('meta[property="og:image:width"]')).toHaveAttribute("content", "1200");
      await expect(page.locator('meta[property="og:image:height"]')).toHaveAttribute("content", "630");
      await expect(page.locator(".project-detail-evidence img")).toHaveCount(0);

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBe(0);
    }
  }

  const noJsContext = await browser.newContext({
    baseURL,
    javaScriptEnabled: false,
    viewport: { width: 390, height: 844 },
  });
  try {
    const noJsPage = await noJsContext.newPage();
    for (const slug of projectSlugs) {
      const response = await noJsPage.goto(`/projects/${slug}/`);
      expect(response?.status()).toBe(200);

      const noJsOverflow = await noJsPage.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(noJsOverflow).toBe(0);
    }
  } finally {
    await noJsContext.close();
  }
});

test("exposes X profile in footer, Person.sameAs, and Twitter card metadata across routes and viewports", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");

  const headMeta = await page.evaluate(() => {
    const metas = Array.from(document.head.querySelectorAll('meta[name^="twitter:"]')).map((el) => ({
      name: el.getAttribute("name"),
      content: el.getAttribute("content"),
    }));
    const ldJson = document.querySelector('script[type="application/ld+json"]')?.textContent ?? "{}";
    const person = JSON.parse(ldJson)["@graph"]?.find((entry) => entry["@type"] === "Person");
    return { metas, sameAs: person?.sameAs ?? [] };
  });

  expect(headMeta.metas.slice(0, 3)).toEqual([
    { name: "twitter:card", content: "summary_large_image" },
    { name: "twitter:site", content: "@ricomanifesto" },
    { name: "twitter:creator", content: "@ricomanifesto" },
  ]);
  expect(headMeta.sameAs).toEqual([
    "https://github.com/ricomanifesto",
    "https://www.linkedin.com/in/ricomanifesto",
    "https://x.com/ricomanifesto",
  ]);

  const footerRoutes = ["/", "/writing/", "/privacy/", "/projects/sentrysearch/"];
  const viewports = [
    { width: 1280, height: 800 },
    { width: 390, height: 844 },
    { width: 360, height: 740 },
    { width: 320, height: 740 },
  ];

  for (const route of footerRoutes) {
    for (const viewport of viewports) {
      await page.setViewportSize(viewport);
      await page.goto(route);

      const footer = page.getByRole("contentinfo");
      const xLink = footer.getByRole("link", { name: "X", exact: true });
      await expect(xLink).toBeVisible();
      await expect(xLink).toHaveAttribute("href", "https://x.com/ricomanifesto");
      await expect(xLink).toHaveAttribute("target", "_blank");
      await expect(xLink).toHaveAttribute("rel", "noopener noreferrer");

      const xBox = await xLink.boundingBox();
      expect(xBox).not.toBeNull();
      expect(xBox.width).toBeGreaterThanOrEqual(44);
      expect(xBox.height).toBeGreaterThanOrEqual(44);

      const layout = await page.evaluate(() => {
        const links = Array.from(document.querySelectorAll(".footer-links a"));
        const rects = links.map((link) => {
          const box = link.getBoundingClientRect();
          const range = document.createRange();
          range.selectNodeContents(link);
          const textBox = range.getBoundingClientRect();
          return {
            label: link.textContent?.trim() ?? "",
            boxLeft: box.left,
            boxRight: box.right,
            textLeft: textBox.left,
            textRight: textBox.right,
          };
        });
        return {
          overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          rects,
        };
      });

      expect(layout.overflow).toBe(0);
      expect(layout.rects.map(({ label }) => label)).toEqual(["Newsletter", "X", "Privacy"]);
      const [newsletterRect, xRect, privacyRect] = layout.rects;
      // Adjacent tap targets do not overlap horizontally.
      expect(xRect.boxLeft).toBeGreaterThanOrEqual(newsletterRect.boxRight);
      expect(privacyRect.boxLeft).toBeGreaterThanOrEqual(xRect.boxRight);
      // Visual text spacing around X is balanced (not lopsided with trailing dead space).
      const gapBeforeX = xRect.textLeft - newsletterRect.textRight;
      const gapAfterX = privacyRect.textLeft - xRect.textRight;
      expect(Math.abs(gapBeforeX - gapAfterX)).toBeLessThanOrEqual(4);
      expect(gapBeforeX).toBeGreaterThanOrEqual(14);
      expect(gapBeforeX).toBeLessThanOrEqual(32);
    }
  }
});
