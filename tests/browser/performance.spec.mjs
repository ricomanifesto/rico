import { expect, test } from "@playwright/test";

const performanceRoutes = ["/", "/writing/", "/privacy/"];
const viewports = [
  { label: "desktop", width: 1280, height: 800 },
  { label: "mobile", width: 390, height: 844 },
];
const navLinkLabels = ["Home", "About", "Projects", "Writing", "Newsletter"];

async function installClsObserver(page) {
  await page.addInitScript(() => {
    window.__clsScore = 0;
    window.__clsEntries = [];

    const observer = new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        if (!entry.hadRecentInput) {
          window.__clsScore += entry.value;
          window.__clsEntries.push({
            value: entry.value,
            startTime: entry.startTime,
            sources: (entry.sources ?? []).map((source) => {
              const node = source.node;
              if (!node) {
                return null;
              }
              return node.nodeName + (node.className ? `.${String(node.className).trim().replace(/\s+/g, ".")}` : "");
            }),
          });
        }
      }
    });

    observer.observe({ type: "layout-shift", buffered: true });
  });
}

async function waitForFontsAndPaint(page) {
  await page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  });
  await page.waitForTimeout(100);
}

async function measureRouteCls(browser, { route, viewport, delayFontsMs = 0 }) {
  const context = await browser.newContext({ viewport });
  const page = await context.newPage();
  let delayedFontRequests = 0;
  const thirdPartyFontRequests = [];

  try {
    page.on("request", (request) => {
      const url = request.url();
      if (/fonts\.googleapis\.com|fonts\.gstatic\.com/i.test(url)) {
        thirdPartyFontRequests.push(url);
      }
    });

    if (delayFontsMs > 0) {
      await page.route(/\/_astro\/.*\.woff2$/, async (routeHandler) => {
        delayedFontRequests += 1;
        await new Promise((resolve) => setTimeout(resolve, delayFontsMs));
        await routeHandler.continue();
      });
    }

    await installClsObserver(page);
    const response = await page.goto(route, { waitUntil: "load" });
    expect(response?.status()).toBe(200);
    await waitForFontsAndPaint(page);

    const metrics = await page.evaluate(() => ({
      cls: window.__clsScore ?? 0,
      entries: window.__clsEntries ?? [],
      loadedFamilies: Array.from(document.fonts)
        .filter((font) => font.status === "loaded")
        .map((font) => font.family.replace(/^["']|["']$/g, "")),
    }));

    return {
      ...metrics,
      delayedFontRequests,
      thirdPartyFontRequests,
    };
  } finally {
    await context.close();
  }
}

test("serves self-hosted Latin WOFF2 font preloads without third-party font requests", async ({ browser, request }) => {
  for (const route of performanceRoutes) {
    const htmlResponse = await request.get(route);
    expect(htmlResponse.ok()).toBe(true);
    const html = await htmlResponse.text();
    const head = html.match(/<head\b[^>]*>([\s\S]*?)<\/head>/i)?.[1] ?? "";

    expect(html).not.toContain("fonts.googleapis.com");
    expect(html).not.toContain("fonts.gstatic.com");

    const preloadMatches = Array.from(head.matchAll(/<link\b[^>]*>/gi))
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

    const robotoPreload = preloadMatches.find(({ href }) => /roboto-slab.*latin.*\.woff2$/i.test(href));
    const openSansPreload = preloadMatches.find(({ href }) => /open-sans.*latin.*\.woff2$/i.test(href));

    expect(robotoPreload, `${route} should preload self-hosted Roboto Slab Latin WOFF2`).toBeDefined();
    expect(openSansPreload, `${route} should preload self-hosted Open Sans Latin WOFF2`).toBeDefined();

    const metadataIndexes = [
      head.search(/<meta\b[^>]*\bproperty=["']og:/i),
      head.search(/<meta\b[^>]*\bname=["']twitter:/i),
      head.search(/<script\b[^>]*\btype=["']application\/ld\+json["']/i),
    ].filter((index) => index >= 0);
    const firstMetadataIndex = Math.min(...metadataIndexes);

    for (const preload of [robotoPreload, openSansPreload]) {
      expect(preload.index).toBeLessThan(firstMetadataIndex);
      const fontResponse = await request.get(preload.href);
      expect(fontResponse.status(), `${preload.href} should exist`).toBe(200);
    }

    const result = await measureRouteCls(browser, {
      route,
      viewport: { width: 1280, height: 800 },
    });
    expect(result.thirdPartyFontRequests).toEqual([]);
    expect(result.loadedFamilies).toEqual(expect.arrayContaining(["Roboto Slab", "Open Sans"]));
  }
});

test("keeps CLS below 0.002 on normal load across desktop and mobile routes", async ({ browser }) => {
  for (const viewport of viewports) {
    for (const route of performanceRoutes) {
      const result = await measureRouteCls(browser, {
        route,
        viewport: { width: viewport.width, height: viewport.height },
      });

      expect(result.thirdPartyFontRequests).toEqual([]);
      expect(
        result.cls,
        `Normal load CLS on ${route} (${viewport.label}) was ${result.cls}: ${JSON.stringify(result.entries)}`,
      ).toBeLessThan(0.002);
    }
  }
});

test("keeps CLS below 0.005 when self-hosted fonts are delayed by 200ms", async ({ browser }) => {
  for (const viewport of viewports) {
    for (const route of performanceRoutes) {
      const result = await measureRouteCls(browser, {
        route,
        viewport: { width: viewport.width, height: viewport.height },
        delayFontsMs: 200,
      });

      expect(result.thirdPartyFontRequests).toEqual([]);
      expect(
        result.delayedFontRequests,
        `Expected at least 2 self-hosted /_astro/*.woff2 requests on ${route} (${viewport.label})`,
      ).toBeGreaterThanOrEqual(2);
      expect(
        result.cls,
        `Delayed font CLS on ${route} (${viewport.label}) was ${result.cls}: ${JSON.stringify(result.entries)}`,
      ).toBeLessThan(0.005);
    }
  }
});

test("keeps desktop header navigation link widths and positions stable across active sections", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  await waitForFontsAndPaint(page);

  const desktopNav = page.getByRole("navigation", { name: "Primary" });

  const readNavGeometry = async () => desktopNav.evaluate((nav, labels) => {
    const links = Array.from(nav.querySelectorAll("a"));
    return labels.map((label) => {
      const link = links.find((element) => element.textContent?.trim() === label);
      const rect = link?.getBoundingClientRect();
      return {
        label,
        x: rect?.x ?? 0,
        width: rect?.width ?? 0,
        fontWeight: link ? getComputedStyle(link).fontWeight : "",
        ariaCurrent: link?.getAttribute("aria-current") ?? null,
      };
    });
  }, navLinkLabels);

  const baseline = await readNavGeometry();
  expect(baseline.find((item) => item.label === "Home")?.ariaCurrent).toBe("location");
  expect(baseline.find((item) => item.label === "Home")?.fontWeight).toBe("700");

  for (const targetLabel of ["About", "Projects"]) {
    const link = desktopNav.getByRole("link", { name: targetLabel });
    await link.click();
    await expect(link).toHaveAttribute("aria-current", "location");
    await expect(link).toHaveCSS("font-weight", "700");

    const current = await readNavGeometry();
    for (let index = 0; index < navLinkLabels.length; index += 1) {
      const baseItem = baseline[index];
      const currItem = current[index];
      expect(
        Math.abs(currItem.width - baseItem.width),
        `Desktop nav "${currItem.label}" width shifted when "${targetLabel}" became active (${baseItem.width} -> ${currItem.width})`,
      ).toBeLessThanOrEqual(0.5);
      expect(
        Math.abs(currItem.x - baseItem.x),
        `Desktop nav "${currItem.label}" x-position shifted when "${targetLabel}" became active (${baseItem.x} -> ${currItem.x})`,
      ).toBeLessThanOrEqual(0.5);
    }
  }
});

test("keeps mobile header navigation link widths and positions stable across active sections", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await waitForFontsAndPaint(page);

  const mobileNav = page.getByRole("navigation", { name: "Mobile primary" });

  const readMobileNavGeometry = async () => mobileNav.evaluate((nav, labels) => {
    const list = nav.querySelector(".header-mobile-list");
    const listRect = list?.getBoundingClientRect();
    const scrollLeft = list?.scrollLeft ?? 0;
    const links = Array.from(nav.querySelectorAll("a"));

    return labels.map((label) => {
      const link = links.find((element) => element.textContent?.trim() === label);
      const rect = link?.getBoundingClientRect();
      return {
        label,
        x: rect && listRect ? rect.left - listRect.left + scrollLeft : 0,
        width: rect?.width ?? 0,
        height: rect?.height ?? 0,
        fontWeight: link ? getComputedStyle(link).fontWeight : "",
        ariaCurrent: link?.getAttribute("aria-current") ?? null,
      };
    });
  }, navLinkLabels);

  const baseline = await readMobileNavGeometry();
  expect(baseline.find((item) => item.label === "Home")?.ariaCurrent).toBe("location");
  expect(baseline.find((item) => item.label === "Home")?.fontWeight).toBe("700");
  for (const item of baseline) {
    expect(item.width).toBeGreaterThanOrEqual(44);
    expect(item.height).toBeGreaterThanOrEqual(44);
  }

  for (const targetLabel of ["About", "Projects"]) {
    const link = mobileNav.getByRole("link", { name: targetLabel });
    await link.click();
    await expect(link).toHaveAttribute("aria-current", "location");
    await expect(link).toHaveCSS("font-weight", "700");

    const current = await readMobileNavGeometry();
    for (let index = 0; index < navLinkLabels.length; index += 1) {
      const baseItem = baseline[index];
      const currItem = current[index];
      expect(
        Math.abs(currItem.width - baseItem.width),
        `Mobile nav "${currItem.label}" width shifted when "${targetLabel}" became active (${baseItem.width} -> ${currItem.width})`,
      ).toBeLessThanOrEqual(0.5);
      expect(
        Math.abs(currItem.x - baseItem.x),
        `Mobile nav "${currItem.label}" x-position shifted when "${targetLabel}" became active (${baseItem.x} -> ${currItem.x})`,
      ).toBeLessThanOrEqual(0.5);
    }
  }
});

test("toggles header scrolled state on static non-hydrated routes", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 640 });

  for (const route of ["/writing/", "/privacy/"]) {
    await page.goto(route);
    await expect(page.locator("astro-island")).toHaveCount(0);

    const header = page.locator("header.header-shell");
    await expect(header).not.toHaveClass(/\bheader-shell-scrolled\b/);

    await page.evaluate(() => window.scrollTo(0, 60));
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(20);
    await expect(header).toHaveClass(/\bheader-shell-scrolled\b/);

    await page.evaluate(() => window.scrollTo(0, 0));
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
    await expect(header).not.toHaveClass(/\bheader-shell-scrolled\b/);
  }
});

test("defers homepage island hydration to client:idle while keeping static routes island-free", async ({ request }) => {
  const indexResponse = await request.get("/");
  expect(indexResponse.ok()).toBe(true);
  const indexHtml = await indexResponse.text();

  expect(indexHtml).toMatch(/<astro-island\b[^>]*\bcomponent-url="\/_astro\/App\.[^"]+\.js"/);
  expect(indexHtml).toMatch(/<astro-island\b[^>]*\bclient="idle"/);
  expect(indexHtml).not.toMatch(/<astro-island\b[^>]*\bclient="load"/);

  for (const staticRoute of [
    "/writing/",
    "/writing/what-overwriting-state-hid-in-my-security-tools/",
    "/writing/how-one-security-report-can-look-like-five/",
    "/projects/sentrysearch/",
    "/privacy/",
  ]) {
    const response = await request.get(staticRoute);
    expect(response.ok(), `${staticRoute} should return 200`).toBe(true);
    const html = await response.text();
    expect(html, `${staticRoute} should render zero astro-island elements`).not.toContain("<astro-island");
  }
});

test("prefetches internal navigation routes on hover and focus without hydrating static destinations", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  const prefetchedWritingRequests = [];
  page.on("request", (request) => {
    if (new URL(request.url()).pathname === "/writing/") {
      prefetchedWritingRequests.push(request.url());
    }
  });

  await page.goto("/");
  const writingLink = page.getByRole("navigation", { name: "Primary" }).getByRole("link", { name: "Writing" });
  await writingLink.hover();

  await expect.poll(async () => {
    const hasPrefetchLink = await page.evaluate(() => (
      Array.from(document.querySelectorAll('link[rel="prefetch"]')).some((link) => {
        const href = link.getAttribute("href") ?? "";
        return href.endsWith("/writing/");
      })
    ));
    return hasPrefetchLink || prefetchedWritingRequests.length > 0;
  }, {
    message: "Hovering the /writing/ link should dispatch a prefetch link or request",
  }).toBe(true);

  await writingLink.click();
  await expect(page).toHaveURL(/\/writing\/$/);
  await expect(page.locator("astro-island")).toHaveCount(0);
});

test("serves responsive WebP project illustrations with expected priority hints", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");

  const profileImage = page.locator("#about img.about-profile-surface");
  await expect(profileImage).toHaveAttribute("loading", "lazy");
  await expect(profileImage).toHaveAttribute("decoding", "async");
  await expect(profileImage).toHaveAttribute("fetchpriority", "low");

  const projectMedia = page.locator(".project-card-media");
  await expect(projectMedia).toHaveCount(4);

  for (const frame of await projectMedia.all()) {
    const sources = frame.locator('picture > source[type="image/webp"]');
    await expect(sources).toHaveCount(2);

    const darkSource = frame.locator('picture > source[type="image/webp"][data-theme-media="dark"]');
    await expect(darkSource).toHaveCount(1);
    await expect(darkSource).toHaveAttribute("srcset", /-dark-640\.webp 640w, .*-dark-1280\.webp 1280w/);
    await expect(darkSource).toHaveAttribute("sizes", /.+/);

    const lightSource = frame.locator('picture > source[type="image/webp"]:not([data-theme-media])');
    await expect(lightSource).toHaveCount(1);
    await expect(lightSource).toHaveAttribute(
      "srcset",
      /^\/images\/[A-Za-z]+-640\.webp 640w, \/images\/[A-Za-z]+-1280\.webp 1280w$/,
    );
    await expect(lightSource).toHaveAttribute("sizes", /.+/);

    const img = frame.locator("picture > img.project-card-image");
    await expect(img).toHaveAttribute("src", /^\/images\/[A-Za-z]+\.jpg$/);
    await expect(img).toHaveAttribute("loading", "lazy");
    await expect(img).toHaveAttribute("decoding", "async");
    await expect(img).toHaveAttribute("fetchpriority", "low");
    await expect(img).toHaveAttribute("alt", "");
    await expect(img).toHaveAttribute("aria-hidden", "true");

    await img.scrollIntoViewIfNeeded();
    await expect.poll(() => img.evaluate((el) => ({
      complete: el.complete,
      naturalWidth: el.naturalWidth,
      currentSrc: el.currentSrc,
    }))).toMatchObject({
      complete: true,
      currentSrc: expect.stringMatching(/\.webp$/),
    });
    const naturalWidth = await img.evaluate((el) => el.naturalWidth);
    expect(naturalWidth).toBeGreaterThan(0);
  }

  await page.goto("/projects/sentrysearch/");
  const detailSources = page.locator('.project-detail-media picture > source[type="image/webp"]');
  await expect(detailSources).toHaveCount(2);

  const detailDarkSource = page.locator(
    '.project-detail-media picture > source[type="image/webp"][data-theme-media="dark"]',
  );
  await expect(detailDarkSource).toHaveCount(1);
  await expect(detailDarkSource).toHaveAttribute(
    "srcset",
    "/images/SentrySearch-dark-640.webp 640w, /images/SentrySearch-dark-1280.webp 1280w",
  );
  await expect(detailDarkSource).toHaveAttribute("sizes", /.+/);

  const detailLightSource = page.locator(
    '.project-detail-media picture > source[type="image/webp"]:not([data-theme-media])',
  );
  await expect(detailLightSource).toHaveCount(1);
  await expect(detailLightSource).toHaveAttribute(
    "srcset",
    "/images/SentrySearch-640.webp 640w, /images/SentrySearch-1280.webp 1280w",
  );
  await expect(detailLightSource).toHaveAttribute("sizes", /.+/);

  const detailImg = page.locator(".project-detail-media picture > img");
  await expect(detailImg).toHaveAttribute("src", "/images/SentrySearch.jpg");
  await expect(detailImg).toHaveAttribute("loading", "eager");
  await expect(detailImg).toHaveAttribute("decoding", "async");
  await expect(detailImg).toHaveAttribute("fetchpriority", "high");
  await expect.poll(() => detailImg.evaluate((el) => ({
    complete: el.complete,
    naturalWidth: el.naturalWidth,
    currentSrc: el.currentSrc,
  }))).toMatchObject({
    complete: true,
    currentSrc: expect.stringMatching(/\.webp$/),
  });
});
