import { expect, test } from "@playwright/test";

const performanceRoutes = ["/", "/writing/", "/privacy/"];
const interactiveFigureRoutes = [
  "/writing/what-overwriting-state-hid-in-my-security-tools/",
  "/projects/sentrysearch/llm-evaluation/",
];
const viewports = [
  { label: "desktop", width: 1280, height: 800 },
  { label: "mobile", width: 390, height: 844 },
];
const headingFontWeights = ["400", "500", "700"];
const smallHeadingFontWeights = ["400", "500"];
const openSansWeightRange = { min: 400, max: 700 };
const openSansMaxBytes = 19_500;
const headingFontMaxBytesPerWeight = 9_500;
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

async function publishedRoutes(request) {
  const response = await request.get("/sitemap.xml");
  expect(response.ok()).toBe(true);
  const routes = Array.from((await response.text()).matchAll(/<loc>([^<]+)<\/loc>/g), (match) => new URL(match[1]).pathname);
  expect(routes).toEqual(expect.arrayContaining(performanceRoutes));
  return routes;
}

async function measureRouteCls(browser, { route, viewport, delayFontsMs = 0, fallbackCss = "" }) {
  const context = await browser.newContext({ viewport });
  const page = await context.newPage();
  let delayedFontRequests = 0;
  let patchedStylesheets = 0;
  const thirdPartyFontRequests = [];

  try {
    page.on("request", (request) => {
      const url = request.url();
      if (/fonts\.googleapis\.com|fonts\.gstatic\.com/i.test(url)) {
        thirdPartyFontRequests.push(url);
      }
    });

    if (fallbackCss) {
      await page.route(/\/_astro\/.*\.css$/, async (routeHandler) => {
        const response = await routeHandler.fetch();
        const body = await response.text();
        patchedStylesheets += 1;
        await routeHandler.fulfill({
          response,
          body: `${body}\n${fallbackCss}`,
        });
      });
    }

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
      patchedStylesheets,
      thirdPartyFontRequests,
    };
  } finally {
    await context.close();
  }
}

test("loads self-hosted fonts without third-party font requests", async ({ browser }) => {
  for (const route of performanceRoutes) {
    const result = await measureRouteCls(browser, {
      route,
      viewport: { width: 1280, height: 800 },
    });
    expect(result.thirdPartyFontRequests).toEqual([]);
    expect(result.loadedFamilies).toEqual(expect.arrayContaining(["Roboto Slab", "Open Sans"]));
  }
});

