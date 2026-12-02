---
title: The notes-feed specs counted a series card that is hidden by design
date: 2026-12-02
status: complete
lane: gated
branch: claude/loving-leavitt-28a64b
scope:
  - e2e/notes-feed.e2e.ts
  - src/note-feed.ts
  - src/content.ts
touched:
  - e2e/notes-feed.e2e.ts
  - artifacts/runs/2026-12-02-notes-feed-series-card-specs.md
consulted: none
gates:
  - portfolio bun run check | tsc --noEmit, clean
  - portfolio bun test | 1202 pass, 0 fail
  - portfolio notes-feed e2e | 14 passed
  - portfolio lint gate | 1 regression, voice:word-tell 56 to 57, identical on the unchanged parent
diffstat: one spec file, 6 lines added and 5 removed.
unpushed: "1 | the commit is local; a session pushes nothing"
---

Main's CI went red on shard 3 of 4 at 6355d6d5, with two specs in `e2e/notes-feed.e2e.ts` failing.

## What it was

The spec's assumption was wrong, and the feed code is right. The feed renders one extra card for the
Harbor series: a series summary card that carries `data-series-card` and the `hidden` attribute. The
island unhides it only when the feed is collapsed, which hides the series' member notes in its place.
Before the Harbor notes were published there was no series, so no such card existed and counting every
`.note-card` matched counting the visible ones. Publishing 13 Harbor notes added the card, and the two
counts parted by one: 40 cards against 39 visible.

It is the spec that needed fixing, not the content: which notes are published was not in question.

## What changed

- The JS-on spec now measures the unfiltered feed after the island has run, counting visible cards, and
  expects the unknown-tag page to look the same. Counting all cards was wrong there too, because the
  collapsed feed hides the 13 member notes.
- The no-JS spec leaves the series card out of both sides of its comparison, since it is hidden by design.

No assertion was loosened: each still compares a count against the unfiltered feed.

## Gate output

```
bun run check
$ tsc --noEmit

bun test
 1202 pass
 0 fail
 8622 expect() calls
Ran 1202 tests across 78 files. [11.68s]

bunx playwright test e2e/notes-feed.e2e.ts --ignore-snapshots
  14 passed (9.8s)

bun tools/lint-gate.ts
lint gate: 1 lint(s) regressed against tools/lint-baseline.json:
  voice:word-tell: baseline 56 -> now 57 (+1)
```

The lint regression is not from this change: the same output appears on the parent commit with the spec
unchanged. It is left for its owner to accept or fix.

## What needs human eyes

Nothing visual changed. The Playwright run came from a flat checkout outside `.claude/worktrees`,
because a nested worktree loads two copies of the test runner and cannot start the suite.
