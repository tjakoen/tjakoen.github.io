// src/note-metadata.test.ts — the note metadata model, away from the disk walk and the routes.
//
// The audit of 2026-12-01 found that link rewriting and MILL routing could disagree on a quoted
// draft status. Both now read the status through one parser, so the draft-slug test below feeds a
// single-quoted status through the same function the routing source uses.
import { describe, expect, test } from "bun:test";
import { parseFrontmatter } from "@tjakoen/mill/core/frontmatter.ts";
import {
  docsLink, draftSlugsIn, isPublishedStatus, mdSlug, notesLinkWith, parseChangelog,
  renderArticleMeta, renderNoteChangelog, renderNoteEdited, slugList,
} from "./note-metadata.ts";

const file = (status: string) => `---\ntitle: "T"\nstatus: ${status}\n---\nbody`;

describe("isPublishedStatus", () => {
  test("hides only an explicit DRAFT, however it is cased or padded", () => {
    expect(isPublishedStatus("DRAFT")).toBe(false);
    expect(isPublishedStatus("  draft ")).toBe(false);
    expect(isPublishedStatus("PUBLISHED")).toBe(true);
    expect(isPublishedStatus("PARKED")).toBe(true);
    expect(isPublishedStatus(undefined)).toBe(true);
    expect(isPublishedStatus(7)).toBe(true);
  });
});

describe("draft slugs and link rewriting agree on a quoted status", () => {
  const files = [
    { name: "plain.md", raw: file("DRAFT") },
    { name: "single.md", raw: file("'DRAFT'") },
    { name: "double.md", raw: file('"DRAFT"') },
    { name: "lower.md", raw: file("draft") },
    { name: "live.md", raw: file("PUBLISHED") },
    { name: "None.md", raw: "no frontmatter at all" },
    { name: "notes.txt", raw: file("DRAFT") },
  ];

  test("collects every draft the routing source would hide, quoted or not", () => {
    const drafts = draftSlugsIn(files);
    expect([...drafts].toSorted()).toEqual(["double", "lower", "plain", "single"]);
    for (const entry of files.filter((candidate) => candidate.name.endsWith(".md"))) {
      const routedAsDraft = !isPublishedStatus(parseFrontmatter(entry.raw).data.status);
      expect(drafts.has(mdSlug(entry.name))).toBe(routedAsDraft);
    }
  });

  test("a link to a quoted draft goes to /drafts, a link to a published note to /notes", () => {
    const link = notesLinkWith(() => draftSlugsIn(files));
    expect(link("single.md")).toBe("/drafts/single");
    expect(link("./double.md#part")).toBe("/drafts/double#part");
    expect(link("note:plain")).toBe("/drafts/plain");
    expect(link("live.md")).toBe("/notes/live");
    expect(link("note:live")).toBe("/notes/live");
  });
});

describe("notesLinkWith", () => {
  test("leaves anything that is not a note link alone, and never asks for the drafts", () => {
    let asked = 0;
    const link = notesLinkWith(() => { asked += 1; return new Set(); });
    expect(link("https://example.com/a.md")).toBe("https://example.com/a.md");
    expect(link("#section")).toBe("#section");
    expect(link("../x/y.md")).toBe("../x/y.md");
    expect(asked).toBe(0);
  });

  test("lowercases the slug the way the routes do", () => {
    const link = notesLinkWith(() => new Set(["why-i-teach"]));
    expect(link("Why-I-Teach.md")).toBe("/drafts/why-i-teach");
  });
});

describe("docsLink", () => {
  test("rewrites a sibling to the current collection and a cross-repo doc to its own", () => {
    const link = docsLink("/grain/docs");
    expect(link("./AI-INTERFACE.md#top")).toBe("/grain/docs/ai-interface#top");
    expect(link("../../batch/docs/ARCHITECTURE.md")).toBe("/batch/docs/architecture");
    expect(link("README.md")).toBe("/grain/docs/readme");
    expect(link("https://example.com/x.md")).toBe("https://example.com/x.md");
  });
});

describe("changelog and edited date", () => {
  test("parses dated entries newest first and drops the malformed ones", () => {
    expect(parseChangelog(["2026-08-20 | Fixed a number.", "no date here", "2026-11-12 | Added a section.", 7, "2026-11-13 |"]))
      .toEqual([{ date: "2026-11-12", text: "Added a section." }, { date: "2026-08-20", text: "Fixed a number." }]);
    expect(parseChangelog("nope")).toEqual([]);
  });

  test("the edited line shows only for a real, different day, and links the changelog when there is one", () => {
    expect(renderNoteEdited({ date: "2026-01-01", updated: "2026-01-01" })).toBe("");
    expect(renderNoteEdited({ updated: "soon" })).toBe("");
    expect(renderNoteEdited({ date: "2026-01-01", updated: "2026-02-02" }))
      .toBe(`<p class="note-edited">Edited <time datetime="2026-02-02">2026-02-02</time>.</p>`);
    expect(renderNoteEdited({ updated: "2026-02-02", changelog: ["2026-02-02 | x"] })).toContain(`<a href="#changelog">What changed</a>`);
  });

  test("the changelog section escapes its text and is empty without entries", () => {
    expect(renderNoteChangelog({})).toBe("");
    expect(renderNoteChangelog({ changelog: ["2026-02-02 | <b>x</b>"] })).toContain("&lt;b&gt;x&lt;/b&gt;");
  });
});

describe("renderArticleMeta", () => {
  test("emits the dates, keywords and reading time, and nothing for a missing field", () => {
    const html = renderArticleMeta({ date: "2026-01-02", updated: "2026-03-04T10:00:00Z", tags: ["a", "b", 3], readingTime: " 6 min read " });
    expect(html).toContain(`<meta name="x-note-published" content="2026-01-02">`);
    expect(html).toContain(`<meta name="x-note-modified" content="2026-03-04">`);
    expect(html).toContain(`<meta name="x-note-keywords" content="a, b">`);
    expect(html).toContain(`<meta name="x-note-reading-time" content="6 min read">`);
    expect(renderArticleMeta({})).toBe("");
  });

  test("modified falls back to published", () => {
    expect(renderArticleMeta({ date: "2026-01-02" })).toContain(`name="x-note-modified" content="2026-01-02"`);
  });
});

describe("slugList", () => {
  test("keeps the trimmed non-empty strings of an array and nothing else", () => {
    expect(slugList([" a ", "", "  ", 3, "b"])).toEqual(["a", "b"]);
    expect(slugList("a")).toEqual([]);
  });
});