test("declares every heading font file the site ships", async ({ page, request }) => {
  await page.goto("/");
  const faces = await page.evaluate(() => Array.from(document.styleSheets)
    .flatMap((sheet) => Array.from(sheet.cssRules))
    .filter((rule) => rule instanceof CSSFontFaceRule)
    .map(({ style }) => ({
      family: style.getPropertyValue("font-family").replace(/["']/g, ""),
      weight: style.getPropertyValue("font-weight"),
      src: style.getPropertyValue("src").match(/url\(["']?([^"')]+)/)?.[1] ?? "",
      unicodeRange: style.getPropertyValue("unicode-range"),
    }))
    .filter(({ family }) => family === "Roboto Slab"));

  const subsets = {
    latin: headingFontWeights,
    "latin-ext": headingFontWeights,
    "latin-site": smallHeadingFontWeights,
  };
  for (const [subset, weights] of Object.entries(subsets)) {
    const subsetFaces = faces.filter(({ src }) => src.match(/-(latin(?:-ext|-site)?)-\d/)?.[1] === subset);
    expect(subsetFaces.map(({ weight }) => weight).sort(), `${subset} weights`).toEqual(weights);
    expect(new Set(subsetFaces.map(({ unicodeRange }) => unicodeRange)).size, `${subset} unicode ranges`).toBe(1);
    for (const { weight, src } of subsetFaces) {
      expect(src).toMatch(new RegExp(`/roboto-slab-${subset}-${weight}-normal\\.[^/]+\\.woff2$`));
      expect((await request.get(src)).status(), `${src} should exist`).toBe(200);
    }
  }
});

test("preloads only the small weight 500 heading font on every published page", async ({ request }) => {
  for (const route of await publishedRoutes(request)) {
    const html = await (await request.get(route)).text();
    const headingPreloads = Array.from(html.matchAll(/<link\b[^>]*\brel="preload"[^>]*>/gi), ([tag]) => tag)
      .map((tag) => tag.match(/\bhref="([^"]+)"/i)?.[1] ?? "")
      .filter((href) => href.includes("roboto-slab"));

    expect(headingPreloads, route).toEqual([
      expect.stringMatching(/^\/_astro\/roboto-slab-latin-site-500-normal\.[^/]+\.woff2$/),
    ]);
  }
});

// Expectations come from the text on each page. A heading weight or character without a small file downloads a full Latin
// file and fails here; add it to scripts/generate-site-fonts.py.
for (const viewport of viewports) {
  test(`loads only the small font files each published page needs on ${viewport.label}`, async ({ browser, request }) => {
    // Visits every published page, so the run grows with each article.
    test.slow();
    for (const route of await publishedRoutes(request)) {
      const context = await browser.newContext({ viewport: { width: viewport.width, height: viewport.height } });
      try {
        const page = await context.newPage();
        const fontResponses = [];
        page.on("response", (response) => {
          if (response.url().endsWith(".woff2")) {
            fontResponses.push(response);
          }
        });

        await page.goto(route, { waitUntil: "load" });
        await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
        await waitForFontsAndPaint(page);

        const text = await page.evaluate(() => {
          const found = [];
          const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
          while (walker.nextNode()) {
            const parent = walker.currentNode.parentElement;
            const { fontFamily, fontWeight } = getComputedStyle(parent);
            const family = fontFamily.match(/^["']?(Roboto Slab|Open Sans)\b/)?.[1];
            if (walker.currentNode.textContent.trim() && family) {
              found.push({
                family,
                value: walker.currentNode.textContent.trim(),
                weight: fontWeight,
                shown: parent.checkVisibility() && !parent.closest(".sr-only"),
              });
            }
          }
          return found;
        });
        const headingText = text.filter(({ family }) => family === "Roboto Slab");
        expect(headingText.filter(({ weight }) => !headingFontWeights.includes(weight)), `${route} unshipped weights`).toEqual([]);
        expect(text.filter(({ family, weight }) => (
          family === "Open Sans" && (weight < openSansWeightRange.min || weight > openSansWeightRange.max)
        )), `${route} Open Sans weights outside the declared range`).toEqual([]);

        const shownWeights = new Set(headingText.filter(({ shown }) => shown).map(({ weight }) => weight));
        const files = await Promise.all(fontResponses.map(async (response) => ({
          name: new URL(response.url()).pathname.split("/").pop().split(".")[0],
          bytes: (await response.body()).length,
        })));
        const loadedWeights = new Set(files
          .filter(({ name }) => name.startsWith("roboto-slab"))
          .map(({ name }) => name.match(/^roboto-slab-latin-(?:ext|site)-(\d+)-normal$/)?.[1] ?? name));
        expect(Array.from(loadedWeights).sort(), `${route} heading font files`).toEqual(Array.from(shownWeights).sort());

        // Latin-extended files load only for characters outside Latin, so they are not part of the usual cost.
        const latinBytes = files.filter(({ name }) => !name.includes("-latin-ext-")).reduce((total, { bytes }) => total + bytes, 0);
        expect(latinBytes, `${route} Latin font bytes`)
          .toBeLessThanOrEqual(openSansMaxBytes + shownWeights.size * headingFontMaxBytesPerWeight);
      } finally {
        await context.close();
      }
    }
  });
}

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

test("keeps delayed-font CLS below 0.005 across perturbed fallback font metrics", async ({ browser }) => {
  const fallbackProfiles = [
    {
      label: "wider fallback (+1.8% body, +2% heading)",
      osRegular: 107.0,
      osBold: 105.4,
      rsRegular: 121.9,
      rsBold: 117.3,
    },
    {
      label: "narrower fallback (-1.2% body, -1.5% heading)",
      osRegular: 103.8,
      osBold: 102.2,
      rsRegular: 117.7,
      rsBold: 113.3,
    },
  ];

  for (const profile of fallbackProfiles) {
    const fallbackCss = `
      @font-face {
        font-family: "Open Sans Fallback";
        font-style: normal;
        font-weight: 300 500;
        src: local("Arial"), local("Liberation Sans"), local("Helvetica Neue");
        size-adjust: ${profile.osRegular}%;
        ascent-override: 101.7%;
        descent-override: 27.9%;
        line-gap-override: 0%;
      }
      @font-face {
        font-family: "Open Sans Fallback";
        font-style: normal;
        font-weight: 600 800;
        src: local("Arial Bold"), local("Liberation Sans Bold"), local("Helvetica Neue Bold"), local("Arial"), local("Liberation Sans");
        size-adjust: ${profile.osBold}%;
        ascent-override: 103.3%;
        descent-override: 28.3%;
        line-gap-override: 0%;
      }
      @font-face {
        font-family: "Roboto Slab Fallback";
        font-style: normal;
        font-weight: 100 600;
        src: local("Times New Roman"), local("Liberation Serif");
        size-adjust: ${profile.rsRegular}%;
        ascent-override: 87.7%;
        descent-override: 22.7%;
        line-gap-override: 0%;
      }
      @font-face {
        font-family: "Roboto Slab Fallback";
        font-style: normal;
        font-weight: 700 900;
        src: local("Times New Roman Bold"), local("Liberation Serif Bold"), local("Times New Roman"), local("Liberation Serif");
        size-adjust: ${profile.rsBold}%;
        ascent-override: 91.1%;
        descent-override: 23.6%;
        line-gap-override: 0%;
      }
    `;

    for (const viewport of viewports) {
      for (const route of performanceRoutes) {
        const result = await measureRouteCls(browser, {
          route,
          viewport: { width: viewport.width, height: viewport.height },
          delayFontsMs: 200,
          fallbackCss,
        });

        expect(
          result.patchedStylesheets,
          `Expected to patch at least 1 stylesheet on ${route} (${viewport.label}, ${profile.label})`,
        ).toBeGreaterThanOrEqual(1);
        expect(
          result.cls,
          `Delayed font CLS on ${route} (${viewport.label}, ${profile.label}) was ${result.cls}: ${JSON.stringify(result.entries)}`,
        ).toBeLessThan(0.005);
      }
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

test("adds the homepage header shadow only past the 10 px scroll threshold", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 640 });
  await page.goto("/");
  const header = page.locator("header.header-shell");

  for (const [scrollTop, isScrolled] of [[10, false], [11, true], [10, false]]) {
    await page.evaluate((top) => window.scrollTo({ top, behavior: "instant" }), scrollTop);
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(scrollTop);
    await expect.poll(
      () => header.evaluate((element) => element.classList.contains("header-shell-scrolled")),
      { message: `at ${scrollTop} px` },
    ).toBe(isScrolled);
  }
});

test("tracks homepage sections in both navigations and writes only when the active section changes", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 640 });
  await page.goto("/", { waitUntil: "networkidle" });
  await waitForFontsAndPaint(page);

  const readNavigation = () => page.evaluate(() => (
    ["Primary", "Mobile primary"].map((label) => (
      Array.from(document.querySelectorAll(`nav[aria-label="${label}"] a`), (link) => ({
        label: link.textContent,
        current: link.getAttribute("aria-current"),
        active: link.classList.contains("header-nav-link-active"),
        idle: link.classList.contains("header-nav-link-idle"),
      }))
    ))
  ));
  const expectActive = async (activeLabel) => {
    const expected = navLinkLabels.map((label) => ({
      label,
      current: label === activeLabel ? "location" : null,
      active: label === activeLabel,
      idle: label !== activeLabel,
    }));
    await expect.poll(readNavigation, { message: `Active section should be ${activeLabel}` }).toEqual([expected, expected]);
  };
  // Leaves the top edge of the section the given distance below the top of the viewport.
  const placeSection = (id, top) => page.evaluate(({ id, top }) => {
    const sectionTop = document.getElementById(id).getBoundingClientRect().top;
    window.scrollBy({ top: Math.ceil(sectionTop - top), behavior: "instant" });
  }, { id, top });

  await expectActive("Home");
  await page.evaluate(() => {
    window.__navigationWrites = 0;
    new MutationObserver((records) => {
      window.__navigationWrites += records.length;
    }).observe(document.querySelector("header.header-shell"), {
      attributes: true,
      attributeFilter: ["aria-current"],
      childList: true,
      subtree: true,
    });
  });

  await placeSection("about", 162);
  await expectActive("Home");
  await placeSection("about", 160);
  await expectActive("About");
  for (const top of [120, 80, 40, 0]) {
    await placeSection("about", top);
    await waitForFontsAndPaint(page);
  }
  await expectActive("About");
  await placeSection("projects", 160);
  await expectActive("Projects");
  await page.evaluate(() => window.scrollTo({ top: document.body.scrollHeight, behavior: "instant" }));
  await waitForFontsAndPaint(page);
  await expectActive("Projects");
  await placeSection("projects", 162);
  await expectActive("About");
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  await expectActive("Home");

  // Four section changes, each moving aria-current off one link and onto another in both navigations.
  expect(await page.evaluate(() => window.__navigationWrites)).toBe(16);
});

test("aligns a direct section link once and then leaves scrolling to the reader", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 1280, height: 640 });
  await page.addInitScript(() => {
    window.__alignedTargets = [];
    const scrollIntoView = Element.prototype.scrollIntoView;
    Element.prototype.scrollIntoView = function (...options) {
      window.__alignedTargets.push(this.id);
      return scrollIntoView.apply(this, options);
    };
  });
  await page.goto("/#about");
  await expect.poll(() => page.evaluate(() => window.__alignedTargets)).toEqual(["about"]);
  const alignment = () => page.evaluate(() => {
    const about = document.getElementById("about");
    return Math.abs(about.getBoundingClientRect().top - Number.parseFloat(getComputedStyle(about).scrollMarginTop));
  });
  await expect.poll(alignment).toBeLessThanOrEqual(1);

  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  await waitForFontsAndPaint(page);
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  expect(await page.evaluate(() => window.__alignedTargets)).toEqual(["about"]);
  await expect(page.locator('nav[aria-label="Primary"] a[aria-current="location"]')).toHaveText("Home");
});

test("leaves a reader in place who scrolls a direct section link before the page finishes loading", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 1280, height: 640 });
  let releaseFonts = () => {};
  const fontsReleased = new Promise((resolve) => {
    releaseFonts = resolve;
  });
  await page.route("**/*.woff2", async (route) => {
    await fontsReleased;
    await route.continue();
  });

  await page.goto("/#about", { waitUntil: "domcontentloaded" });
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
  const startTop = await page.evaluate(() => window.scrollY);
  await page.mouse.move(640, 400);
  await page.mouse.wheel(0, 1200);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(startTop + 1000);
  expect(await page.evaluate(() => document.readyState)).not.toBe("complete");

  releaseFonts();
  await page.waitForLoadState("load");
  await waitForFontsAndPaint(page);
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(startTop + 1000);
});

