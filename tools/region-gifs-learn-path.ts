// tools/region-gifs-learn-path.ts: record one short fly-in GIF for each region of the Learn path map.
// Run with: bun tools/region-gifs-learn-path.ts   (needs the dev server on port 3001 and ffmpeg on the path)
//
// Each GIF starts on the whole island and flies in to one region at the same zoom and the same crop, so the six
// sit side by side in a note without jumping around. The map's controls are hidden and its panel padding is zeroed
// so the region sits in the middle of the frame. The page's clock is a fake one advanced by hand, which keeps the
// frames evenly spaced however long a screenshot takes.
import { chromium } from "@playwright/test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const ORIGIN = process.env.LEARN_ORIGIN ?? "http://localhost:3001";
const OUT_DIR = join(import.meta.dir, "..", "content", "media", "notes");
const W = 960;
const H = 566;
const OUT_W = 800;
const FPS = 12;
const FRAMES = 42; // three and a half seconds: a beat on the island, the flight, then a long hold
const FLY_AT = 6;
const ZOOM = 6;
const REGIONS: Array<[number, string]> = [
  [1, "harbor"], [2, "loop-forest"], [3, "model-mines"], [4, "guild-hall"], [5, "grain-keep"], [6, "summit"],
];

type MapFrame = { REG: Array<{ c: [number, number] }>; flyTo(x: number, y: number, z: number): void; pads: () => { l: number; b: number } };
const browser = await chromium.launch();
try {
  for (const [n, slug] of REGIONS) {
    const dir = await mkdtemp(join(tmpdir(), `learn-region-${slug}-`));
    const page = await (await browser.newContext({ viewport: { width: 1400, height: 900 } })).newPage();
    await page.clock.install({ time: 0 });
    await page.goto(`${ORIGIN}/learn`);
    await page.addStyleTag({
      content: `#learn-frame{position:fixed !important;left:0;top:0;width:${W}px !important;height:${H}px !important;z-index:99999;margin:0 !important;max-width:none !important}
        .app-shell__topbar,.window-bar,.app-shell__tabs{display:none !important}`,
    });
    await page.waitForTimeout(500);
    const frame = await (await page.locator("#learn-frame").elementHandle())!.contentFrame();
    if (!frame) throw new Error("The map frame did not load");
    await frame.evaluate(() => (window as unknown as { qmReady: Promise<void> }).qmReady);
    await frame.addStyleTag({
      content: "*{transition:none !important} .col,.chipsbar,.topright,.ctl,.zbar,.attrib2,.lvl,.route,.wherelbl,.pclose,.mnav{display:none !important}",
    });
    await page.clock.runFor(800);
    await frame.evaluate(() => { (window as unknown as MapFrame).pads = () => ({ l: 0, b: 0 }); });
    for (let f = 0; f < FRAMES; f++) {
      if (f === FLY_AT) {
        // REG is a top-level const of the map's script, so it is reached by its bare name, not through window.
        await frame.evaluate(([i, z]) => {
          const g = globalThis as unknown as MapFrame;
          const r = new Function("i", "return REG[i - 1]")(i! - 1 + 1) as { c: [number, number] };
          g.flyTo(r.c[0], r.c[1], z!);
        }, [n, ZOOM]);
      }
      await page.screenshot({ path: join(dir, `f${String(f).padStart(3, "0")}.png`), clip: { x: 0, y: 0, width: W, height: H } });
      await page.clock.runFor(1000 / FPS);
    }
    const out = join(OUT_DIR, `learn-region-${slug}.gif`);
    const ff = Bun.spawnSync(["ffmpeg", "-v", "error", "-y", "-framerate", String(FPS), "-i", join(dir, "f%03d.png"),
      "-vf", `scale=${OUT_W}:-1:flags=neighbor,split[a][b];[a]palettegen=max_colors=128:stats_mode=diff[p];[b][p]paletteuse=dither=none:diff_mode=rectangle`,
      "-loop", "0", out]);
    if (ff.exitCode !== 0) throw new Error(`ffmpeg failed: ${ff.stderr.toString()}`);
    console.log(`Wrote ${out}`);
    await page.context().close();
    await rm(dir, { recursive: true, force: true });
  }
} finally {
  await browser.close();
}
