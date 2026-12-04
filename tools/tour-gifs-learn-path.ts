// tools/tour-gifs-learn-path.ts: record the Learn path map tour, one GIF for each camera move between two stops.
// Run with: bun tools/tour-gifs-learn-path.ts   (needs the dev server on port 3001 and ffmpeg on the path)
//
// The tour is seven stops: the whole map, then the Harbor, Loop Forest, Model Mines, Guild Hall, GRAIN Keep and the
// Summit. Every neighbouring pair gets a GIF in each direction, so Next plays the move forward and Prev plays the way
// back: the map zooms in to the Harbor, and from there the camera pans region to region. Each GIF plays once and rests
// on its last frame, which is the stop it arrives at. A still of the whole map is written too, for the stop the tour
// opens on and for the page without script.
//
// The real /learn page is driven on a fake clock advanced by hand, so the frames are evenly spaced however long a
// screenshot takes. The map's own controls are hidden and its panel padding is zeroed so the stop sits in the middle.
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
const HOLD_START = 2; // frames resting on the stop the move leaves
const MOVE = 11; // frames the camera is moving (the longest flight is 640 ms, about 8 frames, plus slack)
const HOLD_END = 3; // frames resting on the stop the move arrives at
const ZOOM_REGION = 6;
const ZOOM_MAP = 2;
const MAP_CENTER: [number, number] = [104, 84];
const STOPS = ["map", "harbor", "loop-forest", "model-mines", "guild-hall", "grain-keep", "summit"];

type Camera = { flyTo(x: number, y: number, z: number): void };
const browser = await chromium.launch();
try {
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
  await frame.evaluate(() => { (window as unknown as { pads: () => { l: number; b: number } }).pads = () => ({ l: 0, b: 0 }); });

  // REG is a top-level const of the map's script, so it is reached by its bare name, not through window.
  const goTo = (stop: number) => frame.evaluate((i) => {
    const g = globalThis as unknown as Camera;
    if (i === 0) { g.flyTo(104, 84, 2); return; }
    const r = new Function("n", "return REG[n]")(i - 1) as { c: [number, number] };
    g.flyTo(r.c[0], r.c[1], 6);
  }, stop);
  const settle = async () => { for (let i = 0; i < 12; i++) await page.clock.runFor(100); };
  const shot = (path: string) => page.screenshot({ path, clip: { x: 0, y: 0, width: W, height: H } });

  await goTo(0);
  await settle();
  await shot(join(OUT_DIR, "learn-tour-map.png"));
  console.log("Wrote learn-tour-map.png");

  for (let a = 0; a < STOPS.length - 1; a++) {
    for (const [from, to] of [[a, a + 1], [a + 1, a]] as const) {
      const dir = await mkdtemp(join(tmpdir(), "learn-tour-"));
      await goTo(from);
      await settle();
      let n = 0;
      const frameOut = async () => { await shot(join(dir, `f${String(n++).padStart(3, "0")}.png`)); await page.clock.runFor(1000 / FPS); };
      for (let i = 0; i < HOLD_START; i++) await frameOut();
      await goTo(to);
      for (let i = 0; i < MOVE + HOLD_END; i++) await frameOut();
      const out = join(OUT_DIR, `learn-tour-${STOPS[from]}-to-${STOPS[to]}.gif`);
      const ff = Bun.spawnSync(["ffmpeg", "-v", "error", "-y", "-framerate", String(FPS), "-i", join(dir, "f%03d.png"),
        "-vf", `scale=${OUT_W}:-1:flags=neighbor,split[a][b];[a]palettegen=max_colors=128:stats_mode=diff[p];[b][p]paletteuse=dither=none:diff_mode=rectangle`,
        "-loop", "-1", out]);
      if (ff.exitCode !== 0) throw new Error(`ffmpeg failed: ${ff.stderr.toString()}`);
      console.log(`Wrote learn-tour-${STOPS[from]}-to-${STOPS[to]}.gif`);
      await rm(dir, { recursive: true, force: true });
    }
  }
} finally {
  await browser.close();
}
