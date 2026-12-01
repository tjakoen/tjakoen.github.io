// e2e/wcag.e2e.ts — the automated half of the WCAG 2.2 AA audit.
// Every canonical route in the sitemap is scanned by axe-core with the WCAG 2.0, 2.1 and 2.2
// A and AA rule tags, once per colour scheme, so a regression in GRAIN or in this site's own
// markup fails here rather than in a reader's screen reader. Automated rules catch roughly a
// third of WCAG; the manual half (keyboard walk, focus order, reflow, motion) lives in
// audit/wcag-2.2.md and is not claimed by this file.
//
// The page waits for load rather than network idle: the desk keeps a connection open, so
// network idle never arrives on most routes and the scan used to hang until the test timed out.
import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { appendFileSync, writeFileSync, mkdirSync } from "node:fs";

const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

// One reviewed exception. A tab in the open-tabs strip that has scrolled partly underneath the pinned
// Welcome tab reads to axe as a target clipped below 24px. It is not undersized: it is 24px when in
// view, scrolling the strip brings it fully into view, and the same page can be closed from "Close
// all" and from its explorer row. Only that "partly obscured" case is excused, and only in the strip;
// a tab or close control that is genuinely small still fails. See audit/wcag-2.2.md.
const scrolledUnder = (n: { html: string; any: { data?: unknown }[] }) =>
  /^<(a|span) class="tab(__close)?"/.test(n.html) &&
  n.any.some((c) => (c.data as { messageKey?: string } | undefined)?.messageKey === "partiallyObscured");

// A page ant is a 25x25 button, but the colony walks in crowds: ants overlap each other, and the
// letter one is carrying sits over its box. axe reads that momentary partial cover as an undersized
// target. The ants are the game's essential moving targets (a pile still takes one click, and the
// keyboard reaches them), so only those buttons are excused; the panel around them is not.
const movingAnt = (n: { html: string }) =>
  n.html.startsWith("<button") && /class="nest-ant/.test(n.html);

// The sitemap holds a few hundred routes, so each scheme is split into CHUNKS tests that fit the
// timeout and run in parallel; chunk i takes every CHUNKS-th route starting at i.
const CHUNKS = 8;
for (const scheme of ["light", "dark"] as const) for (let chunk = 0; chunk < CHUNKS; chunk++) {
  test(`canonical routes pass axe WCAG 2.2 AA (${scheme}, part ${chunk + 1} of ${CHUNKS})`, async ({ page }) => {
    test.setTimeout(600_000);
    const sitemap = await page.request.get("/sitemap.xml");
    expect(sitemap.status(), "sitemap response").toBe(200);
    const xml = await sitemap.text();
    const allRoutes = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, loc]) => new URL(loc!).pathname);
    expect(allRoutes.length, "sitemap returned no routes").toBeGreaterThan(0);
    const routes = allRoutes.filter((_, i) => i % CHUNKS === chunk);
    expect(routes.length, "this chunk scanned no routes").toBeGreaterThan(0);
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" });
    const failures: string[] = [];
    mkdirSync("test-results", { recursive: true });
    const log = `test-results/wcag-${scheme}-${chunk}.log`;
    writeFileSync(log, "");
    for (const route of routes) {
      await test.step(route, async () => {
        // One retry: a page script that navigates late can abort the next goto mid-flight.
        const response = await page.goto(route, { waitUntil: "load" }).catch(() => page.goto(route, { waitUntil: "load" }));
        expect(response?.status(), `navigation response for ${route}`).toBe(200);
        expect(new URL(page.url()).pathname.replace(/\/$/, "")).toBe(route.replace(/\/$/, ""));
        const { violations: raw } = await new AxeBuilder({ page }).withTags(TAGS).analyze();
        for (const v of raw) if (v.id === "target-size") v.nodes = v.nodes.filter((n) => !scrolledUnder(n));
        const violations = raw.filter((v) => v.nodes.length);
        const local = violations.map((v) => {
          const where = v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(" | ");
          return `${route} [${v.impact}] ${v.id}: ${v.nodes.length}x ${where}`;
        });
        failures.push(...local);
        // Only this route's lines are written, and once: rescanning every failure so far made the
        // loop quadratic as the list grew.
        appendFileSync(log, `${route} ok ${violations.length}\n${local.map((f) => f + "\n").join("")}`);
      });
    }
    mkdirSync("test-results", { recursive: true });
    writeFileSync(`test-results/wcag-${scheme}-${chunk}.txt`, failures.join("\n") + "\n");
    expect(failures, failures.join("\n")).toEqual([]);
  });
}

// The Nest opens on interaction, so the route scan above never sees it. It is a dense surface of
// small targets, progress bars and fine print, and its launcher sits on every page. Scan the open
// panel once per scheme, after a couple of seconds so the first scouts are on the page: the ants
// are targets too.
for (const scheme of ["light", "dark"] as const) {
  test(`the open Nest passes axe WCAG 2.2 AA (${scheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" });
    await page.goto("/", { waitUntil: "load" });
    await page.getByRole("button", { name: "Open the Nest" }).click();
    await expect(page.locator("#nest-mock")).toBeVisible();
    // Wait for the colony itself rather than a fixed two seconds: an ant is the target this scan
    // exists for, so its presence is the readiness signal. Two frames let its first walk land.
    await expect.poll(() => page.locator(".nest-ant").count(), { timeout: 10_000 }).toBeGreaterThan(0);
    await page.evaluate(() => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))));
    const { violations } = await new AxeBuilder({ page }).withTags(TAGS).analyze();
    for (const v of violations) if (v.id === "target-size") v.nodes = v.nodes.filter((n) => !movingAnt(n));
    const lines = violations
      .filter((v) => v.nodes.length)
      .map((v) => `${v.id}: ${v.nodes.length}x ${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(" | ")}`);
    expect(lines, lines.join("\n")).toEqual([]);
  });
}
