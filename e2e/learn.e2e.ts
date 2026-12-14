// e2e/learn.e2e.ts: the hidden /learn page. Reached only from the terminal, noindex, absent from the sitemap and search,
// with the shell panes tucked away, and the map inside it reads the #quest= and #stop= deep links.
import { test, expect, type Locator, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

type Quest = { id: string; stops: string[]; order: number; stage: number; done: boolean; region: number; pos?: [number, number] };
declare const QUESTS: Quest[];
declare const sel: { t: string; id?: string; i?: number };
declare const PROG: Record<string, Set<number>>;
declare function origin(): { vx: number; vy: number; z: number };
declare const V: { z: number; cx: number; cy: number };
declare const S: number;
declare function selectRegion(n: number): void;
declare function selectQuest(id: string): void;
declare function selectStop(id: string, i: number): void;
declare function persist(): void;
declare const Guild: { finishedRegion(questId: string): string; xp(): number; codeOf(b: unknown): string; bundle(): { objectives: Record<string, number[]> }; parseBundle(text: string): unknown; applyBundle(bd: unknown): void; shortBadgeCode(r: unknown, bd: unknown): Promise<string>; badgeFromShort(code: string): Promise<{ r?: unknown; bd?: { progress: Record<string, number[]>; runes: Record<string, number>; earned: Record<string, string> }; why?: string }> };

const frameOf = async (page: Page) => {
  const handle = await page.locator("#learn-frame").elementHandle();
  const frame = await handle!.contentFrame();
  await frame!.evaluate(() => (window as unknown as { qmReady: Promise<void> }).qmReady);
  return frame!;
};

/* Stepping by hand covers a line only after it has stayed up as long as a reader needs (3 s is the longest), so a test that wants coverage waits like one. */
async function nextLine(book: Locator) {
  await expect(book.locator(".bk__sheet")).toHaveAttribute("aria-busy", "false");
  // Move the frame's clock forward instead of sleeping, so the dwell costs no test time.
  await book.evaluate(() => {
    const w = window as unknown as { __skip?: (ms: number) => void };
    if (!w.__skip) {
      const real = performance.now.bind(performance);
      let off = 0;
      performance.now = () => real() + off;
      w.__skip = (ms) => { off += ms; };
    }
    w.__skip(3100);
  });
  await book.getByRole("button", { name: "Next line", exact: true }).click();
}

test("learn is public: indexable, in the sitemap and in search, and still opens from the terminal", async ({ page, request }) => {
  const res = await page.request.get("/learn");
  expect(res.status()).toBe(200);
  expect(await res.text()).not.toContain("noindex");
  expect(await (await request.get("/sitemap.xml")).text()).toMatch(/\/learn\/?<\/loc>/);
  expect(await (await request.get("/search.json")).text()).toContain('"/learn"');
  // the map's own files stay out of search: the page is the entry, the iframe's files are not pages
  expect(await (await request.get("/learn-map/map.html")).headers()["x-robots-tag"]).toContain("noindex");
  expect((await request.get("/learn-map/..%2Fsrc%2Fserver.ts")).status()).toBe(404);

  await page.goto("/");
  await expect(page.locator(".console__cmd")).toBeAttached();
  await page.keyboard.press("Control+`");
  // The terminal offers no learn link. The sidebar dock does list Learn under About, so the check is scoped to the console.
  await expect(page.locator('[data-surface="console"]').getByRole("link", { name: /learn/i })).toHaveCount(0);
  await page.locator('.console__cmd').fill("help");
  await page.locator('.console__cmd').press("Enter");
  await expect(page.locator('[data-surface="console"]')).not.toContainText("open the learning map");
  await page.locator('.console__cmd').fill("learn");
  await page.locator('.console__cmd').press("Enter");
  await expect(page).toHaveURL(/\/learn$/);
  await expect(page.locator('.tab-bar a[href="/learn"]')).toBeVisible();
});

test("the shell steps aside on arrival, the top bar has no sidebar toggles, and the rail can still bring navigation back", async ({ page }) => {
  await page.goto("/learn");
  const shell = page.locator(".app-shell");
  await expect(shell).toHaveAttribute("data-rail-collapsed", "true");
  await expect(shell).toHaveAttribute("data-aside-hidden", "true");
  await expect(shell).toHaveAttribute("data-console-hidden", "true");
  await expect(page.locator(".app-shell__aside")).toBeHidden();
  await expect(page.locator('.app-shell__topbar [data-shell="rail-toggle"]')).toBeHidden();
  await expect(page.locator('.app-shell__topbar [data-shell="aside-toggle"]')).toBeHidden();
  await page.locator('[data-shell="rail-toggle"]').first().click();
  await expect(shell).toHaveAttribute("data-rail-collapsed", "false");
  await expect(page.locator('.tab-bar a.tab[href="/learn"]')).toContainText("Learn AI with me");
  const gap = await page.evaluate(() => {
    const frame = document.getElementById("learn-frame")!.getBoundingClientRect(), status = document.querySelector(".app-shell__status")!.getBoundingClientRect();
    return Math.round(status.top - frame.bottom);
  });
  expect(gap, "the map runs down to the status bar").toBeLessThanOrEqual(1);
});

test("the fit control zooms out to the whole island in the space beside the panel", async ({ page }) => {
  await page.goto("/learn#quest=ai-teammate-never-asks-questions");
  const frame = await frameOf(page);
  const fit = frame.getByRole("button", { name: "Zoom out to the whole island" });
  await fit.click();
  await expect.poll(() => frame.evaluate(() => [V.z, Math.round(V.cx), Math.round(V.cy)])).toEqual([2, 100, 80]);
  await page.waitForTimeout(700); // the pan eases in over its last frames, so measure after it stops
  // every quest marker sits on the island, so all of them being on screen right of the panel is what
  // "the whole island beside the panel" means in practice
  const bounds = await frame.evaluate(() => {
    const { vx, vy } = origin(), z = V.z, x = (wx: number) => (wx - vx) * z * S, y = (wy: number) => (wy - vy) * z * S;
    const xs = QUESTS.map((q) => x(q.pos![0])), ys = QUESTS.map((q) => y(q.pos![1]));
    return { centreX: x(100), marks: { l: Math.min(...xs), r: Math.max(...xs), t: Math.min(...ys), b: Math.max(...ys) }, w: innerWidth, h: innerHeight };
  });
  const centre = 384 + (bounds.w - 384) / 2;
  expect(Math.abs(bounds.centreX - centre)).toBeLessThan(60);
  expect(bounds.marks.l).toBeGreaterThan(384);
  expect(bounds.marks.r).toBeLessThan(bounds.w);
  // the widest level is a fixed zoom, so a short window may clip the top pin by a few pixels
  expect(bounds.marks.t).toBeGreaterThan(-60);
  expect(bounds.marks.b).toBeLessThan(bounds.h + 60);
});

test("the wheel zooms in and out in even steps, without a jump when a level swaps", async ({ page }) => {
  await page.goto("/learn#quest=start-here");
  const frame = await frameOf(page);
  await page.waitForTimeout(900);
  const run = (deltaY: number) => frame.evaluate(async (dy) => {
    const stage = document.querySelector<HTMLElement>("#stage")!;
    const px = () => +(new DOMMatrix(getComputedStyle(stage).transform).a * V.z).toFixed(3);
    const samples: number[] = [px()];
    for (let i = 0; i < 6; i++) {
      stage.dispatchEvent(new WheelEvent("wheel", { deltaY: dy, clientX: 900, clientY: 400, cancelable: true }));
      await new Promise(requestAnimationFrame);
      samples.push(px());
    }
    const until = performance.now() + 360;
    while (performance.now() < until) { await new Promise(requestAnimationFrame); samples.push(px()); }
    return samples;
  }, deltaY);
  const out = await run(100);
  const down = out.slice(1).map((v, i) => v / out[i]!);
  expect(Math.max(...down), "zooming out never grows the map").toBeLessThanOrEqual(1.001);
  expect(Math.min(...down), "no wheel frame drops more than a fifth").toBeGreaterThanOrEqual(0.8);
  expect(out.at(-1)!).toBeLessThan(out[0]!);
  // The quest opens at Stops, past where a hand zoom may go in. Zoom out once more so that zooming
  // in has room to grow without meeting the Landmark cap, where the map would settle back.
  await run(100);
  const back = await run(-100);
  const up = back.slice(1).map((v, i) => v / back[i]!);
  expect(Math.min(...up), "zooming in never shrinks the map").toBeGreaterThanOrEqual(0.999);
  expect(Math.max(...up), "no wheel frame jumps more than a quarter").toBeLessThanOrEqual(1.25);
  expect(back.at(-1)!).toBeGreaterThan(back[0]!);
});

test("wheel zoom-out keeps the map stage full screen and shows only available zoom steps", async ({ page }) => {
  await page.goto("/learn#quest=start-here");
  const frame = await frameOf(page);
  await page.waitForTimeout(900);
  expect(await frame.locator(".zlevels i:visible").count()).toBe(4);
  await frame.evaluate(async () => {
    const stage = document.querySelector<HTMLElement>("#stage")!;
    for (let i = 0; i < 6; i++) {
      stage.dispatchEvent(new WheelEvent("wheel", { deltaY: 100, clientX: 900, clientY: 400, cancelable: true }));
      await new Promise(requestAnimationFrame);
      const rect = stage.getBoundingClientRect();
      if (rect.left > 0 || rect.top > 0 || rect.right < innerWidth || rect.bottom < innerHeight)
        throw new Error("The map stage shrank inside the viewport during wheel zoom-out");
    }
  });
  await expect.poll(() => frame.evaluate(() => V.z)).toBe(4);
});

test("#quest=<id> and #stop=<id>.<n> fly to the place on load", async ({ page }) => {
  await page.goto("/learn");
  const quest = await (await frameOf(page)).evaluate(() => QUESTS.find((q) => q.stops.length >= 2)!);
  await page.goto(`/learn#quest=${quest.id}`);
  let frame = await frameOf(page);
  await expect.poll(() => frame.evaluate(() => sel.t + ":" + sel.id)).toBe(`quest:${quest.id}`);

  await page.goto(`/learn#stop=${quest.id}.2`);
  frame = await frameOf(page);
  await expect.poll(() => frame.evaluate(() => sel.t + ":" + sel.id + ":" + sel.i)).toBe(`stop:${quest.id}:1`);

  await page.goto("/learn#quest=no-such-quest");
  frame = await frameOf(page);
  expect(await frame.evaluate(() => sel.t)).not.toBe("quest");
});

test("small wheel deltas accumulate into a continuous zoom before the map snaps crisp", async ({ page }) => {
  await page.goto("/learn");
  const frame = await frameOf(page);
  const scales = await frame.evaluate(async () => {
    const stage = document.querySelector<HTMLElement>("#stage")!;
    const samples = [];
    for (let i = 0; i < 5; i++) {
      stage.dispatchEvent(new WheelEvent("wheel", { deltaY: -15, clientX: 700, clientY: 320, cancelable: true }));
      await new Promise(requestAnimationFrame);
      samples.push(new DOMMatrix(getComputedStyle(stage).transform).a);
    }
    return samples;
  });
  expect(scales[0]).toBeGreaterThan(1);
  for (let i = 1; i < scales.length; i++) expect(scales[i]).toBeGreaterThan(scales[i - 1]!);
  await expect.poll(() => frame.evaluate(() => V.z)).toBe(3);
  await expect(frame.locator("#stage")).toHaveCSS("transform", "none");
});

const FLAVORS = ["sourdough", "baguette", "brioche"] as const;
const SCHEMES = ["light", "dark"] as const;
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
declare function artKey(): string;

async function setShellTheme(page: Page, flavor: string, scheme: string) {
  await page.evaluate(([f, c]) => {
    document.documentElement.setAttribute("data-theme", f!);
    document.documentElement.setAttribute("data-color-scheme", c!);
  }, [flavor, scheme]);
  const frame = await frameOf(page);
  await expect.poll(() => frame.evaluate(() => artKey())).toBe(`${flavor}-${scheme}`);
  await page.waitForTimeout(300);
  return frame;
}

for (const flavor of FLAVORS) {
  for (const scheme of SCHEMES) {
    test(`the map follows the shell: ${flavor} ${scheme}, and passes WCAG 2.2 AA`, async ({ page }) => {
      await page.goto("/learn");
      const frame = await setShellTheme(page, flavor, scheme);
      const bg = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--color-bg").trim());
      expect(await frame.evaluate(() => document.documentElement.style.getPropertyValue("--color-bg").trim())).toBe(bg);
      expect(await frame.evaluate(() => [document.documentElement.dataset.theme, document.documentElement.dataset.colorScheme])).toEqual([flavor, scheme]);
      const scan = await new AxeBuilder({ page }).withTags(TAGS).analyze();
      expect(scan.passes.length, "an empty scan proves nothing").toBeGreaterThan(0);
      expect(scan.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).slice(0, 3).join(" | ")}`)).toEqual([]);
    });
  }
}

declare const ART_SPRITES: unknown, SPR: Record<string, unknown>, PEOPLE: Record<string, unknown>;
declare function makeMoverSprites(): void;
declare function makePeople(): void;

test("the movers are built from the baked data, and match what the page draws", async ({ page }) => {
  await page.goto("/learn");
  for (const flavor of FLAVORS) {
    for (const scheme of SCHEMES) {
      const frame = await setShellTheme(page, flavor, scheme);
      const out = await frame.evaluate(() => {
        const dump = () => JSON.stringify([SPR, PEOPLE], (_k, v) => (v instanceof Map ? [...v].toSorted((a, b) => (a[0] < b[0] ? -1 : 1)) : v));
        const baked = ART_SPRITES !== null;
        const fromData = dump();
        makeMoverSprites();
        makePeople();
        return { baked, same: fromData === dump(), size: fromData.length };
      });
      expect(out.baked, `${flavor} ${scheme} has baked sprites`).toBe(true);
      expect(out.same, `${flavor} ${scheme}: baked sprites equal the drawn ones`).toBe(true);
      expect(out.size).toBeGreaterThan(1000);
    }
  }
});

declare function selectRegion(n: number): void;
declare function selectStop(id: string, i: number): void;

// axe cannot judge text laid over the map, so this reads the labels the page actually painted: each one's resolved
// text colour against the halo colours in its text-shadow, or against the panel colour for a boxed label, in every pair
// and at the world, region and stop views, which show different sets of labels.
for (const flavor of FLAVORS) {
  for (const scheme of SCHEMES) {
    test(`the painted map labels reach 4.5:1 against their halo (${flavor}, ${scheme})`, async ({ page }) => {
      await page.goto("/learn");
      const frame = await setShellTheme(page, flavor, scheme);
      const views = [() => selectRegion(2), () => selectStop("one-loop-every-repo", 1), () => selectRegion(5)];
      let checked = 0;
      for (const view of views) {
        await frame.evaluate(view as () => void);
        await page.waitForTimeout(900);
        const rows = await frame.evaluate(() => {
          const lum = (c: number[]) => { const f = (x: number) => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c[0]!) + 0.7152 * f(c[1]!) + 0.0722 * f(c[2]!); };
          const nums = (v: string) => (v.match(/rgba?\([^)]*\)/g) ?? []).map((m) => m.match(/[\d.]+/g)!.map(Number));
          const ratio = (a: number[], b: number[]) => { const [x, y] = [lum(a), lum(b)]; return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
          const out: { label: string; ratio: number }[] = [];
          for (const el of document.querySelectorAll<HTMLElement>("#over .lbl")) {
            if (el.classList.contains("off") || !el.textContent?.trim()) continue;
            const cs = getComputedStyle(el), text = nums(cs.color)[0]!;
            const backs = el.classList.contains("box") ? nums(cs.backgroundColor) : nums(cs.textShadow).filter((c) => (c[3] ?? 1) > 0.5);
            if (!backs.length) { out.push({ label: el.textContent!.trim().slice(0, 30) + " (no halo)", ratio: 0 }); continue; }
            for (const b of backs) out.push({ label: el.textContent!.trim().slice(0, 30), ratio: ratio(text, b) });
          }
          return out;
        });
        for (const r of rows) expect(r.ratio, r.label).toBeGreaterThanOrEqual(4.5);
        checked += rows.length;
      }
      expect(checked, "no labels were painted, so nothing was checked").toBeGreaterThan(5);
    });
  }
}

declare const PATH: { stages: { n: number; quests: string[] }[] };
declare function where(): void;
declare const YOUQ: { id: string; i: number };

test("the map walks the guided path: numbered in order, Continue follows it, and the plain list is grouped by stage", async ({ page }) => {
  await page.goto("/learn");
  const frame = await frameOf(page);
  const path = await frame.evaluate(() => PATH.stages.flatMap((st) => st.quests));
  expect(path.length).toBe(await frame.evaluate(() => QUESTS.length));
  expect(path.length).toBe(27);
  const order = await frame.evaluate(() => QUESTS.map((q) => [q.id, q.order]));
  expect(order.map(([id]) => id)).toEqual(path);
  expect(order.map(([, n]) => n)).toEqual(path.map((_, i) => i + 1));

  // Continue and You are here go to the first quest not finished, in path order
  const first = await frame.evaluate(() => { where(); return sel.id!; });
  expect(first).toBe(await frame.evaluate(() => QUESTS.find((q) => !q.done)!.id));

  // the path starts near the Harbor and ends on the Summit: the regions only ever go up along it, and You are here begins in the first one
  const regions = await frame.evaluate(() => QUESTS.map((q) => (q as unknown as { region: number }).region));
  expect(regions).toEqual(regions.toSorted((a, b) => a - b));
  expect(regions[0]).toBe(1);
  expect(regions.at(-1)).toBe(6);
  expect(await frame.evaluate(() => { const q = QUESTS.find((x) => x.id === YOUQ.id)! as unknown as { region: number }; return q.region; })).toBe(1);

  // the panel says where a quest comes in the path
  await frame.evaluate((id) => (window as unknown as { selectQuest(i: string): void }).selectQuest(id), path[2]!);
  await expect(frame.locator(".ribbon")).toHaveText("Stage 1 · Quest 3 of 27");

  // the plain list reads without the map, one section per stage, quests in path order
  const list = await frame.evaluate(() => [...document.querySelectorAll("#route > ol > li")].map((li) => [li.querySelector("h2")!.textContent, [...li.querySelectorAll(":scope > ol > li > h3")].map((h) => h.textContent)]));
  expect(list.map(([h]) => h)).toEqual(["Stage 1", "Stage 2", "Stage 3", "Stage 4", "Stage 5", "Stage 6"]);
  expect(list.flatMap(([, titles]) => titles as string[]).length).toBe(27);
});

test("the route picker jumps between stages and the footer arrows move one quest at a time", async ({ page }) => {
  await page.goto("/learn#stop=start-here.1");
  const frame = await frameOf(page);
  const panel = frame.locator("#panel");
  const navigation = panel.getByRole("group", { name: "Quest and stage navigation" });
  const picker = navigation.locator("summary");
  await expect(navigation.getByRole("button", { name: "Previous quest" })).toBeDisabled();
  await expect(picker).toHaveText("Stage 1 · Quest 1 of 27");
  await picker.click();
  await expect(navigation.getByRole("heading")).toHaveCount(6);
  const stages = navigation.getByRole("group", { name: "Browse stages" });
  await expect(stages.getByRole("button", { name: "Previous stage" })).toBeDisabled();
  await stages.getByRole("button", { name: "Next stage" }).click();
  await expect(stages).toContainText("Stage 2");
  await stages.getByRole("button", { name: "Previous stage" }).click();
  await expect(stages).toContainText("Stage 1");
  await stages.getByRole("button", { name: "Next stage" }).click();
  await navigation.getByRole("button", { name: /Ten Times Zero/ }).click();
  await expect(panel.locator(".ribbon")).toHaveText(/Stage 2 · Quest 14/);
  await expect(navigation.locator("details")).not.toHaveAttribute("open", "");
  const next = navigation.getByRole("button", { name: "Next quest" });
  const before = await next.boundingBox();
  await navigation.getByRole("button", { name: "Previous quest" }).click();
  await expect(panel.locator(".ribbon")).toHaveText(/Stage 1 · Quest 13/);
  expect(await next.boundingBox()).toEqual(before);
  await navigation.getByRole("button", { name: "Next quest" }).click();
  await expect(picker).toHaveText("Stage 2 · Quest 14 of 27");
  await picker.click();
  await picker.press("Escape");
  await expect(navigation.locator("details")).not.toHaveAttribute("open", "");
  await expect(picker).toBeFocused();
  await picker.click();
  await expect(navigation.locator("details")).toHaveAttribute("open", "");
  await frame.locator("#stage").click({ position: { x: 700, y: 300 } });
  await expect(navigation.locator("details")).not.toHaveAttribute("open", "");
});

test("a phone reader can complete a stop and reach the roadmap and evidence without switching pages", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/learn#stop=start-here.1");
  const frame = await frameOf(page);
  await frame.getByRole("button", { name: "Read the note only" }).click();
  const book = frame.locator(".bk");
  await expect(book.getByRole("tab", { name: "Guide" })).toBeHidden();
  const nav = book.getByRole("group", { name: "Stop navigation" });
  await nav.locator("summary").click();
  await nav.locator(".tick").first().click();
  await expect(nav.locator("summary .check")).toHaveCSS("background-color", "rgb(47, 125, 51)");
  const summaryLayout = await nav.locator("summary").evaluate((el) => {
    const check = el.querySelector(".check")!.getBoundingClientRect(), label = el.querySelector(".label")!.getBoundingClientRect();
    return { inline: Math.abs((check.top + check.bottom) / 2 - (label.top + label.bottom) / 2) < 2, before: check.right <= label.left + 2 };
  });
  expect(summaryLayout).toEqual({ inline: true, before: true });
  await nav.locator(".rowbtn").nth(1).click();
  const task = book.locator(".bk__portfolio-task");
  await expect(task).toContainText("Start your AI roadmap");
  await expect(task.locator("li")).toHaveCount(1);
  const evidence = task.getByRole("button", { name: "Add evidence" });
  await evidence.click();
  const guild = frame.getByRole("dialog", { name: "Guild card" });
  await guild.getByRole("textbox", { name: "Roadmap page link" }).fill("https://example.com/roadmap");
  await guild.getByRole("button", { name: "Save link" }).click();
  await expect(guild.getByRole("status")).toHaveText("Evidence link saved.");
  await guild.getByRole("button", { name: /Harbor badge/ }).click();
  await frame.getByRole("button", { name: "Back to guild card" }).click();
  await guild.getByRole("button", { name: "Close", exact: true }).click();
  await expect(evidence).toBeFocused();
  await book.getByRole("button", { name: "Back to map", exact: true }).click();
  await expect(frame.locator("#panel .stopline").first()).toHaveAttribute("data-done", "");
  await page.reload();
  const reloaded = await frameOf(page);
  await expect(reloaded.locator("#panel .stopline").first()).toHaveAttribute("data-done", "");
});

test("on a phone, beginning a later stop opens the note at that stop, not at the top of the note", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/learn#stop=start-here.2");
  const frame = await frameOf(page);
  await frame.getByRole("button", { name: "Begin this stop" }).click();
  const book = frame.locator(".bk");
  await expect(book.locator(".bk__crumb")).toContainText("Stop 2 of 2");
  await expect(book.locator(".bk__note mark").first()).toBeInViewport({ timeout: 8000 });
});

test("Begin quest on a quest already finished starts again from its first stop, not its last", async ({ page }) => {
  await page.goto("/learn");
  const frame = await frameOf(page);
  await frame.evaluate(() => { PROG["start-here"].add(0); PROG["start-here"].add(1); persist(); selectQuest("start-here"); });
  await frame.locator('[data-act="begin"]').click();
  await expect(frame.locator(".bk__crumb")).toContainText("Stop 1 of 2");
});

test("the book answers one-key shortcuts for play, lines, stops, mute and speed, and the map has a skip link to its main action", async ({ page }) => {
  await page.goto("/learn#stop=start-here.1");
  const frame = await frameOf(page);
  await frame.locator("#skipmain").focus();
  await expect(frame.getByRole("link", { name: "Skip to the main action" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(frame.getByRole("button", { name: /^Begin (this stop|quest)/ })).toBeFocused();
  await frame.getByRole("button", { name: /^Begin (this stop|quest)/ }).click();
  const book = frame.locator(".bk");
  const crumb = book.locator(".bk__crumb");
  await expect(book.locator(".bk__sheet")).toHaveAttribute("aria-busy", "false");
  await page.keyboard.press("p");
  await expect(book.getByRole("button", { name: "Pause", exact: true })).toBeVisible();
  await page.keyboard.press("p");
  await expect(book.getByRole("button", { name: "Play", exact: true })).toBeVisible();
  await book.evaluate(() => { const real = performance.now.bind(performance); performance.now = () => real() + 3100; });
  await page.keyboard.press(".");
  await expect(book.locator(".bk__objectives summary small")).toHaveText("1 of 7");
  await page.keyboard.press(",");
  await page.keyboard.press("m");
  await expect(book.getByRole("button", { name: /Unmute the voice/ })).toBeVisible();
  await page.keyboard.press("s");
  await expect(book.locator('[data-do="speed"]')).not.toHaveText("1.15×");
  await page.keyboard.press("]");
  await expect(crumb).toContainText("Stop 2 of 2");
  await page.keyboard.press("[");
  await expect(crumb).toContainText("Stop 1 of 2");
  for (const [label, hint] of [["Previous line", ","], ["Next line", "."], ["Play", "P"], ["Next stop", "]"], ["Previous stop", "["]] as const)
    await expect(book.getByRole("button", { name: label, exact: true })).toHaveAttribute("title", new RegExp(`\\(\\${hint}\\)$`));
  await page.keyboard.press("?");
  await expect(book.locator(".bk__toast")).toContainText("P play or pause");
});

test("a Harbor task links back to an earlier milestone and hides future work", async ({ page }) => {
  await page.goto("/learn#stop=ai-teammate-never-asks-questions.2");
  const frame = await frameOf(page);
  await frame.getByRole("button", { name: "Begin this stop" }).click();
  const task = frame.locator(".bk__portfolio-task");
  await expect(task.locator("li")).toHaveCount(2);
  await expect(task).toContainText("Current: Write a brief for the roadmap");
  await task.getByRole("link", { name: "Start your AI roadmap" }).click();
  await expect(task).toContainText("Current: Start your AI roadmap");
  await expect(task.locator("li")).toHaveCount(1);
});

test("importing a guild save from the Questbook keeps the imported objectives", async ({ page }) => {
  await page.goto("/learn#stop=draw-it-before-the-ai-builds-it.3");
  const frame = await frameOf(page);
  await frame.getByRole("button", { name: "Begin this stop" }).click();
  const book = frame.locator(".bk");
  await nextLine(book);
  const objectives = book.locator(".bk__objectives summary");
  await expect(objectives).toHaveText(/^Objectives 1 of /);
  const evidence = book.getByRole("button", { name: "Add evidence" });
  await evidence.click();
  const guild = frame.getByRole("dialog", { name: "Guild card" });
  const code = await frame.evaluate(() => {
    const save = Guild.bundle();
    save.objectives["draw-it-before-the-ai-builds-it:2"] = [0, 1, 2];
    return Guild.codeOf(save);
  });
  await guild.getByRole("textbox", { name: "Save code" }).fill(code);
  await guild.getByRole("button", { name: "Load", exact: true }).click();
  await guild.getByRole("button", { name: "Close", exact: true }).click();
  await expect(evidence).toBeFocused();
  await expect(objectives).toHaveText(/^Objectives 3 of /);
  await nextLine(book);
  await expect(objectives).toHaveText(/^Objectives 3 of /);
  expect(await frame.evaluate(() => Guild.bundle().objectives["draw-it-before-the-ai-builds-it:2"])).toEqual([0, 1, 2]);
});

test("a note's GRAIN diagram is wired in the Questbook, not just on its page", async ({ page }) => {
  await page.goto("/learn#quest=how-the-model-layer-works");
  const frame = await frameOf(page);
  await frame.getByRole("button", { name: "Read the note only" }).click();
  const book = frame.locator(".bk");
  const figure = book.locator(".bk__note figure.diagram").first();
  const svg = figure.locator("svg.diagram__svg");
  await expect(svg).toHaveAttribute("data-wired", "1");
  const fitted = await svg.getAttribute("viewBox");
  await figure.getByRole("button", { name: "Zoom in" }).click();
  await expect(svg).not.toHaveAttribute("viewBox", fitted!);
});

test("the atomic design Mermaid figure opens in GRAIN's viewer", async ({ page }) => {
  await page.goto("/learn#quest=small-parts-big-screens");
  const frame = await frameOf(page);
  await frame.getByRole("button", { name: "Begin quest" }).click();
  const figure = frame.locator(".bk__note figure.diagram").filter({ has: frame.locator('svg[aria-label*="Atomic design in five levels"]') });
  const svg = figure.locator("svg");
  await expect(svg).toHaveAttribute("data-wired", "1");
  const fitted = await svg.getAttribute("viewBox");
  await figure.getByRole("button", { name: "Zoom in" }).click();
  await expect(svg).not.toHaveAttribute("viewBox", fitted!);
});

test("the Harbor map screenshot follows the shell theme", async ({ page }) => {
  await page.goto("/learn#quest=start-here");
  const frame = await setShellTheme(page, "sourdough", "light");
  await frame.getByRole("button", { name: "Begin quest" }).click();
  const image = frame.locator(".bk__note img[src$='learn-map-light.png']");
  await expect.poll(() => image.evaluate((el) => getComputedStyle(el).content)).toContain("learn-map-light.png");
  await setShellTheme(page, "sourdough", "dark");
  await expect.poll(() => image.evaluate((el) => getComputedStyle(el).content)).toContain("learn-map-dark.png");
});

test("Begin quest opens the book over the map: the note on the left, the Guide on the right, a line lights its quote, and the trial is saved", async ({ page }) => {
  await page.goto("/learn");
  const frame = await frameOf(page);
  await frame.evaluate(() => localStorage.removeItem("learn.progress.v1"));
  await frame.evaluate(() => { (window as unknown as { selectQuest(i: string): void }).selectQuest("start-here"); });
  await frame.locator('[data-act="begin"]').click();
  const book = frame.locator(".bk");
  await expect(book).toBeVisible();
  await expect(book.locator(".bk__note h3")).toContainText("Six Months In");
  const tabsTop = (await book.getByRole("tablist").boundingBox())!.y;
  const noteTop = (await book.locator(".bk__leafnote").boundingBox())!.y;
  expect(Math.abs(tabsTop - noteTop)).toBeLessThanOrEqual(1);
  await expect(book.locator(".bk__guide .plate")).toContainText("the Guide");
  await expect(book.locator("mark.hl")).toHaveText("I'm not an AI expert.");
  // the line is the transcript, so it reads without sound
  await expect(book.locator(".bk__guide .say")).toContainText("I'm not an expert");
  await nextLine(book);
  await expect(book.locator("mark.hl")).toHaveText("This isn't a tutorial or a step-by-step guide.");
  await book.getByRole("tab", { name: "Script" }).click();
  await expect(book.locator(".bk__guide")).toBeHidden();
  await expect(book.locator(".bk__script li").first()).toContainText("I'm not an expert");
  await expect(book.locator(".bk__script [aria-current]")).toHaveCount(1);
  await book.getByRole("tab", { name: "Guide" }).click();
  const takeaways = book.locator(".bk__takeaways");
  await expect(takeaways.getByRole("heading", { name: "Stop takeaways" })).toBeVisible();
  await expect(takeaways.getByRole("listitem").first()).toBeVisible();
  const objectives = book.locator(".bk__objectives");
  await expect(objectives).toHaveJSProperty("open", false);
  await expect(objectives.locator("summary")).toHaveText("Objectives 1 of 7");
  await objectives.locator("summary").click();
  await expect(objectives.getByRole("img", { name: "Covered", exact: true })).toHaveCount(1);
  const trial = book.locator(".bk__takeaways + .bk__trial");
  await expect(trial.getByRole("heading", { name: "Trial" })).toBeVisible();
  await expect(trial.getByRole("checkbox")).toBeVisible();
  // the trial is self-reported and kept in this browser only
  await book.locator(".trial input").check();
  expect(await frame.evaluate(() => localStorage.getItem("learn.progress.v1"))).toContain('"start-here":[0]');
  await page.keyboard.press("Escape");
  await expect(book).toBeHidden();
  await expect(frame.locator(".stopline[data-done]")).toHaveCount(1);
});

// Four seconds of silence as a WAV file, so a recorded line can be played without committing audio to the tests.
function silentWav(seconds: number): Buffer {
  const rate = 8000, samples = rate * seconds, body = Buffer.alloc(samples * 2), head = Buffer.alloc(44);
  head.write("RIFF", 0); head.writeUInt32LE(36 + body.length, 4); head.write("WAVEfmt ", 8); head.writeUInt32LE(16, 16);
  head.writeUInt16LE(1, 20); head.writeUInt16LE(1, 22); head.writeUInt32LE(rate, 24); head.writeUInt32LE(rate * 2, 28);
  head.writeUInt16LE(2, 32); head.writeUInt16LE(16, 34); head.write("data", 36); head.writeUInt32LE(body.length, 40);
  return Buffer.concat([head, body]);
}

test("a human take keeps the wizard guide and the AI alternate switches to the robot with its label", async ({ page }) => {
  await page.route("**/learn-map/audio/harbor/takes.json", (route) => route.fulfill({ json: { "0-0": { file: "me.wav", ms: 3000, ai: { file: "me.ai.wav", ms: 3000, synthetic: true } }, "0-1": { file: "x.ai.wav", ms: 3000, synthetic: true } } }));
  await page.route("**/learn-map/audio/harbor/*.wav", (route) => route.fulfill({ body: silentWav(3), contentType: "audio/wav" }));
  await page.goto("/learn");
  const frame = await frameOf(page);
  await frame.evaluate(() => { localStorage.removeItem("learn.voice.v1"); selectQuest("start-here"); });
  await frame.locator('[data-act="begin"]').click();
  const book = frame.locator(".bk");
  const plate = book.locator(".bk__guide .plate"), label = book.locator(".bk__guide .aivoice"), toggle = book.locator('[data-do="voice"]');
  // line one is recorded by Tjakoen: the wizard, no label, and the switch is offered because an AI read exists
  await expect(plate).toHaveText("Tjakoen, the Guide");
  await expect(label).toBeHidden();
  await expect(toggle).toBeVisible();
  await expect(toggle).toHaveAttribute("aria-pressed", "false");
  const wizard = await book.locator(".bk__guide canvas").evaluate((c: HTMLCanvasElement) => c.toDataURL());
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  await expect(plate).toHaveText("Meccha-Tjakoen, the new guide");
  await expect(toggle).toHaveText("AI Voice");   // the switch names the voice, so the static label stays hidden
  await expect(label).toBeHidden();
  expect(await book.locator(".bk__guide canvas").evaluate((c: HTMLCanvasElement) => c.toDataURL())).not.toBe(wizard);
  await toggle.click();
  await expect(plate).toHaveText("Tjakoen, the Guide");
  await expect(label).toBeHidden();
});

test("a line that only has an AI take is always the robot, whatever the switch says", async ({ page }) => {
  await page.route("**/learn-map/audio/harbor/takes.json", (route) => route.fulfill({ json: { "0-0": { file: "x.ai.wav", ms: 3000, synthetic: true } } }));
  await page.route("**/learn-map/audio/harbor/*.wav", (route) => route.fulfill({ body: silentWav(3), contentType: "audio/wav" }));
  await page.goto("/learn");
  const frame = await frameOf(page);
  await frame.evaluate(() => { localStorage.removeItem("learn.voice.v1"); selectQuest("start-here"); });
  await frame.locator('[data-act="begin"]').click();
  const book = frame.locator(".bk");
  await expect(book.locator(".bk__guide .plate")).toHaveText("Meccha-Tjakoen, the new guide");
  await expect(book.locator(".bk__guide .aivoice")).toBeVisible();
  await expect(book.locator('[data-do="voice"]')).toBeHidden();   // no human take to switch from
});

test("a recorded line sets the pace: the text follows the audio, pause holds it, and the next line follows when it ends", async ({ page }) => {
  await page.route("**/learn-map/audio/harbor/takes.json", (route) => route.fulfill({ json: { "0-0": { file: "test.wav", ms: 4000 } } }));
  await page.route("**/learn-map/audio/harbor/test.wav", (route) => route.fulfill({ body: silentWav(4), contentType: "audio/wav" }));
  await page.goto("/learn");
  const frame = await frameOf(page);
  await frame.evaluate(() => selectQuest("start-here"));
  await frame.locator('[data-act="begin"]').click();
  const book = frame.locator(".bk");
  const say = book.locator(".say");
  await expect(book.locator(".bk__note h3")).toBeVisible();
  const firstLine = (await say.textContent())!;
  const play = book.locator('[data-do="play"]');
  // a lesson with recordings gets a mute button, which keeps the voice running as the clock and only silences it
  const mute = book.locator('[data-do="mute"]');
  await expect(mute).toBeVisible();
  await expect(mute).toHaveAttribute("aria-pressed", "false");
  await mute.click();
  await expect(mute).toHaveAttribute("aria-pressed", "true");
  await expect(mute).toHaveAttribute("aria-label", "Unmute the voice");
  await play.click();
  // real time: a fake clock cannot move audio, which is the point of the test
  await expect.poll(async () => say.locator("span:not(.u)").count(), { timeout: 4000 }).toBeGreaterThan(0);
  expect(await say.locator("span:not(.u)").count()).toBeLessThan(firstLine.length);
  await expect(say).toHaveText(firstLine);
  await play.click();
  await expect(say).toHaveText(firstLine);
  await expect(play).toHaveAttribute("aria-label", "Play");
  await play.click();
  // the recording ends after four seconds and the next line starts, so the guide no longer shows the first line's opening
  await expect.poll(async () => { const t = (await say.textContent())!; return t.length > 0 && t !== firstLine; }, { timeout: 9000 }).toBe(true);
  // the choice is remembered, and muting did not stop the typing above
  expect(await frame.evaluate(() => localStorage.getItem("learn.muted.v1"))).toBe("1");
});

test("the next line's recording is requested while the current one plays, so lines follow each other without a download gap", async ({ page }) => {
  const asked: { file: string; at: number }[] = [];
  await page.route("**/learn-map/audio/harbor/takes.json", (route) => route.fulfill({ json: { "0-0": { file: "a.wav", ms: 3000 }, "0-1": { file: "b.wav", ms: 3000 } } }));
  await page.route("**/learn-map/audio/harbor/*.wav", (route) => { asked.push({ file: route.request().url().split("/").pop()!, at: Date.now() }); return route.fulfill({ body: silentWav(3), contentType: "audio/wav" }); });
  await page.goto("/learn");
  const frame = await frameOf(page);
  await frame.evaluate(() => selectQuest("start-here"));
  await frame.locator('[data-act="begin"]').click();
  await expect(frame.locator(".bk .bk__note h3")).toBeVisible();
  await frame.evaluate(() => {
    const events: [string, number][] = [];
    (window as unknown as { __events: typeof events }).__events = events;
    const proto = HTMLMediaElement.prototype, play = proto.play;
    proto.play = function (this: HTMLMediaElement) {
      events.push(["play", performance.now()]);
      this.addEventListener("ended", () => events.push(["ended", performance.now()]), { once: true });
      return play.apply(this);
    };
  });
  const started = Date.now();
  await frame.locator('.bk [data-do="play"]').click();
  await expect.poll(() => asked.some((r) => r.file === "b.wav"), { timeout: 4000 }).toBe(true);
  const second = asked.find((r) => r.file === "b.wav")!;
  // the first line lasts three seconds at 1x and two and a half at the 1.15x default; the second was asked for well before that ends
  expect(second.at - started).toBeLessThan(2000);
  // a second of quiet between one line and the next
  await expect.poll(() => frame.evaluate(() => (window as unknown as { __events: unknown[] }).__events.length), { timeout: 9000 }).toBeGreaterThanOrEqual(3);
  const events = await frame.evaluate(() => (window as unknown as { __events: [string, number][] }).__events);
  const gap = events[2][1] - events[1][1];
  expect(events.map((e) => e[0]).slice(0, 3)).toEqual(["play", "ended", "play"]);
  expect(gap).toBeGreaterThan(950);
  expect(gap).toBeLessThan(1250);
});

test("reading the note without the guide earns the objectives and the runes of every stop on that note", async ({ page }) => {
  test.setTimeout(120_000);
  await page.route("**/learn-map/audio/**", (route) => route.abort());
  await page.goto("/learn");
  const frame = await frameOf(page);
  await frame.evaluate(() => { localStorage.clear(); selectQuest("start-here"); });
  await frame.locator('[data-act="note"]').click();
  const book = frame.locator(".bk");
  const note = book.locator(".bk__note");
  await expect(note.locator("h3")).toBeVisible();
  const covered = (stop = 0) => frame.evaluate((i) => (JSON.parse(localStorage.getItem("learn.objectives.v1") || "{}")[`harbor:${i}`] || []).slice().sort(), stop);
  expect(await covered()).toEqual([]);
  await expect(book.locator(".bk__readcount")).toHaveText("0 of 7 parts read");
  // scroll down the way a reader does, pausing on each screen long enough to read it
  // in steps shorter than the panel, so no text slips between two stops
  const steps = await note.evaluate((el) => Math.ceil((el.scrollHeight - el.clientHeight) / (el.clientHeight * 0.85)));
  for (let step = 0; step <= steps; step++) {
    await note.evaluate((el, k) => el.scrollTo(0, (el.scrollHeight - el.clientHeight) * k), step / steps);
    await page.waitForTimeout(2400);
  }
  // all seven lines of the first chapter were read in the note, with no guide playing
  await expect.poll(() => covered(0), { timeout: 8000 }).toEqual([0, 1, 2, 3, 4, 5, 6]);
  // the same note carries the second stop too, so reading on to the bottom earns that stop's lines as well
  await expect.poll(() => covered(1), { timeout: 8000 }).toEqual([0, 1, 2, 3, 4]);
  const runes = await frame.evaluate(() => Object.keys(JSON.parse(localStorage.getItem("learn.runes.v1") || "{}")));
  expect(runes).toContain("harbor:builders-not-coders");
  expect(runes).toContain("harbor:build-your-own");
  // reading every line of a stop ticks its trial and counts its XP, for both stops cut from the note
  const done = () => frame.evaluate(() => (JSON.parse(localStorage.getItem("learn.progress.v1") || "{}")["start-here"] || []).slice().sort());
  await expect.poll(done, { timeout: 8000 }).toEqual([0, 1]);
  await expect(book.locator(".bk__trial input")).toBeChecked();
  await expect(book.locator(".bk__readcount")).toHaveText("Every part read");
});

test("with the guide open, lines on screen at the start are the guide's, and scrolling the note earns the lines read", async ({ page }) => {
  await page.route("**/learn-map/audio/**", (route) => route.abort());
  await page.goto("/learn");
  const frame = await frameOf(page);
  await frame.evaluate(() => { localStorage.clear(); selectQuest("start-here"); });
  await frame.locator('[data-act="begin"]').click();
  const note = frame.locator(".bk .bk__note");
  await expect(note.locator("h3")).toBeVisible();
  const covered = () => frame.evaluate(() => (JSON.parse(localStorage.getItem("learn.objectives.v1") || "{}")["harbor:0"] || []).length);
  await page.waitForTimeout(3500);
  expect(await covered()).toBe(0);
  // the reader's own scrolling, as the mouse wheel does it, and not the guide scrolling the note to light a line
  await note.hover();
  for (let i = 0; i < 3; i++) {
    await page.mouse.wheel(0, 420);
    await page.waitForTimeout(3200);
  }
  expect(await covered()).toBeGreaterThan(0);
});

test("flicking past the note without stopping earns nothing", async ({ page }) => {
  await page.route("**/learn-map/audio/**", (route) => route.abort());
  await page.goto("/learn");
  const frame = await frameOf(page);
  await frame.evaluate(() => { localStorage.clear(); selectQuest("start-here"); });
  await frame.locator('[data-act="note"]').click();
  const note = frame.locator(".bk .bk__note");
  await expect(note.locator("h3")).toBeVisible();
  for (let step = 0; step <= 12; step++) {
    await note.evaluate((el, k) => el.scrollTo(0, (el.scrollHeight - el.clientHeight) * k), step / 12);
    await page.waitForTimeout(120);
  }
  await page.waitForTimeout(500);
  expect(await frame.evaluate(() => (JSON.parse(localStorage.getItem("learn.objectives.v1") || "{}")["harbor:0"] || []).length)).toBeLessThan(3);
});

test("the last stop of a quest offers the next quest, and it opens that quest", async ({ page }) => {
  await page.route("**/learn-map/audio/**", (route) => route.abort());
  await page.goto("/learn");
  const frame = await frameOf(page);
  await frame.evaluate(() => selectQuest("start-here"));
  await frame.locator('[data-act="begin"]').click();
  const book = frame.locator(".bk");
  await expect(book.locator(".bk__note h3")).toBeVisible();
  const arrow = book.locator('.bk__stop-nav [data-do="nextstop"]');
  await expect(arrow).toHaveAttribute("aria-label", "Next stop");
  await arrow.click();
  // the last stop of the quest: the same arrow now leads to the next quest
  await expect(arrow).toHaveAttribute("aria-label", "Next quest");
  await expect(arrow).toBeEnabled();
  await arrow.click();
  // it asks before leaving the quest
  const confirm = book.locator(".bk__confirm");
  await expect(confirm).toBeVisible();
  await expect(confirm.getByRole("heading", { name: "Go to the next quest?" })).toBeVisible();
  await expect(confirm.locator(".bk__confirm-title")).toContainText("Teammate Who Never Asks Questions");
  await confirm.getByRole("button", { name: "Go to the quest" }).click();
  await expect(book.locator(".bk__note h3")).toContainText("Teammate Who Never Asks Questions");
  expect(await frame.evaluate(() => sel.id)).toBe("ai-teammate-never-asks-questions");
});

test("changing quest asks first, and the stop picker lists the neighbouring quests", async ({ page }) => {
  await page.route("**/learn-map/audio/**", (route) => route.abort());
  await page.goto("/learn");
  const frame = await frameOf(page);
  await frame.evaluate(() => selectQuest("start-here"));
  await frame.locator('[data-act="begin"]').click();
  const book = frame.locator(".bk");
  await expect(book.locator(".bk__note h3")).toBeVisible();
  const picker = book.locator(".bk__stop-nav .route-picker");
  await picker.locator("summary").click();
  // the first quest of the path has nothing before it; the next quest is named
  await expect(picker.getByRole("button", { name: /^◀ Previous quest/ })).toBeDisabled();
  const next = picker.getByRole("button", { name: /^Next quest: .*Teammate Who Never Asks Questions/ });
  await expect(next).toBeEnabled();
  const confirm = book.locator(".bk__confirm");
  // staying keeps the reader where they are
  await next.click();
  await expect(confirm).toBeVisible();
  await confirm.getByRole("button", { name: "Stay here" }).click();
  await expect(confirm).toBeHidden();
  await expect(book.locator(".bk__note h3")).toContainText("Six Months In");
  expect(await frame.evaluate(() => sel.id)).toBe("start-here");
  // Escape closes the question and not the book
  await picker.locator("summary").click();
  await next.click();
  await expect(confirm).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(confirm).toBeHidden();
  await expect(book).toBeVisible();
  // and going ahead opens the next quest
  await picker.locator("summary").click();
  await next.click();
  await confirm.getByRole("button", { name: "Go to the quest" }).click();
  await expect(book.locator(".bk__note h3")).toContainText("Teammate Who Never Asks Questions");
  expect(await frame.evaluate(() => sel.id)).toBe("ai-teammate-never-asks-questions");
});

test("a lesson with no recordings has no mute button", async ({ page }) => {
  await page.route("**/learn-map/audio/**", (route) => route.abort());
  await page.goto("/learn");
  const frame = await frameOf(page);
  await frame.evaluate(() => { localStorage.removeItem("learn.muted.v1"); selectQuest("start-here"); });
  await frame.locator('[data-act="begin"]').click();
  await expect(frame.locator(".bk .bk__note h3")).toBeVisible();
  await expect(frame.locator('.bk [data-do="mute"]')).toBeHidden();
});

test("Questbook reading controls and transcript pacing work on the Harbor lesson", async ({ page }) => {
  // This checks the timed voice, which a fake clock can drive. The Harbor lesson now has recordings, so they are held back here;
  // a line with no recording is timed from its words, and the test above covers the recorded path.
  await page.route("**/learn-map/audio/**", (route) => route.abort());
  await page.goto("/learn");
  const frame = await frameOf(page);
  await frame.evaluate(() => selectQuest("start-here"));
  await frame.locator('[data-act="begin"]').click();
  const book = frame.locator(".bk");
  const note = book.locator(".bk__note");
  await expect(note.locator("h3")).toBeVisible();
  // transport, speed and replay share one row: there is no separate Rest button to push them apart
  await expect(book.getByRole("button", { name: "Rest at campfire" })).toHaveCount(0);
  const transportRows = await book.locator(".bk__transport").evaluate((el) =>
    new Set([...el.children].filter((c) => c.getClientRects().length).map((c) => Math.round(c.getBoundingClientRect().top))).size);
  expect(transportRows).toBe(1);
  const size = await note.evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
  await book.getByRole("button", { name: "Increase text size" }).click();
  expect(await note.evaluate((el) => parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThan(size);
  await book.getByRole("button", { name: "Bionic" }).click();
  await expect(note.locator(".bk__lead:visible").first()).toBeVisible();
  await expect(note.locator("mark.hl").first()).toHaveCSS("outline-style", "none");
  await expect(note.locator("mark.hl").first()).toHaveCSS("font-weight", "400");
  await book.getByRole("button", { name: "Bionic" }).click();
  await expect(note.locator(".bk__lead")).toHaveCount(0);
  const say = book.locator(".say");
  const firstLine = (await say.textContent())!;
  await page.clock.install();
  const play = book.locator('[data-do="play"]');
  await play.click();
  await page.clock.runFor(1200);
  const normalCount = await say.locator("span:not(.u)").count();
  expect(normalCount).toBeGreaterThan(0);
  expect(normalCount).toBeLessThan(firstLine.length);
  await play.click();
  await expect(say).toHaveText(firstLine);
  const speed = book.locator('[data-do="speed"]');
  for (let i = 0; i < 3; i++) await speed.click();
  await expect(speed).toHaveText("2×");
  await play.click();
  await page.clock.runFor(1200);
  expect(await say.locator("span:not(.u)").count()).toBeGreaterThan(normalCount);
  const duration = firstLine.split(/\s+/).length * 380;
  await page.clock.runFor(duration / 2 - 1000);
  await expect(book.locator(".bk__prog .ribbonbar i")).toHaveAttribute("style", "width: 29%;");
  await play.click();
  const figure = note.locator('.hl-fig:has([aria-label*="learning path"]), .hl-fig[aria-label*="learning path"]');
  for (let i = 0; i < 6 && (await figure.count()) === 0; i++) await nextLine(book);
  await expect(figure.first()).toBeVisible();
  await expect(figure.first().locator('[aria-label*="learning path"]').first()).toBeAttached();
});

test("full-screen Questbook returns to the map and restores focus", async ({ page }) => {
  await page.goto("/learn");
  const frame = await frameOf(page);
  await frame.evaluate(() => selectQuest("start-here"));
  const begin = frame.locator('[data-act="begin"]');
  await begin.click();
  const book = frame.locator(".bk");
  await expect(book.locator(".say")).toBeVisible();
  await expect(book.getByRole("tab", { name: "Runes" })).toBeVisible();
  const accent = () => book.evaluate((el) => {
    const title = getComputedStyle(el.querySelector(".dlg h4")!).color;
    const fill = getComputedStyle(el.querySelector(".ribbonbar i")!).backgroundColor;
    return { title, fill };
  });
  await setShellTheme(page, "brioche", "light");
  const light = await accent();
  expect(light.title).toBe(light.fill);
  await setShellTheme(page, "baguette", "dark");
  const dark = await accent();
  expect(dark.title).toBe(dark.fill);
  expect(dark.title).not.toBe(light.title);
  await book.getByRole("button", { name: "Expand questbook", exact: true }).click();
  await expect(book).toHaveClass(/bk--full/);
  expect(await frame.evaluate(() => document.fullscreenElement)).toBeNull();
  expect(await frame.evaluate(() => document.querySelector(".bk")!.getBoundingClientRect().height)).toBe(await frame.evaluate(() => innerHeight));
  await book.getByRole("button", { name: "Back to map" }).click();
  await expect(book).toBeHidden();
  await expect(begin).toBeFocused();
});

test("on a phone the Questbook takes keyboard focus and returns it to the selected map action", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/learn");
  const frame = await frameOf(page);
  await frame.evaluate(() => selectQuest("start-here"));
  const book = frame.locator(".bk");
  await frame.locator('[data-act="begin"]').click();
  const note = book.getByRole("tabpanel", { name: "Lesson note" });
  await expect(note).toBeFocused();
  await expect(frame.locator("[inert] #panel, #panel[inert]")).toHaveCount(1);
  await note.evaluate((el) => { el.scrollTop = 0; });
  await note.press("ArrowDown");
  await expect.poll(() => note.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
  await book.getByRole("button", { name: "Back to map" }).click();
  const noteOnly = frame.getByRole("button", { name: "Read the note only" });
  await noteOnly.click();
  await book.getByRole("button", { name: "Back to map" }).click();
  await expect(noteOnly).toBeFocused();
});

const resetGuild = (frame: Awaited<ReturnType<typeof frameOf>>) =>
  frame.evaluate(() => { for (const k of ["learn.progress.v1", "learn.runes.v1", "learn.guild.v1"]) localStorage.removeItem(k); });

test("the guild HUD counts XP from the trials ticked and shows the level", async ({ page }) => {
  await page.goto("/learn");
  let frame = await frameOf(page);
  await resetGuild(frame);
  await page.reload();
  frame = await frameOf(page);
  await expect(frame.locator(".gh__lv")).toHaveText("Lv 1 · Newcomer");
  await frame.evaluate(() => { for (let i = 0; i < 2; i++) PROG["start-here"].add(i); persist(); });
  await expect.poll(() => frame.evaluate(() => Guild.xp())).toBe(200);
  await expect(frame.locator(".gh__lv")).toHaveText("Lv 2 · Apprentice");
  await expect(frame.locator(".lvl")).toContainText("Newcomer");
  await expect(frame.locator(".lvl")).toHaveAttribute("role", "status");
});

test("the guild card saves a code, loads it back, and refuses a bad one", async ({ page }) => {
  await page.goto("/learn");
  const frame = await frameOf(page);
  await resetGuild(frame);
  const code = await frame.evaluate(() => {
    PROG["start-here"].add(0);
    persist();
    localStorage.setItem("learn.objectives.v1", JSON.stringify({ "start-here:0": [0, 1] }));
    const saved = Guild.codeOf(Guild.bundle());
    PROG["start-here"].clear();
    persist();
    localStorage.removeItem("learn.objectives.v1");
    return saved;
  });
  await frame.locator(".gh").click();
  await frame.locator('[data-f="code"]').fill("not a code");
  await frame.locator('[data-do="loadcode"]').click();
  await expect(frame.locator("[data-msg]")).toContainText("did not load");
  await frame.locator('[data-f="code"]').fill(code);
  await frame.locator('[data-do="loadcode"]').click();
  expect(await frame.evaluate(() => localStorage.getItem("learn.progress.v1"))).toContain('"start-here":[0]');
  expect(await frame.evaluate(() => localStorage.getItem("learn.objectives.v1"))).toBe('{"start-here:0":[0,1]}');
});

test("the guild card takes Enter in its fields, says when a code is copied, and says when progress is restored", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/learn");
  const frame = await frameOf(page);
  await resetGuild(frame);
  const code = await frame.evaluate(() => {
    PROG["start-here"].add(0); PROG["start-here"].add(1);
    persist();
    const saved = Guild.codeOf(Guild.bundle());
    PROG["start-here"].clear();
    persist();
    return saved;
  });
  await frame.locator(".gh").click();
  const card = frame.getByRole("dialog", { name: "Guild card" });
  await card.getByRole("textbox", { name: "Adventurer name" }).fill("Sam");
  await card.getByRole("textbox", { name: "Adventurer name" }).press("Enter");
  await expect(card.getByRole("heading")).toHaveText("Sam");
  await card.getByRole("textbox", { name: "Roadmap page link" }).fill("https://example.com/roadmap");
  await card.getByRole("textbox", { name: "Roadmap page link" }).press("Enter");
  await expect(card.getByRole("status")).toHaveText("Evidence link saved.");
  await card.getByRole("button", { name: "Copy save code" }).click();
  await expect(card.getByRole("status")).toHaveText("Save code copied.");
  await card.getByRole("textbox", { name: "Save code" }).fill(code);
  await card.getByRole("textbox", { name: "Save code" }).press("Enter");
  await expect(frame.getByRole("dialog", { name: "Guild card" }).getByRole("status")).toHaveText("Progress restored: Apprentice, 200 XP.");
});

test("a level won inside the Questbook shows in front of the book and is announced, not hidden behind it", async ({ page }) => {
  await page.goto("/learn#stop=start-here.1");
  const frame = await frameOf(page);
  await frame.getByRole("button", { name: /^Begin (this stop|quest)/ }).click();
  const book = frame.locator(".bk");
  await book.locator(".bk__trial input").check();
  await book.getByRole("button", { name: "Next stop" }).click();
  await book.locator(".bk__trial input").check();
  await expect(frame.locator(".lvl")).toBeVisible();
  expect(await frame.evaluate(() => {
    const z = (sel: string) => Number(getComputedStyle(document.querySelector(sel)!).zIndex);
    return z(".lvl") > z(".bk") && !(document.querySelector(".lvl") as HTMLElement).inert;
  })).toBe(true);
});

test("the quest brief promises the XP a student can earn: a hundred a trial, and runes on top", async ({ page }) => {
  await page.goto("/learn#stop=start-here.1");
  const frame = await frameOf(page);
  await expect(frame.locator("#panel .quest-meta")).toContainText("+200 XP and runes");  const done = frame.getByRole("button", { name: "Mark stop 1 as done" });
  await done.click();
  await expect(frame.getByRole("button", { name: "Mark stop 1 as not done" })).toBeVisible();
});

test("a badge link rebuilds the badge page from the code alone, with the evidence link and no claim of a credential", async ({ page }) => {
  await page.goto("/learn");
  let frame = await frameOf(page);
  await resetGuild(frame);
  const code = await frame.evaluate(() => {
    const progress: Record<string, number[]> = {};
    QUESTS.filter((q) => (q as Quest & { region: number }).region === 1).forEach((q) => { progress[q.id] = q.stops.map((_, i) => i); });
    return Guild.codeOf({ v: 1, name: "Test Holder", seed: "ABC234", since: "2026-11", evidence: "https://example.com/roadmap", progress, runes: {} });
  });
  await page.goto("/learn#badge=1." + code);
  frame = await frameOf(page);
  const badge = frame.locator(".gc");
  await expect(badge.locator("h3")).toHaveText("Walks the Harbor");
  await expect(badge).toContainText("Earned · Test Holder");
  await expect(badge.locator('a[href="https://example.com/roadmap"]')).toHaveAttribute("rel", /noopener/);
  await expect(badge).toContainText("not a signed credential");
  await expect(badge.locator(".gc__steps")).toHaveText("Step progress is unavailable for this older badge.");
  // looking at someone else's badge never writes to this browser's own progress
  expect(await frame.evaluate(() => localStorage.getItem("learn.progress.v1"))).toBeNull();
});

test("the copied badge link is short, rebuilds the badge with its steps and skills, and says so when it was cut off", async ({ page, context, browser }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/learn");
  const frame = await frameOf(page);
  await resetGuild(frame);
  const rune = await frame.evaluate(async () => {
    const lesson = await (await fetch("lessons/harbor.json")).json();
    const id: string = lesson.stops[0].runes[0].id;
    const progress: Record<string, number[]> = {};
    QUESTS.filter((q) => (q as Quest & { region: number }).region === 1).forEach((q) => { progress[q.id] = q.stops.map((_, i) => i); });
    const save = { v: 2, name: "Short Link", seed: "ABC234", since: "2026-11", evidence: "https://example.com/roadmap", progress, runes: { ["harbor:" + id]: 1 }, objectives: { "harbor:0": [0, 1, 2] }, earned: { "1": "2026-12" } };
    Guild.applyBundle(Guild.parseBundle(JSON.stringify(save)));
    return id.replace(/-/g, " ");
  });
  await frame.locator(".gh").click();
  const card = frame.getByRole("dialog", { name: "Guild card" });
  await card.getByRole("button", { name: /Harbor badge/ }).click();
  const badge = frame.getByRole("dialog", { name: /Badge: Walks the Harbor/ });
  await badge.getByRole("button", { name: "Copy badge link" }).click();
  await expect(badge.getByRole("button", { name: "Link copied" })).toBeVisible();
  const link = await page.evaluate(() => navigator.clipboard.readText());
  expect(link).toMatch(/\/learn#b=[A-Za-z0-9_-]+$/);
  expect(link.length).toBeLessThan(500);
  // a stranger opens it in a clean browser
  const other = await browser.newContext(); const guest = await other.newPage();
  await guest.goto(link);
  const seen = await frameOf(guest);
  const shown = seen.getByRole("dialog", { name: /Badge: Walks the Harbor/ });
  await expect(shown).toContainText("Earned · Short Link");
  await expect(shown.locator('a[href="https://example.com/roadmap"]')).toBeVisible();
  await expect(shown.locator(".gc__steps")).toHaveText("3 of " + (await shown.locator(".gc__steps").textContent())!.split(" of ")[1]);
  await expect(shown).toContainText(rune);
  await expect(shown).toContainText("Earned · Short Link · December 2026");
  await expect(shown).toContainText("Issued by the Learn path on portfolio.tjakoen.com");
  await expect(shown.getByRole("link", { name: "See the quests" })).toHaveAttribute("href", /\/learn#quest=/);
  expect(await seen.evaluate(() => localStorage.getItem("learn.progress.v1"))).toBeNull();
  // a chat app that cuts the link in half does not leave a blank page
  const cut = guest.url().replace(/\/learn#b=(.{20}).*$/, "/learn#b=$1");
  await guest.goto(cut); await guest.reload();
  await expect((await frameOf(guest)).getByRole("dialog", { name: "Badge link problem" })).toContainText("cut off or changed");
  await other.close();
});


test("a badge link still reads correctly after the path is reordered, because quests and runes are named by their ids", async ({ page }) => {
  await page.goto("/learn");
  const frame = await frameOf(page);
  await resetGuild(frame);
  const result = await frame.evaluate(async () => {
    const lesson = await (await fetch("lessons/harbor.json")).json();
    const progress: Record<string, number[]> = {};
    const harbor = QUESTS.filter((q) => (q as Quest & { region: number }).region === 1);
    harbor.forEach((q) => { progress[q.id] = q.stops.map((_, i) => i); });
    const rune = lesson.stops[1].runes[0].id;
    const bd = { name: "Order", evidence: "", since: "", seed: "ABC234", progress, runes: { ["harbor:" + rune]: 1 }, objectives: {}, earned: { "1": "2026-12" } };
    const reg = { n: 1 };
    const code = await Guild.shortBadgeCode(reg, bd);
    QUESTS.reverse();                                   // the path is reordered after the link was made
    const back = await Guild.badgeFromShort(code);
    QUESTS.reverse();
    return { why: back.why, quests: Object.keys(back.bd?.progress || {}).length, expected: harbor.length, rune: !!back.bd?.runes["harbor:" + rune], earned: back.bd?.earned["1"] };
  });
  expect(result).toEqual({ why: undefined, quests: result.expected, expected: result.expected, rune: true, earned: "2026-12" });
});


test("a badge page lists what the holder learned, opens a rune's idea and where it was taught, and lets a visitor copy the link", async ({ page, browser }) => {
  await page.goto("/learn");
  const frame = await frameOf(page);
  await resetGuild(frame);
  const link = await frame.evaluate(async () => {
    const lesson = await (await fetch("lessons/harbor.json")).json();
    const runes: Record<string, number> = {}; lesson.stops.forEach((st: { runes: { id: string }[] }) => st.runes.forEach((r) => { runes["harbor:" + r.id] = 1; }));
    const progress: Record<string, number[]> = {};
    QUESTS.filter((q) => (q as Quest & { region: number }).region === 1).forEach((q) => { progress[q.id] = q.stops.map((_, i) => i); });
    const bd = Guild.parseBundle(JSON.stringify({ v: 2, name: "Visitor Test", seed: "ABC234", since: "2026-11", evidence: "", progress, runes, objectives: {}, earned: { "1": "2026-12" } }));
    return location.origin + "/learn#b=" + await Guild.shortBadgeCode({ n: 1 }, bd);
  });
  const context = await browser.newContext(); await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const guest = await context.newPage(); await guest.goto(link);
  const seen = await frameOf(guest);
  const badge = seen.getByRole("dialog", { name: /Badge: Walks the Harbor/ });
  await expect(badge).toContainText("What they learned");
  await expect(badge.locator(".gc__rcount")).toHaveText(/^\d+ of \d+$/);
  const first = badge.locator("[data-rune]").first();
  await expect(first).toHaveAttribute("aria-expanded", "false");
  await first.click();
  await expect(first).toHaveAttribute("aria-expanded", "true");
  const detail = badge.locator("[data-runedetail]");
  await expect(detail).toBeVisible();
  await expect(detail.locator("blockquote")).not.toBeEmpty();
  await expect(detail.getByRole("link", { name: "Open that stop" })).toHaveAttribute("href", /\/learn#stop=[a-z0-9-]+\.\d+$/);
  await first.click();
  await expect(detail).toBeHidden();
  // a visitor can take the link away from the page itself
  await badge.getByRole("button", { name: "Copy badge link" }).click();
  await expect(badge.locator("[data-linkmsg]")).toHaveText("Link copied.");
  expect(await guest.evaluate(() => navigator.clipboard.readText())).toBe(link);
  await context.close();
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 375, height: 812 }, hasTouch: true });

  test("the map takes the screen above the shell's bottom bar, with one more zoom level out and the panel as a modal", async ({ page }) => {
    await page.goto("/learn");
    const frame = await frameOf(page);
    // nothing of the map sits behind the shell's bottom bar
    const gap = await page.evaluate(() => {
      const f = document.getElementById("learn-frame")!.getBoundingClientRect(), nav = document.querySelector(".mobile-nav")!.getBoundingClientRect();
      return nav.top - f.bottom;
    });
    expect(gap).toBeGreaterThanOrEqual(-1);
    // the whole island fits at the first view, one level out from World
    expect(await frame.evaluate(() => V.z)).toBe(1);
    await expect(frame.locator("#zname")).toHaveText("Overview");
    // the guide is closed until asked for, and the map carries its own previous and next
    await expect(frame.locator("#panel")).toBeHidden();
    await expect(frame.locator("#mnav")).toBeVisible();
    await frame.locator("#mopen").click();
    await expect(frame.locator("#panel")).toBeVisible();
    await frame.locator("#pclose").click();
    await expect(frame.locator("#panel")).toBeHidden();
    await frame.evaluate(() => { selectRegion(2); });
    await frame.locator("#pclose").click();
    await expect(frame.locator("#mlbl")).toHaveText(/Region 2 of 6/);
    await frame.locator("#mnext").click();
    await expect(frame.locator("#mlbl")).toHaveText(/Region 3 of 6/);
    await expect(frame.locator("#panel")).toBeHidden();
  });

  test("two fingers pinch the map onto the nearest zoom level, and pinching in goes back out", async ({ page }) => {
    await page.goto("/learn");
    const frame = await frameOf(page);
    const z = () => frame.evaluate(() => V.z);
    const preview = await frame.evaluate(async () => {
      const st = document.getElementById("stage")!;
      const center = [V.cx, V.cy];
      const fire = (t: string, id: number, x: number, y: number) => st.dispatchEvent(new PointerEvent(t, { pointerId: id, pointerType: "touch", clientX: x, clientY: y, bubbles: true }));
      fire("pointerdown", 1, 150, 300); fire("pointerdown", 2, 230, 300);
      for (let i = 1; i <= 10; i++) { fire("pointermove", 1, 150 - i * 6, 300); fire("pointermove", 2, 230 + i * 6, 300); await new Promise((r) => setTimeout(r, 16)); }
      const result = { center, during: [V.cx, V.cy], scale: new DOMMatrix(getComputedStyle(st).transform).a };
      fire("pointerup", 2, 290, 300); fire("pointerup", 1, 90, 300);
      return result;
    });
    expect(preview.during).toEqual(preview.center);
    expect(preview.scale).toBeGreaterThan(2);
    await expect.poll(z).toBe(3);
    await frame.evaluate(async () => {
      const st = document.getElementById("stage")!;
      const fire = (t: string, id: number, x: number, y: number) => st.dispatchEvent(new PointerEvent(t, { pointerId: id, pointerType: "touch", clientX: x, clientY: y, bubbles: true }));
      fire("pointerdown", 1, 90, 300); fire("pointerdown", 2, 290, 300);
      for (let i = 1; i <= 10; i++) { fire("pointermove", 1, 90 + i * 7, 300); fire("pointermove", 2, 290 - i * 7, 300); await new Promise((r) => setTimeout(r, 16)); }
      fire("pointerup", 2, 220, 300); fire("pointerup", 1, 160, 300);
    });
    await expect.poll(z).toBe(1);
  });
});

test.describe("the ant game never runs on /learn", () => {
  test("the control: the home page still has the status-bar ant and it opens the Nest", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator(".nest-switch")).toBeVisible();
    await page.locator(".nest-switch").click();
    await expect(page.locator("#nest-mock")).toBeVisible();
  });

  test("no status-bar ant, no Nest by launcher or by address, and no stray ant even when forced", async ({ page }) => {
    await page.goto("/learn?nest=play");
    await frameOf(page);
    await expect(page.locator(".nest-switch")).toBeHidden();
    await expect(page.locator("#nest-mock")).toHaveCount(0);
    await expect(page.locator("html")).not.toHaveAttribute("data-nest-open", /.*/);
    // the launcher and the stray hook exist as placeholders, and both refuse
    await page.evaluate(() => { (window as unknown as { __nestLauncher?: { open(): void } }).__nestLauncher?.open(); });
    await page.evaluate(async () => { await (window as unknown as { __nestStray?: { spawn(force?: boolean): Promise<void> } }).__nestStray?.spawn(true); });
    await page.waitForTimeout(800);
    await expect(page.locator("#nest-mock")).toHaveCount(0);
    await expect(page.locator(".nest-stray, .nest-ant, .nest-hill-live")).toHaveCount(0);
    await expect(page.locator("html")).not.toHaveAttribute("data-nest-open", /.*/);
  });
});

test("searching opens the panel on Enter or on the search icon, and typing alone does not", async ({ page }) => {
  await page.goto("/learn");
  const frame = await frameOf(page);
  await frame.locator("#fold").click();
  await expect(frame.locator("#panel")).toBeHidden();
  await frame.locator("#q").fill("loop");
  await expect(frame.locator("#panel")).toBeHidden();
  await frame.locator("#q").press("Enter");
  await expect(frame.locator("#panel")).toBeVisible();
  await expect(frame.locator("#panel h3")).toHaveText("Search");
  await frame.locator("#fold").click();
  await expect(frame.locator("#panel")).toBeHidden();
  await frame.locator("#qgo").click();
  await expect(frame.locator("#panel")).toBeVisible();
});

test.describe("search on a phone", () => {
  test.use({ viewport: { width: 375, height: 812 }, hasTouch: true });
  test("typing shows nothing over the map, and Enter or the icon opens the modal", async ({ page }) => {
    await page.goto("/learn");
    const frame = await frameOf(page);
    await frame.locator("#q").fill("loop");
    await expect(frame.locator("#panel")).toBeHidden();
    await frame.locator("#q").press("Enter");
    await expect(frame.locator("#panel")).toBeVisible();
    await expect(frame.locator("#panel .results .rowbtn")).not.toHaveCount(0);
    await frame.locator("#pclose").click();
    await expect(frame.locator("#panel")).toBeHidden();
    await frame.locator("#qgo").click();
    await expect(frame.locator("#panel")).toBeVisible();
  });
});

test("when a chapter ends playback can reset and the footer can advance", async ({ page }) => {
  await page.goto("/learn");
  const frame = await frameOf(page);
  await frame.evaluate(() => localStorage.removeItem("learn.progress.v1"));
  await frame.evaluate(() => { selectQuest("ai-teammate-never-asks-questions"); });
  await frame.locator('[data-act="begin"]').click();
  const book = frame.locator(".bk");
  const play = book.locator('[data-do="play"]');
  await expect(book.locator(".bk__crumb")).toContainText("Stop 1 of 2");
  for (let i = 0; i < 12; i++) { if ((await play.textContent()) === "Reset") break; await nextLine(book); }
  await expect(play).toHaveText("↻");
  // covering every line ticks the trial by itself, so the chapter is complete without a click
  await expect(book.locator(".bk__finish p")).toHaveText("Stop complete.");
  await expect(play).not.toHaveClass(/primary/);
  const trial = book.locator(".bk__trial");
  await expect(trial).toBeInViewport();
  await expect(trial.getByRole("checkbox")).toBeChecked();
  await expect(book.getByRole("button", { name: "Scroll to Trial" })).toBeHidden();
  await book.getByRole("button", { name: "Next stop", exact: true }).click();
  await expect(book.locator(".bk__crumb")).toContainText("Stop 2 of 2");
  for (let i = 0; i < 12; i++) { if ((await play.textContent()) === "Reset") break; await nextLine(book); }
  await expect(play).toHaveText("↻");
  // at a quest's last stop the same arrow goes on to the next quest, so it is never a dead end
  await expect(book.getByRole("button", { name: "Next quest", exact: true }).first()).toBeEnabled();
  await play.click();
  await expect(play).toHaveText("▶");
  await expect(book.locator(".bk__crumb")).toContainText("Stop 2 of 2");
});

test("covering the rune line checks its objective and celebrates the first unlock only", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/learn");
  const frame = await frameOf(page);
  await frame.evaluate(() => selectQuest("start-here"));
  await frame.locator('[data-act="begin"]').click();
  const book = frame.locator(".bk");
  const next = { click: () => nextLine(book) };
  const objectives = book.locator(".bk__objectives summary");
  const reward = book.getByRole("dialog", { name: "Rune earned" });
  await expect(objectives).toHaveText("Objectives 0 of 7");
  await next.click();
  await expect(objectives).toHaveText("Objectives 1 of 7");
  await book.locator('[data-do="nextstop"]').click();
  await expect(objectives).toHaveText(/^Objectives 0 of /);
  await book.locator('[data-do="prevstop"]').click();
  await expect(objectives).toHaveText("Objectives 1 of 7");
  for (let i = 0; i < 6; i++) await next.click();
  await expect(reward).toBeHidden();
  await expect(objectives).toHaveText("Objectives 6 of 7");
  await next.click();
  await expect(reward).toBeHidden();
  await book.getByRole("button", { name: "Rune earned: builders not coders" }).click();
  await expect(reward).toContainText("builders not coders");
  await expect(reward).toContainText("You can hand the bricklaying to an AI.");
  await expect(reward.getByRole("button", { name: "Continue" })).toBeFocused();
  await reward.getByRole("button", { name: "Continue" }).click();
  await expect(objectives).toHaveText("Objectives 7 of 7");
  await expect(book.locator(".bk__trial")).toBeInViewport();
  await book.getByRole("button", { name: "Previous line" }).click();
  await next.click();
  await next.click();
  await expect(reward).toBeHidden();
  await expect(book.locator(".bk__finish")).toContainText("Stop complete");
});

test("the reading actions share the right footer and the bar ends at the right edge", async ({ page }) => {
  await page.goto("/learn");
  const frame = await frameOf(page);
  await frame.evaluate(() => selectQuest("ai-teammate-never-asks-questions"));
  await frame.locator('[data-act="begin"]').click();
  const book = frame.locator(".bk");
  const footer = book.locator(".bk__footer");
  await expect(footer.getByRole("group", { name: "Lesson playback" })).toBeVisible();
  await expect(footer.getByRole("button", { name: "Mark stop done" })).toHaveCount(0);
  await expect(footer).not.toContainText(/line \d+ of/);
  await expect(footer.getByRole("button", { name: "First chapter of this quest" })).toHaveCount(0);
  const note = (await book.locator(".bk__note").boundingBox())!;
  expect((await footer.boundingBox())!.x).toBeGreaterThanOrEqual(note.x + note.width);
  const edges = await book.evaluate(() => {
    const bar = document.querySelector(".bk__footer")!.getBoundingClientRect();
    const buttons = [...document.querySelectorAll(".bk__footer button")].filter((b) => b.getClientRects().length);
    const last = buttons.at(-1)!.getBoundingClientRect();
    const pad = parseFloat(getComputedStyle(document.querySelector(".bk__footer")!).paddingRight);
    const transport = document.querySelector(".bk__transport")!.getBoundingClientRect();
    const stops = document.querySelector(".bk__stop-nav")!.getBoundingClientRect();
    return { gap: Math.abs(bar.right - pad - last.right), last: buttons.at(-1)!.getAttribute("aria-label"),
      transportLeft: Math.round(transport.left), transportRight: Math.round(transport.right),
      stopsRight: Math.round(stops.right), rows: new Set(buttons.map((b) => { const r = b.getBoundingClientRect(); return Math.round((r.top + r.height / 2) / 8); })).size };
  });
  expect(edges.gap).toBeLessThanOrEqual(1);
  expect(edges.last).toBe("Next stop");
  // playback floats left, the stop picker and completion sit right, and the desktop bar stays one row
  expect(edges.transportLeft).toBeLessThanOrEqual(edges.stopsRight - 200);
  expect(edges.transportRight).toBeLessThan(edges.stopsRight);
  expect(edges.rows).toBe(1);
  const stops = footer.getByRole("group", { name: "Stop navigation" });
  const picker = stops.locator("summary");
  await expect(picker).toHaveText("Stop 1 of 2");
  await picker.click();
  await stops.locator(".tick").first().click();
  await expect(stops.locator('[aria-current="step"] .n')).toHaveAttribute("data-done", "true");
  await expect(stops.locator('.tick[aria-pressed="true"]')).toHaveCount(1);
  await book.locator(".bk__note").click();
  await expect(stops.locator("details")).not.toHaveAttribute("open", "");
  await picker.click();
  await stops.locator('.rowbtn', { hasText: "Brief it, and stay the orchestrator" }).click();
  await expect(picker).toHaveText("Stop 2 of 2");
  await expect(stops.getByRole("button", { name: "Next quest" })).toBeEnabled();
});

test("a rune explains what it means, not just the phrase, and reopens from the Runes tab", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/learn");
  const frame = await frameOf(page);
  await frame.evaluate(() => localStorage.removeItem("learn.runes.v1"));
  await frame.evaluate(() => selectQuest("start-here"));
  await frame.locator('[data-act="begin"]').click();
  const book = frame.locator(".bk");
  const reward = book.getByRole("dialog", { name: "Rune earned" });
  for (let i = 0; i < 7; i++) await nextLine(book);
  await book.getByRole("button", { name: "Rune earned: builders not coders" }).click();
  await expect(reward).toBeVisible();
  await expect(reward.getByRole("heading")).toHaveText("Rune earned");
  await expect(reward).toContainText("What it means");
  await expect(reward.locator(".bk__reward-means")).toContainText("Architect and bricklayer");
  await expect(reward.locator("blockquote")).toHaveText("You can hand the bricklaying to an AI.");
  await expect(reward.locator(".bk__reward-where")).toContainText("Stop 1 · Before you set off");
  await reward.getByRole("button", { name: "Continue" }).click();
  await expect(reward).toBeHidden();
  await book.getByRole("tab", { name: "Runes" }).click();
  await book.getByRole("button", { name: "Rune: builders not coders" }).click();
  await expect(reward).toBeVisible();
  await expect(reward.locator(".bk__reward-means")).toContainText("Architect and bricklayer");
  await reward.getByRole("button", { name: "Continue" }).click();
  await expect(reward).toBeHidden();
});

test("closing the book leaves the panel on the chapter that was open", async ({ page }) => {
  await page.goto("/learn");
  const frame = await frameOf(page);
  await frame.evaluate(() => selectQuest("ai-teammate-never-asks-questions"));
  await frame.locator('[data-act="begin"]').click();
  const book = frame.locator(".bk");
  await book.locator('[data-do="nextstop"]').click();
  await expect(book.locator(".bk__crumb")).toContainText("Stop 2 of 2");
  const title = (await book.locator(".bk__crumb").textContent())!.split(" · ").at(-1)!;
  await page.keyboard.press("Escape");
  await expect(book).toBeHidden();
  const panel = frame.locator("#panel");
  await expect(panel.locator(".stopline[data-sel]")).toContainText(title);
  await expect(panel.locator(".stopline[data-sel] .sn")).toHaveText("2");
});

test("finishing a region shows the badge overlay with what it stands for", async ({ page }) => {
  await page.goto("/learn");
  const frame = await frameOf(page);
  const quests = await frame.evaluate(() => QUESTS.filter((q) => q.region === 5).map((q) => [q.id, q.stops.length]));
  await frame.evaluate((rows) => {
    const progress: Record<string, number[]> = {};
    rows.forEach(([id, n], i) => { const last = i === rows.length - 1; progress[id as string] = Array.from({ length: last ? (n as number) - 1 : (n as number) }, (_, k) => k); });
    localStorage.setItem("learn.progress.v1", JSON.stringify(progress));
    localStorage.setItem("learn.badges.v1", "{}");
  }, quests);
  await page.goto("/learn");
  const again = await frameOf(page);
  const won = again.locator(".gc__won");
  await expect(won).toBeHidden();
  await again.evaluate((rows) => { const [id, n] = rows.at(-1)!; PROG[id as string].add((n as number) - 1); persist(); }, quests);
  await expect(won).toBeVisible();
  await expect(won.getByRole("heading")).toHaveText("Walks the GRAIN Keep");
  await expect(won).toContainText("What it means");
  await expect(won).toContainText("you can design a surface an AI can operate");
  await expect(won).toContainText("5 of 5 stops finished");
  await expect(won.locator(".gc__steps")).toHaveText(/^\d+ of \d+ steps read$/);
  await expect(won.getByRole("button", { name: "View badge" })).toBeVisible();
  expect(await again.evaluate(() => JSON.parse(localStorage.getItem("learn.badges.v1") || "{}")["5"])).toBe(1);
  // the month it was earned is kept, so a badge link can say when
  expect(await again.evaluate(() => JSON.parse(localStorage.getItem("learn.earned.v1") || "{}")["5"])).toMatch(/^\d{4}-\d{2}$/);
  await won.getByRole("button", { name: "Continue" }).click();
  await expect(won).toBeHidden();
});

test("the badge page says what the badge means, and goes back to the guild card", async ({ page }) => {
  await page.goto("/learn");
  const frame = await frameOf(page);
  await frame.evaluate(() => selectQuest("start-here"));
  await frame.locator(".gh").click();
  const card = frame.getByRole("dialog", { name: "Guild card" });
  await card.getByRole("button", { name: /Loop Forest badge/ }).click();
  const badge = frame.getByRole("dialog", { name: /Badge: Walks the Loop Forest/ });
  await expect(badge).toContainText("What it means");
  await expect(badge).toContainText("you can run a piece of work as a loop");
  await expect(badge).toContainText("What it takes");
  await expect(badge).toContainText("Every stop and its trial in the 4 Loop Forest quests");
  await expect(badge.locator(".gc__steps")).toHaveText(/^\d+ of \d+ steps read$/);
  await expect(badge).toContainText("0 of 15 stops finished");
  await badge.getByRole("button", { name: "Back to guild card" }).click();
  await expect(card).toBeVisible();
  await expect(badge).toBeHidden();
  // Escape from a badge also returns to the card, and the close button does the same
  await card.getByRole("button", { name: /Loop Forest badge/ }).click();
  await page.keyboard.press("Escape");
  await expect(card).toBeVisible();
  await card.getByRole("button", { name: /Loop Forest badge/ }).click();
  await badge.getByRole("button", { name: "Close" }).click();
  await expect(card).toBeVisible();
});

test("the guild card holds focus inside itself and gives it back to the button that opened it", async ({ page }) => {
  await page.goto("/learn");
  const frame = await frameOf(page);
  await frame.evaluate(() => selectQuest("start-here"));
  await frame.locator(".gh").click();
  const card = frame.getByRole("dialog", { name: "Guild card" });
  await expect(card).toBeVisible();
  // Tab cannot walk out of the dialog: every stop it makes is inside the box.
  const inside = () => frame.evaluate(() => Boolean(document.activeElement && document.activeElement.closest(".gc")));
  for (let i = 0; i < 10; i++) { await page.keyboard.press("Tab"); expect(await inside()).toBe(true); }
  // The map underneath is inert while the card is open, and usable again after Escape.
  expect(await frame.evaluate(() => (document.querySelector("#stage") as HTMLElement).inert)).toBe(true);
  await page.keyboard.press("Escape");
  await expect(card).toBeHidden();
  expect(await frame.evaluate(() => (document.querySelector("#stage") as HTMLElement).inert)).toBe(false);
  expect(await frame.evaluate(() => document.activeElement?.classList.contains("gh"))).toBe(true);
});

test("a badge opened from a link has no back button, because no guild card was opened", async ({ page }) => {
  await page.goto("/learn");
  const frame = await frameOf(page);
  const code = await frame.evaluate(() => {
    const progress: Record<string, number[]> = {};
    QUESTS.forEach((q) => { if ((q as Quest).region === 2) progress[q.id] = q.stops.map((_, i) => i); });
    return Guild.codeOf({ v: 1, name: "Test Holder", seed: "ABC234", since: "", evidence: "", progress, runes: {} });
  });
  await page.goto(`/learn#badge=2.${code}`);
  const shared = await frameOf(page);
  const foreign = shared.getByRole("dialog", { name: /Badge: Walks the Loop Forest/ });
  await expect(foreign).toBeVisible();
  await expect(foreign.getByRole("button", { name: "Back to guild card" })).toHaveCount(0);
});

test("a beat can light a figure: it is outlined, named for a screen reader, and let go on the next line", async ({ page }) => {
  await page.goto("/learn");
  const frame = await frameOf(page);
  await frame.evaluate(() => localStorage.removeItem("learn.progress.v1"));
  await frame.evaluate(() => { selectQuest("draw-it-before-the-ai-builds-it"); });
  await frame.locator('[data-act="begin"]').click();
  const book = frame.locator(".bk");
  const lit = book.locator(".bk__text .hl-fig");
  await expect(book.locator("mark.hl").first()).toBeVisible();
  await expect(lit).toHaveCount(0);
  for (let i = 0; i < 6 && (await lit.count()) === 0; i++) await nextLine(book);
  await expect(lit).toHaveCount(1);
  await expect(lit).toBeVisible();
  await expect(lit).toHaveAttribute("aria-current", "true");
  await expect(lit).toHaveAttribute("aria-label", /six drawings/i);
  expect(await lit.evaluate((el) => getComputedStyle(el).outlineStyle)).toBe("solid");
  await expect(book.locator("mark.hl")).toHaveCount(0);
  await nextLine(book);
  await expect(lit).toHaveCount(0);
  await expect(book.locator("mark.hl").first()).toBeVisible();
});

test("a figure beat still lights its figure when the reader asks for reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/learn");
  const frame = await frameOf(page);
  await frame.evaluate(() => localStorage.removeItem("learn.progress.v1"));
  await frame.evaluate(() => { selectQuest("make-it-check-its-own-work"); });
  await frame.locator('[data-act="begin"]').click();
  const book = frame.locator(".bk");
  await book.locator('[data-do="nextstop"]').click();
  const lit = book.locator(".bk__text .hl-fig");
  for (let i = 0; i < 8 && (await lit.count()) === 0; i++) await nextLine(book);
  await expect(lit).toBeVisible();
  await expect(book.locator('.bk__text [aria-label*="From done to proven"]').first()).toBeAttached();
});

