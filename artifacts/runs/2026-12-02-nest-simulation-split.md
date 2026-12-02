---
title: The Nest's placement and sizing rules leave the game file
date: 2026-12-02
status: complete
lane: gated
branch: claude/nest-simulation-split-b0df39
scope:
  - scripts/nest-game.js
  - scripts/nest-simulation.js
  - scripts/nest-simulation.test.js
  - e2e/nest-scenarios.e2e.ts
  - e2e/nest-fixture.ts
  - plans/nest-game-simulation-split.md
  - artifacts/runs/
touched:
  - scripts/nest-game.js
  - scripts/nest-simulation.js
  - scripts/nest-simulation.test.js
  - plans/nest-game-simulation-split.md
  - artifacts/runs/2026-12-02-nest-simulation-split.md
plans:
  - nest-game-simulation-split
consulted:
  - docs/AUDIT-2026-12-01.md
  - skill:voice
  - skill:commit-standard
gates:
  - bun run check
  - bun test
  - bun tools/lint-gate.ts
  - nest browser specs
  - scenarios spec three times at four workers
diffstat: about 125 lines added to the simulation module, 154 to its unit tests, and about 105 lines out of the game file.
unpushed: 1
verifiedBy: Run the unit file with bun test scripts/nest-simulation.test.js, then read the separation test named "separation is a preference". It fails if the last-resort stage ever starts refusing a spot near the old mound.
doctor: not run in this session; the session-start doctor reported 26 checks, 0 failing, 4 due, none about this change.
---

# The Nest's placement and sizing rules leave the game file

## What changed

Five deterministic rules moved out of *scripts/nest-game.js* into *scripts/nest-simulation.js*, each
with unit tests written first and seen failing before the code existed.

| Rule | Was inline in | Now |
| --- | --- | --- |
| How big the rival may grow (ants, trails, minis) | rivalCaps | rivalCaps(crewCount, tier) |
| Which side the rival goes to | rivalMound | moundSide(homeX, pageWidth) |
| Where the rival's first mound goes, three stages | rivalMound | chooseMoundSpot(...) returns the spot and its stage |
| Where the rival's mini mounds go | buildRivalMinis | miniSiteSpots(...) |
| Which letter a rival trail walks to, and which a branch walks to | rivalTarget, rivalBranchTarget | pickSpreadTarget, pickBranchTarget |

The game keeps the DOM reads (text nodes, rectangles, reachability), the random source default, the
log lines and the loop. It builds a list of candidate letters once and hands it to the pure pickers.
No observable gameplay rule changed: the filters, thresholds, strict comparisons and the order of the
random draws in the mound pick are the original ones.

## Which rules were pure before this run

Mapped by reading the game file, because tokensave has no index in this worktree yet (the session
checklist says one is building).

- Already in *nest-simulation.js*: trail queueing and clearance, movement, load speeds, food shares,
  combat power and odds, build progress, store capacity, worship thresholds, mound damage.
- Moved by this run: the five rules above.
- Still in the game file on purpose, because each one reads the clock, the DOM or both: the rival's
  trail curve (random and DOM scent lines), the growth cadence in the rival tick (performance.now),
  worship scheduling, spawn and removal, and every render path. The trail curve is the next candidate
  if a follow-up wants it: it needs only an injected random source.

## The separation decision

Separation from the previous rival mound is a preference, not an invariant.

Evidence:

- The ring and scan stages both skip any spot within 260 pixels of the last mound.
- The last-resort stage, the one the audit flagged, does not apply that filter and never did. Its
  code and an earlier inline comment named the far side as a preference only. The unit fixture
  "separation is a preference: the last resort drops it when only the old patch is clear" pins that
  behaviour: when the only clear patch is within 260 pixels of the old mound, the stage is
  last-resort and the spot is returned anyway.
- The companion fixtures pin the other half: "separation holds while any ring spot can honour it" and
  "the scan stage honours separation" show the constraint is applied whenever any stage can meet it.
- The audit's failing trace was three rival trails sharing two rounded endpoints. That was a trail
  endpoint collision fixed on 2026-12-01 at the source (the filter used the wrong side), and the
  mound selector is upstream of it. Nothing in the evidence ties that trace to the last-resort branch.
- Making separation an invariant would leave a rival that never appears on a page whose only clear
  patch is the old one. That reads worse than a colony founded close to where the last stood, so the
  decision keeps the fallback. The explanation now sits in the doc comment on chooseMoundSpot.

## Gate output

Static gates, verbatim:

```text
## bun run check
$ tsc --noEmit
## bun test
 1224 pass
 0 fail
 8661 expect() calls
Ran 1224 tests across 78 files. [11.56s]
## lint-gate
lint gate: level. 4591 flag(s) total (oxlint + voice-lint), matching or under the 4591 in tools/lint-baseline.json (generated 2026-12-02).
```

Nest browser specs, run from a throwaway copy of the worktree with its own fresh install (see below):

```text
  81 passed (4.4m)
```

Scenarios spec repeated three times under four workers, verbatim:

```text
## repeat 1
  ✓  5 e2e/nest-scenarios.e2e.ts:107:1 › Seal closes both colony entrances and holds rival departures until reopening (13.1s)

  5 passed (54.8s)
## repeat 2
  ✓  5 e2e/nest-scenarios.e2e.ts:107:1 › Seal closes both colony entrances and holds rival departures until reopening (14.5s)

  5 passed (1.1m)
## repeat 3
  ✓  5 e2e/nest-scenarios.e2e.ts:107:1 › Seal closes both colony entrances and holds rival departures until reopening (11.9s)

  5 passed (54.7s)
```

## What was not done or not as written

- The specs were not run from the worktree itself. Playwright loads two copies of its test package
  when the checkout is nested under .claude/worktrees, and fails before any test runs. I rsynced the
  worktree (changes included, no .git) to a scratch folder outside the repository, ran a fresh
  frozen-lockfile install there, and ran the specs from it on port 3231 with snapshots ignored. The
  code under test is the code committed here. The macOS visual baselines were not compared.
- Nothing was pushed. The commit is local.
- The note-contract line about seven drafts without cards in the bun test output predates this change.

## What needs human eyes

Nothing visual changed. If a person wants to see the rival found its mound, run the scenarios spec
or open the site with the nest-debug query and call startRival on the debug handle; the mound
appears on the far side of the page from home.
