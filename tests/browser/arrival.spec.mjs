import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import { expect, test } from "@playwright/test";

const viewports = [
  { width: 390, height: 844 },
  { width: 768, height: 900 },
  { width: 1280, height: 720 },
];

/** Wait until the page has stopped moving, so a check never measures a scroll on its way. */
async function waitForScrollToSettle(page) {
  await page.evaluate(() => new Promise((resolve) => {
    let previous = window.scrollY;
    let still = 0;
    const check = () => {
      still = window.scrollY === previous ? still + 1 : 0;
      previous = window.scrollY;
      if (still >= 20) resolve();
      else requestAnimationFrame(check);
    };
    requestAnimationFrame(check);
  }));
}

/** The reader must be able to see the promised heading, with nothing drawn over it. */
async function expectHeadingInView(page, heading) {
  await expect(heading).toBeVisible();
  await waitForScrollToSettle(page);
  const covered = await heading.evaluate((element) => {
    const { left, right, top, bottom } = element.getBoundingClientRect();
    return [[left + 2, top + 2], [(left + right) / 2, (top + bottom) / 2], [left + 2, bottom - 2]]
      .map(([x, y]) => document.elementFromPoint(x, y))
      .filter((hit) => !element.contains(hit))
      .map((hit) => (hit ? `${hit.tagName.toLowerCase()}.${hit.className}` : "outside the window"));
  });
  expect(covered, "the heading must not be covered or off screen").toEqual([]);
}

/** Collect every scroll position from now on. A jump gives one and an animation gives many. */
async function recordScrolling(page) {
  await page.evaluate(() => {
    window.scrollPositions = [];
    window.addEventListener("scroll", () => window.scrollPositions.push(Math.round(window.scrollY)));
  });
  return () => page.evaluate(() => new Set(window.scrollPositions).size);
}

test("navigation links stop with the section heading in view", async ({ page }) => {
  for (const viewport of viewports) {
    await page.setViewportSize(viewport);
    await page.goto("/");
    const nav = page.getByRole("navigation", { name: /^(Mobile primary|Primary)$/ }).filter({ visible: true });

    for (const [label, hash, heading] of [
      ["Projects", "#projects", page.getByRole("heading", { level: 2, name: "Selected work" })],
      ["About", "#about", page.locator("#about-heading")],
      ["Home", "#intro", page.getByRole("heading", { level: 1 })],
    ]) {
      await nav.getByRole("link", { name: label, exact: true }).click();
      await expect.poll(() => new URL(page.url()).hash).toBe(hash);
      await expectHeadingInView(page, heading);
    }
  }
});

test("the homepage evaluation link opens the article it names", async ({ page }) => {
  for (const viewport of viewports) {
    await page.setViewportSize(viewport);
    await page.goto("/");
    await page.getByRole("link", { name: "How I evaluate generated threat reports for SentrySearch" }).click();
    await expectHeadingInView(
      page,
      page.getByRole("heading", { level: 1, name: "Why I’d Keep the Version That Failed More Checks" }),
    );
  }
});

test("permanent short addresses arrive at the page they name", async ({ page, request, baseURL }) => {
  const { redirects } = JSON.parse(readFileSync("vercel.json", "utf8"));
  const rules = new Map(redirects.map((rule) => [rule.source, rule]));
  // Answers a short address with its configured redirect, as the host does.
  const host = createServer((incoming, response) => {
    const rule = rules.get(incoming.url);
    if (!rule) response.writeHead(404).end();
    else response.writeHead(rule.permanent ? 308 : 307, { Location: new URL(rule.destination, baseURL).href }).end();
  });
  await new Promise((resolve, reject) => host.once("error", reject).listen(0, "127.0.0.1", resolve));
  const origin = `http://127.0.0.1:${host.address().port}`;
  const pages = new Map([
    ["/sentrydigest", "Scheduled Security Briefings"],
    ["/sentrydigest/", "Scheduled Security Briefings"],
    ["/sentryinsight", "Active Exploitation Reports"],
    ["/grcinsight", "Regulatory and Compliance Reports"],
    ["/sentrysearch", "Threat Research Workspace"],
  ]);
  const otherSites = new Map([["/sentrydigest/archive/", "https://sentrydigest.ricomanifesto.com/archive/"]]);

  try {
    expect([...rules.keys()].sort()).toEqual([...pages.keys(), ...otherSites.keys()].sort());
    for (const address of rules.keys()) {
      const redirect = await request.get(`${origin}${address}`, { maxRedirects: 0 });
      expect(redirect.status(), `${address} is permanent`).toBe(308);
      if (otherSites.has(address)) expect(redirect.headers().location).toBe(otherSites.get(address));
    }
    for (const [address, title] of pages) {
      const response = await page.goto(`${origin}${address}`);
      expect(response.status(), `${address} must open a published page`).toBe(200);
      await expectHeadingInView(page, page.getByRole("heading", { level: 1, name: title, exact: true }));
    }
  } finally {
    host.closeAllConnections();
    await new Promise((resolve) => host.close(resolve));
  }
});

const motionPreferences = ["no-preference", "reduce"];