test("a converted lesson lights its quotes and advances through the footer", async ({ page }) => {
  await page.goto("/learn");
  const frame = await frameOf(page);
  await frame.evaluate(() => localStorage.removeItem("learn.progress.v1"));
  await frame.evaluate(() => { selectQuest("plan-big-type-small"); });
  await frame.locator('[data-act="begin"]').click();
  const book = frame.locator(".bk");
  const play = book.locator('[data-do="play"]');
  await expect(book.locator(".bk__crumb")).toContainText("Stop 1 of 3");
  for (const stop of [1, 2, 3]) {
    await expect(book.locator(".bk__crumb")).toContainText(`Stop ${stop} of 3`);
    await expect(book.locator("mark.hl").first()).toBeVisible();
    for (let i = 0; i < 8; i++) { if ((await play.textContent()) === "Reset") break; await nextLine(book); }
    if (stop < 3) await book.getByRole("button", { name: "Next stop", exact: true }).click();
  }
  await expect(play).toHaveText("↻");
});

test("a note whose lesson is cut in two parts opens at the first part and counts its stops on from there", async ({ page }) => {
  await page.goto("/learn");
  const frame = await frameOf(page);
  await frame.evaluate(() => localStorage.removeItem("learn.progress.v1"));
  const stops = await frame.evaluate(() => { selectQuest("build-the-floor"); return QUESTS.find((q) => q.id === "build-the-floor")!.stops.length; });
  expect(stops).toBe(9);
  await frame.locator('[data-act="begin"]').click();
  const book = frame.locator(".bk");
  await expect(book.locator(".bk__crumb")).toContainText("Stop 1 of 9");
  await book.locator('[data-do="nextstop"]').click();
  await expect(book.locator(".bk__crumb")).toContainText("Stop 2 of 9");
  await book.locator(".trial input").check();
  expect(await frame.evaluate(() => localStorage.getItem("learn.progress.v1"))).toContain('"build-the-floor":[1]');
  await book.locator(".bk__stop-nav summary").click();
  await book.locator('.rowbtn', { hasText: "Score it, then take the human out of the trigger" }).click();
  await expect(book.locator(".bk__crumb")).toContainText("Stop 6 of 9");
  await book.getByRole("button", { name: "Previous stop", exact: true }).click();
  await expect(book.locator(".bk__crumb")).toContainText("Stop 5 of 9");
});

