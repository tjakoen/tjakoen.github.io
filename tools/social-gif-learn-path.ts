// tools/social-gif-learn-path.ts: record the Learn path map as a six second GIF for the note's social post.
// Run with: bun tools/social-gif-learn-path.ts   (needs the dev server on port 3001 and ffmpeg on the path)
//
// The real /learn page is driven, not redrawn, so the GIF shows the map the way a visitor sees it. The page's
// clock is replaced with a fake one and advanced by hand, one frame at a time, so the camera flights come out
// evenly spaced however long a screenshot takes. The map visits the six regions in order and zooms back out.
// CSS transitions are switched off in the frame, because the fake clock does not drive them and a half-slid
// panel would show up in a frame.
import { chromium } from "@playwright/test";
import { mkdir, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const ORIGIN = process.env.LEARN_ORIGIN ?? "http://localhost:3001";
const OUT = join(import.meta.dir, "..", "content", "media", "notes", "how-the-learn-path-works-social.gif");
const W = 1200;
const H = 708;
const FPS = 15;
const FRAMES = 90; // six seconds
// The frame each region is reached on, then the frame the map zooms back out on (region 0).
const VISITS: Array<[number, number]> = [[8, 1], [22, 2], [36, 3], [50, 4], [64, 5], [76, 6], [86, 0]];

const dir = await mkdtemp(join(tmpdir(), "learn-gif-"));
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

  let next = 0;
  for (let f = 0; f < FRAMES; f++) {
    if (next < VISITS.length && f >= VISITS[next]![0]) {
      const region = VISITS[next]![1];
      next++;
      await frame.evaluate((n) => {
        const w = window as unknown as { selectRegion(n: number): void; home(): void };
        if (n) w.selectRegion(n); else w.home();
      }, region);
    }
    await page.screenshot({ path: join(dir, `f${String(f).padStart(3, "0")}.png`), clip: { x: 0, y: 0, width: W, height: H } });
    await page.clock.runFor(1000 / FPS);
  }
  await mkdir(join(OUT, ".."), { recursive: true });
  const ff = Bun.spawnSync(["ffmpeg", "-v", "error", "-y", "-framerate", String(FPS), "-i", join(dir, "f%03d.png"),
    "-vf", "split[a][b];[a]palettegen=max_colors=160:stats_mode=diff[p];[b][p]paletteuse=dither=none:diff_mode=rectangle",
    "-loop", "0", OUT]);
  if (ff.exitCode !== 0) throw new Error(`ffmpeg failed: ${ff.stderr.toString()}`);
  console.log(`Wrote ${OUT} (${W}x${H}, ${FRAMES / FPS}s)`);
} finally {
  await browser.close();
  await rm(dir, { recursive: true, force: true });
}
