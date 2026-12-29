// tools/note-to-talk.ts: cuts a talk version of a note, the deterministic half of TALK-STANDARD.
//   bun tools/note-to-talk.ts <slug> [--dry-run] [--force]   cut one note into view/pages/talks/<slug>.html
//   bun tools/note-to-talk.ts --all [--force]                cut every note that has no talk yet
//   bun tools/note-to-talk.ts --index                        rewrite the Talk versions list on /talks from the decks on disk
// What it does: the title, one slide for each section of the note, a slide that shows the shape of the talk, and a last
// slide that points back to the note. Every headline and list line is a sentence or a clause of the note, so the talk
// argues nothing the note does not. Every body slide carries a figure drawn on theme tokens (FIGURES): a flow, cards,
// a single large number or, when the section has no structure to draw, a rail that shows where the slide sits in the talk.
// The lesson script gives the speaker notes and the data-lit phrases that the questbook lights while a beat plays.
// What it cannot do is judge. A generated deck is a first cut: read it against TALK-STANDARD before calling it done.
import { existsSync, readFileSync, writeFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { slugOf, rawSectionsOf, lessonIds, loadLesson, NOTES_DIR, type Beat } from "./lesson-data.ts";

const ROOT = join(import.meta.dir, "..");
export const TALKS_DIR = join(ROOT, "view", "pages", "talks");
export const INDEX_FILE = join(TALKS_DIR, "index.html");
/** The mark a generated deck carries, so a hand edit is not overwritten and a test can tell a version of a note from a talk given to a room. */
export const VERSION_ATTR = "data-talk-version";
export const GENERATED_ATTR = "data-generated";
export const MIN_SLIDES = 6, MAX_SLIDES = 18;
export const POLISH_DIR = join(ROOT, "content", "talks");
export const POLISHED_ATTR = "data-polished";

// ---------- text ----------
const SENTENCE_END = /(?<=[.!?])["”’)]?\s+(?=["“‘(]?[A-Z0-9])/;
const ABBR = /\b(?:e\.g|i\.e|vs|etc|approx|dr|mr|ms|no)\.$/i;

/** A line of markdown as plain words: no links, emphasis, code, images or tags, and no em dash. */
export function plain(md: string): string {
  return md
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "").replace(/\[([^\]]+)\]\([^)]*\)/g, "$1").replace(/`([^`]*)`/g, "$1")
    .replace(/\*\*([^*]+)\*\*/g, "$1").replace(/__([^_]+)__/g, "$1").replace(/\*([^*\s][^*]*)\*/g, "$1")
    .replace(/(^|[^\w])_([^_\n]+)_(?=[^\w]|$)/g, "$1$2").replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ")
    .replace(/\s*—\s*/g, ", ").replace(/\s+/g, " ").trim();
}
export const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const words = (s: string) => s.split(/\s+/).filter(Boolean);

export function sentences(text: string): string[] {
  const out: string[] = [];
  for (const part of text.split(SENTENCE_END)) {
    const last = out[out.length - 1];
    if (last && ABBR.test(last)) out[out.length - 1] = `${last} ${part}`; else out.push(part);
  }
  return out.map((s) => s.trim()).filter(Boolean);
}

/** Trim to a limit at a clause or a word, never mid-word and with no ellipsis. A whole sentence stays whole. */
export function shorten(text: string, max: number): string {
  const t = text.trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max + 1);
  const clause = Math.max(cut.lastIndexOf(", "), cut.lastIndexOf(": "), cut.lastIndexOf("; "));
  if (clause >= max * 0.5) return t.slice(0, clause).replace(/[,:;]$/, "") + ".";
  const space = cut.lastIndexOf(" ");
  return t.slice(0, space > 0 ? space : max).replace(/[,:;.!?]+$/, "") + ".";
}

// ---------- the note ----------
export type Block =
  | { k: "para"; t: string; raw: string }
  | { k: "list"; ordered: boolean; items: string[] }
  | { k: "table"; head: string[]; rows: string[][] }
  | { k: "quote"; t: string }
  | { k: "other" };

/** The blocks of one section of raw markdown. Fences and html (the note's own figures) are skipped: the talk draws its own. */
export function blocksOf(raw: string): Block[] {
  const lines = raw.replace(/\r/g, "").split("\n"), out: Block[] = [];
  let i = 0;
  const blank = (l: string) => !l.trim();
  while (i < lines.length) {
    const l = lines[i]!;
    if (blank(l)) { i++; continue; }
    if (l.startsWith("```")) { i++; while (i < lines.length && !lines[i]!.startsWith("```")) i++; i++; out.push({ k: "other" }); continue; }
    const tag = /^<(svg|figure|div|details|table|aside|section|picture|video)\b/.exec(l);
    if (tag) { while (i < lines.length && !new RegExp(`</${tag[1]}>`).test(lines[i]!)) i++; i++; out.push({ k: "other" }); continue; }
    if (l.startsWith("|")) {
      const rows: string[][] = [];
      while (i < lines.length && lines[i]!.startsWith("|")) { rows.push(lines[i]!.split("|").slice(1, -1).map((c) => plain(c))); i++; }
      const body = rows.filter((r) => !r.every((c) => /^:?-{2,}:?$/.test(c)));
      if (body.length >= 2) out.push({ k: "table", head: body[0]!, rows: body.slice(1) }); else out.push({ k: "other" });
      continue;
    }
    if (l.startsWith(">")) {
      const q: string[] = [];
      while (i < lines.length && lines[i]!.startsWith(">")) { q.push(lines[i]!.replace(/^>\s?/, "")); i++; }
      out.push({ k: "quote", t: plain(q.join(" ")) });
      continue;
    }
    if (/^\s*([-*]|\d+\.)\s+/.test(l)) {
      const ordered = /^\s*\d+\./.test(l), items: string[] = [];
      while (i < lines.length && !blank(lines[i]!)) {
        const m = /^\s*(?:[-*]|\d+\.)\s+(.*)$/.exec(lines[i]!);
        if (m) items.push(m[1]!); else if (items.length) items[items.length - 1] += ` ${lines[i]!.trim()}`;
        i++;
      }
      out.push({ k: "list", ordered, items });
      continue;
    }
    const para: string[] = [];
    while (i < lines.length && !blank(lines[i]!) && !/^(```|\||>|<)/.test(lines[i]!)) { para.push(lines[i]!); i++; }
    if (para.length) { const raw = para.join(" "); out.push({ k: "para", t: plain(raw), raw }); } else i++;
  }
  return out;
}

