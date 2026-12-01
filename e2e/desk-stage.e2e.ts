import { expect, test } from "@playwright/test";

test("Desk view loads its scene on click and releases the single live page on exit", async ({ page }) => {
  const sceneRequests: string[] = [];
  page.on("request", (request) => {
    const path = new URL(request.url()).pathname;
    if (/desk-stage(?:-scene\.js|\.css|\/)/.test(path)) sceneRequests.push(path);
  });
  await page.emulateMedia({ reducedMotion: "reduce" });
  const response = await page.goto("/");
  expect(await response?.text()).not.toMatch(/desk-stage-scene\.js|desk-stage\.css|\/assets\/desk-stage\/|data-m=/);
  const toggle = page.locator("[data-desk-stage-toggle]").first();
  await toggle.hover();
  await toggle.focus();
  await page.waitForLoadState("networkidle");
  expect(sceneRequests).toEqual([]);
  await expect(page.locator(".desk-stage > i")).toHaveCount(0);

  const original = await page.locator(".desk-stage__page").elementHandle();
  const stage = page.locator("[data-desk-stage]");
  await toggle.click();
  await expect(stage).toHaveAttribute("data-view", "out");
  expect(sceneRequests).toContain("/scripts/desk-stage-scene.js");
  expect(sceneRequests).toContain("/scripts/desk-stage.css");
  expect(sceneRequests).toContain("/assets/desk-stage/day/fabric.webp");
  // the room is CSS 3D: planes beside the page in a fixed draw order, and no canvas
  await expect(page.locator(".desk-stage canvas")).toHaveCount(0);
  expect(await page.locator(".desk-stage > i[data-part=chair]").count()).toBeGreaterThan(40);
  expect(await page.locator(".desk-stage__title").count()).toBeGreaterThan(8);   // titles from /reading
  await page.keyboard.press("Escape");
  await expect(stage).toHaveAttribute("data-view", "flat");
  expect(await original?.evaluate((element) => element === document.querySelector(".desk-stage__page"))).toBe(true);
  await expect(page.locator(".desk-stage > i, link[href$='desk-stage.css']")).toHaveCount(0);

  await toggle.click();
  await expect(stage).toHaveAttribute("data-view", "out");
  await page.setViewportSize({ width: 420, height: 800 });
  await expect(stage).toHaveAttribute("data-view", "flat");
  await expect(toggle).toBeHidden();
});

test("the monitor uses the same viewport and live page through drag and return", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const stage = page.locator("[data-desk-stage]");
  const live = page.locator(".desk-stage__page");
  await live.evaluate((node) => {
    const input = document.createElement("input");
    input.value = "state survives";
    input.id = "desk-stage-state";
    node.append(input);
    const root = node.parentElement!;
    new MutationObserver((_, observer) => {
      if (root.dataset.view !== "in") return;
      const rect = node.getBoundingClientRect();
      root.dataset.inRect = JSON.stringify([rect.left, rect.top, rect.width, rect.height]);
      observer.disconnect();
    }).observe(root, { attributeFilter: ["data-view"] });
  });
  await page.locator("[data-desk-stage-toggle]").first().click();
  await expect(stage).toHaveAttribute("data-view", "out");
  await expect(stage).toHaveAttribute("data-idle", "");
  const rect = JSON.parse((await stage.getAttribute("data-in-rect"))!);
  const viewport = page.viewportSize()!;
  [0, 0, viewport.width, viewport.height].forEach((value, index) => {
    expect(rect[index]).toBeCloseTo(value, 0);
  });

  const scheme = await page.locator("html").getAttribute("data-color-scheme");
  const lampPoint = await page.locator(".desk-stage > i[data-part=lamp]").evaluateAll((facets) => {
    for (const facet of facets) {
      const r = facet.getBoundingClientRect();
      const x = r.x + r.width / 2;
      const y = r.y + r.height / 2;
      if (r.width > 2 && r.height > 2) return { x, y };
    }
    return null;
  });
  expect(lampPoint).not.toBeNull();
  await page.mouse.click(lampPoint!.x, lampPoint!.y);
  await expect.poll(() => page.locator("html").getAttribute("data-color-scheme")).not.toBe(scheme);
  await expect(stage).toHaveAttribute("data-view", "out");

  const before = (await live.boundingBox())!;
  // the glass keeps one shape, sixteen by ten, whatever the window's shape is
  expect(before.width / before.height).toBeGreaterThan(1.5);
  expect(before.width / before.height).toBeLessThan(1.7);
  await page.mouse.click(before.x + before.width / 2, before.y + before.height / 2);
  await expect(stage).toHaveAttribute("data-view", "flat");
  await expect(page.locator("#desk-stage-state")).toHaveValue("state survives");
});

