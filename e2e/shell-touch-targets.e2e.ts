// Two wave 1 fixes that no test pinned: the window bar controls keep a 24 px touch target (WCAG 2.5.8 AA,
// the figure portfolio-frame.css chose on purpose because the bar is 34 px tall; at 1280 the controls fall to
// 20 by 20 without it, so this is the width where the rule binds), and /contact sends a
// visitor to the mailbox. Delete either fix and one of these fails.
import { expect, test } from "@playwright/test";

test.describe("window bar touch targets", () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test("every window bar button and the search field measure at least 24 by 24", async ({ page }) => {
    await page.goto("/mail");
    const controls = page.locator(".window-bar__nav button, .window-bar__ctl button, .window-bar__search");
    const count = await controls.count();
    expect(count, "the window bar has controls to measure").toBeGreaterThan(0);
    for (let i = 0; i < count; i++) {
      const el = controls.nth(i);
      if (!(await el.isVisible())) continue;
      const box = await el.boundingBox();
      const label = await el.evaluate((n) => n.getAttribute("aria-label") || n.textContent?.trim() || n.className);
      expect(box!.width, `${label} width`).toBeGreaterThanOrEqual(23.5);
      expect(box!.height, `${label} height`).toBeGreaterThanOrEqual(23.5);
    }
  });
});

test("/contact lands on the mailbox", async ({ page, request }) => {
  const res = await request.get("/contact");
  expect(res.status()).toBe(200);
  const body = await res.text();
  expect(body).toContain('rel="canonical" href="/mail"');
  expect(body).toContain('content="0; url=/mail"');
  await page.goto("/contact");
  await page.waitForURL(/\/mail$/);
  await expect(page.locator("[data-mailbox]")).toBeVisible();
});
