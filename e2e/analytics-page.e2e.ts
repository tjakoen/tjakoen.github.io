// e2e/analytics-page.e2e.ts: the owner's /analytics page. Hidden like /learn: reached from the terminal,
// noindex, out of the sitemap. It draws whatever /analytics.json holds, so these tests serve a fixture.
import { test, expect } from "@playwright/test";
import { run } from "./terminal-helpers.ts";

const SNAPSHOT = {
  visits: 1200, pulledAt: "2026-12-06",
  paths: { "/": 400, "/mail/": 90, "/notes/a/": 50, "/notes/b/": 40, "/notes/c/": 30, "/notes/d/": 20, "/notes/e/": 10, "/notes/f/": 5, "/notes/g/": 2 },
  events: [
    { name: "ant_open", label: "", path: "/", from: "linkedin", day: "2026-12-05", n: 12 },
    { name: "contact_reason", label: "hiring", path: "/mail", from: "", day: "2026-12-04", n: 7 },
    { name: "contact_send", label: "", path: "/mail", from: "", day: "2026-12-04", n: 3 },
  ],
};

test("the analytics page draws totals, the path to a message, features and the least read notes", async ({ page }) => {
  await page.route("**/analytics.json", (r) => r.fulfill({ json: SNAPSHOT }));
  await page.goto("/analytics");
  await expect(page.getByRole("heading", { name: "What works, what does not" })).toBeVisible();
  await expect(page.locator("[data-cards]")).toContainText("1,200");
  await expect(page.locator("[data-funnel]")).toContainText("Picked a reason");
  await expect(page.locator("[data-features]")).toContainText("Ant game opened");
  await expect(page.locator("[data-features]")).toContainText("hiring (7)");
  await expect(page.locator("[data-bottom]")).toContainText("/notes/g/");
  await expect(page.locator("[data-sources]")).toContainText("linkedin");
  await expect(page.locator("[data-insights]")).toContainText("most read page");
  await expect(page.locator("[data-trend] svg")).toBeVisible();
});

test("without events the page says the Worker is not deployed yet", async ({ page }) => {
  await page.route("**/analytics.json", (r) => r.fulfill({ json: { visits: 5, pulledAt: "2026-12-06", paths: { "/": 5 } } }));
  await page.goto("/analytics");
  await expect(page.locator("[data-insights]")).toContainText("No usage events yet");
});

test("the page is noindex and the terminal opens it", async ({ page }) => {
  await page.route("**/analytics.json", (r) => r.fulfill({ json: SNAPSHOT }));
  await page.goto("/about");
  await page.keyboard.press("Control+`");
  await run(page, "analytics");
  await page.waitForURL("**/analytics");
  expect(await (await page.request.get("/sitemap.xml")).text()).not.toMatch(/\/analytics\/?<\/loc>/);
});
