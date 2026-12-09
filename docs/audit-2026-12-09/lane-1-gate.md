# Lane 1: the mechanical gate (2026-12-09)

Read-only run of AUDIT.md sections 1 to 4 on `main` at `f83594da` with a clean tree. Nothing was edited except this file. Port 3000 was already held by another bun process, so no dev server was started; Playwright boots its own server on port 3131, as its config says.

**Verdict.** The gate is red in three places: `bun run lint` (G4) exits 1, the lint gate (G5) reports 12 regressions, and the visual suite (G11, without `--ignore-snapshots`) fails 7 of 859. Everything else is green.

## Findings

Most severe first. The red gates are the first findings, as the brief asks.

| file:line | severity | dimension | problem | fix |
|---|---|---|---|---|
| `scripts/analytics-report.js:26`, `scripts/analytics-report.js:29`, `src/analytics.ts:74` | major | gate / code | G4 `bun run lint` exits 1. These three `unicorn(no-new-array)` lines are the only oxlint errors (the rest of the 88 output lines are warnings). | See MECHANICAL M1 to M3. |
| `e2e/visual.e2e.ts-snapshots/{welcome,catalog,about,notes,calendar,mail}-darwin.png` | major | gate / tests | G11 without `--ignore-snapshots` fails 6 visual baselines: welcome 29401 px differ, catalog is 129866 px tall against a 122097 px baseline, one page is 7901 px tall against 6024, and about, calendar and mail differ by 9783 to 48209 px. The baselines were last committed 2026-11-17 (`8f3147d2`); presentation has changed since. | Regenerate on macOS with `bunx playwright test e2e/visual.e2e.ts --update-snapshots`, after someone looks at the six diffs and confirms they are intended. Needs a human look, so it is not in MECHANICAL. |
| `view/learn-map/book.js:404,577,602,998,1016,1068`; `view/learn-map/guild.js:389,393,429`; `e2e/learn.e2e.ts:1002` | minor | gate / code | G5 `oxlint:eslint(no-shadow)` baseline 0, now 10. | Rename the inner binding at each line (judgment on names, so no old-to-new string). Or accept with `bun run lint:baseline --accept`, written down in the same commit. |
| `src/ai/desk-door.ts:24`; `tools/note-to-quest.ts:109`; `tools/tour-gifs-learn-path.ts:26,27,28` | minor | gate / code | G5 `oxlint:eslint(no-unused-vars)` baseline 1, now 5 (the fifth is existing). An unused type import, an unused helper and three unused constants. | See MECHANICAL M4 to M6. |
| `view/learn-map/book.js:289,296,297,1028`; `scripts/site.js:68` | minor | gate / code | G5 `unicorn(prefer-add-event-listener)` baseline 1, now 7: `on<event>` assignments replace earlier handlers. | Switch to `addEventListener`; per-site judgment. |
| `view/learn-map/book.js:985`; `view/learn-map/guild.js:245,445,494`; `src/ai/desk-door.ts:147`; `tools/lesson-recorder.ts:63`; `scripts/page-islands.js:24`; `scripts/site.js:259` | minor | gate / code | G5 `promise(always-return)` baseline 4, now 8. | Return a value or throw inside each `then()`; per-site judgment. |
| `src/analytics.ts:83`; `tools/note-to-quest.ts:182` | minor | gate / code | G5 `oxc(no-map-spread)` baseline 0, now 2. | Mutate the fresh object in the `map` call instead of spreading; per-site judgment. |
| `scripts/analytics-report.js:71`; `src/ai/desk-reasoner.ts:143`; `src/ai/desk-text.ts:15` | minor | gate / code | G5 `unicorn(prefer-array-find)` baseline 2, now 3. | Use `.find()` in place of `.filter(...)[0]`. |
| `tools/portfolio-freshness.ts:288` | minor | gate / code | G5 `unicorn(prefer-set-has)` baseline 0, now 1. | Make the list a `Set` and call `.has()`. |
| `scripts/analytics-report.js`, `src/analytics.ts`, `tools/lint-gate.ts` (counts only) | minor | gate / code | G5 `unicorn(no-array-sort)` baseline 25, now 48 (+23) and `no-array-reverse` baseline 2, now 3 (+1, `e2e/welcome-flagship.e2e.ts:62`). The sort lines were not enumerated here. | `bunx oxlint 2>&1 \| grep no-array-sort` lists them; swap to `toSorted()` and `toReversed()` where the array is not reused. |
| `content/notes/*.md` (voice lint) | minor | gate / content | G5 `voice:backtick` baseline 3232, now 3239 (+7) and `voice:word-tell` baseline 56, now 57 (+1). Run `bun tools/lint-gate.ts` for the exact deltas. | Remove the new backticks in prose and the new tell word; or accept the baseline in the same commit. |
| `content/notes/whitepaper-one-vocabulary.md:213-216,218,219,221,223` | minor | content / voice | N8: 8 emoji flags in a published note, from `bun tools/voice-lint.ts`. | Replace each emoji with words or remove it; needs a read of the table, so not in MECHANICAL. |
| `content/notes/feels-like-an-app.md:21`, `content/notes/ten-times-zero.md:564`, `content/notes/whitepaper-one-vocabulary.md:382` | minor | content / voice | N8: 3 `word-tell` flags. | Cut or replace the flagged word. |
| `content/notes/what-a-number-is-for.md` (whole file) | minor | content | N5: a DRAFT note dated 2026-11-03 with no figure. N5's bar is for published notes, so this is a to-do, not a failure. | Draw its figure before it is published. |
| `docs/HACKING.md:44`, `docs/HACKING.md:102`, `docs/HACKING.md:112` | minor | docs | The link text names a path that does not exist at that location (`../DEV-DOCS.md`, `../batch/docs/CONVENTIONS.md`, `../CLAUDE.md`) while the href goes to `../../bread/...`. The hrefs resolve (G6 passes), so a reader who copies the text gets a dead path. | See MECHANICAL M7 to M9. |
| `plans/chat-2026-12-04-383d674f-2.md:8-12` | minor | plans | An auto-plan with `status: doing` still carries the placeholder title and paragraph the hook wrote ("Replace this title and paragraph"). CLAUDE.md says to retitle it. | Retitle it to what the session did, then close it. Needs the session's history, so not in MECHANICAL. |
| `plans/chat-2026-11-26-f03a36b6.md:2` | minor | plans | `status: doing` for 13 days on a chat plan whose note work looks finished (the note is PUBLISHED, `how-my-sessions-walk-the-tree.md`). Unverified whether the rework it names landed. | Check the note against the plan's text, then set `status: done` with a `done:` reference. |
| `artifacts/runs/` (47 of 113 reports) | major | process / evidence | Pantry doctor: 47 reports lack evidence (39 dated 2026-11, 8 dated 2026-12). Gap counts across them: 22 touched outside the declared scope, 19 no "Gate output" section, 19 "What needs human eyes" missing or empty, 14 unpushed with no reason, 13 no diffstat, 11 no doctor line, 10 "What was not done" missing, 8 no scope, 6 no verifiedBy, 2 gate output not a verbatim fenced block. G7 `lint:runs` still says 0 problems, so the repo's own linter does not catch what the doctor flags. | Back-fill is judgment (the sessions are gone). The class fix is to make `lint:runs` fail on the same gaps the doctor warns about. |
| `artifacts/runs/` (newest `2026-12-02-nest-simulation-split.md`) | major | process | Doctor: 116 commits since the newest run report; the bar is 15. | Close runs with a report; the fix wave writes one. |
| `docs/` (newest audit `AUDIT-PUBLIC-2026-12-02.md`) | minor | process | Doctor: audit freshness due by activity: 131 commits, 687 files touched and 18 plans closed since. This audit answers it once the parent writes `docs/AUDIT-2026-12-09.md`. | Parent session writes the dated report. |
| `graphify-out/merged-graph.json` (mtime Nov 26) | minor | tooling | Doctor: merged graph predates the repo's own extraction, so estate-level graph answers are stale. | `bun ../pantry/cli.ts graph merge` (it writes, so not run here). |
| `standards/BUILD-TEST.md`, `standards/FIGURES.md` | minor | skills | Session-start freshness: 2 of 31 `when:` lines behind their source. `build-test` has no pass; `figures` changed since the last pass. The when line itself is unchanged. | `bun tools/when-check.ts --run --only build-test,figures` then `--record --only build-test,figures` (needs a model run, so not run here). |
| repo-wide (process) | minor | process | Doctor: 9 live sessions against 1 worktree. Other lanes of this audit share the checkout. | One worktree per writing session during the fix wave. |

