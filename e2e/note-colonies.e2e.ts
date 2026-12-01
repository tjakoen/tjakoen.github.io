// e2e/note-colonies.e2e.ts — the self-running colonies embedded in the ants note: the figure
// loops, the caste animation, the six live boxes, combat poses and the worship queen. The panel
// game and the terminal island are separate specs.
import { test, expect } from "@playwright/test";
import "./nest-fixture.ts";
import { driveNoteFrames } from "./terminal-helpers.ts";

test.describe("the note colonies", () => {
test("note figures keep their event loops with reduced motion enabled", async ({ page }) => {
  test.setTimeout(30_000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/notes/the-site-has-ants");
  const scout = page.locator('[data-nest-mode="theft"]');
  await scout.scrollIntoViewIfNeeded(); // a figure only ticks while it is near the viewport
  await expect.poll(() => scout.evaluate((host) => Number((host as HTMLElement).dataset.completedCycles)), {
    timeout: 25_000,
    intervals: [250, 500, 1000],
  }).toBeGreaterThanOrEqual(1);
});

test("the caste figure animates the flyer's wings", async ({ page }) => {
  await page.goto("/notes/the-site-has-ants");
  const wing = page.locator('[data-nest-mode="castes"] [data-role="flyer"] .wing');
  await expect(wing).toHaveCSS("animation-name", "nest-scene-flap");
});

test("the note has a separate self-running colony that drains and resets", async ({ page }) => {
  test.setTimeout(150_000);
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
  page.on("console", (message) => {
    if (message.type() !== "error") return;
    const source = message.location().url;
    if (source.includes("/stream?session=")) return;
    pageErrors.push(message.text());
  });
  await page.goto("/notes/the-site-has-ants");
  const colony = page.locator('[data-live-figure="colony"]');
  await colony.scrollIntoViewIfNeeded();
  await expect(colony.locator("pre.colony-interior")).toBeAttached();
  await expect(colony.locator("pre.colony-interior b")).not.toHaveCount(0);
  const startingColor = await colony.locator("pre.colony-interior .t1").first().evaluate((cell) => getComputedStyle(cell).color);
  await page.locator("[data-cycle-theme]").click();
  await expect.poll(() => colony.locator("pre.colony-interior .t1").first().evaluate((cell) => getComputedStyle(cell).color)).not.toBe(startingColor);
  const sceneHasNoInternalLabels = await colony.locator("pre.colony-interior").textContent();
  expect(sceneHasNoInternalLabels).not.toMatch(/[a-z0-9]/i);
  await expect.poll(async () => {
    return Number(await colony.getAttribute("data-completed-cycles")) >= 2 && await colony.getAttribute("data-queen-home") === "true";
  }, {
    timeout: 140_000,
    intervals: [500, 1000, 2000],
  }).toBe(true);
  await expect(colony).toHaveAttribute("data-worship", "home");
  const contained = await colony.evaluate((host) => {
    const bounds = host.getBoundingClientRect();
    return [...host.querySelectorAll("pre.colony-interior, pre.colony-interior *")].every((node) => {
      const rect = node.getBoundingClientRect();
      return rect.width === 0 || (rect.left >= bounds.left - 1 && rect.right <= bounds.right + 1 && rect.top >= bounds.top - 1 && rect.bottom <= bounds.bottom + 1);
    });
  });
  expect(contained).toBe(true);
  expect(pageErrors).toEqual([]);
});

test("the worship queen returns before she appears in her chamber", async ({ page }) => {
  await page.goto("/?nest-debug");
  await page.locator(".nest-switch").click();
  await expect(page.locator("#nest-mock")).toBeVisible();
  const chamberQueen = page.locator("#nest-mock .nest-pre .t6");
  const pageQueen = page.locator(".nest-layer .nest-queen");
  await expect(chamberQueen.first()).toBeVisible();
  await page.evaluate(() => window.__nest!.startParty());

  await expect(pageQueen).toHaveClass(/dancing/);
  await expect(pageQueen.locator("svg")).toHaveCSS("width", "40px");
  await expect(pageQueen).toHaveClass(/crawling/, { timeout: 16_000 });
  await expect(chamberQueen).toHaveCount(0);
  await expect(pageQueen).toHaveCount(0, { timeout: 8_000 });
  expect(await page.locator(".panel-queen").count()).toBe(0);
  await expect(chamberQueen.first()).toBeVisible();
});



test("note ants face their travel direction and illustrate the game's combat cases", async ({ page }) => {
  const advance = await driveNoteFrames(page);
  await page.goto("/notes/the-site-has-ants");
  const fight = page.locator('[data-nest-mode="fight"]');
  await expect(fight.locator(".nest-ant")).toHaveCount(2);

  const main = fight.locator('.nest-ant[data-side="main"]');
  const pose = () => main.evaluate((node) => {
    const actor = node as unknown as SVGGElement;
    const { e: x, f: y } = actor.transform.baseVal.getItem(0).matrix;
    const { a, b } = actor.querySelector("g")!.transform.baseVal.getItem(0).matrix;
    return { x, y, a, b };
  });
  const before = await pose();
  await advance(160);
  const after = await pose();
  const dx = after.x - before.x, dy = after.y - before.y;
  const headAlignment = -(dx * after.a + dy * after.b) / Math.hypot(dx, dy);
  expect(headAlignment).toBeGreaterThan(0.8);

  await fight.evaluate((node) => {
    const host = node as HTMLElement;
    const results: Record<string, unknown> = {};
    const observer = new MutationObserver(() => {
      const { encounter, ...result } = JSON.parse(host.dataset.lastFight!);
      results[encounter] = result;
      host.dataset.observedFights = JSON.stringify(results);
      if (Object.keys(results).length === 4) observer.disconnect();
    });
    observer.observe(host, { attributes: true, attributeFilter: ["data-last-fight"] });
  });
  await advance(24_000);
  const outcomes = JSON.parse((await fight.getAttribute("data-observed-fights")) ?? "{}");
  expect(outcomes["guard-duel"]).toEqual({ odds: 0.6, winner: expect.stringMatching(/^(main|rival)$/) });
  expect(outcomes["flyer-duel"]).toEqual({ odds: 0.75, winner: expect.stringMatching(/^(main|rival)$/) });
  expect(outcomes["rival-group"]).toEqual({ power: 4, health: 4, winner: "rival" });
  expect(outcomes["main-group"]).toEqual({ power: 2, health: 2, winner: "main" });
});

test("the note mounts its six live colony boxes", async ({ page }) => {
  const advance = await driveNoteFrames(page);
  const errors: string[] = [];
  await page.addInitScript(() => {
    const samples: number[] = [];
    window.__nestResetSamples = samples;
    new MutationObserver((records) => records.forEach((record) => {
      const host = record.target;
      if (host instanceof HTMLElement && host.matches('[data-live-figure="nest"]') && host.dataset.eventState === "reset") {
        samples.push(host.querySelector(".nest-scene__stage > svg")?.childElementCount || 0);
      }
    })).observe(document, { subtree: true, attributes: true, attributeFilter: ["data-event-state"] });
  });
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() !== "error") return;
    const source = message.location().url;
    // The local app shell keeps a native EventSource open; its reconnect transport is not a note error.
    if (source.includes("/stream?session=")) return;
    errors.push(message.text());
  });
  await page.goto("/notes/the-site-has-ants");
  await expect(page.locator(".nest-scene")).toHaveCount(6);
  const hosts = page.locator('[data-live-figure="nest"]');
  await advance(45_000);
  await expect.poll(async () => {
    await advance(400);
    return hosts.evaluateAll((els) => els.map((el, index) => {
      const host = el as HTMLElement;
      return Number(host.dataset.completedCycles) >= 2 &&
        host.dataset.eventState !== "reset" &&
        (index > 1 || host.dataset.trailLaid === "true") &&
        host.querySelectorAll(".nest-scene__actors").length === 1 &&
        host.querySelectorAll(".nest-ant").length >= 2;
    }));
  }, { timeout: 25_000 }).toEqual([true, true, true, true, true, true]);

  const reports = await hosts.evaluateAll((els) => els.map((el) => {
    const host = el as HTMLElement;
    const stage = host.querySelector(".nest-scene__stage")!;
    const box = host.getBoundingClientRect();
    const stageBox = stage.getBoundingClientRect();
    const actors = [...host.querySelectorAll(".nest-ant")];
    const actorsContained = actors.every((actor) => {
      const rect = actor.getBoundingClientRect();
      return rect.left >= stageBox.left - 1 && rect.top >= stageBox.top - 1 &&
        rect.right <= stageBox.right + 1 && rect.bottom <= stageBox.bottom + 1;
    });
    return {
      mode: host.dataset.nestMode,
      cycles: Number(host.dataset.completedCycles),
      resets: Number(host.dataset.resetCount),
      rules: host.dataset.lastRulesUsed?.split(" ").filter(Boolean),
      labels: host.querySelectorAll(".nest-scene__head,.nest-scene__hint,.nest-scene__label").length,
      visibleActors: actors.length,
      sceneLayers: host.querySelectorAll(".nest-scene__actors").length,
      sentences: host.querySelectorAll(".nest-scene__sentence").length,
      homeActorsHidden: actors.filter((actor) => actor.classList.contains("inside-mound")).every((actor) => getComputedStyle(actor).visibility === "hidden"),
      rivalLettersBanked: Number(host.dataset.rivalLettersBanked || 0),
      storesSeen: Number(host.dataset.maxStoresSeen || 0),
      storeGlyphs: host.querySelectorAll(".nest-scene__stored-food").length,
      trails: host.querySelectorAll(".nest-scene__trail").length,
      floorLines: host.querySelectorAll(".nest-scene__floor").length,
      queenCount: actors.filter((actor) => actor.getAttribute("data-role") === "queen").length,
      rivalGuards: actors.filter((actor) => actor.getAttribute("data-role") === "rival-guard").length,
      fighterWidths: actors.filter((actor) => ["soldier", "rival-guard"].includes(actor.getAttribute("data-role") || "")).map((actor) => getComputedStyle(actor.querySelector("svg")!).width),
      rivalColor: getComputedStyle(host.querySelector(".nest-scene")!).getPropertyValue("--nest-rival").trim(),
      trailDashed: [...host.querySelectorAll(".nest-scene__trail")].every((trail) => getComputedStyle(trail).strokeDasharray !== "none"),
      trailCurved: [...host.querySelectorAll(".nest-scene__trail")].every((trail) => {
        const length = (trail as SVGPathElement).getTotalLength();
        if (!length) return false;
        const start = (trail as SVGPathElement).getPointAtLength(0);
        const middle = (trail as SVGPathElement).getPointAtLength(length / 2);
        const end = (trail as SVGPathElement).getPointAtLength(length);
        const chord = Math.hypot(end.x - start.x, end.y - start.y) || 1;
        return Math.abs((end.x - start.x) * (start.y - middle.y) - (start.x - middle.x) * (end.y - start.y)) / chord > 2;
      }),
      trailRouteSteps: Number(host.dataset.trailRouteSteps || 0),
      lastFight: host.dataset.lastFight ? JSON.parse(host.dataset.lastFight) : null,
      contained: actorsContained && stageBox.left >= box.left && stageBox.right <= box.right,
    };
  }));
  expect(reports.map((report) => report.mode)).toEqual(["theft", "colony", "worship", "rival", "fight", "castes"]);
  expect(reports.every((report) => report.cycles >= 2 && report.resets >= 2 && report.visibleActors >= 2 && report.sceneLayers === 1 && report.labels === 0 && report.contained && report.homeActorsHidden)).toBe(true);
  expect(reports[0].sentences).toBe(1);
  expect(reports[1].sentences).toBe(1);
  expect(reports[2].sentences).toBe(0);
  expect(reports[3].sentences).toBe(1);
  expect(reports[4].sentences).toBe(0);
  expect(reports[5].sentences).toBe(0);
  expect(reports[0].rules).toEqual(expect.arrayContaining(["stepMovement", "roleSpeed", "foodShares"]));
  expect(reports[1].rules).toEqual(expect.arrayContaining(["stepMovement", "foodShares", "advanceBuild"]));
  expect(reports[2].rules).toEqual(expect.arrayContaining(["stepMovement", "worshipReturnAt", "storeCapacity"]));
  expect(reports[3].rules).toEqual(expect.arrayContaining(["advanceBuild", "foodShares", "roleSpeed"]));
  expect(reports[3].rivalLettersBanked).toBeGreaterThanOrEqual(8);
  expect(reports[3].queenCount).toBe(0);
  expect(reports.slice(0, 2).every((report) => report.floorLines === 0 && report.trailDashed && report.trailCurved)).toBe(true);
  expect(await page.evaluate(() => window.__nestResetSamples!.length > 0 && window.__nestResetSamples!.every((children: number) => children > 0))).toBe(true);
  expect(reports[0].storesSeen).toBeGreaterThan(0);
  expect(reports[1].storesSeen).toBeGreaterThan(0);
  expect(reports[2].storesSeen).toBeGreaterThan(0);
  expect(reports.every((report) => report.storeGlyphs === 0)).toBe(true);
  expect(reports[3].trails).toBe(2);
  expect(reports[3].trailRouteSteps).toBeGreaterThan(0);
  expect(reports[4].trailRouteSteps).toBeGreaterThan(0);
  expect(["main", "rival"]).toContain(reports[4].lastFight?.winner);
  expect(reports[4].queenCount).toBe(0);
  expect(reports[4].floorLines).toBe(0);
  expect(new Set(reports[4].fighterWidths).size).toBeLessThanOrEqual(1);
  expect(reports[4].rivalColor).toMatch(/#a33b3b|#e08a8a/i);
  expect(reports[5].queenCount).toBe(1);
  expect(reports[5].rivalGuards).toBe(1);
  expect(reports[5].rules).toEqual(expect.arrayContaining(["stepMovement", "roleSpeed"]));

  const colors = await page.evaluate(() => {
    const root = document.documentElement;
    const stage = document.querySelector(".nest-scene__stage")!;
    root.setAttribute("data-color-scheme", "light");
    const light = getComputedStyle(stage).backgroundColor;
    root.setAttribute("data-color-scheme", "dark");
    const dark = getComputedStyle(stage).backgroundColor;
    return { light, dark };
  });
  expect(colors.dark).not.toBe(colors.light);
  expect(errors).toEqual([]);

  // The colony opens in place, and the figures step aside so the page is the ants' alone.
  await page.getByRole("link", { name: "Play the colony" }).click();
  await expect(page).toHaveURL(/\/notes\/the-site-has-ants/);
  await expect(page.locator("html")).toHaveAttribute("data-nest-open", "");
  await expect(page.locator('[data-live-figure="nest"]').first()).toBeHidden();
  await expect(page.locator(".nest-still").first()).toBeVisible();
});
});