test("the quest brief groups the reading and completion actions inside the stops box", async ({ page }) => {
  await page.goto("/learn");
  const frame = await frameOf(page);
  await frame.evaluate(() => { selectQuest("ten-times-zero"); });
  const panel = frame.locator("#panel");
  const start = panel.locator(".stopbox__h button.primary");
  await expect(start).toHaveText("Begin quest");
  await expect(panel.locator(".quest-topics + .stopbox")).toBeVisible();
  const actions = panel.locator(".stopbox > .quest-actions");
  const read = actions.getByRole("button", { name: "Read the note only" });
  await expect(read).toBeVisible();
  await expect(actions.getByRole("button")).toHaveCount(1);
  await panel.evaluate((el) => { el.style.maxHeight = "300px"; el.scrollTop = el.scrollHeight; });
  await expect(panel.locator(".pfoot")).toBeInViewport();
  await frame.getByRole("button", { name: "Find my adventurer" }).click();
  await expect(start).toHaveText("Begin this stop");
  await expect(panel).toHaveJSProperty("scrollTop", 0);
  const markStop = actions.getByRole("button", { name: "Mark stop 1 as done" });
  await expect(markStop).toBeVisible();
  expect(Math.abs((await read.boundingBox())!.y - (await markStop.boundingBox())!.y)).toBeLessThanOrEqual(1);
});

