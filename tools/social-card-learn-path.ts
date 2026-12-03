// Render the Learn path voices note's two-voice comparison as a square social card.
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
       role="img" aria-label="Two voices on the Learn path: the Harbor in my own voice, and everything after read by a free clone made on my laptop, labelled on screen.">
    <rect width="${W}" height="${H}" style="fill:${PAPER}"/>
    <text x="96" y="98" style="fill:${MUTED};font-size:25px;letter-spacing:4px">LEARN AI WITH ME</text>
    <text x="96" y="199" style="fill:${INK};font-size:86px">Two voices.</text>
    <text x="96" y="269" style="fill:${INK};font-size:48px">The Guide tells you</text>
    <text x="96" y="325" style="fill:${INK};font-size:48px">which one you hear.</text>

    <rect x="96" y="390" width="1008" height="290" rx="8" style="fill:none;stroke:${LINE};stroke-width:2"/>
    <text x="128" y="436" style="fill:${MUTED};font-size:26px">THE HARBOR</text>
    <text x="128" y="510" style="fill:${INK};font-size:52px">My own voice.</text>
    <text x="128" y="572" style="fill:${INK};font-size:38px">150 lines, about 36 minutes,</text>
    <text x="128" y="624" style="fill:${INK};font-size:38px">read one sentence at a time.</text>

    <rect x="96" y="716" width="1008" height="290" rx="8" style="fill:${INK}"/>
    <text x="128" y="762" style="fill:${PAPER};font-size:26px">EVERYTHING AFTER</text>
    <text x="128" y="836" style="fill:${PAPER};font-size:52px">A free clone, on my laptop.</text>
    <text x="128" y="898" style="fill:${PAPER};font-size:38px">Not the best quality, and the</text>
    <text x="128" y="950" style="fill:${PAPER};font-size:38px">Guide says so on screen.</text>

    <text x="96" y="1062" style="fill:${INK};font-size:34px;font-style:italic">Snapshot of December 3.</text>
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
