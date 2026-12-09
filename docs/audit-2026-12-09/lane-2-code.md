# Lane 2: code audit (src/, view/, tools/), 2026-12-09

Read-only pass under AUDIT-STANDARD section 2. Nothing was edited except this file. Evidence
comes from tokensave (largest, redundancy, test_risk, callers, search) plus targeted greps and
reads. Lint-catchable items are left out on purpose.

Size of the surface: src 117 files, view 57, tools 90 (about 32.5k lines, 80 unit test files).

## Findings

| file:line | severity | dimension | problem | fix |
|---|---|---|---|---|
| src/ai/builder-canvas.ts:293 | major | clean code, tests | `boot` is one function of 977 lines (cyclomatic 215), has no test, and the file is 1272 lines. `applyOp` at :229 has fan-in 32, complexity 13, no test, and is the highest test risk in the repo. | Split `boot` into setup, event wiring and render steps; add a unit test for `applyOp` first, since 32 callers depend on it. |
| src/ai/desk-deterministic.ts:64 | major | clean code, tests | `deterministicTurn` is 727 lines (complexity 172) in a 794-line file with no `desk-deterministic.test.ts`. | Turn the intent branches into a table of matchers; add a test file per intent. |
| src/content.ts:194 | major | clean code, tests | `shellChrome` has complexity 46 and no test; `renderNotesFeedPage` (:1011) is 310 lines; the file is 1647 lines and mixes feed, learn path, credits, series and shell. | Add a test for `shellChrome`; split the file by job (feed, shell, credits). |
| src/ai/desk-reasoner.ts:385 | minor | clean code | `makeDeskReasoner` is 328 lines in a 712-line file. | Extract the guarded-turn steps into named functions. |
| src/ai/desk-door.ts:72-335 | major | DRY, types | About 15 inline `(globalThis as unknown as { document?: ... })` casts, each with a hand-written shape (:72, :74, :76, :224, :230, :238, :250, :262, :280, :284, :298, :303, :312, :318, :335). Each cast is a spot where the compiler stopped checking. | One typed `browserGlobals()` accessor at the top of the file, returning `{ document, location, sessionStorage, localStorage, matchMedia }`; every call site reads from it. |
| src/ai/xray-panel.ts:71, :104 | minor | types | `document as unknown as DomDoc` and a `window as unknown as {...}` cast for the grain xray API. | Declare the xray surface once as an interface in a `.d.ts` or import the type from grain. |
| src/ai/block-set.ts:321, :394 | minor | types | `form as unknown as Record<string, unknown>` twice. | Make the form type extend `Record<string, unknown>`, or add a typed `toData(form)` helper. |
| tools/issue-badges.ts:176 | major | types, clean code | One 230-character line with two `as any` reads and a conflict check that throws. The metadata-conflict rule cannot be read or tested. | Define a `BadgeMeta` type and a `sameMeta(a, b)` function; throw from the caller. |
| tools/analytics-pull.ts:85, :228 | minor | types | `as any` on a query result and `(r: any)` on row mapping at a trust boundary (the analytics API). Row shape is not validated before `Number(r?.n)`. | Validate rows through `parseEventRows` with a type guard; drop the `any`. |
| tools/lesson-data.ts:79, :81 | minor | types, validation | `(y.stops as any[])` and `(r: any)` on parsed YAML. A malformed quest file yields `"undefined"` strings via `String(r.id)`. | Check `Array.isArray` and that `id`, `section`, `quote` are strings; fail with the file path. |
| src/content.ts:956-963 | major | error handling | `learnPathSection` wraps both JSON reads in one `try { ... } catch { return { html: "", count: 0 } }`. A corrupt `regions.json` renders an empty Learn tab and says nothing: a silent no-op that looks like success. The files are also re-read and re-parsed on each call. | Catch only `ENOENT`; log and rethrow otherwise. Read once at module load behind a lazy cache, as `datedNotes` does. |
| src/content.ts:1569-1582 | minor | efficiency | `peopleEntries` and `readingEntries` read an HTML page and run a regex over it each time; `renderNoteCredits` (:1635) calls them per note render. The export crawls hundreds of notes. | Cache the two maps in module variables (same pattern as `datedNotesCache` at :1591). |
| src/content.ts:883-903 and :1591-1605 | minor | DRY | `allSeriesNotes` and `datedNotes` each list `NOTES_DIR`, read every note and run `parseFrontmatter`. The notes folder is read and parsed twice at startup. | One cached `notesFrontmatter()` returning `{ slug, data }[]`; both functions map over it. |
| src/content.ts:154-155 | minor | efficiency | Sync `readdirSync` plus `readFileSync` in a loader whose callers are not named as startup-only. | Add a comment that names the callers, or make the loader lazy and cached. |
| src/server.ts:74 | minor | efficiency, error handling | `shortlinkPage` does a sync `readFileSync` per shortlink request and parses front matter with a `RegExp` built from a string key (`pick`, :76). The surrounding `try` swallows every error, so a missing badge file silently serves the neutral title. | Read the front matter once per slug into a small cache; catch only `ENOENT`. |
| src/server.ts:146, :452, :1155 | minor | readability | `catch(e){}` inside inline script strings, and a single 5,000-character `PAGE_HEAD` template literal (including a base64-style favicon) on one line. The favicon SVG is generated, then pasted in. | Build the favicon at module load from the existing generator; keep `PAGE_HEAD` as an array joined with `""`. |
| tools/standards-index.ts:407 | minor | error handling | `try { current = readFileSync(INDEX_PATH, "utf8"); } catch {}`. A permission error looks the same as "no index yet" and the file is then overwritten. | Catch only `ENOENT`. |
| tools/screenshots.ts:162 and tools/badge-images.ts:48 | minor | DRY | Two local copies of `escapeHtml`; `src/` imports the one from `@tjakoen/mill/core/engine.ts` (eight files). | Import the mill export in both tools. |
| src/note-series.ts:1, src/content-code.ts:1, src/ai/desk-browse.ts:1 | minor | readability | These three source files start without a header comment. | Add a two-line header saying what the file owns. |
| src/ai/desk-browse.ts:9 | major | tests, clean code | `mountDeskBrowse` (complexity 70) has no test file. | Add `desk-browse.test.ts`. |
| src/badge-page.ts (502 lines), src/ai/desk-door.ts (877), src/ai/builder-canvas.ts (1272), src/ai/desk-deterministic.ts (794), src/ai/desk-model.ts (262), src/ai/canvas-dom.ts (240), src/ai/desk-agent.ts (174), src/event-media.ts (100), src/share.ts (99), src/routes/ai-routes.ts (70) | major | tests | These have no sibling `.test.ts` (66 non-test files in src and tools have none). An e2e test may cover some of them, but a unit test would not fail if they were deleted. Coverage by tokensave: 274 of 689 functions tested (40 percent). | Add tests for the highest-risk first (see MECHANICAL for none; this is a judgment call): `applyOp`, `shellChrome`, `requestedBlock` (`src/ai/block-reasoner.ts:234`, complexity 26), `requestedEdit` (:316). |
| e2e/desk-intent.e2e.ts:9 and seven others | minor | DRY | Out of scope (e2e), noted because the redundancy scan found `clientDeskEverywhere` copied byte for byte into at least 9 e2e files (desk-intent, desk-form-build, desk-tour, desk-contact-prefill, desk-theme, desk-actions, desk-mail-archive, desk-memory, desk-notes-filter, terminal). | Lane owner for e2e: move it to a shared e2e helper. |

