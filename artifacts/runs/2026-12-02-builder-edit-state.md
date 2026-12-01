---
title: The builder's approved-edit state machine leaves the canvas
date: 2026-12-02
status: complete
lane: gated
branch: main
scope:
  - src/ai/builder-canvas.ts
  - src/ai/builder-edit-state.ts
  - src/ai/builder-edit-state.test.ts
touched:
  - src/ai/builder-canvas.ts
  - src/ai/builder-edit-state.ts
  - src/ai/builder-edit-state.test.ts
  - plans/builder-edit-state.md
  - artifacts/runs/2026-12-02-builder-edit-state.md
plans:
  - builder-edit-state
consulted:
  - LOOP.md#a-the-run-ledger-evidence-or-it-didnt-happen
  - LOOP.md#b-the-rails-a-declared-envelope-per-run
  - LOOP.md#9-verification-before-a-session-is-called-done
  - COMMIT-STANDARD.md#the-shape
  - skill:loop-standard
  - skill:commit-standard
gates:
  - portfolio bun run check | tsc --noEmit, clean
  - portfolio bun test | 1181 pass, 0 fail
  - portfolio builder canvas browser spec | 84 passed
  - portfolio lint gate | advisory, 1 regression from another session's untracked temp file
diffstat: one new pure module and its test, and a 140-line-add, 166-line-remove rewrite of the canvas's edit path; three files.
unpushed: "1 | the commit is local; a session pushes nothing"
verifiedBy: An independent reviewer child read the diff and found one real divergence, a late window skipped when a fresh proposal was also pending; it is fixed with a test, and the browser spec was rerun whole after the fix. A person can watch the same behaviour in e2e/builder-canvas.e2e.ts at the case "an approved edit that lands after the wait is reported as landed, not as a failure".
doctor: The session-start checklist ran and ended Agentic Loop Loaded, with warnings for 131 uncommitted paths in this repo, 2 in agent-config, stale dirty trees in HAU and grain, and an audit older than six days. The pantry doctor itself was not run; the board was read with pantry_orient instead, and it reported the same run-ledger drift plus a graph older than this repository's extraction.
---

The audit of 2026-12-01 deferred the builder canvas because its edit state could only be tested through
a browser, and the run report of 2026-12-02 named the same item as still open. This takes the part that
was genuinely a state machine, the four slots a pending proposal, a draft, an applying edit and a late
landing, and moves them into `src/ai/builder-edit-state.ts`, the same small pure module shape
`src/note-feed.ts` and `src/note-series.ts` already use. The canvas keeps the page, the panels, the
door, the two timers and every `say()` call.

## What changed

- The new module owns the four slots and one `transition(state, event)` function. It returns the new
  state plus effects the canvas performs: a status line, the proposal panel, a draft clear, a timer,
  or the door submission.
- It also owns the pure helpers the edit path already used: `sameShape`, `expectedAfterIntent`,
  `intentLabel`, and the proposal copy for the plain, corrected and recovered paths.
- `builder-canvas.ts` now holds one `edit` record instead of four loose `let`s, and performs effects
  through one small dispatcher. The approval listener resolves the three impure inputs, the page, the
  door and the re-read, and the reducer decides which one wins.
- `builder-edit-state.test.ts` pins the audit's behaviour: an approved edit that lands inside the wait
  is applied, one that lands after it is applied and says so, an unrelated change is a mismatch, the
  bounded late window closes, a stale timer cannot touch a newer edit, and a page change cancels a
  waiting proposal or draft.
- The reviewer pass found a real divergence and it is fixed here: `canvas-changed` used to settle a
  waiting draft, a waiting proposal and the edit in flight in one pass, and the first version of the
  reducer returned after the first match. That would have skipped a late window whenever a fresh
  proposal was also waiting, which is reachable because a timed-out edit stops blocking new prompts.
  The reducer now settles every open slot, in the old order, and the overlap has its own test.

## Why

The late-edit failure the audit fixed is a decision about which slot a DOM change belongs to, and it
was buried in the middle of a 1,296-line file that a unit test could not reach. Moving it makes that
decision a value-to-value function with tests under it, and leaves the canvas doing what only it can
do: touching the page.

`intentLabel`, `expectedAfterIntent` and `sameShape` moved rather than stayed, because each one exists
only to serve an edit slot: the label names the wait and the applied line, the prediction is what the
handshake compares against, and the shape comparison is how a landing is recognised at all.

## Gate output

```text
$ bun run check
$ tsc --noEmit
```

```text
$ bun test
 1181 pass
 0 fail
 8314 expect() calls
Ran 1181 tests across 78 files. [13.23s]
```

```text
$ bun test src/ai/builder-edit-state.test.ts
 22 pass
 0 fail
 78 expect() calls
Ran 22 tests across 1 file. [100.00ms]
```

```text
$ bunx playwright test e2e/builder-canvas.e2e.ts
  84 passed (1.3m)
```

```text
$ bun tools/lint-gate.ts
lint gate: 1 lint(s) regressed against tools/lint-baseline.json:
  oxlint:eslint(no-unused-expressions): baseline 0 -> now 1 (+1)
```

The lint regression is not this change's. It comes from `.tmp-repro-webkit-manual.mjs`, an untracked
file another session left in this working tree, and `oxlint` over the three touched files reports
nothing. The baseline was not accepted, because accepting another session's debt would hide it.

The browser spec was run twice: once before the reviewer's finding and once after the fix, both green.
The unit count includes 1 test file another session added to the same tree during this run.

## What was not done

- No PANTRY claim is held. `plans/builder-edit-state.md` was written and moved to doing, but this
  session's MCP client still carries the old claim enum (`claude | codex | dsh`), so an OpenCode
  session is refused. The plan file is the record; a fresh session can claim the next plan normally.
- The rest of the audit's three structural deferrals are untouched: `src/content.ts` beyond the note
  metadata already extracted, and `scripts/nest-game.js`.
- The full browser suite was not run. Only the builder spec was, which is the surface this change
  touches.
- Nothing was pushed. The commit is local, per the standing rule that a session drafts and the owner
  lands.
- The five Codex harness rows, the 41 old run reports and the three project images named in the brief
  are outside this session and were left alone.

## What needs human eyes

- The overlap behaviour is deliberately the old one: when a canvas change arrives while a proposal and
  a timed-out edit are both pending, the page says both lines and the later one wins on screen. That is
  what shipped before, but it is worth a look because it is the least obvious rule in the file.
- The module is 388 lines for four slots, most of it the messages that used to live inline. If that
  reads as too much prose in the wrong place, the copy helpers are the first thing to lift out.
- The tree is shared. `src/server.ts`, `e2e/learn.e2e.ts`, `tools/desk-stage-patch.test.ts` and the
  `.tmp-repro-*.mjs` files were changed by another session during this run and are not part of this
  commit.
