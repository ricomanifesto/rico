import { expect, test } from "@playwright/test";

const figureRoutes = [
  "/projects/sentrysearch/llm-evaluation/",
  "/writing/what-overwriting-state-hid-in-my-security-tools/",
];
const viewports = [
  { label: "desktop", width: 1280, height: 800 },
  { label: "mobile", width: 390, height: 844 },
];

const wireStates = (figure) => figure.evaluate((el) =>
  el.getAnimations({ subtree: true })
    .filter((animation) => animation.animationName === "eval-wire-flow")
    .map((animation) => animation.playState));
const wiresAre = (figure, playState) => expect.poll(async () => {
  const states = await wireStates(figure);
  return states.length > 0 && states.every((state) => state === playState);
}, { message: `every wire of the figure should be ${playState}` }).toBe(true);

async function selectStepWithWires(figure) {
  for (const step of await figure.locator('[data-eval-action="select-step"]').all()) {
    await step.click();
    if ((await wireStates(figure)).length > 0) return;
  }
  throw new Error("no step of this figure has flowing wires");
}

for (const { label, width, height } of viewports) {
  test(`rests figure wires only while the figure is fully off screen on ${label}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: "no-preference" });

    for (const route of figureRoutes) {
      await page.goto(route);
      // A style rule, because the page clears the inline value when it restores smooth scrolling.
      await page.addStyleTag({ content: "html { scroll-behavior: auto !important; }" });
      const figures = page.locator("figure[data-eval-figure]");

      for (let index = 0; index < await figures.count(); index += 1) {
        const figure = figures.nth(index);
        await expect(figure).toHaveAttribute("data-js-ready", "true");
        await figure.evaluate((el) => el.scrollIntoView({ block: "center" }));
        await selectStepWithWires(figure);
        await wiresAre(figure, "running");

        // Past the figure, then back until only its last pixels show.
        const scrollToFigureEnd = (visiblePixels) => figure.evaluate((el, visible) => {
          window.scrollTo(0, Math.ceil(el.getBoundingClientRect().bottom + window.scrollY) - visible);
        }, visiblePixels);
        await scrollToFigureEnd(-40);
        await wiresAre(figure, "paused");
        await expect(figure).toHaveAttribute("data-mode", "focused");
        await scrollToFigureEnd(2);
        await wiresAre(figure, "running");

        // Before the figure, then forward until only its first pixels show.
        const scrollToFigureStart = (visiblePixels) => figure.evaluate((el, visible) => {
          window.scrollTo(0, Math.floor(el.getBoundingClientRect().top + window.scrollY) - window.innerHeight + visible);
        }, visiblePixels);
        await scrollToFigureStart(-40);
        await wiresAre(figure, "paused");
        await scrollToFigureStart(2);
        await wiresAre(figure, "running");
      }
    }
  });
}

test("keeps figure wires flowing in browsers without IntersectionObserver", async ({ page }) => {
  await page.addInitScript(() => { delete window.IntersectionObserver; });
  await page.goto(figureRoutes[0]);
  const figure = page.locator("figure[data-eval-figure]").first();
  await figure.scrollIntoViewIfNeeded();
  await selectStepWithWires(figure);
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  await expect(figure).not.toBeInViewport();
  await wiresAre(figure, "running");
});