## Dimension status

| Dimension | Result |
|---|---|
| Clean code | Findings above (oversized functions). No dead-code finding: `tokensave_dead_code` was not run (see not covered). |
| DRY | Findings above. |
| Design-system use | Not covered by this pass (see below). |
| Efficiency | Findings above. Startup-only sync reads in `analytics.ts:115` and `server.ts:150` are documented and correct: clean. |
| Error handling | Findings above. Server shortlink load at `server.ts:52-60` handles `ENOENT` precisely: clean. |
| Input validation | `certSlug` at `server.ts:1081` comes from a local shortlinks file, guarded by `Object.hasOwn`, so no traversal: clean. Findings above for tools. |
| Types | 5 `as any` sites in tools, about 160 `as` casts and about 119 non-null assertions in src, view and tools; the `globalThis` cluster is the one that matters. No `@ts-ignore`: clean. |
| Tests | Findings above. |
| Readability | Three headerless files; otherwise the headers I read were accurate. |

## MECHANICAL (exact old to new, no judgment)

1. `tools/screenshots.ts:162-164`: delete the local `function escapeHtml`; add `import { escapeHtml } from "@tjakoen/mill/core/engine.ts";`.
2. `tools/badge-images.ts:48`: delete the local `escapeHtml = ...`; add the same import.
3. `tools/standards-index.ts:407`: `try { current = readFileSync(INDEX_PATH, "utf8"); } catch {}` becomes `try { current = readFileSync(INDEX_PATH, "utf8"); } catch (e) { if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw e; }`.
4. `src/note-series.ts`, `src/content-code.ts`, `src/ai/desk-browse.ts`: add a header comment on line 1 (content is a judgment call, the placement is not).
5. `src/content.ts:1569-1582`: wrap `peopleEntries` and `readingEntries` bodies in a module-level `let cache: Map<string, CreditEntry> | null`; return it if set. Same pattern as `datedNotesCache`.

## Could this class be designed out

1. **Giant closure functions (`boot`, `deterministicTurn`, `makeDeskReasoner`).** A complexity ceiling in the lint gate (for example 40 per function) with a ratchet baseline, as `tools/lint-gate.ts` already does for lint counts, would stop the next one at review time.
2. **Casting `globalThis` by hand.** A single typed environment module that the browser-side AI code imports, and that tests replace, removes the cast cluster and makes the fake-DOM tests honest.
3. **Swallowed errors at file reads.** A shared `readOptionalJson(path)` helper that returns `null` only on `ENOENT` and throws with the path otherwise. Every `catch { return empty }` in `src/content.ts` and `tools/` becomes a call to it.

## Not covered

- Design-system dimension: I did not review CSS under `view/` for hardcoded colors or spacing, and did not check tokens that are defined and never used.
- `tokensave_dead_code`, `tokensave_complexity` for all files and `tokensave_unused_imports` were not run; dead-code claims are therefore absent, not clean.
- The `view/learn-map/book.js` (1216 lines) and `guild.js` (520 lines) client scripts: size noted from line counts only, not read.
- Unguarded `JSON.parse` count in `src/`: grep returned 0 hits for `src` in the last run because of a quoting error in my shell, so that check is unproven; the sites I read (`analytics.ts:115`, `content.ts:962`, `server.ts:52`, `badge-page.ts:284`) are guarded or inside a try.
- The `as` casts (about 160) and `!` assertions (about 119) were counted, not individually reviewed.
- `tools/desk-audit.ts` (889), `tools/dream.ts` (770), `tools/dsh-loop/close.ts` (590): not read. DSH is on hold, so I skipped the last on purpose.
- Test quality (would the test fail if the feature were deleted) was judged only from file presence and tokensave's `has_test` flag, not by reading test bodies.
- Flaky-by-construction tests: not searched.
