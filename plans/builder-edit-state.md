---
id: builder-edit-state
status: done
track: ai
depends: []
touches:
  - src/ai/builder-canvas.ts
  - src/ai/builder-edit-state.ts
  - src/ai/builder-edit-state.test.ts
  - artifacts/runs/2026-12-02-builder-edit-state.md
owner: ai
---

# The builder's approved-edit state machine, out of the canvas

The audit deferred *src/ai/builder-canvas.ts* because its edit state, the four slots a pending
proposal, a draft, an applying edit and a late landing, lived inside the DOM code and could only be
tested through a browser. This moves those slots and their transitions into one pure module, the shape
`src/note-feed.ts` and `src/note-series.ts` already set, and leaves the DOM and every `say()` call in
the canvas. The late-edit behaviour the audit fixed, where an approved edit that lands after the wait
is reported as landed rather than as a failure, is the one the new tests pin.

- [x] Write the failing unit test for the transitions before the module exists.
- [x] Extract proposal, draft, applying and late into `src/ai/builder-edit-state.ts`, with the canvas
      keeping the DOM decisions and the visitor-facing lines.
- [x] Run `bun run check`, `bun test` and `bunx playwright test e2e/builder-canvas.e2e.ts`.
- [x] Record the run report with the gate output verbatim.

The [run report](../../artifacts/runs/2026-12-02-builder-edit-state.md) carries the gate output and the
one divergence the independent review found and this session fixed.
