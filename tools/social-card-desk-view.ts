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
const SHOT = join(import.meta.dir, "..", "content", "media", "desk-view", "day.jpg");
const FILE = "close-the-window-find-a-room-social.png";
const W = 1200;
const H = 1200;
const HOST = new URL(SITE.origin).host;
const PAPER = "#E2E0D8";
const INK = "#1C1B17";
const MUTED = "#6E6C64";
const LINE = "rgba(28,27,23,.18)";

// The screenshot is 2880×1800 and now fills the whole card, so the text sits on the room itself.
const X0 = 96;
const shot = `data:image/jpeg;base64,${(await readFile(SHOT)).toString("base64")}`;

const card = `<!doctype html><html><head><meta charset="utf-8"><style>
  html,body{margin:0;width:${W}px;height:${H}px;background:${PAPER};overflow:hidden}
  .card{position:relative;width:${W}px;height:${H}px;font-family:Georgia,'Times New Roman',serif}
  .room{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:50% 46%}
  .top{position:absolute;inset:0 0 auto 0;height:520px;
       background:linear-gradient(180deg,rgba(226,224,216,.55) 0%,rgba(226,224,216,.42) 45%,rgba(226,224,216,0) 100%)}
  .bottom{position:absolute;inset:auto 0 0 0;height:230px;
          background:linear-gradient(0deg,rgba(226,224,216,.8) 0%,rgba(226,224,216,.45) 55%,rgba(226,224,216,0) 100%)}
  .title{position:absolute;left:${X0}px;top:92px;color:${INK};font-size:66px;line-height:1.16}
  .lede{position:absolute;left:${X0}px;top:300px;color:${MUTED};font-size:27px}
  .note{position:absolute;left:${X0}px;bottom:92px;color:${INK};font-size:30px}
  .host{position:absolute;right:${X0}px;bottom:96px;color:${MUTED};font-size:21px}
</style></head><body>
  <div class="card">
    <img class="room" src="${shot}" alt="">
    <div class="top"></div>
    <div class="bottom"></div>
    <div class="title">Close the window and<br>there is a room behind it.</div>
    <div class="note">432 planes of CSS, no WebGL, eleven pictures of design.</div>
    <div class="host">${HOST}</div>
  </div>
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