async function expectMovement(reducedMotion, countPositions) {
  if (reducedMotion === "reduce") expect(await countPositions(), "reduced motion must not animate").toBe(1);
  else expect(await countPositions(), "the default is a smooth scroll").toBeGreaterThan(1);
}

test("a direct section link returns to its heading after a late layout change", async ({ context }) => {
  for (const reducedMotion of motionPreferences) {
    const page = await context.newPage();
    await page.emulateMedia({ reducedMotion });
    let finishLoading;
    const loading = new Promise((resolve) => { finishLoading = resolve; });
    await page.route("**/held-image.png", async (route) => {
      await loading;
      await route.fulfill({ status: 404 });
    });
    // An unfinished image keeps the load event waiting.
    await page.addInitScript(() => {
      document.addEventListener("DOMContentLoaded", () => {
        const image = new Image();
        image.src = "/held-image.png";
        document.body.append(image);
      });
    });
    await page.goto("/#projects", { waitUntil: "domcontentloaded" });
    const heading = page.getByRole("heading", { level: 2, name: "Selected work" });
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
    await expectHeadingInView(page, heading);

    await page.evaluate(() => {
      // Some browsers keep the section in place themselves. Turn that off, and end their tracking
      // of the link with a scripted scroll, so only the page can put the reader back.
      document.documentElement.style.overflowAnchor = "none";
      window.scrollBy({ top: -1, behavior: "instant" });
      const late = document.createElement("div");
      late.style.height = "1500px";
      document.querySelector("main").prepend(late);
    });
    await waitForScrollToSettle(page);
    await expect(heading).not.toBeInViewport();
    const countPositions = await recordScrolling(page);
    finishLoading();
    await expect(heading).toBeInViewport();
    await expectHeadingInView(page, heading);
    // Without the preference the page may glide or jump, as long as it arrives.
    if (reducedMotion === "reduce") await expectMovement(reducedMotion, countPositions);
    await page.close();
  }
});

test("the skip link brings the main content into view", async ({ context }) => {
  for (const reducedMotion of motionPreferences) {
    const page = await context.newPage();
    await page.emulateMedia({ reducedMotion });
    await page.goto("/");
    await page.evaluate(() => window.scrollTo({ top: document.body.scrollHeight, behavior: "instant" }));
    await waitForScrollToSettle(page);
    const heading = page.getByRole("heading", { level: 1 });
    await expect(heading).not.toBeInViewport();

    await page.getByRole("link", { name: "Skip to main content" }).evaluate((link) => link.focus({ preventScroll: true }));
    const countPositions = await recordScrolling(page);
    await page.keyboard.press("Enter");
    await expect(page.locator("main#main-content")).toBeFocused();
    await expect(heading).toBeInViewport();
    await expectHeadingInView(page, heading);
    await expectMovement(reducedMotion, countPositions);
    await page.close();
  }
});

test("the RSS page reads plain feed fields and ignores extension fields with the same names", async ({ page }) => {
  const plain = (name) => `<title>${name} title</title><link>https://example.com/${name}/</link>
    <description>${name} description</description><category>${name} topic</category>
    <pubDate>Sun, 06 Dec 2026 00:00:00 GMT</pubDate>`;
  const extension = `<atom:link href="https://example.com/wrong/">https://example.com/wrong/</atom:link>
    <media:title>Wrong title</media:title><media:description>Wrong description</media:description>
    <media:category>Wrong topic</media:category><media:pubDate>Mon, 01 Jan 2001 00:00:00 GMT</media:pubDate>
    <title xmlns="https://example.com/other">Wrong title</title>`;
  const body = `<?xml version="1.0" encoding="UTF-8"?>
    <rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:media="http://search.yahoo.com/mrss/">
      <script xmlns="http://www.w3.org/1999/xhtml" src="/rss.js"></script>
      <channel>
        <image><title>Wrong title</title></image>
        ${extension}
        <title>Example Feed</title>
        <item>${extension}${plain("first")}</item>
        <item>${plain("second")}${extension}</item>
        <item>${extension}<title>third title</title></item>
      </channel>
    </rss>`;
  await page.route("**/rss.xml", (route) => route.fulfill({ contentType: "application/xml", body }));
  await page.goto("/rss.xml");

  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Subscribe to Example Feed");
  await expect(page).toHaveTitle("Example Feed | RSS");
  const articles = await page.getByRole("article").evaluateAll((items) => items.map((item) => ({
    title: item.querySelector("h2").textContent,
    links: [...item.querySelectorAll("a[href]")].map((link) => link.href),
    date: item.querySelector(".meta").textContent,
    description: item.querySelector(".description").textContent,
    topics: [...item.querySelectorAll(".topics > *")].map((topic) => topic.textContent),
  })));
  const expected = (name) => ({
    title: `${name} title`,
    links: [`https://example.com/${name}/`, `https://example.com/${name}/`],
    date: "06 Dec 2026",
    description: `${name} description`,
    topics: [`${name} topic`],
  });
  expect(articles).toEqual([
    expected("first"),
    expected("second"),
    { title: "third title", links: [], date: "", description: "", topics: [] },
  ]);
});
