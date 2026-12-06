// e2e/app-layout.e2e.ts: the portfolio is a desk, so a page marked data-app owns the whole main column
// (see view/components/pages/app/app.css). It must reach the bottom of the window, not stop where its
// content ends, and the page itself must not scroll, only the app view inside it.
import { test, expect } from "@playwright/test";

// How far the main column may stop short of the status bar. Mail keeps the closed terminal strip (44px) under it.
const APP_PAGES: [string, number][] = [["/mail", 48], ["/analytics", 4]];

for (const [path, slack] of APP_PAGES) {
  test(`${path} fills the column under the tabs and scrolls inside`, async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.route("**/analytics.json", (r) => r.fulfill({ json: { visits: 5, pulledAt: "2026-12-06", paths: { "/": 5 } } }));
    await page.goto(path);
    const main = page.locator(".app-shell__main");
    const box = await main.boundingBox();
    const bar = await page.locator(".status-bar").first().boundingBox();
    expect(box && bar).toBeTruthy();
    // main's bottom meets the status bar: no dead band under the app
    expect(Math.abs(box!.y + box!.height - bar!.y)).toBeLessThan(slack);
    // the window never scrolls
    expect(await page.evaluate(() => document.documentElement.scrollHeight <= window.innerHeight + 1)).toBe(true);
  });
}
