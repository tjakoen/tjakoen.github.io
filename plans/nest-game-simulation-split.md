---
id: nest-game-simulation-split
status: todo
track: ai
depends: []
touches:
  - scripts/nest-game.js
  - scripts/nest-simulation.js
  - scripts/nest-simulation.test.js
  - e2e/nest-scenarios.e2e.ts
  - artifacts/runs/
owner: ai
---

# Pull the Nest's deterministic rules out of scripts/nest-game.js

The 2026-12-01 audit deferred *scripts/nest-game.js*, which is 3,894 lines, for the same reason as
*src/content.ts*: it needs its own test seam, and a patch inside an audit pass would rewrite a
working game without the tests that would catch it. *scripts/nest-simulation.js* and
*scripts/nest-engine.js* already hold the shared constants and part of the rules. This plan moves the
remaining deterministic simulation rules (placement, selection, scoring and the rival's decisions)
out of the game file, so a unit test can run them without a browser.

The audit also left one open question: the placement selector falls back to distance ranking without
the separation constraint (*scripts/nest-game.js* near lines 2377, 2442 and 3278), and the failure
trace was never tied to that branch. Decide whether separation is an invariant. If it is, a
deterministic fixture pins it. If it is not, the code and its comment say so.

Start by reading *docs/AUDIT-2026-12-01.md*, the two modules above, and
*e2e/nest-scenarios.e2e.ts* with *e2e/nest-fixture.ts*.

- [ ] Map the game file with `tokensave_context` and list which rules are pure, in the run report,
      before changing anything.
- [ ] Write the failing unit tests for the pure rules first, including the separation fixture.
- [ ] Move the pure rules into *scripts/nest-simulation.js*; the game keeps rendering, input and the
      loop.
- [ ] Settle the separation decision and record it in the run report with its evidence.
- [ ] Run `bun run check`, `bun test`, `bun tools/lint-gate.ts`, and the Nest browser specs:
      `bunx playwright test e2e/nest-scenarios.e2e.ts e2e/nest-behavior.e2e.ts e2e/nest-balance.e2e.ts e2e/nest-gameplay.e2e.ts e2e/nest-panel.e2e.ts`.
- [ ] Repeat the scenarios spec three times under four workers; it flaked before the audit's fix.
- [ ] Write the run report under *artifacts/runs/* with the gate output verbatim and commit by
      pathspec. Do not push.