test("All regions pins Start and Continue in the panel footer", async ({ page }) => {
  await page.goto("/learn");
  const frame = await frameOf(page);
  const panel = frame.locator("#panel");
  const footer = panel.getByRole("group", { name: "Start the learning path" });
  const start = footer.getByRole("button", { name: /Start at the Harbor/ });
  const resume = footer.getByRole("button", { name: "Continue" });
  await expect(start).toBeInViewport();
  // a fresh profile has nothing to continue, so Start stands alone
  await expect(resume).toHaveCount(0);
  const top = (await footer.boundingBox())!.y;
  await panel.evaluate((el) => { el.scrollTop = Math.round(el.scrollHeight / 2); });
  expect(Math.abs((await footer.boundingBox())!.y - top)).toBeLessThanOrEqual(1);
  await start.click();
  const regions = panel.getByRole("group", { name: "Region navigation" });
  await expect(regions).toBeInViewport();
  await expect(regions.getByRole("button", { name: "Previous region" })).toBeDisabled();
  await regions.getByRole("button", { name: "Next region" }).click();
  await expect(regions.locator("summary")).toHaveText("Loop Forest · 2 of 6");
  await regions.locator("summary").click();
  await regions.getByRole("button", { name: /Harbor/ }).click();
  await expect(regions.locator("summary")).toHaveText("Harbor · 1 of 6");
  await frame.evaluate(() => { PROG["start-here"]!.add(0); });
  await panel.getByRole("button", { name: "All regions" }).click();
  await expect(resume).toBeInViewport();
  await resume.click();
  await expect(panel.getByRole("button", { name: "Begin this stop" })).toBeVisible();
});