// Records the scroll position and the distance to the linked section in every frame.
async function installScrollRecorder(page) {
  await page.addInitScript(() => {
    window.__scrollFrames = [];
    const record = () => {
      const section = location.hash && document.getElementById(location.hash.slice(1));
      if (section) window.__scrollFrames.push({ scrollY: window.scrollY, top: section.getBoundingClientRect().top });
      requestAnimationFrame(record);
    };
    requestAnimationFrame(record);
  });
}

// Late fonts and images may nudge the section, but the page must not travel to it from the top.
async function expectOpenedInPlace(page, label) {
  const frames = await page.evaluate(() => window.__scrollFrames);
  const final = frames.at(-1);
  expect(final.scrollY, `${label} is below the top of the page`).toBeGreaterThan(200);
  const travelling = frames.filter(({ scrollY, top }) => scrollY > 0 && Math.abs(top - final.top) > 40);
  expect(travelling, `${label} opens in place`).toEqual([]);
}

// An instant jump shows at most two positions, so more than two means the page scrolled there.
async function expectSmoothScrollTo(page, label, id) {
  await page.evaluate(() => { window.__scrollFrames = []; });
  await page.locator('nav[aria-label="Primary"]').getByRole("link", { name: label }).click();
  await expect.poll(() => page.evaluate((id) => {
    const section = document.getElementById(id);
    return Math.abs(section.getBoundingClientRect().top - Number.parseFloat(getComputedStyle(section).scrollMarginTop));
  }, id)).toBeLessThanOrEqual(1);
  const positions = await page.evaluate(() => new Set(window.__scrollFrames.map(({ scrollY }) => scrollY)).size);
  expect(positions, `scrolls smoothly to ${label}`).toBeGreaterThan(2);
}

