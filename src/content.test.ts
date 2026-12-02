// portfolio/content.test.ts — piece 4 integration: the REAL content through the real wiring.
// Run from the repo root (dirSource("tjakoen.github.io/notes") is root-relative, like config.ts).
import { test, expect } from "bun:test";
import { readdir, unlink } from "node:fs/promises";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parseFrontmatter } from "@tjakoen/mill/core/frontmatter.ts";
import { NOTE_SERIES } from "./note-series.ts";
import { createPortfolioContentRoutes, listNoteRoutesByDate, listRecentNotes, listLatestEvents, listEventCalendarEvents, renderNotesFeedPage, listPortfolioNotes, listPortfolioContentRoutes, listPortfolioRawContentRoutes, listNoteCalendarEvents, buildPortfolioKnowledge, isPublishedStatus, FLAGSHIP_NOTE_SLUG, peopleEntries, readingEntries } from "./content.ts";

const serve = createPortfolioContentRoutes();

// The notes on disk, split by what their frontmatter says about publishing. Tests that walk the
// folder use this rather than every *.md, so that starting a real draft tomorrow does not turn the
// suite red: a draft is EXPECTED to be missing from the feed and to 404, and that is asserted below.
async function notesOnDisk(): Promise<{ published: string[]; drafts: string[] }> {
  const dir = join(import.meta.dir, "..", "content", "notes");
  const published: string[] = [], drafts: string[] = [];
  for (const f of (await readdir(dir)).filter((n) => n.endsWith(".md"))) {
    const status = parseFrontmatter(await Bun.file(join(dir, f)).text()).data.status;
    (isPublishedStatus(status) ? published : drafts).push(f.replace(/\.md$/, ""));
  }
  return { published, drafts };
}


// The /notes INDEX is a portfolio route override (content.ts renderNotesFeedPage), not served by
// MILL's own listing (the /notes collection's `index: false`) — `serve("/notes")` is null by
// design (server.ts's Bun.serve routes map wins for that path in the real app); these tests
// exercise renderNotesFeedPage() directly instead. Individual entries (`serve("/notes/:slug")`,
// below) are still MILL, untouched.

test("/notes lists every PUBLISHED note in portfolio/notes, and no draft", async () => {
  const body = await renderNotesFeedPage();
  const { published, drafts } = await notesOnDisk();
  for (const slug of published) expect(body).toContain(`href="/notes/${slug}"`);
  for (const slug of drafts) expect(body).not.toContain(`href="/notes/${slug}"`);
});

test("every published note renders clean (human grade, no unrenderable construct)", async () => {
  const { published } = await notesOnDisk();
  for (const slug of published) {
    const res = await serve(`/notes/${slug}`);
    expect(res?.status).toBe(200);
    const body = await res!.text();
    // A note on GRAIN's date rail adds data-layout="timeline" before the grade, so match the grade on
    // the note's article rather than the exact attribute string.
    expect(body).toMatch(/<article class="note"(?: data-layout="[a-z-]+")? data-grade="smooth">/);
    expect(body).not.toContain(`data-grade="grain"`);
  }
});

test("note cross-links resolve to /notes/:slug, not .md files", async () => {
  const body = await (await serve("/notes/ten-times-zero"))!.text();
  expect(body).toContain(`href="/notes/why-i-teach"`);
  expect(body).not.toContain(`href="why-i-teach.md"`);
});

test("the GRAIN and BATCH guides render through MILL from this repository", async () => {
  for (const [prefix, slug] of [["/grain/docs", "grain"], ["/batch/docs", "architecture"]] as const) {
    const index = await serve(prefix);
    expect(index?.status).toBe(200);
    expect(await index!.text()).toContain(`href="${prefix}/${slug}"`);
    const page = await serve(`${prefix}/${slug}`);
    expect(page?.status).toBe(200);
    const body = await page!.text();
    expect(body).toContain(`<table class="table">`);
    expect(body).toContain(`data-grade="smooth"`);
  }
});

test("docs cross-layer links rewrite to rendered routes", async () => {
  const body = await (await serve("/grain/docs/grain"))!.text();
  expect(body).toContain(`href="/grain/docs/ai-interface`);
  expect(body).toContain(`href="/batch/docs/architecture`);
});

test("content pages wear the BREAD shell chrome", async () => {
  const body = await renderNotesFeedPage();
  expect(body).toContain("<portfolio-frame />");
  expect(body).toContain(`data-screen="notes"`);
});

