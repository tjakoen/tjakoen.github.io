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

const card = `<!doctype html><html><head><meta charset="utf-8"><style>
  html,body{margin:0;background:${PAPER}}
  svg{display:block;font-family:Georgia,'Times New Roman',serif}
</style></head><body>
  <svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"
       role="img" aria-label="A map you can walk through: the Learn path holds 27 quests across 6 regions, 55 runes and 6 badges, as of December 4.">
    <rect width="${W}" height="${H}" style="fill:${PAPER}"/>
    <text x="96" y="98" style="fill:${MUTED};font-size:25px;letter-spacing:4px">LEARN AI WITH ME</text>
    <text x="96" y="199" style="fill:${INK};font-size:86px">A map you can</text>
    <text x="96" y="299" style="fill:${INK};font-size:86px">walk through.</text>
    <text x="96" y="372" style="fill:${INK};font-size:44px">Pick a quest, read it or listen,</text>
    <text x="96" y="428" style="fill:${INK};font-size:44px">try one small thing.</text>

    <rect x="96" y="500" width="1008" height="150" rx="8" style="fill:none;stroke:${LINE};stroke-width:2"/>
    <text x="128" y="546" style="fill:${MUTED};font-size:26px">QUESTS</text>
    <text x="128" y="618" style="fill:${INK};font-size:52px">27 short notes, 6 regions.</text>

    <rect x="96" y="680" width="1008" height="150" rx="8" style="fill:none;stroke:${LINE};stroke-width:2"/>
    <text x="128" y="726" style="fill:${MUTED};font-size:26px">RUNES</text>
    <text x="128" y="798" style="fill:${INK};font-size:52px">55 ideas worth keeping.</text>

    <rect x="96" y="860" width="1008" height="150" rx="8" style="fill:${INK}"/>
    <text x="128" y="906" style="fill:${PAPER};font-size:26px">BADGES</text>
    <text x="128" y="978" style="fill:${PAPER};font-size:52px">One for each region.</text>

    <text x="96" y="1062" style="fill:${INK};font-size:34px;font-style:italic">Snapshot of December 4.</text>
    <line x1="96" y1="1094" x2="1104" y2="1094" style="stroke:${LINE};stroke-width:1"/>
    <text x="96" y="1149" style="fill:${INK};font-size:24px">How the Learn path works</text>
    <text x="1104" y="1149" text-anchor="end" style="fill:${MUTED};font-size:22px">${HOST}</text>
  </svg>
</body></html>`;

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  await page.setContent(card, { waitUntil: "networkidle" });
  const clippedText = await page.locator("svg text").evaluateAll((nodes) => nodes
    .filter((node) => {
      const box = (node as SVGGraphicsElement).getBBox();
      return box.x < 0 || box.y < 0 || box.x + box.width > 1200 || box.y + box.height > 1200;
    }).map((node) => node.textContent));
  if (clippedText.length) throw new Error(`Card text exceeds the canvas: ${clippedText.join("; ")}`);
  const buf = await page.screenshot({ clip: { x: 0, y: 0, width: W, height: H }, type: "png" });
  await mkdir(OUT, { recursive: true });
  await writeFile(join(OUT, FILE), buf);
  console.log(`Wrote content/media/notes/${FILE} (${W}×${H}, ${(buf.length / 1024).toFixed(1)}kb)`);
} finally {
  await browser.close();
}
