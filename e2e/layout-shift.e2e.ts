// The app shell must paint in its final layout. The rail used to arrive collapsed on /mail and
// /analytics and open itself once site.js ran, which moved the whole page. This holds the
// Cumulative Layout Shift of each shell route under Google's "good" line at a tablet and a desktop width.
import { expect, test } from "@playwright/test";

const ROUTES = ["/mail", "/analytics", "/grain", "/notes"];
const WIDTHS = [768, 1280];

for (const width of WIDTHS) {
  for (const route of ROUTES) {
    test(`${route} at ${width}px shifts under 0.1`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.addInitScript(() => {
        (window as unknown as { __cls: number }).__cls = 0;
        new PerformanceObserver((list) => {
          for (const e of list.getEntries() as unknown as { value: number; hadRecentInput: boolean }[])
            if (!e.hadRecentInput) (window as unknown as { __cls: number }).__cls += e.value;
        }).observe({ type: "layout-shift", buffered: true });
      });
      await page.goto(route, { waitUntil: "load" });
      await page.waitForTimeout(1500);
      const cls = await page.evaluate(() => (window as unknown as { __cls: number }).__cls);
      expect(cls, `layout shift on ${route}`).toBeLessThan(0.1);
    });
  }
}

test("a rail the visitor collapsed on purpose stays collapsed at desktop width", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("grain.shell.rail-collapsed", "1"));
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/notes");
  await expect(page.locator(".app-shell")).toHaveAttribute("data-rail-collapsed", "true");
});

test("the rail arrives open on a desktop and collapsed on a tablet with no saved choice", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/mail");
  await expect(page.locator(".app-shell")).toHaveAttribute("data-rail-collapsed", "false");
  await page.setViewportSize({ width: 900, height: 900 });
  await page.goto("/notes");
  await expect(page.locator(".app-shell")).toHaveAttribute("data-rail-collapsed", "true");
});
