// src/note-feed.test.ts — the feed entry and its order, away from the disk walk.
import { describe, expect, test } from "bun:test";
import { noteEntryFrom, sortNoteEntries, type NoteFeedEntry } from "./note-feed.ts";

const note = (body: string) => `---\ntitle: "A note"\ndate: "2026-01-02"\nsubtitle: "Short"\nsummary: "Longer."\nreadingTime: "6 min read"\ntags: [one, two]\naudience: learn\nlevel: deep\nseries: harbor\nseriesOrder: 3\n---\n${body}`;

describe("noteEntryFrom", () => {
  test("reads the fields a card shows, and the body's section count", () => {
    const entry = noteEntryFrom("a-note", note("intro\n\n## One\n\ntext\n\n## Two\n"));
    expect(entry).toMatchObject({
      slug: "a-note", title: "A note", date: "2026-01-02", subtitle: "Short", summary: "Longer.",
      readingTime: "6 min read", score: 6, tags: ["one", "two"], audience: ["learn"], level: "deep",
      sections: 2, series: "harbor", seriesOrder: 3,
    });
  });

  test("defaults honestly rather than inventing a field", () => {
    const entry = noteEntryFrom("bare", "---\ntitle: Bare\n---\nbody\n");
    expect(entry).toMatchObject({ slug: "bare", title: "Bare", date: "", subtitle: "", summary: "", readingTime: "", score: 0, tags: [], audience: [], level: "", sections: 0, series: "" });
    expect(noteEntryFrom("no-title", "---\ndate: 2026-01-01\n---\n")).toMatchObject({ title: "no-title" });
  });
});

describe("sortNoteEntries", () => {
  const at = (slug: string, date: string): NoteFeedEntry => ({ ...noteEntryFrom(slug, "---\ntitle: t\n---\n"), date });
  test("newest first, a tie by slug, and an undated note last", () => {
    const sorted = sortNoteEntries([at("b", "2026-01-01"), at("a", "2026-01-01"), at("undated", ""), at("new", "2026-02-01")]);
    expect(sorted.map((e) => e.slug)).toEqual(["new", "a", "b", "undated"]);
  });
});
