// portfolio/tools/social-card-quality-layer.ts — render the LinkedIn social image for the quality layer note.
//
// Same card family as tools/social-card-epic.ts (1200×1200, paper and ink, Georgia, the host in the
// footer). The picture is the note's honest comparison.
// Duplicated lines in one repository, with the pre-monorepo snapshot drawn faint.
//
//   bun run social:card:quality-layer   # → content/media/notes/cheap-to-write-expensive-to-keep-social.png
import { chromium } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { SITE } from "../src/seo.ts";

const OUT = join(import.meta.dir, "..", "content", "media", "notes");
const FILE = "cheap-to-write-expensive-to-keep-social.png";
const W = 1200;
const H = 1200;
const HOST = new URL(SITE.origin).host;
const PAPER = "#E2E0D8";
const INK = "#1C1B17";
const MUTED = "#6E6C64";
const LINE = "rgba(28,27,23,.18)";
const CORAL = "#C4553A";

// Share of duplicated lines on main (jscpd, 50 tokens). The first snapshot predates the monorepo.
const bars = [
  { label: "Nov 2025 (one old repository, not comparable)", pct: 5.5, faint: true },
  { label: "Jan 2026", pct: 14.4, faint: false },
  { label: "Nov 2026", pct: 26.0, faint: false },
];
const X0 = 96;
const MAXW = 900;
const Y0 = 560;
const GAP = 150;
const SCALE = MAXW / 30;

const rows = bars
  .map((b, i) => {
    const y = Y0 + i * GAP;
    const w = Math.round(SCALE * b.pct);
    const fill = b.faint ? `fill:none;stroke:${MUTED};stroke-dasharray:8 6` : `fill:${i === 2 ? CORAL : INK}`;
    return `
    <text x="${X0}" y="${y}" style="fill:${b.faint ? MUTED : INK};font-size:30px">${b.label}</text>
    <rect x="${X0}" y="${y + 18}" width="${w}" height="52" style="${fill}"/>
    <text x="${X0 + w + 20}" y="${y + 56}" style="fill:${INK};font-size:36px;font-weight:700">${b.pct.toFixed(1)}%</text>`;
  })
  .join("");

const card = `<!doctype html><html><head><meta charset="utf-8"><style>
  html,body{margin:0;background:${PAPER}}
  svg{display:block;font-family:Georgia,'Times New Roman',serif}
</style></head><body>
  <svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
    <rect width="${W}" height="${H}" style="fill:${PAPER}"/>
    <text x="96" y="190" style="fill:${INK};font-size:68px">Code got cheap</text>
    <text x="96" y="270" style="fill:${INK};font-size:68px">to write. Nobody priced</text>
    <text x="96" y="350" style="fill:${INK};font-size:68px">the keeping.</text>
    <text x="96" y="430" style="fill:${MUTED};font-size:28px">Duplicated lines in one repository, measured the same way each time</text>
    ${rows}
    <line x1="96" y1="1122" x2="${W - 96}" y2="1122" style="stroke:${LINE};stroke-width:1"/>
    <text x="96" y="1158" style="fill:${INK};font-size:22px">Code Got Cheap to Write. Nobody Priced the Keeping.</text>
    <text x="${W - 96}" y="1158" text-anchor="end" style="fill:${MUTED};font-size:21px">${HOST}</text>
  </svg>
</body></html>`;

console.log("[social:card:quality-layer] rendering…");
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  await page.setContent(card, { waitUntil: "networkidle" });
  const buf = await page.screenshot({ clip: { x: 0, y: 0, width: W, height: H }, type: "png" });
  await mkdir(OUT, { recursive: true });
  await writeFile(join(OUT, FILE), buf);
  console.log(`[social:card:quality-layer] wrote content/media/notes/${FILE} (${W}×${H}, ${(buf.length / 1024).toFixed(1)}kb)`);
} finally {
  await browser.close();
}