test("opens a section link from another page in place and still scrolls smoothly within the page", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.setViewportSize({ width: 1280, height: 640 });
  await installScrollRecorder(page);
  const followNavLink = (label) => page.locator('nav[aria-label="Primary"]').getByRole("link", { name: label }).click();

  for (const [label, url, open] of [
    ["Article heading", "/writing/how-one-security-report-can-look-like-five/#writing-newsletter-heading", (url) => page.goto(url)],
    ["Projects", "/#projects", () => followNavLink("Projects")],
    ["About", "/#about", () => followNavLink("About")],
  ]) {
    await page.goto("/writing/");
    await open(url);
    await page.waitForURL(url);
    await page.waitForLoadState("load");
    await page.waitForTimeout(1_500);
    await expectOpenedInPlace(page, label);
    // Checked before any click, because a click restores smooth scrolling too.
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior)).toBe("smooth");
  }

  await expectSmoothScrollTo(page, "Projects", "projects");
});

test("opens a section link in place while the page is still loading and scrolls smoothly once the reader clicks", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.setViewportSize({ width: 1280, height: 640 });
  await installScrollRecorder(page);
  let releaseFonts = () => {};
  const fontsReleased = new Promise((resolve) => {
    releaseFonts = resolve;
  });
  await page.route("**/*.woff2", async (route) => {
    await fontsReleased;
    await route.continue();
  });

  await page.goto("/#about", { waitUntil: "domcontentloaded" });
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(200);
  await page.waitForTimeout(1_500);
  await expectOpenedInPlace(page, "About");
  await expectSmoothScrollTo(page, "Projects", "projects");
  expect(await page.evaluate(() => document.readyState)).not.toBe("complete");
  releaseFonts();
});