Not findings, but recorded so the parent does not re-derive them:

- G11 with `--ignore-snapshots` first failed 7 tests, then passed after a re-run of those files alone: 259 passed, 0 failed, 3 skipped. The failures were timeouts and a "test not found" for a plan page (`plan-details.e2e.ts:21`, whose test title comes from `plans/chat-2026-12-09-abb8cef8.md`, a plan another lane created during the run). Six other audit lanes were using the machine at the time. Treat as load flake, not as a defect. The suite is order and load sensitive, which is itself a known cost ("flaky under four workers" in memory).
- `e2e/nest-scenarios.e2e.ts:3` failed in the second full run (expected 3 at line 57) and passed on isolated re-run with 2 workers. Same classification, less certain: it failed once under load and was not re-run more than once.
- A5's two hits (`tools/note-to-quest.ts:97,106`) are the scaffold's own "TODO" marker that the tool writes and then checks for. Intentional, so they pass.
- 7 drafts dated from 2026-09-01 have no card yet (printed by `bun test`, the note-contract test). Drafts are exempt until they are published.

## Per-check pass/fail

| ID | Result | Evidence |
|---|---|---|
| G1 | pass | `Checked 140 installs across 157 packages (no changes)` |
| G2 | pass | `$ tsc --noEmit`, no further output |
| G3 | pass | `1297 pass`, `0 fail`, 86 files |
| G4 | **FAIL** | exit 1, three errors (see findings) |
| G5 | **FAIL (advisory)** | `lint gate: 12 lint(s) regressed against tools/lint-baseline.json`; exit 0 by design |
| G6 | pass | `no dead relative links` (112 files) |
| G7 | pass | `0 problems` (113 reports, 34 with a consulted list) |
| G8 | pass | `standards/INDEX.json is current` |
| G9 | pass | exit 0, no stale block |
| G10 | pass | `every diagram fence in served content is named and has a committed SVG` |
| G11 `--ignore-snapshots` | pass on re-run | full run 849 passed, 7 failed, 3 skipped; the 7 re-run alone: 259 passed, 0 failed |
| G11 with snapshots | **FAIL** | 849 passed, 7 failed (6 visual baselines, 1 nest scenario that passes alone), 3 skipped |
| G12 | pass | `[verify-export] OK` with `PUBLIC_ORIGIN=https://portfolio.tjakoen.com` |
| G13 | pass | `skills page is current` |
| A1 | pass | no output over 200 commits |
| A2 | pass | one hit, `src/seo.ts:22` |
| A3 | pass | hits only in `resume.css` (10) and `live-figure.css` (2) |
| A4 | pass | no output |
| A5 | pass | two hits, both the intentional scaffold marker |
| A6 | partial | every route path in HACKING resolves to a file (the 13 apparent misses were root-relative URLs, `../` display text, or files under `scripts/` and `view/`); the other direction (a shipped capability absent from GRAIN.md or ARCHITECTURE.md) was not read, see "not covered" |
| N1-N2 | pass | 4 pass, 0 fail |
| N3 | pass | no output |
| N4 | pass with named exceptions | 13 published notes lack `social:`: 11 dated before 2026-09-01 (build-the-floor, how-i-turned-github-into-a-classroom, feels-like-an-app, one-loop-every-repo, origin-story, the-console-i-built-to-stop-drowning, watch-its-hands, the-browser-grew-up, whitepaper-one-vocabulary, the-check-that-never-ran, why-i-teach) and 2 companions (`how-my-sessions-walk-the-tree.md`, `how-the-model-layer-works.md`, both `companion: true`, each pointed to by its main note) |
| N5 | pass for published | one hit, the DRAFT `what-a-number-is-for.md` |
| N6a | pass | inside the note-contract test |
| N6 | pass | no output (every card exists and is 1200x1200, or a GIF 1200 wide) |
| N7 | pass | no output |
| N8 | pass with warns | `11 flag(s) across 55 file(s) (0 tell, 11 warn)` |
| N9 | pass | the only `$` hits are shell snippets in `ten-times-zero.md:239,304`; the flagged lines were not read for names or ratios |
| N10 | pass | no output |
| D1 | pass | `31 skills in canon, 0 stale or unmounted, 0 shadowed` |
| D2 | pass | same as G8 |
| D4 | partial | 3 blocked plans each carry a `waits:` line; 2 chat plans are `doing` (see findings); the 95 `done` plans were not checked for `done:` references |
| D5 | pass | `git status --porcelain` showed only `?? docs/audit-2026-12-09/` (this lane's folder) |

## Pantry doctor, triaged

`bun ../pantry/cli.ts doctor .` ends `26 checks, 0 failing, 5 due`. The five warnings:

| Warning | Meaning | Real or noise |
|---|---|---|
| run ledger: 47 of 113 | Run reports missing evidence; breakdown in the findings table. | Real. The 39 from November are the bulk; back-filling is not honest, so the repo should stop adding more. |
| run reports keeping up: 116 commits | No run report since 2026-12-02. | Real. |
| audit freshness | Due by activity, not calendar age. | Real, answered by this audit. |
| graphify freshness | `merged-graph.json` is from Nov 26. | Real, one command. |
| worktree isolation: 9 sessions, 1 worktree | Parallel sessions on one checkout. | Real during the audit; this lane touched only its own folder. |

Info lines worth knowing: 12 unresolved doc identifiers in the merged graph (`doc symbols resolve`), and 40 files outside any blast radius in the scope-growth check. Skills mount is current (31). Two `when:` lines are stale per the session-start hook (build-test, figures), listed above.

## MECHANICAL

Exact old to new, no judgment. Line numbers are as of `f83594da`.

| # | File:line | Old | New |
|---|---|---|---|
| M1 | `scripts/analytics-report.js:26` | `new Array(30).fill(0)` | `Array.from({ length: 30 }, () => 0)` |
| M2 | `scripts/analytics-report.js:29` | `days: new Array(30).fill(0)` | `days: Array.from({ length: 30 }, () => 0)` |
| M3 | `src/analytics.ts:74` | `days: new Array(30).fill(0)` | `days: Array.from({ length: 30 }, () => 0)` |
| M4 | `src/ai/desk-door.ts:24` | `import type { Knowledge } from "./retrieval.ts";` | delete the line, after `bunx tsc --noEmit` confirms no other use (oxlint says it is unused) |
| M5 | `tools/note-to-quest.ts:109` | `const firstSentence = (s: string) => (squash(s).match(/^.{20,140}?[.!?](?=\s\|$)/)?.[0] ?? squash(s).slice(0, 120));` | delete the line (oxlint says it is declared and never used) |
| M6 | `tools/tour-gifs-learn-path.ts:26-28` | `const ZOOM_REGION = 6;` `const ZOOM_MAP = 2;` `const MAP_CENTER: [number, number] = [104, 84];` | delete the three lines (oxlint says all three are unused) |
| M7 | `docs/HACKING.md:44` | ``[`../DEV-DOCS.md`](../../bread/DEV-DOCS.md)`` | ``[`../../bread/DEV-DOCS.md`](../../bread/DEV-DOCS.md)`` |
| M8 | `docs/HACKING.md:102` | ``[`../batch/docs/CONVENTIONS.md`](...)`` with the href unchanged | make the link text the same path as its href; read the line first for the exact href |
| M9 | `docs/HACKING.md:112` | ``[`../CLAUDE.md`](../../bread/CLAUDE.md)`` | ``[`../../bread/CLAUDE.md`](../../bread/CLAUDE.md)`` |

M5 and M6 were read only by oxlint's message and the first line; confirm with `bun run lint` after the edit. M8's href was not printed in full here.

## What was not covered

- D6: `bun tools/skills-library.ts --publish ../skills` writes into the sibling checkout, so it was not run in a read-only audit.
- A6 in the other direction: GRAIN.md and ARCHITECTURE.md capability lists were not read against `src/`. Only HACKING's routes were resolved.
- D4 beyond the blocked and `doing` plans: the 95 `done` plans were not checked for a `done:` reference on each ticked task.
- N9: the lines N8 flagged were not read for salary figures, exact ratios or student names; only the `$` and email greps ran.
- The exact `voice:backtick` and `voice:word-tell` regression locations, and the individual `no-array-sort` lines, were not enumerated.
- G11 ran once per mode under load from six parallel lanes. The 7 first-run failures were re-run once in isolation; nest-scenarios passed on that single re-run, so one flake is plausible but not proven stable.
- `docs/AUDIT-PUBLIC-2026-12-02.md` and the earlier reports were not diffed, so nothing here says which findings are new since then.
- The 12 unresolved doc identifiers and the 40 "outside any blast radius" paths from the doctor were not opened.
