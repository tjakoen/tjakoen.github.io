// portfolio/tools/social-card-desk-view.ts — render the LinkedIn social image for the Desk View note.
//
// Same card family as tools/social-card-quality-layer.ts (1200×1200, paper and ink, Georgia, the
// host in the footer). The picture is the room itself at night, read from the note's own screenshot,
// because a card about a 3D room that shows a bar chart would be hiding the one thing worth seeing.
//
//   bun run social:card:desk-view   # → content/media/notes/close-the-window-find-a-room-social.png
import { chromium } from "@playwright/test";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { SITE } from "../src/seo.ts";

const OUT = join(import.meta.dir, "..", "content", "media", "notes");
const SHOT = join(import.meta.dir, "..", "content", "media", "desk-view", "night.jpg");
const FILE = "close-the-window-find-a-room-social.png";
const W = 1200;
const H = 1200;
const HOST = new URL(SITE.origin).host;
const PAPER = "#E2E0D8";
const INK = "#1C1B17";
const MUTED = "#6E6C64";
const LINE = "rgba(28,27,23,.18)";

// The screenshot is 2880×1800. It sits full width inside the margins, so its height follows.
const X0 = 96;
const PIC_W = W - 2 * X0;
const PIC_H = Math.round((PIC_W * 1800) / 2880);
const PIC_Y = 380;
const shot = `data:image/jpeg;base64,${(await readFile(SHOT)).toString("base64")}`;

const card = `<!doctype html><html><head><meta charset="utf-8"><style>
  html,body{margin:0;background:${PAPER}}
  svg{display:block;font-family:Georgia,'Times New Roman',serif}
</style></head><body>
  <svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
    <rect width="${W}" height="${H}" style="fill:${PAPER}"/>
    <text x="${X0}" y="170" style="fill:${INK};font-size:68px">Close the window and</text>
    <text x="${X0}" y="250" style="fill:${INK};font-size:68px">there is a room behind it.</text>
    <text x="${X0}" y="320" style="fill:${MUTED};font-size:28px">My portfolio, zoomed out onto its own desk. Click the lamp for night.</text>
    <image href="${shot}" x="${X0}" y="${PIC_Y}" width="${PIC_W}" height="${PIC_H}"/>
    <rect x="${X0}" y="${PIC_Y}" width="${PIC_W}" height="${PIC_H}" style="fill:none;stroke:${LINE};stroke-width:1"/>
    <text x="${X0}" y="${PIC_Y + PIC_H + 62}" style="fill:${INK};font-size:32px">432 planes of CSS, no WebGL, eleven pictures of design.</text>
    <line x1="${X0}" y1="1122" x2="${W - X0}" y2="1122" style="stroke:${LINE};stroke-width:1"/>
    <text x="${X0}" y="1158" style="fill:${INK};font-size:22px">Close the Window and There Is a Room Behind It</text>
    <text x="${W - X0}" y="1158" text-anchor="end" style="fill:${MUTED};font-size:21px">${HOST}</text>
  </svg>
</body></html>`;

console.log("[social:card:desk-view] rendering…");
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  await page.setContent(card, { waitUntil: "networkidle" });
  const buf = await page.screenshot({ clip: { x: 0, y: 0, width: W, height: H }, type: "png" });
  await mkdir(OUT, { recursive: true });
  await writeFile(join(OUT, FILE), buf);
  console.log(`[social:card:desk-view] wrote content/media/notes/${FILE} (${W}×${H}, ${(buf.length / 1024).toFixed(1)}kb)`);
} finally {
  await browser.close();
}