test("keeps the server-rendered active link on pages without tracked sections and without JavaScript", async ({ browser, baseURL }) => {
  for (const javaScriptEnabled of [true, false]) {
    const context = await browser.newContext({ baseURL, javaScriptEnabled, viewport: { width: 1280, height: 640 } });
    const page = await context.newPage();
    try {
      for (const [route, activeLabel] of [
        ["/projects/sentrysearch/", "Projects"],
        ["/writing/", "Writing"],
        ["/privacy/", "Home"],
        ...(javaScriptEnabled ? [] : [["/", "Home"]]),
      ]) {
        await page.goto(route);
        await page.mouse.move(640, 400);
        await page.mouse.wheel(0, 200);
        await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(10);
        await page.waitForTimeout(100);
        for (const label of ["Primary", "Mobile primary"]) {
          const currentLink = page.locator(`nav[aria-label="${label}"] a[aria-current]`);
          await expect(currentLink, `${route} ${label}`).toHaveText([activeLabel]);
          await expect(currentLink).toHaveClass(/\bheader-nav-link-active\b/);
        }
      }
    } finally {
      await context.close();
    }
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

test("loads responsive WebP project illustrations", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");

  const projectMedia = page.locator(".project-card-media");
  await expect(projectMedia).toHaveCount(4);

  for (const frame of await projectMedia.all()) {
    const img = frame.locator("picture > img.project-card-image");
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
  const detailImg = page.locator(".project-detail-media picture > img");
  await expect.poll(() => detailImg.evaluate((el) => ({
    complete: el.complete,
    naturalWidth: el.naturalWidth,
    currentSrc: el.currentSrc,
  }))).toMatchObject({
    complete: true,
    currentSrc: expect.stringMatching(/\.webp$/),
  });
});

test("reserves SSR geometry on interactive evaluation figures without post-hydration CLS", async ({ browser }) => {
  for (const viewport of viewports) {
    for (const route of interactiveFigureRoutes) {
      const context = await browser.newContext({
        viewport: { width: viewport.width, height: viewport.height },
      });
      const page = await context.newPage();
      let releaseFigureScript;
      const figureScriptHeld = new Promise((resolve) => {
        releaseFigureScript = resolve;
      });
      let interceptedFigureScript = false;

      try {
        await page.route(/\/_astro\/EvaluationFigureFrame.*\.js$/, async (routeHandler) => {
          interceptedFigureScript = true;
          await figureScriptHeld;
          await routeHandler.continue();
        });

        await installClsObserver(page);
        const response = await page.goto(route, { waitUntil: "commit" });
        expect(response?.status()).toBe(200);
        await page.locator("figure[data-eval-figure] .eval-figure-canvas").last().waitFor({ state: "attached" });
        await waitForFontsAndPaint(page);

        const preHydration = await page.evaluate(() =>
          Array.from(document.querySelectorAll("figure[data-eval-figure]"), (figure) => {
            const canvas = figure.querySelector(".eval-figure-canvas");
            const controls = figure.querySelector(".eval-figure-controls");
            const readout = figure.querySelector(".eval-figure-readout");
            return {
              id: figure.getAttribute("data-eval-figure"),
              jsReady: figure.getAttribute("data-js-ready"),
              controlsDisplay: controls ? getComputedStyle(controls).display : null,
              readoutDisplay: readout ? getComputedStyle(readout).display : null,
              canvasTop: canvas ? canvas.getBoundingClientRect().top + window.scrollY : null,
            };
          }),
        );

        releaseFigureScript();
        await page.waitForLoadState("load");
        await waitForFontsAndPaint(page);

        expect(interceptedFigureScript, `Expected to intercept EvaluationFigureFrame module on ${route}`).toBe(true);
        const figures = page.locator("figure[data-eval-figure]");
        const figureCount = await figures.count();
        expect(figureCount).toBeGreaterThanOrEqual(2);
        for (let idx = 0; idx < figureCount; idx += 1) {
          await expect(figures.nth(idx)).toHaveAttribute("data-js-ready", "true");
        }

        const metrics = await page.evaluate(() => ({
          cls: window.__clsScore ?? 0,
          entries: window.__clsEntries ?? [],
          hydrated: Array.from(document.querySelectorAll("figure[data-eval-figure]"), (figure) => {
            const canvas = figure.querySelector(".eval-figure-canvas");
            return {
              id: figure.getAttribute("data-eval-figure"),
              canvasTop: canvas ? canvas.getBoundingClientRect().top + window.scrollY : null,
            };
          }),
        }));

        expect(
          metrics.cls,
          `Interactive figure CLS on ${route} (${viewport.label}) was ${metrics.cls}: ${JSON.stringify(metrics.entries)}`,
        ).toBeLessThan(0.01);
        expect(preHydration.length).toBe(figureCount);

        for (let idx = 0; idx < figureCount; idx += 1) {
          expect(preHydration[idx].jsReady).toBeNull();
          expect(preHydration[idx].controlsDisplay).toBe("flex");
          expect(preHydration[idx].readoutDisplay).toBe("flex");
          const topShift = Math.abs(metrics.hydrated[idx].canvasTop - preHydration[idx].canvasTop);
          expect(
            topShift,
            `Figure ${preHydration[idx].id} canvas shifted by ${topShift}px on ${route} (${viewport.label})`,
          ).toBeLessThanOrEqual(1);
        }
      } finally {
        releaseFigureScript();
        await context.close();
      }
    }
  }
});

test("synchronizes roving tabindex and DOM focus across interactive figure step keys", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({ reducedMotion: "reduce" });

  for (const route of interactiveFigureRoutes) {
    await page.goto(route, { waitUntil: "load" });
    await waitForFontsAndPaint(page);

    const figure = page.locator("figure[data-eval-figure]").first();
    await expect(figure).toHaveAttribute("data-js-ready", "true");
    await figure.scrollIntoViewIfNeeded();

    const overviewBtn = figure.locator('[data-eval-action="select-overview"]');
    const stepBtns = figure.locator('[data-eval-action="select-step"]');
    const stepCount = await stepBtns.count();
    expect(stepCount).toBeGreaterThanOrEqual(4);

    // Initial roving tabindex: All is tabbable (0), every step button is -1.
    await expect(overviewBtn).toHaveAttribute("aria-pressed", "true");
    await expect(overviewBtn).toHaveAttribute("tabindex", "0");
    for (let idx = 0; idx < stepCount; idx += 1) {
      await expect(stepBtns.nth(idx)).toHaveAttribute("aria-pressed", "false");
      await expect(stepBtns.nth(idx)).toHaveAttribute("tabindex", "-1");
    }

    // ArrowRight moves selection, tabindex="0", and DOM focus to Step 1.
    await overviewBtn.focus();
    await page.keyboard.press("ArrowRight");
    const firstStepBtn = stepBtns.first();
    await expect(firstStepBtn).toHaveAttribute("aria-pressed", "true");
    await expect(firstStepBtn).toHaveAttribute("tabindex", "0");
    await expect(firstStepBtn).toBeFocused();
    await expect(overviewBtn).toHaveAttribute("tabindex", "-1");

    // End moves selection, tabindex="0", and DOM focus to the last step.
    await page.keyboard.press("End");
    const lastStepBtn = stepBtns.last();
    await expect(lastStepBtn).toHaveAttribute("aria-pressed", "true");
    await expect(lastStepBtn).toHaveAttribute("tabindex", "0");
    await expect(lastStepBtn).toBeFocused();
    await expect(firstStepBtn).toHaveAttribute("tabindex", "-1");

    // ArrowLeft steps back one stage with synchronized DOM focus.
    await page.keyboard.press("ArrowLeft");
    const penultimateStepBtn = stepBtns.nth(stepCount - 2);
    await expect(penultimateStepBtn).toHaveAttribute("aria-pressed", "true");
    await expect(penultimateStepBtn).toHaveAttribute("tabindex", "0");
    await expect(penultimateStepBtn).toBeFocused();
    await expect(lastStepBtn).toHaveAttribute("tabindex", "-1");

    // Home returns selection, tabindex="0", and DOM focus to All.
    await page.keyboard.press("Home");
    await expect(overviewBtn).toHaveAttribute("aria-pressed", "true");
    await expect(overviewBtn).toHaveAttribute("tabindex", "0");
    await expect(overviewBtn).toBeFocused();
    await expect(penultimateStepBtn).toHaveAttribute("tabindex", "-1");
  }
});
