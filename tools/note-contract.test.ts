// tools/note-contract.test.ts — the frontmatter and share contract NOTE-STANDARD states, over the
// real notes rather than a fixture.
//
// Why a test and not a review habit: the share block is opt-in at render time. A note with no
// `social` key renders with no block and nothing fails, so two published notes shipped without a card
// in November and the suite stayed green. A contract that only a reader can catch is a sentence.
//
// Drafts are allowed to be incomplete. The rule applies at PUBLISHED, which is the point at which the
// note is announced, so a DRAFT with no block is reported by the count at the bottom rather than
// failing the suite.
import { test, expect } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { Glob } from "bun";
import { join } from "node:path";
import { parseFrontmatter } from "@tjakoen/mill/core/frontmatter.ts";

const CUTOVER = "2026-09-01";
const FLAGSHIP = "ten-times-zero.md";

type Note = { file: string; status: string; date: string; social: boolean; images: string[]; alts: string[]; companion: boolean };

function readNote(file: string): Note {
  const { data } = parseFrontmatter(readFileSync(file, "utf8"));
  const strings = (value: unknown): string[] => (Array.isArray(value) ? value : value === undefined ? [] : [value])
    .map((item) => typeof item === "string" ? item.trim() : "");
  return {
    file,
    status: String(data.status ?? ""),
    date: String(data.date ?? ""),
    social: typeof data.social === "string" && !!data.social.trim(),
    images: strings(data.socialImage),
    alts: strings(data.socialImageAlt),
    companion: data.companion === "true",
  };
}

const notes = Array.from(new Glob("content/notes/*.md").scanSync(".")).map(readNote);
// NOTE-STANDARD's companion exception: a note that carries no post of its own, marked `companion: true`.
const requiresBlock = (n: Note) => n.status === "PUBLISHED" && !n.companion && (n.date >= CUTOVER || n.file.endsWith(FLAGSHIP));

test("every published note from the 2026-09-01 cutover carries a share block, a card and alt text", () => {
  const missing = notes
    .filter(requiresBlock)
    .filter((n) => !n.social || n.images.length === 0 || n.alts.length === 0)
    .map((n) => `${n.file}: ${!n.social ? "no social block" : n.images.length === 0 ? "no socialImage" : "no socialImageAlt"}`);
  expect(missing).toEqual([]);
});

test("a card is never declared without alt text, and every declared card exists on disk", () => {
  const problems = notes.flatMap((n) => {
    const out: string[] = [];
    if (n.images.length !== n.alts.length || n.alts.some((alt) => !alt)) out.push(`${n.file}: ${n.images.length} card(s) and ${n.alts.length} alt text(s)`);
    for (const image of n.images) {
      if (!image.startsWith("/media/") || !existsSync(join("content", image.replace(/^\//, "")))) out.push(`${n.file}: ${image} is not on disk`);
    }
    return out;
  });
  expect(problems).toEqual([]);
});

test("every note declares the required frontmatter the standard lists", () => {
  const required = ["title", "subtitle", "author", "status", "type", "date", "readingTime", "tags", "summary"];
  const missing = notes.flatMap((n) => {
    const { data } = parseFrontmatter(readFileSync(n.file, "utf8"));
    const problems = required.filter((key) => !Object.hasOwn(data, key)).map((key) => `${n.file}: no ${key}`);
    if (data.status !== "DRAFT" && data.status !== "PUBLISHED") problems.push(`${n.file}: invalid status`);
    return problems;
  });
  expect(missing).toEqual([]);
});

test("the drafts still waiting on a card are counted, so the number cannot grow unnoticed", () => {
  const draftsWaiting = notes.filter((n) => n.status !== "PUBLISHED" && n.date >= CUTOVER && !n.companion && n.images.length === 0);
  // Not a failure while they are drafts. This line is the count a publish check reads first.
  console.log(`[note-contract] ${draftsWaiting.length} draft(s) dated from ${CUTOVER} have no card yet: ${draftsWaiting.map((n) => n.file).join(", ") || "none"}`);
  expect(draftsWaiting.length).toBeLessThanOrEqual(7);
});
