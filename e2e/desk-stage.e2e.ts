import { expect, test } from "@playwright/test";

test("Desk view loads its scene on click and releases the single live page on exit", async ({ page }) => {
  const sceneRequests: string[] = [];
  page.on("request", (request) => {
    const path = new URL(request.url()).pathname;
    if (/desk-stage(?:-(?:scene|webgl)\.js|\.css|\/)/.test(path)) sceneRequests.push(path);
  });
  await page.emulateMedia({ reducedMotion: "reduce" });
  const response = await page.goto("/");
  expect(await response?.text()).not.toMatch(/desk-stage-(?:scene|webgl)\.js|desk-stage\.css|\/assets\/desk-stage\/|desk-stage__rig/);
  const toggle = page.locator("[data-desk-stage-toggle]").first();
  await toggle.hover();
  await toggle.focus();
  await page.waitForLoadState("networkidle");
  expect(sceneRequests).toEqual([]);
  await expect(page.locator(".desk-stage__rig")).toHaveCount(0);

  const original = await page.locator(".desk-stage__page").elementHandle();
  const stage = page.locator("[data-desk-stage]");
  await toggle.click();
  await expect(stage).toHaveAttribute("data-view", "out");
  expect(sceneRequests).toContain("/scripts/desk-stage-webgl.js");
  expect(sceneRequests).toContain("/scripts/desk-stage-scene.js");
  expect(sceneRequests).toContain("/scripts/desk-stage.css");
  const canvas = page.locator("canvas.desk-stage__rig");
  await expect(canvas).toBeVisible();
  expect(await canvas.evaluate((element) => {
    const gl = (element as HTMLCanvasElement).getContext("webgl");
    return gl?.getParameter(gl.DEPTH_BITS) ?? 0;
  })).toBeGreaterThan(0);
  await page.keyboard.press("Escape");
  await expect(stage).toHaveAttribute("data-view", "flat");
  expect(await original?.evaluate((element) => element === document.querySelector(".desk-stage__page"))).toBe(true);
  await expect(page.locator(".desk-stage__rig, link[href$='desk-stage.css']")).toHaveCount(0);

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
  const lampPoint = await page.locator("[data-part=shade] .desk-stage__facet").evaluateAll((facets) => {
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

  const screen = () => live.boundingBox();
  const before = (await screen())!;
  await page.mouse.move(viewport.width * .85, viewport.height * .63);
  await page.mouse.down();
  await page.mouse.move(viewport.width * .62, viewport.height * .57, { steps: 5 });
  await expect.poll(async () => (await screen())!.x).not.toBeCloseTo(before.x, 0);
  await page.mouse.up();
  await expect.poll(async () => (await screen())!.x).toBeCloseTo(before.x, 0);
  await page.mouse.click(before.x + before.width / 2, before.y + before.height / 2);
  await expect(stage).toHaveAttribute("data-view", "flat");
  await expect(page.locator("#desk-stage-state")).toHaveValue("state survives");
});