const settle = (page: Page) => page.waitForTimeout(900);

test("zooming by hand stops at Landmark, a chosen stop goes to Stops, and zooming out from there works", async ({ page }) => {
  await page.goto("/learn");
  const frame = await frameOf(page);
  const zoom = () => frame.evaluate(() => V.z);
  for (let i = 0; i < 6; i++) { await frame.locator("#zin").click({ force: true }); await settle(page); }
  expect(await zoom()).toBe(4);
  await expect(frame.locator("#zname")).toHaveText("Landmark");
  await expect(frame.locator("#zin")).toBeDisabled();
  // the plus key and a double tap go through the same step, so they stop there too
  await page.keyboard.press("+"); await settle(page);
  expect(await zoom()).toBe(4);
  // choosing a stop is the way into Stops, and the plus button is still off there
  await frame.evaluate(() => { selectStop("ten-times-zero", 0); });
  await page.waitForTimeout(1200);
  expect(await zoom()).toBe(6);
  await expect(frame.locator("#zname")).toHaveText("Stops");
  await expect(frame.locator("#zin")).toBeDisabled();
  await frame.locator("#zout").click(); await settle(page);
  expect(await zoom()).toBe(4);
  await expect(frame.locator("#zin")).toBeDisabled();
  await frame.locator("#zout").click(); await settle(page);
  expect(await zoom()).toBe(3);
  await expect(frame.locator("#zin")).toBeEnabled();
});