test("desk grounding is limited to notes, framework docs and authored facts", async () => {
  const knowledge = await buildPortfolioKnowledge();
  expect(knowledge.chunks.some((chunk) => chunk.route.startsWith("/notes/"))).toBe(true);
  expect(knowledge.chunks.some((chunk) => chunk.route.startsWith("/grain/docs/"))).toBe(true);
  for (const chunk of knowledge.chunks) {
    expect(chunk.route === "facts" || chunk.route.startsWith("/notes/") || /^\/(grain|batch|mill|proof|crumb|pantry)\/docs\//.test(chunk.route)).toBe(true);
  }
});

test("the /notes feed = the flagship pinned to the front of the date order — the tail stays newest-first (not alphabetical), and the explorer tree (listNoteRoutesByDate → /search.json) stays PURE date order", async () => {
  // the feed only: the Learn tab's own list of the same notes, in path order, comes after it
  const body = (await renderNotesFeedPage()).split('<div class="learn-path"')[0]!;
  // A series shows as one extra card that links to its first note (see note-series.ts), so those cards are
  // left out: this test is about the order of the notes themselves.
  const seriesTitles = new Set(Object.values(NOTE_SERIES).map((s) => s.title));
  const inPageOrder = [...body.matchAll(/note-card__title"><a href="(\/notes\/[a-z0-9._-]+)">([^<]*)</g)].filter((m) => !seriesTitles.has(m[2]!)).map((m) => m[1]);
  const dateOrder = await listNoteRoutesByDate();
  // the tree/search order is unchanged (pure date) — the pin lives only in the feed page
  const flagship = `/notes/${FLAGSHIP_NOTE_SLUG}`;
  expect(dateOrder).toContain(flagship);
  // the feed floats the flagship first; everything after it keeps the date order
  const expectedFeed = [flagship, ...dateOrder.filter((r) => r !== flagship)];
  expect(inPageOrder).toEqual(expectedFeed);
});

test("the welcome page's Recent = notes AND calendar posts merged newest-first, and the notes in it keep the date order", async () => {
  const recent = await listRecentNotes(4);
  const hrefs = recent.map((n) => n.href);
  // every row is a real route, one kind or the other
  expect(hrefs.every((h) => h.startsWith("/notes/") || h.startsWith("/calendar/"))).toBe(true);
  // the notes among them appear in the same relative order the pure date list has
  const dateOrder = await listNoteRoutesByDate();
  const notesInRecent = hrefs.filter((h) => h.startsWith("/notes/"));
  expect(notesInRecent).toEqual(dateOrder.filter((r) => notesInRecent.includes(r)));
});

test("the feed walkthrough card gets ONE event, the newest, pointing at the feed anchored on it", async () => {
  const latest = await listLatestEvents();
  const events = await listEventCalendarEvents();
  expect(latest).toHaveLength(events.length ? 1 : 0);
  if (!latest[0]) return;
  const newest = [...events].sort((a, b) => b.date.localeCompare(a.date))[0]!;
  expect(latest[0].title).toBe(newest.title);
  expect(latest[0].href).toBe(`/calendar#${newest.domId}`);
});

// ---- the publish gate (content.ts publishedSource / isPublishedStatus) ------------------------
// `status: DRAFT` was documentation that lied until 2026-08-20: NOTE-STANDARD asked for it, every
// unfinished note carried it, and nothing in src/ ever compared it to anything. These tests are
// the comparison, held from both sides: a draft reaches none of the surfaces, and the loose
// readings (a missing status, an unrecognised one) still publish, because a gate that hides a page
// by accident is the worse failure.

test("isPublishedStatus hides an explicit DRAFT and publishes everything else", () => {
  expect(isPublishedStatus("DRAFT")).toBe(false);
  expect(isPublishedStatus("draft")).toBe(false);
  expect(isPublishedStatus("  Draft  ")).toBe(false);
  expect(isPublishedStatus("PUBLISHED")).toBe(true);
  expect(isPublishedStatus(undefined)).toBe(true);          // a missing status still publishes
  expect(isPublishedStatus("PARKED")).toBe(true);           // an unknown value is not a hide
});

test("a DRAFT note reaches no surface: not the feed, not its own route, not the raw twin, not the export list", async () => {
  const slug = "gate-fixture-draft-note";
  const file = join(import.meta.dir, "..", "content", "notes", `${slug}.md`);
  await Bun.write(file, [
    "---",
    'title: "A Fixture That Must Never Publish"',
    'author: "Tjakoen Stolk"',
    "status: DRAFT",
    "type: note",
    "date: 2026-08-20",
    'summary: "Written by the publish-gate test and deleted by it."',
    "---",
    "",
    "## A heading",
    "",
    "A paragraph, so the fixture renders like a real note if the gate ever lets it through.",
    "",
  ].join("\n"));
  try {
    expect(await renderNotesFeedPage()).not.toContain(`href="/notes/${slug}"`);
    expect(await listNoteRoutesByDate()).not.toContain(`/notes/${slug}`);
    expect((await listPortfolioNotes()).map((n) => n.slug)).not.toContain(slug);
    expect(await listPortfolioContentRoutes()).not.toContain(`/notes/${slug}`);
    expect((await listPortfolioRawContentRoutes())).not.toContain(`/notes/${slug}.md`);
    expect((await listNoteCalendarEvents()).map((e) => e.id)).not.toContain(`note-${slug}`);
    expect((await listRecentNotes(50)).map((n) => n.href)).not.toContain(`/notes/${slug}`);
    expect((await buildPortfolioKnowledge()).chunks.some((c) => c.route === `/notes/${slug}`)).toBe(false);
    expect((await serve(`/notes/${slug}`))?.status).toBe(404);
    expect((await serve(`/notes/${slug}.md`))?.status).toBe(404);
  } finally {
    await unlink(file);
  }
});

test("the gate takes nothing that is live off the site: every published note is still reachable, and any draft 404s", async () => {
  const { published, drafts } = await notesOnDisk();
  const routes = await listPortfolioContentRoutes();
  for (const slug of published) {
    expect(routes).toContain(`/notes/${slug}`);
    expect((await serve(`/notes/${slug}`))?.status).toBe(200);
  }
  for (const slug of drafts) {
    expect(routes).not.toContain(`/notes/${slug}`);
    expect((await serve(`/notes/${slug}`))?.status).toBe(404);
  }
  // The one the owner published on purpose, named rather than counted, because a gate that took it
  // down would have silently undone a decision made the same day the gate was written.
  expect((await serve("/notes/the-check-that-never-ran"))?.status).toBe(200);
});

// A note's people: and sources: slugs must name a real entry on /people or card on /reading, and
// every note that lists a person must appear in that person's "Mentioned in" row, so the page and
// the notes cannot drift apart. A person listed must also be linked to /people in the note body.
test("note credits resolve to /people and /reading, and /people lists every note back", async () => {
  const people = peopleEntries();
  const reading = readingEntries();
  const peopleHtml = await Bun.file(join("view", "pages", "people.html")).text();
  const dir = join("content", "notes");
  for (const f of await readdir(dir)) {
    if (!f.endsWith(".md")) continue;
    const slug = f.replace(/\.md$/, "");
    const raw = await Bun.file(join(dir, f)).text();
    const frontmatter = parseFrontmatter(raw).data as Record<string, unknown>;
    const body = raw.slice(raw.indexOf("\n---", 3) + 4);
    for (const id of (frontmatter.people as string[] | undefined) ?? []) {
      expect(people.has(id), `${f}: person ${id} is not on /people`).toBe(true);
      const entry = peopleHtml.slice(peopleHtml.indexOf(`id="${id}"`)).split("</li>")[0];
      expect(entry.includes(`href="/notes/${slug}"`), `/people#${id} does not list ${slug}`).toBe(true);
      expect(body.indexOf(`(/people#${id})`) >= 0, `${f}: never links /people#${id}`).toBe(true);
    }
    for (const id of (frontmatter.sources as string[] | undefined) ?? []) {
      expect(reading.has(id), `${f}: source ${id} is not on /reading`).toBe(true);
    }
  }
});

test("a link to a DRAFT note points at its /drafts twin, a published one stays under /notes", async () => {
  const { mkdtempSync, writeFileSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const { draftNoteSlugs } = await import("./content.ts");
  const dir = mkdtempSync(join(tmpdir(), "drafts-"));
  writeFileSync(join(dir, "later.md"), "---\ntitle: Later\nstatus: DRAFT\n---\nbody\n");
  writeFileSync(join(dir, "now.md"), "---\ntitle: Now\nstatus: PUBLISHED\n---\nbody\n");
  // A share block with long alt texts pushes the closing --- far down; it must still read as a draft.
  writeFileSync(join(dir, "long.md"), `---\ntitle: Long\nstatus: DRAFT\nsocialImageAlt:\n  - "${"x".repeat(5000)}"\n---\nbody\n`);
  writeFileSync(join(dir, "crlf.md"), "---\r\ntitle: Crlf\r\nstatus: DRAFT\r\n---\r\nbody\r\n");
  await new Promise((r) => setTimeout(r, 2100)); // let any cached read from another test expire
  const slugs = draftNoteSlugs(dir);
  expect(slugs.has("later")).toBe(true);
  expect(slugs.has("now")).toBe(false);
  expect(slugs.has("long")).toBe(true);
  expect(slugs.has("crlf")).toBe(true);
});

test("the Learn tab lists published notes in the learning path's order, numbered as the map numbers them, and no draft", async () => {
  const { learnPathSection } = await import("./content.ts");
  const quests = (JSON.parse(readFileSync(join(import.meta.dir, "..", "content", "quests", "index.json"), "utf8")) as { quests: { id: string; region: number; draft?: boolean }[] }).quests;
  const { published } = await notesOnDisk();
  const entries = published.map((slug) => ({ slug, title: slug, date: "", subtitle: "", summary: "", readingTime: "3 min", score: 3, tags: [], audience: [], level: "", sections: 1, series: "", seriesOrder: 0 }));
  const { html, count } = learnPathSection(entries);
  const wanted = quests.filter((q) => published.includes(q.id));
  expect(count).toBe(wanted.length);
  const seen = [...html.matchAll(/href="\/notes\/([a-z0-9-]+)"/g)].map((m) => m[1]);
  expect(seen).toEqual(wanted.sort((a, b) => a.region - b.region).map((q) => q.id));
  const nos = [...html.matchAll(/Quest (\d+) of/g)].map((m) => Number(m[1]));
  expect(nos).toEqual([...nos].sort((a, b) => a - b));
  for (const dq of quests.filter((q) => !published.includes(q.id))) expect(html).not.toContain(`/notes/${dq.id}"`);
  // with no published note on the path there is no tab at all
  expect(learnPathSection([]).count).toBe(0);
});
