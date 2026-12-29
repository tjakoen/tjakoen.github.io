// The plans board keeps every column on screen when the assistant column is open, and its head says
// what waits on the owner.
import { expect, test } from "@playwright/test";

test("with the assistant open no column runs past the board's edge", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/plans");
  await expect(page.locator(".app-shell")).not.toHaveAttribute("data-aside-hidden", "true");
  const edges = await page.evaluate(() => {
    const board = document.querySelector(".proof-board") as HTMLElement;
    const right = board.getBoundingClientRect().right;
    return { scrollable: board.scrollWidth > board.clientWidth + 1, over: [...board.children].filter((c) => c.getBoundingClientRect().right > right + 1).length };
  });
  expect(edges.scrollable).toBe(false);
  expect(edges.over).toBe(0);
});

test("a wide board still lays the columns out in one row", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.addInitScript(() => localStorage.setItem("grain.shell.aside-hidden", "1"));
  await page.goto("/plans");
  const tops = await page.locator(".proof-col").evaluateAll((els) => new Set(els.map((e) => Math.round(e.getBoundingClientRect().top))).size);
  expect(tops).toBe(1);
});

test("the head names what waits on the owner", async ({ page }) => {
  await page.goto("/plans");
  await expect(page.locator("[data-plan-state]")).toContainText(/^\d+ waiting on you, \d+ moving, \d+ done$/);
});

// Deleting the plan-dates wiring in src/server.ts sends every /plans request back to one git call per
// plan file (3 s idle, 33 s under load). Once the first request has warmed it, the fastest of five
// must beat a budget the uncached path cannot meet. The fastest, not each one, because a single slow
// reply on a loaded machine says nothing about the cache.
test("the plans index answers from the plan-dates cache, not from git per plan", async ({ request }) => {
  await request.get("/plans");
  const times: number[] = [];
  for (let i = 0; i < 5; i++) {
    const t0 = Date.now();
    const res = await request.get("/plans");
    expect(res.status()).toBe(200);
    times.push(Date.now() - t0);
  }
  expect(Math.min(...times), "fastest warm /plans").toBeLessThan(1500);
});
