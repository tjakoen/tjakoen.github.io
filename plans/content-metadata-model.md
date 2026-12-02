---
id: content-metadata-model
status: todo
track: ai
depends: []
touches:
  - src/content.ts
  - src/note-metadata.ts
  - src/note-metadata.test.ts
  - artifacts/runs/
owner: ai
---

# Extract the note metadata model out of src/content.ts

The 2026-12-01 audit deferred *src/content.ts*, which is 1,638 lines, because decomposing it inside an
audit pass would rewrite a working surface without the tests that catch a slip. The first two seams
are already out: *src/note-feed.ts* and *src/note-series.ts*. What remains is the note metadata
model: how frontmatter is parsed, how a draft status is read, how a card and a share block are
resolved, and the link rewriting that must agree with MILL's routing on a quoted draft status. This
plan moves that model into one pure module with its own tests and leaves routing, serving and the
collection wiring in *src/content.ts*.

Start by reading *docs/AUDIT-2026-12-01.md* (the Independent application review table and the
Deferrals section) and the two modules already extracted, which set the shape.

- [ ] Map the metadata code in *src/content.ts* with `tokensave_context` and list what moves and what
      stays, in the run report, before changing anything.
- [ ] Write the failing unit tests for the model first, including the single-quoted draft status case
      the audit named, so link rewriting and MILL routing are tested together.
- [ ] Extract the model into *src/note-metadata.ts*; *src/content.ts* imports it and keeps routing.
- [ ] Run `bun run check`, `bun test`, `bun tools/lint-gate.ts`, the diagram cache gate, and
      `PUBLIC_ORIGIN=https://portfolio.tjakoen.com bun run export && bun run verify:export`.
- [ ] Run the browser suite on the note and notes-index routes: `bunx playwright test --ignore-snapshots`.
- [ ] Write the run report under *artifacts/runs/* with the gate output verbatim and commit by
      pathspec. Do not push.

Behaviour must not change: every URL, card and share block renders as before, which the export diff
against the previous commit's `dist/` is the proof of.
