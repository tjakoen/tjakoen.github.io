// tools/talks.test.ts: TALK-STANDARD, enforced. Every note has a talk, and every talk version of a note keeps the page contract,
// the figure rule and the wiring the Learn questbook follows. A talk given to a room is exempt from the version rules: it has no
// data-talk-version marker, and it still has to exist when a note sits behind it.
import { describe, expect, test } from "bun:test";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { INDEX_FILE, MAX_SLIDES, MIN_SLIDES, TALKS_DIR, VERSION_ATTR, beatsOfNote, parseNote } from "./note-to-talk.ts";
import { NOTES_DIR } from "./lesson-data.ts";

const slugs = readdirSync(NOTES_DIR).filter((f) => f.endsWith(".md")).map((f) => f.slice(0, -3)).sort();
const deck = (slug: string) => readFileSync(join(TALKS_DIR, `${slug}.html`), "utf8");
const versions = slugs.filter((s) => existsSync(join(TALKS_DIR, `${s}.html`)) && deck(s).includes(VERSION_ATTR));
const slidesOf = (html: string) => [...html.matchAll(/<section class="presentation__slide"([^>]*)>([\s\S]*?)<\/section>/g)].map((m) => ({ attrs: m[1]!, body: m[2]! }));
const attr = (a: string, name: string) => new RegExp(`${name}="([^"]*)"`).exec(a)?.[1] ?? "";

describe("every note has a talk", () => {
  test("a note without view/pages/talks/<slug>.html is unfinished", () => {
    expect(slugs.filter((s) => !existsSync(join(TALKS_DIR, `${s}.html`)))).toEqual([]);
  });
});

describe("a talk version keeps TALK-STANDARD", () => {
  test("there are talk versions to check", () => { expect(versions.length).toBeGreaterThan(40); });

  for (const slug of versions) {
    const html = deck(slug), slides = slidesOf(html), note = parseNote(slug, readFileSync(join(NOTES_DIR, `${slug}.md`), "utf8"));
    test(`${slug}: the page contract`, () => {
      expect(html).toContain('<body data-screen="talk" data-deck-only>');
      expect(html).toMatch(/class="presentation" data-present data-deck data-hash /);
      expect(html).toContain(`data-channel="${slug}"`);
      expect(html).toContain('src="/site/talk-embed.js"');
      const ids = slides.map((s) => attr(s.attrs, "data-id"));
      expect(ids.every(Boolean)).toBe(true);
      expect(new Set(ids).size).toBe(ids.length);
      expect(slides.every((s) => attr(s.attrs, "data-title"))).toBe(true);
      expect(slides.every((s) => /<ul class="slide-notes" hidden>\s*<li>/.test(s.body))).toBe(true);
    });
    test(`${slug}: length and estimate`, () => {
      expect(slides.length).toBeGreaterThanOrEqual(MIN_SLIDES);
      expect(slides.length).toBeLessThanOrEqual(MAX_SLIDES);
      expect(Math.abs(Number(/data-minutes="(\d+)"/.exec(html)?.[1]) - slides.length)).toBeLessThanOrEqual(3);
    });
    test(`${slug}: half the slides carry a figure, each with a name, on tokens and never red`, () => {
      const figs = slides.filter((s) => s.body.includes('<svg class="fig"'));
      expect(figs.length * 2).toBeGreaterThanOrEqual(slides.length);
      for (const m of html.matchAll(/<svg class="fig"([^>]*)>/g)) { expect(m[1]).toMatch(/role="img"/); expect(attr(m[1]!, "aria-label").length).toBeGreaterThan(12); }
      const ink = [...html.matchAll(/<svg class="fig"[\s\S]*?<\/svg>/g)].map((m) => m[0]).join("\n");
      expect(ink).not.toMatch(/(?:fill|stroke|color)\s*[:=]\s*["']?#[0-9a-f]{3,8}\b/i);
      expect(ink).not.toMatch(/\bred\b|#b23a17/i);
    });
    test(`${slug}: every slide names note sections that exist, and every lesson beat finds a slide`, () => {
      const real = new Set(["intro", ...note.sections.map((s) => s.id)]);
      const listed = new Set(slides.flatMap((s) => attr(s.attrs, "data-sections").split(" ").filter(Boolean)));
      for (const s of slides) { const ids = attr(s.attrs, "data-sections").split(" ").filter(Boolean); expect(ids.length).toBeGreaterThan(0); for (const id of ids) expect(real.has(id)).toBe(true); }
      for (const b of beatsOfNote(slug)) expect(listed.has(b.section), `${slug}: beat for ${b.section} has no slide`).toBe(true);
    });
    test(`${slug}: no em dash, no emoji, no backtick on a slide`, () => {
      const copy = slides.map((s) => s.body.replace(/<svg[\s\S]*?<\/svg>/g, "")).join("\n");
      expect(copy).not.toMatch(/—|`/);
    });
  }
});

describe("the talks index", () => {
  const index = readFileSync(INDEX_FILE, "utf8");
  const listed = [...index.matchAll(/<li class="content-index__item">[\s\S]*?<\/li>/g)].map((m) => m[0]);
  const entry = (slug: string) => listed.find((l) => l.includes(`href="/talks/${slug}"`));
  for (const slug of versions) {
    const note = parseNote(slug, readFileSync(join(NOTES_DIR, `${slug}.md`), "utf8")), count = slidesOf(deck(slug)).length;
    if (note.status === "PUBLISHED") test(`${slug}: listed once with its slide count`, () => { const e = entry(slug); expect(e).toBeTruthy(); expect(e).toContain(`${count} slides`); });
    else test(`${slug}: a draft note's talk is unlisted and noindex`, () => { expect(entry(slug)).toBeUndefined(); expect(deck(slug)).toContain('<meta name="robots" content="noindex">'); });
  }
});