test("close in, a card names the region under the view, and it is gone when zoomed out", async ({ page }) => {
  await page.goto("/learn");
  const frame = await frameOf(page);
  await expect(frame.locator("#wherelbl")).toBeHidden();
  await frame.evaluate(() => { selectQuest("ten-times-zero"); });
  await page.waitForTimeout(1200);
  await expect(frame.locator("#wherelbl")).toBeVisible();
  await expect(frame.locator("#wherelbl")).toHaveText("Loop Forest");
  await frame.locator("#zout").click(); await settle(page); await frame.locator("#zout").click(); await settle(page);
  await expect(frame.locator("#wherelbl")).toBeHidden();
});

test.describe("on a phone, close in", () => {
  test.use({ viewport: { width: 375, height: 812 }, hasTouch: true });

  test("what stacks under the search bar keeps a gap from it, at the home view and close in", async ({ page }) => {
    await page.goto("/learn");
    const frame = await frameOf(page);
    const box = (q: string) => frame.evaluate((css) => { const e = document.querySelector(css); if (!e || getComputedStyle(e).display === "none") return null; const r = e.getBoundingClientRect(); return { top: r.top, bottom: r.bottom }; }, q);
    const home = { bar: (await box(".searchbar"))!, chips: (await box(".chipsbar"))!, ctl: (await box(".ctl"))! };
    expect(home.chips.top - home.bar.bottom).toBeGreaterThanOrEqual(6);
    expect(home.ctl.top - home.chips.bottom).toBeGreaterThanOrEqual(6);
    await frame.evaluate(() => { selectQuest("ten-times-zero"); document.body.removeAttribute("data-pm"); });
    await page.waitForTimeout(1300);
    const near = { bar: (await box(".searchbar"))!, ctl: (await box(".ctl"))!, where: (await box("#wherelbl"))! };
    expect(near.ctl.top - near.bar.bottom).toBeGreaterThanOrEqual(6);
    expect(near.where.top - near.bar.bottom).toBeGreaterThanOrEqual(6);
    // the folded search is its icon with its border, not a wide padded box
    expect(near.bar.bottom - near.bar.top).toBeLessThanOrEqual(52);
  });

  test("no pin is drawn under a control, the chips fold away, and the search is its icon until it is tapped", async ({ page }) => {
    await page.goto("/learn");
    const frame = await frameOf(page);
    await expect(frame.locator(".chipsbar")).toBeVisible();
    await frame.evaluate(() => { selectQuest("ten-times-zero"); document.body.removeAttribute("data-pm"); });
    await page.waitForTimeout(1300);
    expect(await frame.evaluate(() => V.z)).toBe(4);
    // the chips and the search field step aside to give the map room
    await expect(frame.locator(".chipsbar")).toBeHidden();
    await expect(frame.locator("#q")).toBeHidden();
    await expect(frame.locator(".searchbar .qgo")).toBeVisible();
    // no visible pin or card has its centre under a control
    const covered = await frame.evaluate(() => {
      const ctl = [".ctl", ".mnav", ".topright", ".zbar", ".searchbar", ".chipsbar"].map((q) => document.querySelector(q)).filter((e): e is Element => !!e && getComputedStyle(e).display !== "none" && getComputedStyle(e).visibility !== "hidden").map((e) => e.getBoundingClientRect());
      return [...document.querySelectorAll<HTMLElement>("#over .hit, #over .lbl")].filter((e) => getComputedStyle(e).visibility !== "hidden").filter((e) => {
        const r = e.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
        return ctl.some((c) => cx > c.left && cx < c.right && cy > c.top && cy < c.bottom);
      }).map((e) => (e.getAttribute("aria-label") || e.textContent || "").slice(0, 30));
    });
    expect(covered).toEqual([]);
    // a tap opens the field, ready to type; leaving it empty folds it away again
    await frame.locator(".searchbar .qgo").click();
    await expect(frame.locator("#q")).toBeVisible();
    await expect(frame.locator("#q")).toBeFocused();
    await frame.locator("#q").blur();
    await expect(frame.locator("#q")).toBeHidden();
  });
});

