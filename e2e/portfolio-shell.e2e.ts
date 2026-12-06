// portfolio/e2e/portfolio-shell.e2e.ts — the PORTFOLIO's unified workspace shell (the BREAD frame:
// grain shell primitives + the site nav + the site-wide theme toggles), tested on the home (/), which
// is the first page migrated into the frame (Phase 4). Lives here because the e2e runner drives the
// app from the repo root; on the split it travels with the portfolio's own repo.
import { test, expect } from "@playwright/test";

test.describe("the portfolio workspace shell (BREAD frame, on /)", () => {
  test("renders TJ's Desk chrome + the explorer rail as plain-hypermedia nav", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator(".rail-head")).toContainText("TJ's Desk");
    // THE EDITOR v2: the rail is the EXPLORER — a file tree of the real sources, every file a
    // real <a href> (works with no JS; SEO-safe) — plus the fixed APP links at the bottom.
    await expect(page.locator(".side-rail .file-tree")).toBeAttached();
    await expect(page.locator('.file-tree a[href="/"]')).toContainText("index.html");
    // GRAIN is a FOLDER in the tree now, not a leaf: the builder moved under it (/grain/builder),
    // so the section's own page is the folder's index.html and the workbench sits beside it.
    await expect(page.locator('.file-tree a[href="/grain"]')).toContainText("index.html");
    await expect(page.locator('.file-tree a[href="/grain/builder"]')).toContainText("builder.html");
    // the activity-bar is icon-only (aria-label is the Explorer toggle) — it's ONLY the Explorer
    // toggle now; the fixed APP links live below it in the labeled .app-dock instead, never
    // hidden by the explorer's own collapse/mobile-drawer state.
    await expect(page.locator('.activity-bar__item[data-shell="rail-toggle"]')).toHaveAttribute("aria-label", "Menu, Explorer");
    for (const [label, href] of [["Notes", "/notes"], ["Calendar", "/calendar"], ["Contact", "/mail"], ["About", "/about"]] as const)
      await expect(page.locator(`.app-dock__item[href="${href}"] .app-dock__label`)).toHaveText(label);
    // the assistant + console live on the page — the site-wide AI's home
    await expect(page.locator('.app-shell__aside [data-surface="chat-log"]')).toBeAttached();
    await expect(page.locator('.app-shell__console [data-surface="console"]')).toBeAttached();
  });

  test("topbar toggles cycle theme + flip light/dark site-wide (tokens on <html>)", async ({ page }) => {
    await page.goto("/");
    const html = page.locator("html");
    // a first visit opens in brioche (scripts/theme-default.js); the cycle wraps to sourdough, the
    // list's bare default with no attribute, then on to baguette
    await expect(html).toHaveAttribute("data-theme", "brioche");
    await page.locator("[data-cycle-theme]").click();
    await expect(html).not.toHaveAttribute("data-theme", /./);
    await page.locator("[data-cycle-theme]").click();
    await expect(html).toHaveAttribute("data-theme", "baguette");
    // light/dark toggle sets data-color-scheme
    await page.locator("[data-toggle-scheme]").click();
    await expect(html).toHaveAttribute("data-color-scheme", /^(light|dark)$/);
  });

  test("open tab labels never pick up a close glyph as the strip redraws", async ({ page }) => {
    // The strip names a tab from the first rail link with that address. The phone menu's links sit
    // first in the rail and used to have no label of their own, so once the tree stamped a close
    // button into them, a redraw read "Contact×" as the name.
    for (const path of ["/about", "/mail", "/calendar"]) await page.goto(path);
    await page.evaluate(() => (window as unknown as { grain: { tabs: { refresh(): void } } }).grain.tabs.refresh());
    await page.evaluate(() => (window as unknown as { grain: { tabs: { refresh(): void } } }).grain.tabs.refresh());
    const labels = await page.locator("[data-open-tabs] a:not([data-pinned]) > span:first-child").allTextContents();
    expect(labels.length).toBeGreaterThanOrEqual(3);
    for (const label of labels) expect(label).not.toContain("×");
    expect(labels).toEqual(expect.arrayContaining(["About", "Contact", "Calendar"]));
  });
});
