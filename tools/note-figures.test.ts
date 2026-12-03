// A note written on or after the day the figures standard settled carries a figure, and a flow in it is a
// labelled mermaid fence that opens in GRAIN's diagram viewer, never a hand-drawn arrow chart that does not.
// Older notes are snapshots: they keep the figures they shipped with. FIGURES.md, "Which medium a figure takes".
import { expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const notes = join(import.meta.dir, "..", "content", "notes");
export const SINCE = "2026-11-27";

// An inline SVG with arrowheads is a flow drawn by hand. These are the ones that stay SVG on purpose.
export const HAND_DRAWN_ARROWS: Record<string, string> = {
  "draw-it-before-the-ai-builds-it": "six drawings paired with the question each answers: a map from a name to a sentence, not a flow",
  "close-the-window-find-a-room": "a dated story of four renderers and a three day timeline, with dates as the data",
};

const rows = readdirSync(notes).filter((n) => n.endsWith(".md")).map((f) => {
  const text = readFileSync(join(notes, f), "utf8");
  return { slug: f.slice(0, -3), text, date: /^date:\s*(\S+)/m.exec(text)?.[1] ?? "" };
}).filter((n) => n.date >= SINCE);

const hasFigure = (t: string) => /<svg[\s>]/.test(t) || /^```mermaid\s+label="/m.test(t) || /<figure[\s>]/.test(t) || /!\[[^\]]*\]\(/.test(t) || /<!-- (diagram|stack|compare):/.test(t);

test("every note from the settled date carries at least one figure", () => {
  expect(rows.length).toBeGreaterThan(0);
  for (const n of rows) expect(hasFigure(n.text), `${n.slug} has no figure; add a labelled mermaid fence, a tokenized SVG, a table or a screenshot`).toBe(true);
});

test("a flow in a recent note is a labelled mermaid fence, not an SVG with hand-drawn arrows", () => {
  for (const n of rows) {
    if (HAND_DRAWN_ARROWS[n.slug]) continue;
    expect(/marker-end=/.test(n.text), `${n.slug} draws arrows by hand; make the flow a mermaid fence with a label so it opens in the viewer`).toBe(false);
  }
});

test("a hand-drawn exception still has arrows, so the list does not rot", () => {
  for (const slug of Object.keys(HAND_DRAWN_ARROWS)) {
    const n = rows.find((r) => r.slug === slug);
    expect(n && /marker-end=/.test(n.text), `${slug} no longer needs an exception`).toBe(true);
  }
});
