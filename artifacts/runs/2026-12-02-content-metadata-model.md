---
title: Extract the note metadata model from content.ts
date: 2026-12-02
status: partial
lane: gated
branch: claude/content-metadata-model-519f9d
scope: [src/content.ts, src/note-metadata.ts, src/note-metadata.test.ts, plans/content-metadata-model.md, artifacts/runs/]
touched: [src/content.ts, src/note-metadata.ts, src/note-metadata.test.ts, plans/content-metadata-model.md, artifacts/runs/2026-12-02-content-metadata-model.md]
plans: [content-metadata-model]
consulted: none
unpushed: "2 commits, not pushed by instruction"
---

The note metadata model now lives in a pure module with its own tests, and content.ts keeps routing,
serving and the draft-slug cache. Behaviour did not change: the export before and after is identical
apart from one build timestamp.

## What moved and what stayed

Moved to *src/note-metadata.ts*: isPublishedStatus and its doc block, mdSlug, docsLink, the draft
slug scan (as the pure draftSlugsIn), the note link rewriter (as notesLinkWith, which asks for the
draft set only on a note link, as before), parseChangelog, renderNoteEdited, renderNoteChangelog,
renderArticleMeta and slugList.

Stayed in *src/content.ts*: publishedSource and draftsSource, the draft-slug cache and its disk read,
the collections, routes, feed page, series rendering, credits and share dialog. It re-exports the
moved names the existing tests import, so no caller changed.

The audit's single-quoted status finding: MILL's parser already unquotes the value, and both paths
read it through one parser and one predicate, so they agree. The new test feeds single-quoted,
double-quoted and lower-case drafts through both and asserts the same answer.

## Gate output

```
$ bun run check
$ tsc --noEmit
$ bun test
 1214 pass
 0 fail
 8665 expect() calls
Ran 1214 tests across 79 files. [11.19s]
$ bun tools/lint-gate.ts
lint gate: level. 4591 flag(s) total (oxlint + voice-lint), matching or under the 4591 in tools/lint-baseline.json (generated 2026-12-02).
$ bun run diagrams:check
$ bun tools/diagram-cache-gate.ts
[diagram-cache] every diagram fence in served content is named and has a committed SVG
$ PUBLIC_ORIGIN=https://portfolio.tjakoen.com bun run export
[export] done: 1867/1867 pages, 1699/1699 data routes, 53 frozen modules, 1977 asset files.
$ bun run verify:export
[verify-export] sitemap.xml: every <loc> resolves to a real file, all trailing-slash canonical
[verify-export] dead-link walk: every internal href/src across the exported HTML resolves
[verify-export] diagram cache: every mermaid fence in served content is named and has a committed SVG
[verify-export] OK
```

Export diff against the parent commit's dist: only knowledge.json differs, and only in its builtAt
field. Every page, card and share block is byte-identical.

Browser suite (full, 44 minutes, run from a throwaway worktree outside the repo tree because
Playwright cannot start from a nested worktree): 788 passed, 7 failed. Rerun separately: desk-door,
nest-scenarios, and the wcag and canonical-route parts all passed (flaky under load). Two failures in
*e2e/notes-feed.e2e.ts* (lines 178 and 231) are deterministic and fail identically on the parent
commit (expected 40 cards, received 39 or 27 not hidden), so this change did not cause them.

## What was not done

- The two notes-feed browser failures are pre-existing and untouched; they need their own look.
- The lint gate held at 4591; one no-shadow warning in my test was fixed before the final run.
- Nothing pushed.

## What needs human eyes

Nothing rendered changed; the export diff is the evidence.
