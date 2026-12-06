// portfolio/tools/social-card-same-reviewer.ts — render the LinkedIn image for the same-reviewer-twice note.
//
// The 1200×1200 card pairs the note's risk question with the approval that prompted it.
//
//   bun run social:card:same-reviewer   # → content/media/notes/same-reviewer-twice-social.png
import { chromium } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { CARD } from "./social-card-theme.ts";
const W=1200,H=1200;const { paper: PAPER, ink: INK, muted: MUTED, line: LINE, host: HOST } = CARD;
const ROOT=join(import.meta.dir,"..");
const card=`<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0}</style></head><body>
<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" font-family="Georgia, 'Times New Roman', serif">
<rect width="${W}" height="${H}" style="fill:${PAPER}"/>
<rect x="28" y="28" width="${W-56}" height="${H-56}" rx="10" style="fill:none;stroke:${LINE};stroke-width:1.5"/>
<text x="96" y="320" style="fill:${INK};font-size:88px;letter-spacing:-1px">Which pull requests</text>
<text x="96" y="430" style="fill:${INK};font-size:88px;letter-spacing:-1px;font-style:italic">need my eyes?</text>
<text x="96" y="685" style="fill:${INK};font-size:42px">I approved a pull request I couldn't explain.</text>
<text x="96" y="757" style="fill:${MUTED};font-size:42px">My AI reviewer was quiet,</text>
<text x="96" y="817" style="fill:${MUTED};font-size:42px">so I clicked approve.</text>
<line x1="96" y1="1122" x2="${W-96}" y2="1122" style="stroke:${LINE};stroke-width:1"/>
<text x="${W-96}" y="1158" text-anchor="end" style="fill:${MUTED};font-size:21px">${HOST}</text>
</svg></body></html>`;
const b=await chromium.launch();
try{const pg=await b.newPage({viewport:{width:W,height:H}});
const OUT=join(ROOT,"content","media","notes");await mkdir(OUT,{recursive:true});
await pg.setContent(card,{waitUntil:"networkidle"});
await writeFile(join(OUT,"same-reviewer-twice-social.png"),await pg.screenshot({clip:{x:0,y:0,width:W,height:H}}));
}finally{await b.close();}
console.log("[social:card:same-reviewer] wrote content/media/notes/same-reviewer-twice-social.png");
