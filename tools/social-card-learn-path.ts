// Render the Learn path note's social card, the map's counts, as a square image.
// Run with: bun tools/social-card-learn-path.ts
import { chromium } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { SITE } from "../src/seo.ts";

const OUT = join(import.meta.dir, "..", "content", "media", "notes");
const FILE = "how-the-learn-path-works-social.png";
const W = 1200;
const H = 1200;
const HOST = new URL(SITE.origin).host;
const PAPER = "#E2E0D8";
const INK = "#1C1B17";
const MUTED = "#6E6C64";
const LINE = "rgba(28,27,23,.18)";

// The card shows the real map, from the screenshot the note carries, so it stays colorful and true to the page.
const mapJpg = Buffer.from(await Bun.file(join(OUT, "learn-map-fresh.jpg")).arrayBuffer()).toString("base64");
const GOLD = "#8a5a14";

const card = `<!doctype html><html><head><meta charset="utf-8"><style>
  html,body{margin:0;background:${PAPER}}
  .card{position:relative;width:${W}px;height:${H}px;overflow:hidden;background:${PAPER};font-family:Georgia,'Times New Roman',serif}
  .top{position:absolute;left:0;top:0;width:${W}px;height:290px;background:${PAPER};box-sizing:border-box;padding:48px 96px 0}
  .kicker{color:${MUTED};font-size:25px;letter-spacing:4px;text-transform:uppercase}
  h1{margin:18px 0 0;color:${INK};font-size:70px;line-height:1.05;white-space:nowrap;font-weight:400}
  .sub{margin-top:20px;color:${INK};font-size:40px}
  .map{position:absolute;left:0;top:290px;width:${W}px;height:910px;background:url(data:image/jpeg;base64,${mapJpg}) no-repeat;background-size:auto 1129px;background-position:-605px -100px;border-top:6px solid ${INK}}
  .pill{position:absolute;left:96px;bottom:104px;background:${INK};color:${PAPER};font-size:38px;padding:18px 30px;border-radius:8px}
  .foot{position:absolute;left:0;bottom:0;width:${W}px;height:72px;background:${PAPER};border-top:2px solid ${INK};box-sizing:border-box;padding:0 96px;display:flex;align-items:center;justify-content:space-between;font-size:24px;color:${INK}}
  .foot span:last-child{color:${MUTED};font-size:22px}
</style></head><body>
  <div class="card" role="img" aria-label="A map you can walk through: the Learn path as a pixel-art island with six regions, 27 quests, 55 runes and 6 badges, as of December 4.">
    <div class="top"><div class="kicker">Learn AI with me</div><h1>A map you can walk through.</h1><div class="sub">27 quests, 55 runes and 6 badges. Read it or listen.</div></div>
    <div class="map"></div>
    <div class="foot"><span>How the Learn path works</span><span>${HOST}</span></div>
  </div>
</body></html>`;

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  await page.setContent(card, { waitUntil: "networkidle" });
  const clipped = await page.locator(".top *, .pill, .foot span").evaluateAll((nodes) => nodes
    .filter((node) => { const r = node.getBoundingClientRect(); return r.left < 0 || r.right > 1200 || r.bottom > 1200; })
    .map((node) => node.textContent));
  const overflow = await page.locator(".top").evaluate((el) => el.scrollHeight > el.clientHeight);
  if (clipped.length || overflow) throw new Error(`Card text exceeds its box: ${clipped.join("; ")}`);
  const buf = await page.screenshot({ clip: { x: 0, y: 0, width: W, height: H }, type: "png" });
  await mkdir(OUT, { recursive: true });
  await writeFile(join(OUT, FILE), buf);
  console.log(`Wrote content/media/notes/${FILE} (${W}×${H}, ${(buf.length / 1024).toFixed(1)}kb)`);
} finally {
  await browser.close();
}
