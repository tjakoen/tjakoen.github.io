// src/note-feed.ts — one note's frontmatter turned into the feed entry, and the feed's order.
//
// The /notes index, the calendar merge and the sitemap allowlist all read the same corpus, and each
// used to do its own frontmatter field picking. This is the one place that decides what a card shows
// and what "newest first" means; the collection walk and its cache stay in content.ts.
import { parseFrontmatter } from "@tjakoen/mill/core/frontmatter.ts";
import { readSeries } from "./note-series.ts";

export interface NoteFeedEntry {
  slug: string;
  title: string;
  date: string;
  subtitle: string;
  summary: string;
  readingTime: string;
  score: number;
  tags: string[];
  audience: string[];
  level: string;
  sections: number;
  /** The series the note belongs to, and its place in it. Empty when it is a note on its own. */
  series: string;
  seriesOrder: number;
}

/** The entry a note's own file describes. A missing field takes the honest default, never a guess
 *  from another field: no date sorts last, no reading time scores zero, no series is no series. */
export function noteEntryFrom(slug: string, raw: string): NoteFeedEntry {
  const { data: frontmatter, body } = parseFrontmatter(raw);
  const readingTime = typeof frontmatter.readingTime === "string" ? frontmatter.readingTime : "";
  const scoreMatch = readingTime.match(/\d+/);
  const series = readSeries(frontmatter);
  return {
    slug,
    title: typeof frontmatter.title === "string" ? frontmatter.title : slug,
    date: typeof frontmatter.date === "string" ? frontmatter.date : "",
    subtitle: typeof frontmatter.subtitle === "string" ? frontmatter.subtitle : "",
    summary: typeof frontmatter.summary === "string" ? frontmatter.summary : "",
    readingTime,
    score: scoreMatch ? Number(scoreMatch[0]) : 0,
    tags: Array.isArray(frontmatter.tags) ? frontmatter.tags : [],
    // One reader group or several, written like tags: \`audience: [learn, build]\`.
    audience: Array.isArray(frontmatter.audience) ? frontmatter.audience.map(String)
      : typeof frontmatter.audience === "string" ? [frontmatter.audience] : [],
    level: frontmatter.level === "deep" ? "deep" : frontmatter.level === "intro" ? "intro" : "",
    sections: (body.match(/^## /gm) ?? []).length,
    series: series?.id ?? "",
    seriesOrder: series?.order ?? 0,
  };
}

/** Newest first, a note with no date last, and the slug breaking a tie so the order is stable. */
export function sortNoteEntries(entries: NoteFeedEntry[]): NoteFeedEntry[] {
  return entries.toSorted((a, b) => a.date === b.date ? a.slug.localeCompare(b.slug)
    : a.date === "" ? 1 : b.date === "" ? -1 : b.date.localeCompare(a.date));
}
