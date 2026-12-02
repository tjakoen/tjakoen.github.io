// src/note-metadata.ts — what a note's frontmatter means, away from the disk walk and the routes.
//
// Four questions used to be answered inside content.ts: is this note published, where does a link to
// another note point, what does the edited line and changelog say, and which meta tags describe the
// note to a crawler. They live here as pure functions so the draft gate and the link rewriter read
// the status through one parser and one predicate, and a quoted status cannot send them different
// ways. Routing, the collection wiring and the draft-slug cache stay in content.ts.
import { escapeHtml } from "@tjakoen/mill/core/engine.ts";
import { parseFrontmatter } from "@tjakoen/mill/core/frontmatter.ts";

/**
 * A note's `status` frontmatter, read as a publish decision. NOTE-STANDARD has told authors for
 * months to mark an unfinished note `status: DRAFT`, and until 2026-08-20 nothing here ever
 * compared that field to anything: every draft was served, listed, sitemapped and exported exactly
 * like a finished note. This is the comparison that was missing.
 *
 * It hides on an explicit DRAFT and on nothing else, which is deliberately the loose reading. A
 * gate that hid every value it did not recognise would take a live page down over a typo in a
 * status line or a vocabulary word invented later, and a page vanishing by accident is a worse
 * failure than a draft staying up one more day. A missing `status` publishes for the same reason.
 */
export function isPublishedStatus(status: unknown): boolean {
  return !(typeof status === "string" && status.trim().toUpperCase() === "DRAFT");
}

/** The slug a file or link target names: no extension, lower case. */
export const mdSlug = (file: string): string => file.replace(/\.md$/, "").toLowerCase();

/** Docs cross-link each other as relative .md paths (./AI-INTERFACE.md, ../../batch/docs/X.md).
 *  Rewrite the ones that have a rendered page; the rest ship as authored. */
export function docsLink(currentPrefix: string): (href: string) => string {
  return (href) => {
    const [path, frag = ""] = href.split(/(#.*)$/, 2);
    const cross = path.match(/(?:^|\/)(grain|batch)\/docs\/([A-Za-z0-9._-]+)\.md$/);
    if (cross) return `/${cross[1]}/docs/${mdSlug(cross[2])}${frag}`;
    const local = path.match(/^(?:\.\/)?([A-Za-z0-9._-]+)\.md$/);
    if (local) return `${currentPrefix}/${mdSlug(local[1])}${frag}`;
    return href;
  };
}

/** The slugs among these files that are explicit drafts, read through the same parser and predicate
 *  as the routing source, so a single-quoted or double-quoted status counts the same in both. */
export function draftSlugsIn(files: readonly { name: string; raw: string }[]): Set<string> {
  const slugs = new Set<string>();
  for (const { name, raw } of files) {
    if (!name.endsWith(".md")) continue;
    if (!isPublishedStatus(parseFrontmatter(raw).data.status)) slugs.add(mdSlug(name));
  }
  return slugs;
}

/** Notes link to each other as bare siblings (why-i-teach.md) or note:slug (MILL's default). A link
 *  to a draft goes to its unlisted /drafts twin. The draft set is asked for only when a link is a
 *  note link, so an external or in-page href never costs a read. */
export function notesLinkWith(drafts: () => ReadonlySet<string>): (href: string) => string {
  const noteHref = (slug: string, frag = "") => `${drafts().has(slug) ? "/drafts" : "/notes"}/${slug}${frag}`;
  return (href) => {
    if (href.startsWith("note:")) return noteHref(href.slice(5));
    const [path, frag = ""] = href.split(/(#.*)$/, 2);
    const local = path.match(/^(?:\.\/)?([A-Za-z0-9._-]+)\.md$/);
    if (local) return noteHref(mdSlug(local[1]), frag);
    return href;
  };
}

// ---- edited date, changelog and the article metas -------------------------------------------
// `date` stays the day a note was first published, so the feed order and a reader's memory of when
// they read it both hold. A note that later changes in substance says so with two more keys:
//
//   updated: 2026-11-12
//   changelog:
//     - "2026-11-12 | What changed, in a sentence a returning reader can act on."
//
// Both are for major changes only: a claim revised, a section added or cut, a number corrected. A
// typo or a grammar fix gets neither, because a changelog that logs commas stops being read.
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

export function parseChangelog(raw: unknown): { date: string; text: string }[] {
  if (!Array.isArray(raw)) return [];
  const out: { date: string; text: string }[] = [];
  for (const item of raw) {
    if (typeof item !== "string") continue;
    const cut = item.indexOf("|");
    if (cut < 0) continue;
    const date = item.slice(0, cut).trim();
    const text = item.slice(cut + 1).trim();
    if (ISO_DAY.test(date) && text) out.push({ date, text });
  }
  return out.toSorted((a, b) => b.date.localeCompare(a.date));
}

export function renderNoteEdited(frontmatter: Record<string, unknown>): string {
  const updated = typeof frontmatter.updated === "string" ? frontmatter.updated.trim() : "";
  if (!ISO_DAY.test(updated) || updated === frontmatter.date) return "";
  const link = parseChangelog(frontmatter.changelog).length ? ` <a href="#changelog">What changed</a>` : "";
  return `<p class="note-edited">Edited <time datetime="${updated}">${updated}</time>.${link}</p>`;
}

export function renderNoteChangelog(frontmatter: Record<string, unknown>): string {
  const entries = parseChangelog(frontmatter.changelog);
  if (!entries.length) return "";
  const items = entries.map((e) => `<li><time datetime="${e.date}">${e.date}</time><span>${escapeHtml(e.text)}</span></li>`).join("");
  return `<section class="note-changelog" id="changelog" aria-labelledby="changelog-head"><h2 class="note-changelog__head" id="changelog-head">Changelog</h2><ul class="note-changelog__list">${items}</ul></section>`;
}

/** The x- metas seo.ts turns into a note's BlogPosting dates, keywords and abstract. */
export function renderArticleMeta(fm: Record<string, unknown>): string {
  const day = (v: unknown) => {
    const t = v instanceof Date ? v.toISOString() : typeof v === "string" ? v : "";
    return /^\d{4}-\d{2}-\d{2}/.test(t) ? t.slice(0, 10) : "";
  };
  const one = (name: string, value: string) => value ? `<meta name="${name}" content="${escapeHtml(value)}">` : "";
  const tags = Array.isArray(fm.tags) ? fm.tags.filter((t): t is string => typeof t === "string").join(", ") : "";
  const published = day(fm.date);
  return [
    one("x-note-published", published),
    one("x-note-modified", day(fm.updated) || published),
    one("x-note-keywords", tags),
    one("x-note-reading-time", typeof fm.readingTime === "string" ? fm.readingTime.trim() : ""),
  ].filter(Boolean).join("");
}

/** The trimmed, non-empty strings of a frontmatter list such as people or sources. */
export function slugList(raw: unknown): string[] {
  return Array.isArray(raw) ? raw.filter((v): v is string => typeof v === "string" && v.trim() !== "").map((v) => v.trim()) : [];
}