test("a diagram opens full size over the book, says only that it pans, and Escape closes it without closing the book", async ({ page }) => {
  await page.route("**/learn-map/audio/**", (route) => route.abort());
  await page.goto("/learn");
  const frame = await frameOf(page);
  await frame.evaluate(() => { localStorage.clear(); selectQuest("start-here"); });
  await frame.locator('[data-act="note"]').click();
  const book = frame.locator(".bk");
  const figure = book.locator(".bk__note figure.diagram").first();
  await expect(figure.locator(".diagram__hint")).toHaveText("Drag to pan.");
  await figure.locator("[data-expand-fig]").click();
  await expect(figure).toHaveClass(/bk__fig-modal/);
  const box = (await figure.boundingBox())!;
  expect(box.height).toBeGreaterThan(300);
  await page.keyboard.press("Escape");
  await expect(figure).not.toHaveClass(/bk__fig-modal/);
  await expect(book).toBeVisible();
});

// A note carries live figures (the six rules, the model picker, the Nest). The book has to upgrade them the way the note page does,
// not leave the static markup that stands in when scripts are off.
for (const slug of ["how-the-model-layer-works", "necessity-and-the-model-layer", "ten-times-zero", "build-the-floor", "close-the-window-find-a-room", "the-voice-file", "the-site-has-ants"]) {
  test(`the live figures in ${slug} come alive in the book`, async ({ page }) => {
    await page.route("**/learn-map/audio/**", (route) => route.abort());
    await page.goto("/learn");
    const frame = await frameOf(page);
    const known = await frame.evaluate((id) => QUESTS.some((q) => q.id === id), slug);
    test.skip(!known, `${slug} is not a quest`);
    await frame.evaluate((id) => { localStorage.clear(); selectQuest(id); }, slug);
    await frame.locator('[data-act="note"]').click();
    const hosts = frame.locator(".bk__text [data-live-figure]");
    await expect(hosts.first()).toBeVisible();
    const staticMarkup = await frame.evaluate(async (id) => {
      const q = QUESTS.find((x) => x.id === id) as unknown as { draft?: boolean };
      const html = await (await fetch((q.draft ? "/drafts/" : "/notes/") + id)).text();
      return [...new DOMParser().parseFromString(html, "text/html").querySelectorAll("[data-live-figure]")].map((h) => (h as HTMLElement).innerHTML.replace(/\s+/g, " ").trim());
    }, slug);
    await expect.poll(async () => await hosts.evaluateAll((els, was) => els.filter((e, i) => e.innerHTML.replace(/\s+/g, " ").trim() === was[i]).length, staticMarkup), { timeout: 15000 }).toBe(0);
    // upgraded is not enough: the picker has to draw and answer a click, which a second mount of the same figure silently broke
    const rules = frame.locator('.bk__text [data-live-figure="rules"]');
    if (await rules.count()) {
      await expect(rules.locator("[data-rules-svg] > *").first()).toBeAttached({ timeout: 8000 });
      await rules.locator('[data-rule="2"]').click();
      await expect(rules.locator("[data-rules-svg]")).toHaveAttribute("aria-label", /^Paid only on a typed yes/);
    }
  });
}

