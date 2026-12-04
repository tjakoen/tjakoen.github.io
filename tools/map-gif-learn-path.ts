// tools/map-gif-learn-path.ts: record the Learn path map on a first visit as a GIF for the note's "The map" section.
// Run with: bun tools/map-gif-learn-path.ts   (needs the dev server on port 3001 and ffmpeg on the path)
//
// The real /learn page is driven on a fake clock, one frame at a time. The map sits on its first-visit view with
// the whole island and the Learn AI with me panel, then the Start at the Harbor button is pressed and the map flies
// to the Harbor while the panel changes to its route. The shell's tab bar is hidden and CSS transitions are
// switched off, because the fake clock does not drive them and a half-slid panel would show up in a frame.
import { chromium } from "@playwright/test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const ORIGIN = process.env.LEARN_ORIGIN ?? "http://localhost:3001";
const OUT = join(import.meta.dir, "..", "content", "media", "notes", "learn-map-fresh.gif");
const W = 1200;
const H = 708;
const OUT_W = 960;
const FPS = 12;
const FRAMES = 60; // five seconds
const PRESS_AT = 24;

const dir = await mkdtemp(join(tmpdir(), "learn-map-gif-"));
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
  await frame.addStyleTag({ content: "*{transition:none !important}" });
  await page.clock.runFor(800);
  for (let f = 0; f < FRAMES; f++) {
    if (f === PRESS_AT) await frame.getByRole("button", { name: /Start at the Harbor/ }).click();
    await page.screenshot({ path: join(dir, `f${String(f).padStart(3, "0")}.png`), clip: { x: 0, y: 0, width: W, height: H } });
    await page.clock.runFor(1000 / FPS);
  }
  const ff = Bun.spawnSync(["ffmpeg", "-v", "error", "-y", "-framerate", String(FPS), "-i", join(dir, "f%03d.png"),
    "-vf", `scale=${OUT_W}:-1:flags=neighbor,split[a][b];[a]palettegen=max_colors=160:stats_mode=diff[p];[b][p]paletteuse=dither=none:diff_mode=rectangle`,
    "-loop", "0", OUT]);
  if (ff.exitCode !== 0) throw new Error(`ffmpeg failed: ${ff.stderr.toString()}`);
  console.log(`Wrote ${OUT}`);
} finally {
  await browser.close();
  await rm(dir, { recursive: true, force: true });
}