test("the camera leans toward the pointer, and a scroll goes back to the page", async ({ page }) => {
  await page.goto("/");
  const stage = page.locator("[data-desk-stage]");
  await page.locator("[data-desk-stage-toggle]").first().click();
  await expect(stage).toHaveAttribute("data-idle", "", { timeout: 10_000 });
  const viewport = page.viewportSize()!;
  const chair = async () => (await page.locator(".desk-stage > i[data-m=back-light]").boundingBox())!.x;
  await page.mouse.move(viewport.width * 0.5, viewport.height * 0.5);
  await page.waitForTimeout(900);
  const centred = await chair();
  await page.mouse.move(viewport.width * 0.04, viewport.height * 0.5, { steps: 4 });
  await expect.poll(async () => Math.abs((await chair()) - centred), { timeout: 6_000 }).toBeGreaterThan(6);
  await page.mouse.wheel(0, 120);
  await expect(stage).toHaveAttribute("data-view", "flat", { timeout: 6_000 });
});

test("a slow first load marks the button busy at once and still ends in the camera move", async ({ page }) => {
  // the scene script is held back, as on a cold cache over a slow connection
  await page.route(/desk-stage-scene\.js/, async (route) => { await new Promise((done) => setTimeout(done, 900)); await route.continue(); });
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  const toggle = page.locator("[data-desk-stage-toggle]").first();
  const stage = page.locator("[data-desk-stage]");
  await page.evaluate(() => {
    const seen = ((window as unknown as { __poses: Set<string> }).__poses = new Set<string>());
    const pane = document.querySelector<HTMLElement>(".desk-stage__page")!;
    const tick = () => { if (document.querySelector("[data-desk-stage]")?.getAttribute("data-view") === "out") seen.add(pane.style.transform); requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  });
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-busy", "true", { timeout: 300 });
  await expect(page.locator("html")).toHaveAttribute("data-desk-stage-loading", "");
  await expect(stage).toHaveAttribute("data-view", "flat");
  await expect(stage).toHaveAttribute("data-idle", "", { timeout: 10_000 });
  await expect(toggle).not.toHaveAttribute("aria-busy", "true");
  await expect(page.locator("html")).not.toHaveAttribute("data-desk-stage-loading", "");
  // A jump to the room writes the camera once; the move writes it every frame for 1.6 seconds. The
  // count of frames is the machine's: a shared CI runner drew 10 to 12 of them, so the bar is only
  // that the camera took several poses, which a jump never does.
  expect(await page.evaluate(() => (window as unknown as { __poses: Set<string> }).__poses.size)).toBeGreaterThan(4);
});


test("the chair is clear from the click until the camera has begun to move", async ({ page }) => {
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  // Every animation frame from the click on: the view, and how solid the chair is. The chair is
  // drawn over the page, so if it is solid before the view is out it stands on the flat page.
  await page.evaluate(() => {
    const samples: { view: string; opacity: number; since: number }[] = [];
    (window as unknown as { __chair: typeof samples }).__chair = samples;
    let out = 0;
    const tick = (now: number) => {
      const stage = document.querySelector<HTMLElement>("[data-desk-stage]")!, chair = stage.querySelector("i[data-part=chair]");
      const view = stage.dataset.view || "flat";
      if (view === "out" && !out) out = now;
      if (chair) samples.push({ view, opacity: Number(getComputedStyle(chair).opacity), since: out ? now - out : -1 });
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  await page.locator("[data-desk-stage-toggle]").first().click();
  await expect(page.locator("[data-desk-stage]")).toHaveAttribute("data-idle", "", { timeout: 20_000 });
  const samples = await page.evaluate(() => (window as unknown as { __chair: { view: string; opacity: number; since: number }[] }).__chair);
  // The claim is about every frame that was drawn, so it holds at any frame rate. The fade starts
  // half a second into the move; 300 ms leaves room for a late frame.
  const early = samples.filter((s) => s.view !== "out" || s.since < 300);
  expect(early.length).toBeGreaterThan(0);
  expect(early.filter((s) => s.opacity > 0)).toEqual([]);
  expect(samples[samples.length - 1].opacity).toBe(1);      // and at rest it is whole
});

test("nothing jumps where the camera comes to rest or where the way back in begins", async ({ page }) => {
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  // One sample per camera write and per idle toggle, not one per animation frame. The scene writes the
  // page transform in its own animation frame; a parallel sampler can be starved on a loaded machine
  // and miss the whole move, which reads as a jump that never happened. A MutationObserver runs after
  // every write, so the boundary is always sampled on both sides.
  await page.evaluate(() => {
    type Sample = { view: string; idle: boolean; ry: number; spray: string; cloud: string; steam: number };
    const samples: Sample[] = [];
    (window as unknown as { __rest: Sample[] }).__rest = samples;
    const stage = document.querySelector<HTMLElement>("[data-desk-stage]")!, pageEl = stage.querySelector<HTMLElement>(".desk-stage__page")!;
    const snap = () => {
      const turn = /rotateY\(([-\d.e]+)deg\)/.exec(pageEl.style.transform);
      const pose = (sel: string) => { const n = stage.querySelector(sel); return n ? getComputedStyle(n).transform : "none"; };
      const steam = Math.max(0, ...Array.from(stage.querySelectorAll(".desk-stage__steam b"), (b) => Number(getComputedStyle(b).opacity)));
      samples.push({ view: stage.dataset.view || "flat", idle: stage.hasAttribute("data-idle"), ry: turn ? Number(turn[1]) : 0, spray: pose(".desk-stage__spray"), cloud: pose("[data-m=cloud]"), steam });
    };
    new MutationObserver(snap).observe(pageEl, { attributes: true, attributeFilter: ["style"] });
    new MutationObserver(snap).observe(stage, { attributes: true, attributeFilter: ["data-idle"] });
    snap();
  });
  const size = page.viewportSize()!;
  await page.locator("[data-desk-stage-toggle]").first().click();
  // the pointer comes to rest well to one side while the camera is still on its way out
  await expect(page.locator("[data-desk-stage]")).toHaveAttribute("data-view", "out", { timeout: 20_000 });
  await page.mouse.move(size.width - 40, size.height * 0.3, { steps: 3 });
  await expect(page.locator("[data-desk-stage]")).toHaveAttribute("data-idle", "", { timeout: 20_000 });
  // long enough for the camera to have leaned over toward the pointer
  await expect.poll(() => page.evaluate(() => (window as unknown as { __rest: { ry: number }[] }).__rest.at(-1)!.ry), { timeout: 15_000 }).toBeGreaterThan(-8);
  await page.keyboard.press("Escape");
  await expect(page.locator("[data-desk-stage]")).toHaveAttribute("data-view", "flat", { timeout: 20_000 });
  const samples = await page.evaluate(() => (window as unknown as { __rest: { view: string; idle: boolean; ry: number; spray: string; cloud: string; steam: number }[] }).__rest);
  const still = (pose: string) => pose === "none" || /^matrix\(1, 0, 0, 1, 0, 0\)$/.test(pose);
  const rest = samples.findIndex((s) => s.idle), first = samples[rest];
  // on the first frame at rest the leaves, the clouds and the steam are where they were painted
  expect(still(first.spray)).toBe(true);
  expect(still(first.cloud)).toBe(true);
  expect(first.steam).toBeLessThan(0.1);
  // The observer samples every write, so the idle toggle is compared with the move's own final pose.
  // Anything near the resting yaw (eleven degrees) would be a snap back to rest; one degree is far
  // below that and above float noise in the transform string.
  expect(Math.abs(first.ry - samples[rest - 1].ry)).toBeLessThan(1);
  // on the first frame of the way in the camera is still where it had leaned to
  const back = samples.findIndex((s, i) => i > rest && !s.idle);
  expect(samples[back - 1].ry).toBeGreaterThan(-8);
  expect(Math.abs(samples[back].ry - samples[back - 1].ry)).toBeLessThan(1);
});

test("the lamp turns the room to night and back: the light map, the cat awake, the dog asleep", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => document.documentElement.setAttribute("data-color-scheme", "light"));
  const stage = page.locator("[data-desk-stage]");
  await page.locator("[data-desk-stage-toggle]").first().click();
  await expect(stage).toHaveAttribute("data-idle", "", { timeout: 15000 });
  // by day the night pieces are there and clear, and the map does not blend
  const room = () => stage.evaluate((root) => {
    const map = root.querySelector<HTMLElement>(':scope > i[data-m="night"]')!;
    const style = (m: string) => getComputedStyle(root.querySelector(`[data-m="${m}"]`)!);
    return {
      night: root.hasAttribute("data-night"), map: Number(map.style.opacity), blend: getComputedStyle(map).mixBlendMode,
      filters: [...root.querySelectorAll(":scope > i")].filter((n) => getComputedStyle(n).filter !== "none").length,
      eyes: root.querySelector<HTMLElement>('[data-m="cat-eyes"]')!.parentElement!.style.opacity, catZ: style("cat-z").visibility, dogZ: style("dog-z").animationName, bone: style("dog-bone").opacity,
    };
  });
  expect(await room()).toEqual({ night: false, map: 0, blend: "normal", filters: 0, eyes: "0", catZ: "visible", dogZ: "none", bone: "1" });
  const lamp = async () => {
    const point = await page.locator(".desk-stage > i[data-part=lamp]").evaluateAll((facets) => {
      for (const facet of facets) { const r = facet.getBoundingClientRect(); if (r.width > 2 && r.height > 2) return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }
      return null;
    });
    await page.mouse.click(point!.x, point!.y);
  };
  // The turn is a fade the scene writes, so it is waited for in time and never counted in frames.
  await lamp();
  await expect.poll(async () => (await room()).map, { timeout: 4000 }).toBe(1);
  expect(await room()).toEqual({ night: true, map: 1, blend: "multiply", filters: 0, eyes: "1", catZ: "hidden", dogZ: "desk-zzz", bone: "0" });
  await expect(page.locator("html")).toHaveAttribute("data-color-scheme", "dark");
  await lamp();
  await expect.poll(async () => (await room()).map, { timeout: 4000 }).toBe(0);
  // the map is clear again but keeps its blend: taking it off dropped other planes for a frame
  expect(await room()).toEqual({ night: false, map: 0, blend: "multiply", filters: 0, eyes: "0", catZ: "visible", dogZ: "none", bone: "1" });
});