test("clicking Next line through the stop does not earn it: a line counts only after it stayed up long enough to read", async ({ page }) => {
  await page.goto("/learn");
  const frame = await frameOf(page);
  await frame.evaluate(() => selectQuest("start-here"));
  await frame.locator('[data-act="begin"]').click();
  const book = frame.locator(".bk");
  const next = book.getByRole("button", { name: "Next line", exact: true });
  await expect(book.locator(".bk__objectives summary")).toHaveText("Objectives 0 of 7");
  for (let i = 0; i < 7; i++) await next.click();
  await expect(book.locator(".bk__finish p")).not.toHaveText("Stop complete.");
  await expect(book.locator(".bk__objectives summary")).not.toHaveText("Objectives 7 of 7");
  await expect(book.locator(".bk__trial").getByRole("checkbox")).not.toBeChecked();
});

test("the book can tell a student that the stop they just finished completed a region", async ({ page }) => {
  await page.goto("/learn");
  const frame = await frameOf(page);
  const result = await frame.evaluate(() => {
    const quests = QUESTS.filter((q) => (q as unknown as { region: number }).region === 1);
    const last = quests.at(-1)!;
    for (const q of quests) q.stops.forEach((_, i) => { if (!(q === last && i === q.stops.length - 1)) PROG[q.id]!.add(i); });
    const before = Guild.finishedRegion(last.id);
    PROG[last.id]!.add(last.stops.length - 1);
    return { before, after: Guild.finishedRegion(last.id) };
  });
  expect(result.before).toBe("");
  expect(result.after).toBe("Harbor");
});

test("on a phone the book's controls sit in two rows, each a full touch target inside the screen, and the open page is marked", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/learn");
  const frame = await frameOf(page);
  await frame.evaluate(() => selectQuest("start-here"));
  await frame.locator('[data-act="begin"]').click();
  const book = frame.locator(".bk");
  await expect(book.locator(".bk__sheet")).toHaveAttribute("aria-busy", "false");
  const boxes: Record<string, { x: number; y: number; width: number; height: number }> = {};
  for (const [name, locator] of [
    ["close", book.getByRole("button", { name: "Back to map" })],
    ["note", book.locator('.bk__pg [data-page="note"]')],
    ["lesson", book.locator('.bk__pg [data-page="guide"]')],
    ["smaller", book.getByRole("button", { name: "Decrease text size" })],
    ["larger", book.getByRole("button", { name: "Increase text size" })],
    ["bionic", book.getByRole("button", { name: "Bionic" })],
  ] as const) {
    await expect(locator).toBeVisible();
    boxes[name] = (await locator.boundingBox())!;
    expect(boxes[name]!.height).toBeGreaterThanOrEqual(43);
    expect(boxes[name]!.x + boxes[name]!.width).toBeLessThanOrEqual(375);
  }
  // the close button is alone on the top row, and the rest share the second row
  expect(boxes.close!.y).toBeLessThan(boxes.note!.y);
  for (const name of ["lesson", "smaller", "larger", "bionic"]) expect(Math.abs(boxes[name]!.y - boxes.note!.y)).toBeLessThanOrEqual(2);
  expect(boxes.note!.x + boxes.note!.width).toBeLessThanOrEqual(boxes.lesson!.x);
  expect(boxes.lesson!.x + boxes.lesson!.width).toBeLessThanOrEqual(boxes.smaller!.x);
  // the page that is open is marked in the segmented pair
  const mark = (name: string) => book.locator(`.bk__pg [data-page="${name}"]`).evaluate((el) => getComputedStyle(el).backgroundColor);
  await book.locator('.bk__pg [data-page="note"]').click();
  const noteOn = await mark("note");
  expect(noteOn).not.toBe(await mark("guide"));
  await book.locator('.bk__pg [data-page="guide"]').click();
  expect(await mark("guide")).toBe(noteOn);
});
