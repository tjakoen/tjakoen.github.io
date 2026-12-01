---
title: Model intelligence layer and the loop after the audit
date: 2026-12-02
status: partial
lane: gated
branch: main
scope: [e2e/, src/note-series.ts, src/note-feed.ts, src/content.ts, docs/AUDIT-2026-12-01.md, claude-config:machines/, claude-config:shared/model-roles.json, claude-config:shared/tools/mil-verify.ts, claude-config:shared/tools/mil-verify.test.ts, pantry:mcp.ts, pantry:orchestrator.ts]
scopeGrowth: "The audit's browser and series work was already open; the model-layer pins and the OpenCode claim gap were found while running the plan."
touched: [e2e/terminal.e2e.ts, e2e/terminal-helpers.ts, e2e/nest-panel.e2e.ts, e2e/note-colonies.e2e.ts, e2e/nest-fixture.ts, e2e/nest-balance.e2e.ts, e2e/nest-behavior.e2e.ts, e2e/nest-gameplay.e2e.ts, e2e/nest-scenarios.e2e.ts, scripts/nest-game.js, src/note-series.ts, src/note-feed.ts, src/note-feed.test.ts, src/note-feed.ts, src/content.ts, docs/AUDIT-2026-12-01.md, claude-config:machines/tjakoens-macbook-pro/settings.json, claude-config:machines/tjakoens-macbook-pro/codex/config.toml, claude-config:shared/model-roles.json, claude-config:shared/tools/mil-verify.ts, claude-config:shared/tools/mil-verify.test.ts, pantry:mcp.ts, pantry:mcp.test.ts, pantry:orchestrator.ts]
dirty: []
plans: [model-intelligence-layer-phase-b]
gates: ["portfolio tsc | pass", "portfolio bun test | 1155 pass, 0 fail", "portfolio lint gate | level, 4590", "link-lint | 108 files, no dead links", "split browser specs | 97 pass", "nest rival repeats | 8 pass", "agent-config bun test shared/tools | 1077 pass, 0 fail", "pantry mcp and orchestrator tests | 37 pass, 0 fail", "mil-verify claude | pins.match PASS, 0 FAIL", "mil-verify opencode | ids.verified.main PASS"]
diffstat: "portfolio 16 files, agent-config 5 files, pantry 3 files"
unpushed: "0 | the three repositories pushed with this run"
consulted: [MODELS.md#6-the-registry-is-the-only-home-of-identifiers, MODELS.md#7-five-conformance-levels, MODELS-VERIFY.md#the-prompt, MODELS-VERIFY.md#what-each-probe-proves, SESSION-LOOP.md#6-model-economy-be-smart-about-which-brain-runs, SESSION-LOOP.md#8-a-session-wears-the-name-of-its-work, COMMIT-STANDARD.md#the-shape, skill:models, skill:models-verify, skill:commit-standard, skill:session-loop]
doctor: "26 checks, 0 failing, 2 due: the merged graph, and the machine-wide run ledger (41 of 107 reports short of evidence)."
verifiedBy: "The full unit suites in both repositories and the split browser specs, run by this session after the edits; the model-layer rows come from mil-verify itself."
---

The audit follow-up and the first stretch of the Model Intelligence Layer's Phase B share one
property: both were about a claim looking done while the evidence was incomplete. The browser specs
looked split once the Nest cases moved out of the terminal file, but the shared fixture and a second
trail-creation path were what made them honest. The layer looked finished because every LATER row was
gone, but the Pro machine's pins and the OpenCode claim tool were still disagreeing with the policy.

## What changed

**The audit follow-up.**

- The terminal, Nest panel and note-colony specs are three files plus one helper module. The Nest
  specs share a typed `e2e/nest-fixture.ts`; the inline casts to any are gone from all four.
- Rival retargeting now excludes endpoints already in use, which was the last path that could give
  two trails one endpoint. The repeated run is 8 passes, and the split specs are 97 passes.
- Note series parsing, the Harbor series declaration and the reading-order helper moved out of
  `src/content.ts` into `src/note-series.ts`, with the old exports kept as re-exports.
- The feed entry and its order moved into `src/note-feed.ts` with their own tests, so content.ts
  keeps the disk walk and the cache and nothing else decides what a note card shows.

**The model layer and the loop.**

- The Pro machine's tracked Claude and Codex pins now match the registry's execution tier, and its
  settings wire `approval-guard.sh` like the other machines. `mil-verify --harness claude` reports
  `pins.match PASS`.
- The two OpenCode main-chain entries observed live, Sol 6.2 and DeepSeek Flash Free, are marked
  verified. `ids.verified.main` is now PASS.
- The verifier's own test no longer hardcodes the Pro machine: it resolves the host's slug, which is
  why the fixture had been testing a machine this session is not on. The unobserved-entry test builds
  its registry instead of relying on the real one happening to have a gap.
- PANTRY's claim tool now accepts an OpenCode session. Before this, an OpenCode session could not
  claim a plan at all, which is the state loop the standard assumes. The hub was restarted and
  serves the new schema; this session's MCP client cached the old one at start, so a fresh session
  is what sees it.
- The Air's live Codex config was applied from its tracked copy with
  `link-machine.sh --apply-settings`, after pushing the config commit the gate requires. Codex
  `live.match` is PASS.
- The freshness canary ran on a fresh reviewer child on the paid Sol model. It quoted no 16-hex
  string, so OpenCode `goldfish.fresh` is PASS on a recorded receipt. The same run is the live child
  success that marks `gpt-6.2-sol` verified.

## Why

The loop's claim is that a session state is visible to the next session. A harness that cannot claim
is invisible in that state, and a pinned config that disagrees with the registry is a device that
reports one model and runs another. Both are the same class of quiet drift the layer exists to catch.

## Gate output

```text
$ bun run check
tsc --noEmit

$ bun test
 1155 pass
 0 fail
 8178 expect() calls
Ran 1155 tests across 75 files. [10.01s]

$ bun tools/lint-gate.ts
lint gate: level. 4590 flag(s) total, matching or under the 4590 in tools/lint-baseline.json

$ bunx playwright test e2e/nest-*.e2e.ts e2e/note-colonies.e2e.ts e2e/terminal.e2e.ts --ignore-snapshots
 97 passed (2.6m)

$ bunx playwright test e2e/nest-scenarios.e2e.ts e2e/nest-panel.e2e.ts --repeat-each=4 -g 'curved trails|steals and retreats'
 8 passed (52.7s)

$ cd claude-config && bun test shared/tools
 1077 pass
 0 fail
 2727 expect() calls
Ran 1077 tests across 65 files.

$ bun shared/tools/mil-verify.ts --harness claude
{"harness":"claude","id":"pins.match","level":"configured","result":"PASS"}

$ bun shared/tools/mil-verify.ts --harness opencode
{"harness":"opencode","id":"ids.verified.main","level":"configured","result":"PASS","detail":"all 4 main-chain entries observed live"}

$ cd pantry && bun test mcp.test.ts orchestrator.test.ts
 37 pass
 0 fail

$ bash shared/tools/link-machine.sh --apply-settings
  applied codex-config.toml (backup: state/settings-backups/codex-config.toml.20261202-040054)

$ bun shared/tools/mil-verify.ts --harness codex | grep live.match
{"harness":"codex","id":"live.match","level":"configured","result":"PASS"}

$ bun shared/tools/mil-verify.ts --harness opencode | grep -E 'goldfish.fresh|ids.verified.gpt-6.2-sol'
{"harness":"opencode","id":"ids.verified.gpt-6.2-sol","level":"configured","result":"PASS"}
{"harness":"opencode","id":"goldfish.fresh","level":"assisted","result":"PASS","detail":"live receipt 2026-12-01T20:02:45.077Z: fresh reviewer child quoted no 16-hex string; the planted canary was absent"}
```

## What was not done

- The Codex harness rows (strong, cheapest, planner, goldfish) still need a Codex session. Codex is
  back, but this session is OpenCode on the DeepSeek API, and a second reviewer run for an
  independent audit hit the ChatGPT usage limit.
- The main session is on the DeepSeek API while the registry's preferred OpenCode route is Sol. The
  policy moves back at the next delegation or session; `/recover` from this session is the switch.
- The Go planner subagent refused on the weekly Go limit, so the planner row on OpenCode stays
  untested; the canary above used the reviewer instead.
- The remaining structural refactors are open: the note metadata model beyond series, the builder
  edit state, and the Nest simulation rules.
- The 41 machine-wide run reports short of evidence are outside this repository. The sibling skills
  checkout is no longer stale: it was republished from canon and pushed (commit a7a8b08).
- The student-project media under *content/media/projects/2026-1st-sem/* still needs an owner review.
- The running PANTRY hub now serves the OpenCode claim enum, but this session's MCP client cached
  the old schema at start; a fresh session sees the new one.

## What we learned

A test that hardcodes a machine is a check of that machine, not of the policy. The Pro fixture passed
for months while this Mac ran a different config, so the verifier's green said nothing about the
machine under it. The fixture now resolves the host, and the test that needs an unobserved entry
manufactures one. The same rule applied to the loop: the claim tool's enum was the only thing stopping
an OpenCode session from writing its state, and no test covered that harness.
