---
id: estate-cleanup-handoff
status: todo
track: ai
depends: []
touches:
  - content/lessons/
  - content/notes/
  - content/diagrams/
  - content/quests/index.json
  - view/learn-map/
  - view/unlisted/learn.html
  - docs/LEARN-READING-MAP.md
  - src/server.ts
  - tools/export.ts
  - tools/lesson-data.ts
  - tools/diagram-island.ts
  - scripts/diagram-island.js
  - e2e/learn.e2e.ts
  - artifacts/runs/2026-12-01-learn-harbor-polish.md
owner: ai
written: 2026-12-02
---

# Handoff: land the Harbor and Learn run, then clear the stranded trees

> **Parked 2026-12-02**, at the owner's word, rather than spawned. The session that wrote it had
> finished its own work (the builder edit-state extraction, commit `1a187297`) and the remainder
> belongs to other sessions' trees. **This is not work for whoever happens to open this file.** It is
> a handoff: paste the block below into a new session, or open one with the command at the end.

State at the moment it was parked, checked rather than remembered:

| Tree | State |
|---|---|
| `tjakoen.github.io` | 128 dirty paths, 0 unpushed commits; `1a187297` and two later commits from another session are on `origin/main` |
| `agent-config` | 1 modified file, `shared/opencode/BRIEF-REPLY-CHECK.md` |
| `grain` | 8 untracked `avero-*.ts`, nothing references them |
| `HAU` | 7 dirty paths and still being worked; it gets its own session |

Two of the 128 paths in the portfolio are gone since the audit: the `.tmp-repro-*.mjs` scratch another
session left behind, which had put one advisory regression on the lint gate. `bun tools/lint-gate.ts`
now reports 4590 flags, matching the baseline.

## The handoff prompt

```text
Land the finished Harbor/Learn run that is sitting uncommitted in the portfolio
repo (128 dirty paths), then clear the two small stranded trees.

Read these instead of asking me to re-explain: artifacts/runs/2026-12-01-learn-harbor-polish.md
in tjakoen.github.io (its own report, status complete, "No commits from this run"),
docs/AUDIT-2026-12-01.md (the most recent audit), plus `git status` in that repo.

1. Ask me and stop the turn: (a) land the Harbor/Learn run now? (b) is the grain
   avero-*.ts scratch safe to delete? Both answers are mine, not yours.
2. Read docs/AUDIT-2026-12-01.md and report which of its items are still open before
   planning anything. Known state: the builder-canvas deferral is done (commit
   1a187297); src/content.ts and scripts/nest-game.js are still deferred and each
   needs its own plan, not a patch. Check the terminal.e2e.ts split, the link-lint
   finding and the media owner action too, and say plainly if the audit is due a
   refresh rather than assuming it is current.
3. If yes to (a): run `bun run check`, `bun test`, `bunx playwright test
   e2e/learn.e2e.ts`, the diagram cache gate and the export, then commit the run
   with its report. Decide .opencode/skills/build-learn, view/learn-map/quest-tasks.js
   and docs/LEARN-READING-MAP.md in the same commit.
4. Commit ~/Local/agent-config/shared/opencode/BRIEF-REPLY-CHECK.md. No gates.
5. If yes to (b): delete ~/Local/Development/bread-repos/grain/avero-*.ts (8 files,
   nothing references them).
6. Do not touch ~/Local/HAU. That tree is still being worked and gets its own session.

Plan and orchestrate on the strong tier; execute with subagents or by prompting a
concurrent thread, whichever fits. Nothing is pushed, published, merged or deleted
without me.
```

## The run envelope

- **Lane:** gated. It lands a finished run and deletes files; all of it is reversible in git except
  the untracked grain scratch, which is why that one waits for the owner's word.
- **Scope cap:** the Learn/Harbor paths listed in this file's `touches`, plus
  `shared/opencode/BRIEF-REPLY-CHECK.md` in agent-config and `grain/avero-*.ts`. Growth past that is
  an ask, not a judgment call the session makes alone. `docs/AUDIT-2026-12-01.md` is read-only.
- **Hard stops:** no push, no publish, no merge, no deletes beyond the named scratch, no writing a
  new audit or an audit refresh unasked, no HAU, no Edge.
- **Ask-triggers:** the two questions in step 1, anything past the scope cap, a gate that fails for a
  reason that is not the run's own, and any audit item that turns out to need work beyond a plan. An
  ask ends the turn, because nothing will interrupt the session when the answer arrives.

## What has to land before it can be spawned

Nothing. The run is finished and its report is written; the only thing standing between it and a
commit is the owner's yes and the gates. The grain deletion is the one irreversible step, and it is
gated on the same yes.

## Why it was not done in the session that wrote this

The session was scoped to the builder edit-state extraction, and that landed. The Harbor/Learn run is
another session's work with its own report, and `src/server.ts` and `e2e/learn.e2e.ts` in that run
were edited by a third session during the same hour. Committing a tree that two other sessions are
still touching is how someone else's half-finished change gets landed under a report that does not
describe it. Bounded work in a sibling repository is a spawn on its own; this is the same rule applied
to a tree.

## Open with it

```
~/Local/agent-config/shared/tools/spawn-session.sh --parent self --as "B" --tier strong --title "B: Land the Harbor and Learn run" -- "<the block above>"
```
