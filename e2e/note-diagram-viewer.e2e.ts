import { expect, test } from "@playwright/test";

// A labelled Mermaid fence is a plain figure in the markup. The page upgrades it so the reader gets the
// same zoom, fit and pan toolbar GRAIN's own diagrams carry.
test("a labelled diagram on a note page opens in the viewer and zooms", async ({ page }) => {
  await page.goto("/notes/make-it-check-its-own-work");
  const figure = page.locator('figure.diagram[data-diagram="mermaid"]').first();
  await expect(figure.locator(".diagram__bar [data-zoom]")).toHaveCount(3);
  const svg = figure.locator("svg.diagram__svg");
  await expect(svg).toHaveAttribute("data-wired", "1");
  await expect(svg).toHaveAttribute("aria-label", /From done to proven/);
  const before = await svg.getAttribute("viewBox");
  await figure.locator('[data-zoom="in"]').click();
  expect(await svg.getAttribute("viewBox")).not.toBe(before);
  await figure.locator('[data-zoom="reset"]').click();
  expect((await svg.getAttribute("viewBox"))!.split(" ").map(Number)).toEqual(before!.split(" ").map(Number));
});