export type Section = { id: string; heading: string; raw: string; blocks: Block[]; words: number };
export type Note = { slug: string; title: string; subtitle: string; summary: string; status: string; series: string; order: number; readingTime: string; sections: Section[]; intro: Section };

export function parseNote(slug: string, text: string): Note {
  const fm = /^---\n([\s\S]*?)\n---\n/.exec(text);
  const meta = (fm ? Bun.YAML.parse(fm[1]!) : {}) as Record<string, unknown>;
  const raws = rawSectionsOf(text);
  const body = text.replace(/^---\n[\s\S]*?\n---\n/, "");
  const heads = [...body.matchAll(/^## (.*)$/gm)].map((m) => m[1]!.trim());
  const mk = (id: string, heading: string): Section => { const raw = raws[id] ?? ""; return { id, heading: plain(heading), raw, blocks: blocksOf(raw), words: words(plain(raw)).length }; };
  return {
    slug, title: plain(String(meta.title ?? slug)), subtitle: plain(String(meta.subtitle ?? "")), summary: plain(String(meta.summary ?? "")),
    status: String(meta.status ?? "DRAFT"), series: String(meta.series ?? ""), order: Number(meta.seriesOrder ?? 0), readingTime: String(meta.readingTime ?? ""),
    sections: heads.map((h) => mk(slugOf(h), h)), intro: mk("intro", "Intro"),
  };
}

// ---------- picking the words ----------
const boldOf = (raw: string) => [...raw.matchAll(/\*\*([^*]+)\*\*/g)].map((m) => plain(m[1]!));

const ANAPHORA = /^(here|there|this|that|these|those|it|its|they|he|she|and|but|so|then|also|now|still|yet|because|which|let me|let's|one of)\b/i;
/** The claim of a section: a whole sentence short enough to say aloud. A sentence the author set in bold wins, then one that stands alone
 *  (it does not open with this, that, it or but), then the earliest. A sentence over the limit is a last resort, trimmed at a clause. */
export function claimOf(sec: Section): string {
  const paras = sec.blocks.filter((b): b is Extract<Block, { k: "para" }> => b.k === "para");
  const pool = paras.flatMap((p, pi) => sentences(p.t).map((s, si) => ({ s, bold: boldOf(p.raw).some((b) => b.length > 12 && s.includes(b)), at: pi * 3 + si })));
  const fits = (s: string) => s.length >= 24 && s.length <= 96 && words(s).length >= 4;
  const score = (p: { s: string; bold: boolean; at: number }) => (p.bold ? 6 : 0) + (ANAPHORA.test(p.s) ? 0 : 4) + (p.s.length >= 36 && p.s.length <= 80 ? 2 : 0) + (/[?:]\s*$/.test(p.s) ? -2 : 0) - Math.min(p.at, 6) * 0.4;
  const ok = pool.filter((p) => fits(p.s)).sort((a, b) => score(b) - score(a));
  if (ok.length) return ok[0]!.s;
  const firstAny = pool[0]?.s;
  if (firstAny) { const t = shorten(firstAny, 96); if (words(t).length >= 4) return t; }
  const li = sec.blocks.find((b) => b.k === "list") as Extract<Block, { k: "list" }> | undefined;
  return li ? shorten(plain(li.items[0] ?? sec.heading), 96) : sec.heading;
}

/** A short label for a list item or table row: its bold lead, the words before a colon, or the first few words. */
export function labelOf(item: string): string {
  const lead = /^\s*(?:\*\*|__)([^*_]+?)(?:\*\*|__)/.exec(item);
  const p = plain(item);
  let l = lead ? plain(lead[1]!) : (/^([^:.?!]{3,26})[:.]\s/.exec(p)?.[1] ?? words(p).slice(0, 3).join(" "));
  l = l.replace(/[.:,;!?]+$/, "").trim();
  const max = lead ? 34 : 26;
  if (l.length > max) l = words(l).slice(0, 3).join(" ");
  return l.length > max ? l.slice(0, max).replace(/\s\S*$/, "") : l;
}
const goodLabels = (items: string[]) => items.filter((i) => /^\s*(\*\*|__)/.test(i) || /^[^:.?!]{3,26}:\s/.test(plain(i))).length >= Math.ceil(items.length / 2);

const STAT = /(\b\d{1,3}(?:,\d{3})+|\b\d+(?:\.\d+)?)(\s?%|\s+(?:of|out of)\s+\d[\d,]*)?((?:\s+[a-z][a-z'-]*){1,3})/gi;
/** A standout number with the few words that follow it, or null. Years and small counts are skipped. */
export function statOf(text: string): { n: string; label: string } | null {
  for (const m of text.matchAll(STAT)) {
    const num = Number(m[1]!.replace(/,/g, ""));
    if (num >= 1900 && num <= 2100 && !m[2]) continue;
    if (num < 10 && !m[2]) continue;
    const stop = /^(and|the|of|a|an|to|in|on|is|was|that|for|with|from|than|got|get|has|had|have|were|are|did|do|can|will|would|could|but|or|so|as|at|by|it|its|you|i|we|they|then|when|which|who)$/i;
    const w = words(m[3]!), cut = w.findIndex((x) => stop.test(x)), label = w.slice(0, cut < 0 ? 3 : Math.min(cut, 3)).join(" ");
    if (label.length < 4) continue;
    return { n: `${m[1]}${(m[2] ?? "").replace(/^\s+(?=\D)/, " ")}`.trim(), label };
  }
  return null;
}

// ---------- figures: the flow scaffold of FIGURES, on tokens only ----------
const LINE = 'style="fill:none;stroke:var(--color-line);stroke-width:2"';
const INK = { fg: "var(--color-fg)", bg: "var(--color-bg)", muted: "var(--color-muted)" };
const txt = (fs: number, w: number, c: keyof typeof INK) => `style="fill:${INK[c]};font-size:${fs}px;font-weight:${w}"`;

/** Wrap a label into lines of at most `per` characters, never breaking a word. */
export function wrap(label: string, per: number): string[] {
  const out: string[] = [];
  let cur = "";
  for (const w of words(label)) {
    if (cur && (cur + " " + w).length > per) { out.push(cur); cur = w; } else cur = cur ? `${cur} ${w}` : w;
  }
  if (cur) out.push(cur);
  return out.slice(0, 3);
}
function node(x: number, y: number, w: number, h: number, label: string, fs: number, emph: boolean): string {
  const per = Math.max(6, Math.floor((w * 0.9) / (fs * 0.52))), lines = wrap(label, per), top = y + h / 2 - ((lines.length - 1) * fs * 1.15) / 2 + fs * 0.34;
  const spans = lines.map((t, i) => `<tspan x="${x + w / 2}" dy="${i ? fs * 1.15 : 0}">${esc(t)}</tspan>`).join("");
  const box = emph ? `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="8" style="fill:var(--color-fg);stroke:var(--color-fg)"/>` : `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="8" ${LINE}/>`;
  return `${box}<text x="${x + w / 2}" y="${top}" text-anchor="middle" ${emph ? txt(fs, 600, "bg") : txt(fs, 400, "fg")}>${spans}</text>`;
}
const arrow = (x1: number, x2: number, y: number) => `<line x1="${x1}" y1="${y}" x2="${x2}" y2="${y}" style="stroke:var(--color-muted);stroke-width:2.5;fill:none" marker-end="url(#MK)"/>`;
function svg(id: string, vb: string, name: string, body: string): string {
  const defs = `<defs><marker id="${id}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,0 L10,5 L0,10 z" style="fill:var(--color-muted)"/></marker></defs>`;
  return `<svg class="fig" viewBox="${vb}" role="img" aria-label="${esc(name)}">${defs}${body.replace(/#MK/g, `#${id}`)}</svg>`;
}
const joinNames = (a: string[]) => a.length < 2 ? a.join("") : `${a.slice(0, -1).join(", ")} and ${a[a.length - 1]}`;

/** Which node a figure should fill with ink: the one that shares the most words with the claim, else the fallback. */
export function emphasis(labels: string[], claim: string, fallback: number): number {
  const c = new Set(words(claim.toLowerCase().replace(/[^a-z0-9' ]/g, "")));
  let best = -1, at = fallback;
  labels.forEach((l, i) => { const s = words(l.toLowerCase().replace(/[^a-z0-9' ]/g, "")).filter((w) => w.length > 3 && c.has(w)).length; if (s > best) { best = s; at = s > 0 ? i : fallback; } });
  return at;
}

/** Steps in order, left to right with arrows (three to five). */
export function flowFig(id: string, labels: string[], emph: number, name: string): string {
  const n = labels.length, gap = 38, w = Math.floor((748 - gap * (n - 1)) / n), fs = Math.max(16, Math.min(26, Math.floor((w * 0.86) / (0.52 * Math.max(...labels.map((l) => Math.max(...wrap(l, 12).map((x) => x.length))), 6)))));
  const h = 96, y = 20;
  let body = "";
  labels.forEach((l, i) => { const x = 6 + i * (w + gap); body += node(x, y, w, h, l, fs, i === emph); if (i < n - 1) body += arrow(x + w + 4, x + w + gap - 4, y + h / 2); });
  return svg(id, "0 0 760 136", name, body);
}
/** Parallel things, two columns of boxes with no arrows. */
export function cardsFig(id: string, labels: string[], emph: number, name: string): string {
  const cols = labels.length <= 3 ? 1 : 2, w = cols === 1 ? 560 : 360, h = 70, g = 18, rows = Math.ceil(labels.length / cols), fs = 24;
  let body = "";
  labels.forEach((l, i) => { const c = i % cols, r = Math.floor(i / cols), x = 6 + c * (w + 22); body += node(x, 6 + r * (h + g), w, h, l, fs, i === emph); });
  return svg(id, `0 0 ${cols === 1 ? 572 : 760} ${12 + rows * h + (rows - 1) * g}`, name, body);
}
/** One large number and what it counts. */
export function statFig(id: string, s: { n: string; label: string }, name: string): string {
  const fs = s.n.length > 8 ? 78 : 104;
  const body = `<rect x="6" y="6" width="748" height="196" rx="8" ${LINE}/><text x="380" y="${fs + 36}" text-anchor="middle" ${txt(fs, 600, "fg")}>${esc(s.n)}</text><text x="380" y="${fs + 84}" text-anchor="middle" ${txt(30, 400, "muted")}>${esc(s.label)}</text>`;
  return svg(id, "0 0 760 208", name, body);
}
const railLabel = (h: string) => { const w = words(h.replace(/^(the|a|an)\s+/i, "")); return w.slice(0, 3).join(" "); };
/** Where this slide sits in the talk: up to five of the note's section names, this one filled. */
export function railFig(id: string, heads: string[], at: number): string {
  const n = heads.length, lo = Math.max(0, Math.min(at - 2, n - 5)), win = heads.slice(lo, lo + 5), act = at - lo;
  const gap = 30, w = Math.floor((748 - gap * (win.length - 1)) / win.length), h = 78, y = 14, fs = 17;
  let body = "";
  win.forEach((l, i) => { const x = 6 + i * (w + gap); body += node(x, y, w, h, railLabel(l), fs, i === act); if (i < win.length - 1) body += arrow(x + w + 3, x + w + gap - 3, y + h / 2); });
  const name = `Where this slide sits in the talk: part ${at + 1} of ${n}, ${heads[at]}${at > 0 ? `, after ${heads[at - 1]}` : ""}${at < n - 1 ? `, before ${heads[at + 1]}` : ""}.`;
  return svg(id, "0 0 760 108", name, body);
}

// ---------- slides ----------
export type Slide = {
  id: string; title: string; eyebrow: string; head: string; headSize: string; sections: string[]; kind: "title" | "body" | "quote" | "agenda" | "end";
  lede?: string; beats?: string[]; fig?: string; quote?: string; notes: string[]; lit: Record<string, string[]>; sig?: string; links?: string;
};

const slugKey = (s: string) => {
  const k = s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return (k.length <= 40 ? k : k.slice(0, 41).replace(/-[^-]*$/, "")) || "slide";
};

/** The line the author chose for this section. The first lesson beat for a section names a quote he picked as the point, so when it is a
 *  sentence of the section that fits on a slide, it is the headline and the beat lights it. Otherwise the script's own pick stands. */
export function chosenClaim(sec: Section, beats: Beat[]): string {
  const q = beats.find((b) => b.section === sec.id && b.quote)?.quote;
  if (q) {
    const text = sec.blocks.map((b) => (b.k === "para" ? b.t : b.k === "quote" ? b.t : b.k === "list" ? b.items.map(plain).join(". ") : "")).join(" ");
    const sent = sentences(text).find((t) => squash(t).includes(squash(q)));
    const standing = (t: string) => t.length >= 24 && t.length <= 100 && words(t).length >= 4 && /^["“‘'(]?[A-Z0-9]/.test(t) && !ANAPHORA.test(t);
    if (sent && standing(sent)) return sent;
    const bare = plain(q);
    if (standing(bare)) return /[.!?]$/.test(bare) ? bare : `${bare}.`;
  }
  return claimOf(sec);
}

/** The slides of one section. A list that has good labels becomes a figure, a table becomes cards or a flow, and so on. */
export function sectionSlide(note: Note, sec: Section, at: number, heads: string[], uid: string, beats: Beat[] = []): Slide {
  const claim = chosenClaim(sec, beats), p = sec.blocks.filter((b) => b.k === "para").map((b) => (b as Extract<Block, { k: "para" }>).t).join(" ");
  const list = sec.blocks.find((b): b is Extract<Block, { k: "list" }> => b.k === "list" && b.items.length >= 2);
  const table = sec.blocks.find((b): b is Extract<Block, { k: "table" }> => b.k === "table");
  const slide: Slide = { id: slugKey(sec.id), title: shorten(sec.heading, 40).replace(/\.$/, ""), eyebrow: sec.heading, head: claim, headSize: "sm", sections: [sec.id], kind: "body", notes: [], lit: {} };
  const rail = () => railFig(`${uid}`, heads, at);
  if (list) {
    const items = list.items.slice(0, 6), labels = items.map(labelOf), nice = goodLabels(items);
    if (list.ordered && items.length >= 3 && items.length <= 5 && nice) {
      slide.fig = flowFig(uid, labels, emphasis(labels, claim, labels.length - 1), `Steps in order: ${joinNames(labels)}.`);
    } else if (nice && items.length >= 3) {
      slide.fig = cardsFig(uid, labels, emphasis(labels, claim, 0), `${items.length} things: ${joinNames(labels)}.`);
    } else {
      slide.beats = list.items.slice(0, 5).map((i) => shorten(plain(i), 88));
      slide.fig = rail();
    }
    slide.notes.push(...list.items.slice(0, 6).map((i) => shorten(plain(i), 220)));
  } else if (table) {
    const labels = table.rows.slice(0, 6).map((r) => shorten(r[0] ?? "", 26).replace(/\.$/, "")).filter(Boolean);
    const ordered = /level|step|stage|phase|layer|order|tier/i.test(table.head[0] ?? "");
    if (labels.length >= 3) {
      const e = emphasis(labels, claim, ordered ? labels.length - 1 : 0);
      slide.fig = ordered && labels.length <= 5 ? flowFig(uid, labels, e, `${table.head[0]} in order: ${joinNames(labels)}.`) : cardsFig(uid, labels, e, `${labels.length} rows of ${table.head[0] ?? "the table"}: ${joinNames(labels)}.`);
    } else slide.fig = rail();
    slide.notes.push(...table.rows.slice(0, 6).map((r) => shorten(r.filter(Boolean).join(": "), 220)));
  } else {
    const terms = [...new Set(boldOf(sec.blocks.filter((b) => b.k === "para").map((b) => (b as Extract<Block, { k: "para" }>).raw).join(" ")).map((t) => t.replace(/[.:,;!?]+$/, "")).filter((t) => t.length >= 3 && t.length <= 26 && words(t).length <= 3))];
    const stat = statOf(claim) ?? statOf(p);
    if (terms.length >= 3) slide.fig = cardsFig(uid, terms.slice(0, 6), emphasis(terms.slice(0, 6), claim, 0), `${Math.min(terms.length, 6)} key terms: ${joinNames(terms.slice(0, 6))}.`);
    else if (stat) slide.fig = statFig(uid, stat, `One number: ${stat.n} ${stat.label}, the figure this slide is about.`);
    else slide.fig = rail();
    const rest = sentences(p).filter((s) => s !== claim).slice(0, 2);
    slide.notes.push(...rest.map((s) => shorten(s, 240)));
  }
  if (!slide.notes.length) slide.notes.push(shorten(claim, 240));
  return slide;
}

export function quoteSlide(sec: Section, q: string, uid: string): Slide {
  return { id: `${slugKey(sec.id)}-quote`, title: `${shorten(sec.heading, 30).replace(/\.$/, "")}, said plainly`, eyebrow: sec.heading, head: shorten(q, 150), headSize: "", sections: [sec.id], kind: "quote", notes: ["Say it as it is written in the note."], lit: {}, quote: shorten(q, 150) };
}

/** The slides of the whole talk, in order. */
export function buildSlides(note: Note, beats: Beat[]): Slide[] {
  let secs = note.sections.filter((s) => s.words > 0 || s.blocks.length);
  const merged: Record<string, string[]> = {};
  const budget = MAX_SLIDES - 3;
  while (secs.length > budget) {
    // merge the smallest section into the section before it, so every beat still finds a slide that lists it
    let i = 1;
    secs.forEach((s, k) => { if (k > 0 && s.words < secs[i]!.words) i = k; });
    (merged[secs[i - 1]!.id] ??= []).push(secs[i]!.id, ...(merged[secs[i]!.id] ?? []));
    secs = secs.filter((_, k) => k !== i);
  }
  const heads = secs.map((s) => s.heading);
  const out: Slide[] = [];
  const main = note.title.includes(":") && note.title.split(":")[0]!.length >= 12 ? note.title.split(":")[0]!.trim() : note.title;
  const after = note.title.includes(":") && main !== note.title ? note.title.slice(main.length + 1).trim() : "";
  const lede = shorten(note.subtitle || sentences(note.summary)[0] || "", 150);
  out.push({ id: "title", title: "Title", eyebrow: after || (note.series ? `The ${note.series[0]!.toUpperCase()}${note.series.slice(1)}, part ${note.order}` : "A talk version of the note"), head: main, headSize: main.length <= 30 ? "xl" : "", sections: ["intro"], kind: "title", lede, notes: [`This is the talk version of the note ${note.title}. The note has the detail; this has the shape.`, shorten(sentences(note.summary)[0] ?? lede, 240)], lit: {}, sig: "Tjakoen Stolk · development manager, tech lead, part-time software engineering teacher" });
  const labels = heads.map((h) => { const kept: string[] = []; for (const w of words(h.replace(/^(the|a|an)\s+/i, ""))) { if ([...kept, w].join(" ").length > 30) break; kept.push(w); } while (kept.length > 2 && /^(and|the|a|an|of|to|in|on|from|was|so|it|i|is|at|for|that|with|but)$/i.test(kept[kept.length - 1]!.replace(/[^A-Za-z]/g, ""))) kept.pop(); return kept.join(" ").replace(/[.,;:]+$/, ""); });
  const list = labels.length > 6 ? [...labels.slice(0, 5).map((l, i) => `${i + 1}  ${l}`), `and ${labels.length - 5} more`] : labels.map((l, i) => `${i + 1}  ${l}`);
  out.push({ id: "shape", title: "The shape", eyebrow: "What is in here", head: `${secs.length} parts, in the note's order.`, headSize: "sm", sections: ["intro"], kind: "agenda", fig: cardsFig("fl-a", list, 0, `The ${secs.length} parts of this talk, in order: ${joinNames(heads.slice(0, 6))}${heads.length > 6 ? ` and ${heads.length - 6} more` : ""}.`), notes: [`The note has ${secs.length} parts. This talk takes them one at a time: ${joinNames(heads.slice(0, 8))}.`], lit: {} });
  secs.forEach((s, i) => {
    const sl = sectionSlide(note, s, i, heads, `fl-s${i}`, beats);
    sl.sections.push(...(merged[s.id] ?? []));
    const ids = out.map((o) => o.id);
    while (ids.includes(sl.id)) sl.id += "-2";
    out.push(sl);
    const q = s.blocks.find((b): b is Extract<Block, { k: "quote" }> => b.k === "quote" && b.t.length >= 40 && b.t.length <= 170);
    if (q && out.length < MAX_SLIDES - 2 - (secs.length - 1 - i)) { const qs = quoteSlide(s, q.t, `fl-q${i}`); qs.sections.push(...(merged[s.id] ?? [])); out.push(qs); }
  });
  const sib = siblingOf(note);
  out.push({ id: "read", title: "Read the note", eyebrow: "The rest is in the note", head: "The note has the detail.", headSize: "sm", sections: [secs[secs.length - 1]!.id], kind: "end", notes: ["Point at the note. Everything here is cut from it, and the note says more.", ...(sib ? [`Next in the series: ${sib.title}.`] : [])], lit: {}, links: `<p class="slide-lede"><a data-note-link href="/${note.status === "PUBLISHED" ? "notes" : "drafts"}/${note.slug}">Read the note, ${note.readingTime || "a few minutes"}</a>${sib ? ` · <a href="/talks/${sib.slug}">Next: ${esc(sib.title)}</a>` : ""}</p>` });
  const polished = loadPolish(note.slug), final = polished ? applyPolish(out, polished, heads, secs.map((x) => x.id)) : out;
  assignBeats(final, beats);
  return final;
}

function siblingOf(note: Note): { slug: string; title: string } | null {
  if (!note.series || !note.order) return null;
  for (const f of readdirSync(NOTES_DIR).filter((f) => f.endsWith(".md"))) {
    const t = readFileSync(join(NOTES_DIR, f), "utf8"), m = /^---\n([\s\S]*?)\n---/.exec(t);
    if (!m) continue;
    const y = Bun.YAML.parse(m[1]!) as Record<string, unknown>;
    if (String(y.series ?? "") === note.series && Number(y.seriesOrder) === note.order + 1) return { slug: f.slice(0, -3), title: plain(String(y.title ?? f)) };
  }
  return null;
}


// ---------- the polish a reader adds ----------
/** What a reader changed after reading a generated deck: content/talks/<slug>.json, applied on top of the cut, so a later run keeps it.
 *  Each key is a slide id. A figure is described, never pasted: its kind, its labels and which one carries the ink, and the script draws it. */
export type FigSpec = { kind: "flow" | "cards" | "stat" | "rail" | "none"; labels?: string[]; emph?: number; n?: string; label?: string; name?: string };
export type SlideEdit = { head?: string; lede?: string; eyebrow?: string; title?: string; beats?: string[]; quote?: string; notes?: string[]; fig?: FigSpec; drop?: boolean };
export type Polish = { slides?: Record<string, SlideEdit> };

export function figFrom(spec: FigSpec, uid: string, heads: string[], at: number, claim: string): string | undefined {
  const L = spec.labels ?? [], emph = spec.emph ?? emphasis(L, claim, 0), name = (d: string) => spec.name ?? d;
  if (spec.kind === "none") return undefined;
  if (spec.kind === "flow") return flowFig(uid, L, emph, name(`Steps in order: ${joinNames(L)}.`));
  if (spec.kind === "cards") return cardsFig(uid, L, emph, name(`${L.length} things: ${joinNames(L)}.`));
  if (spec.kind === "stat") return statFig(uid, { n: spec.n ?? "", label: spec.label ?? "" }, name(`One number: ${spec.n} ${spec.label}, the figure this slide is about.`));
  return railFig(uid, heads, at);
}

export function applyPolish(slides: Slide[], polish: Polish, heads: string[], secIds: string[]): Slide[] {
  const edits = polish.slides ?? {};
  // Slide ids are cut at forty characters, so a key may be the full section slug: match either.
  const keyOf = (id: string) => (id in edits ? id : Object.keys(edits).find((k) => k.startsWith(id) && id.length >= 20));
  const used = new Set<string>();
  for (const s of slides) { const k = keyOf(s.id); if (k) used.add(k); }
  const lost = Object.keys(edits).filter((k) => !used.has(k));
  if (lost.length) throw new Error(`polish file names slides that do not exist: ${lost.join(", ")}`);
  return slides.flatMap((s, i) => {
    const e = edits[keyOf(s.id) ?? ""];
    if (!e) return [s];
    if (e.drop) return [];
    if (e.head) { s.head = e.head; if (s.kind === "quote") s.quote = e.head; }
    if (e.quote && s.kind === "quote") { s.quote = e.quote; s.head = e.quote; }
    if (e.lede !== undefined) s.lede = e.lede;
    if (e.eyebrow) s.eyebrow = e.eyebrow;
    if (e.title) s.title = e.title;
    if (e.beats) s.beats = e.beats;
    if (e.notes) s.notes = e.notes;
    if (e.fig) {
      const at = Math.max(0, secIds.findIndex((id) => s.sections.includes(id)));
      s.fig = figFrom(e.fig, `fl-p${i}`, heads, at, s.head);
    }
    return [s];
  });
}

export function loadPolish(slug: string): Polish | null {
  const f = join(POLISH_DIR, `${slug}.json`);
  return existsSync(f) ? (JSON.parse(readFileSync(f, "utf8")) as Polish) : null;
}

// ---------- the questbook's wiring ----------
const squash = (s: string) => s.replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, " ").trim().toLowerCase();
const tokens = (s: string) => new Set(words(squash(s).replace(/[^a-z0-9' ]/g, " ")).filter((w) => w.length > 3));

/** The lesson beats of every stop that cuts this note, in the order the book plays them. */
export function beatsOfNote(slug: string): Beat[] {
  const out: Beat[] = [];
  for (const id of lessonIds().sort()) { const l = loadLesson(id); if (l) for (const st of l.stops) if (st.note === slug) out.push(...st.beats); }
  return out;
}

/** Give each beat to the slide the book will move to (the nth beat of a section goes to the nth slide that lists it) and to the best element on it. */
export function assignBeats(slides: Slide[], beats: Beat[]): void {
  const seen: Record<string, number> = {};
  for (const b of beats) {
    const mine = slides.filter((s) => s.sections.includes(b.section));
    if (!mine.length) continue;
    const k = seen[b.section] ?? 0; seen[b.section] = k + 1;
    const s = mine[Math.min(k, mine.length - 1)]!, phrase = b.quote ?? "";
    s.notes.unshift(b.text);
    if (!phrase) continue;
    const cands: [string, string][] = [["head", s.head], ...(s.beats ?? []).map((t, i): [string, string] => [`b${i}`, t]), ...(s.lede ? [["lede", s.lede] as [string, string]] : [])];
    const want = tokens(phrase);
    let best = "head", score = -1;
    for (const [key, t] of cands) { const have = tokens(t); let hit = 0; for (const w of want) if (have.has(w)) hit++; const sc = want.size ? hit / want.size : 0; if (sc > score) { score = sc; best = key; } }
    (s.lit[best] ??= []).push(phrase.replace(/\|/g, " "));
  }
}

// ---------- the page ----------
const li = (t: string) => `      <li>${esc(t)}</li>\n`;
const litAttr = (s: Slide, key: string) => s.lit[key]?.length ? ` data-lit="${esc(s.lit[key]!.join("|"))}"` : "";
const notesOf = (s: Slide) => `    <ul class="slide-notes" hidden>\n${s.notes.slice(0, 6).map(li).join("")}    </ul>\n`;

export function slideHtml(s: Slide): string {
  const open = `  <section class="presentation__slide"${s.kind === "title" ? "" : ' data-align="top"'} data-title="${esc(s.title)}" data-id="${esc(s.id)}" data-sections="${esc(s.sections.join(" "))}">\n`;
  if (s.kind === "title") {
    return `${open}    <p class="slide-eyebrow settles">${esc(s.eyebrow)}</p>\n    <h1 class="slide-head"${s.headSize ? ` data-size="${s.headSize}"` : ""}${litAttr(s, "head")}>${esc(s.head)}</h1>\n    <p class="slide-lede" data-grade="grain"${litAttr(s, "lede")}>${esc(s.lede ?? "")}</p>\n    <hr class="slide-rule">\n    <p class="slide-sig settles"><b>Tjakoen Stolk</b> · development manager, tech lead, part-time software engineering teacher</p>\n${notesOf(s)}  </section>\n\n`;
  }
  if (s.kind === "quote") {
    return `${open}    <p class="slide-eyebrow settles">${esc(s.eyebrow)}</p>\n    <p class="claim" data-grade="grain"${litAttr(s, "head")}>${esc(s.quote ?? s.head)}</p>\n${notesOf(s)}  </section>\n\n`;
  }
  if (s.kind === "end") {
    return `${open}    <p class="slide-eyebrow settles">${esc(s.eyebrow)}</p>\n    <h2 class="slide-head settles" data-size="sm">${esc(s.head)}</h2>\n    ${s.links}\n${notesOf(s)}  </section>\n\n`;
  }
  const beats = s.beats?.length ? `    <ul class="beats" data-size="sm">\n${s.beats.map((b, i) => `      <li class="frag"${litAttr(s, `b${i}`)}>${esc(b)}</li>\n`).join("")}    </ul>\n` : "";
  const body = s.beats?.length && s.fig ? `${beats}${s.fig}\n` : `${beats}${s.fig ? `    ${s.fig}\n` : ""}`;
  return `${open}    <p class="slide-eyebrow settles">${esc(s.eyebrow)}</p>\n    <h2 class="slide-head settles" data-size="sm"${litAttr(s, "head")}>${esc(s.head)}</h2>\n${body}${notesOf(s)}  </section>\n\n`;
}

export function minutesFor(slides: number) { return Math.max(4, Math.ceil(slides / 2) * 2); }

const HEAD = (note: Note, desc: string) => `<!DOCTYPE html>
<html lang="en" data-themes="sourdough baguette brioche">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(note.title)} · the talk</title>
  <meta name="description" content="${esc(desc)}">${note.status === "PUBLISHED" ? "" : '\n  <meta name="robots" content="noindex">'}
</head>
<!-- A TALK OWNS THE WINDOW. Same contract as the other decks (TALK-STANDARD). This is the talk version of the note ${note.slug}: cut from it by
     tools/note-to-talk.ts, and played inside the questbook, where /site/talk-embed.js lets the book move it to a slide. -->
<body data-screen="talk" data-deck-only>
`;

export function chromeOf(): string {
  const t = readFileSync(join(TALKS_DIR, "start-here.html"), "utf8");
  return t.slice(t.indexOf("  <!-- deck chrome"));
}

export function deckHtml(note: Note, slides: Slide[], chrome = chromeOf()): string {
  const n = slides.length, desc = shorten(sentences(note.summary)[0] ?? note.title, 170);
  const bar = `  <div class="presentation__bar">\n    <p class="presentation__meta"><a href="/talks">← all talks</a> · <a href="/${note.status === "PUBLISHED" ? "notes" : "drafts"}/${note.slug}">read the note</a></p>\n    <p class="presentation__hint">← → move · <kbd>D</kbd> light/dark · <kbd>.</kbd> blank</p>\n  </div>\n\n`;
  return HEAD(note, desc) + `\n<div class="presentation" data-present data-deck data-hash data-minutes="${minutesFor(n)}" data-channel="${note.slug}" ${VERSION_ATTR} ${GENERATED_ATTR}${loadPolish(note.slug) ? ` ${POLISHED_ATTR}` : ""}>\n\n${bar}${slides.map(slideHtml).join("")}${chrome.replace(/\d+ \/ \d+/g, `1 / ${n}`)}`;
}

// ---------- the index ----------
const MARK_A = "<!-- talk-versions:start -->", MARK_B = "<!-- talk-versions:end -->";
export function indexEntry(note: Note, slides: number): string {
  const sum = shorten(sentences(note.summary).slice(0, 2).join(" "), 240);
  return `          <li class="content-index__item">
            <p class="content-index__meta">Talk version · ${slides} slides · ~${minutesFor(slides)} min</p>
            <h2 class="content-index__title"><a href="/talks/${note.slug}">${esc(note.title)}</a></h2>
            <p class="content-index__summary">
              ${esc(sum)}
              <a href="/notes/${note.slug}">Read the note.</a>
            </p>
            <div class="note__tags">
              <span class="badge">note talk</span>${note.series ? `\n              <span class="badge">${esc(note.series)}</span>` : ""}
            </div>
          </li>
`;
}

export function versionDecks(): { note: Note; slides: number }[] {
  const out: { note: Note; slides: number }[] = [];
  for (const f of readdirSync(TALKS_DIR).filter((f) => f.endsWith(".html") && f !== "index.html")) {
    const html = readFileSync(join(TALKS_DIR, f), "utf8");
    if (!html.includes(VERSION_ATTR)) continue;
    const slug = f.slice(0, -5), file = join(NOTES_DIR, `${slug}.md`);
    if (!existsSync(file)) continue;
    const note = parseNote(slug, readFileSync(file, "utf8"));
    if (note.status !== "PUBLISHED") continue;      // a draft's talk joins the list in the commit that publishes the note
    out.push({ note, slides: (html.match(/class="presentation__slide/g) ?? []).length });
  }
  return out.sort((a, b) => (a.note.series === b.note.series ? a.note.order - b.note.order : a.note.series.localeCompare(b.note.series)) || a.note.title.localeCompare(b.note.title));
}

export function renderIndex(html: string, decks = versionDecks()): string {
  const body = decks.map((d) => indexEntry(d.note, d.slides)).join("");
  if (html.includes(MARK_A)) return html.replace(new RegExp(`${MARK_A}[\\s\\S]*?${MARK_B}`), `${MARK_A}\n${body}          ${MARK_B}`);
  const at = html.indexOf("Talk versions of notes");
  const ul = html.indexOf('<ul class="content-index">', at), end = html.indexOf("</ul>", ul);
  return html.slice(0, ul) + `<ul class="content-index">\n          ${MARK_A}\n${body}          ${MARK_B}\n        ` + html.slice(end);
}

// ---------- the command ----------
export function cut(slug: string): { note: Note; slides: Slide[]; html: string } {
  const file = join(NOTES_DIR, `${slug}.md`);
  if (!existsSync(file)) throw new Error(`no note at ${file}`);
  const note = parseNote(slug, readFileSync(file, "utf8")), slides = buildSlides(note, beatsOfNote(slug));
  return { note, slides, html: deckHtml(note, slides) };
}

if (import.meta.main) {
  const args = process.argv.slice(2), flag = (f: string) => args.includes(f), slugs = args.filter((a) => !a.startsWith("--"));
  if (flag("--index")) { writeFileSync(INDEX_FILE, renderIndex(readFileSync(INDEX_FILE, "utf8"))); console.log("index rewritten"); process.exit(0); }
  const targets = flag("--all") ? readdirSync(NOTES_DIR).filter((f) => f.endsWith(".md")).map((f) => f.slice(0, -3)) : slugs;
  if (!targets.length) { console.error("usage: bun tools/note-to-talk.ts <slug> [--dry-run] [--force] | --all | --index"); process.exit(2); }
  let made = 0;
  for (const slug of targets) {
    const out = join(TALKS_DIR, `${slug}.html`);
    if (existsSync(out) && !flag("--force")) { if (!flag("--all")) console.log(`${slug}: a deck exists, pass --force to cut it again`); continue; }
    if (existsSync(out) && !readFileSync(out, "utf8").includes(GENERATED_ATTR)) { console.log(`${slug}: edited by hand, left alone`); continue; }
    const { slides, html, note } = cut(slug), figs = slides.filter((s) => s.fig).length;
    console.log(`${slug}: ${slides.length} slides, ${figs} with a figure, ${note.status}`);
    if (!flag("--dry-run")) { writeFileSync(out, html); made++; }
  }
  if (made && !flag("--dry-run")) writeFileSync(INDEX_FILE, renderIndex(readFileSync(INDEX_FILE, "utf8")));
}
