# Fix wave 4 report, 2026-12-09

Wave 4 closes the classes of problem the audit found, so each one is caught by a gate instead of by the next audit. Nothing was pushed. The wave 3 session was editing src/plans.ts, src/server.ts, media, view CSS, e2e specs and note media markup at the same time, and none of those were touched.

## Classes, gates and baselines

| Lane item | Class of problem | Gate that closes it | Baseline |
|---|---|---|---|
| Lane 3, AUDIT A3 | Raw hex colours in .html and .js under view and scripts, outside the old CSS and TS grep | tools/color-lint.ts feeds a color: key per file into tools/lint-gate.ts. A new file or a higher count fails. AUDIT.md A3 and G5 now say so | 11 files, 285 hits. map.html 207, guild.js 26, book.js 21, resume.css 10, strings in talks, analytics, calendar, site.js, nest-game.js and live-figure.css make up the rest |
| Lane 1 | Run reports that miss the evidence the pantry doctor checks | evidenceProblems in tools/run-report-lint.ts, owed from 2026-12-10: a Gate output section with a fenced block, diffstat, unpushed as a count with a reason, doctor line, scope, touched inside scope. AUDIT.md G7 says so | None needed. The 47 older reports are grandfathered by date, and lint:runs reports 0 problems across 113 |
| Lane 2 | Functions that grow into modules | tools/complexity-lint.ts feeds fn-lines: (over 120 lines) and fn-branches: (over 30 branches) keys into the lint gate. New or grown fails. AUDIT.md A7 | 15 oversized and 16 over-complex functions. Largest: boot in src/ai/builder-canvas.ts 977 lines, deterministicTurn in src/ai/desk-deterministic.ts 727 lines and 128 branches, renderNotesFeedPage 310, shellChrome in src/content.ts 125 lines |
| Lane 2 | Catch blocks that turn a corrupt file into an empty result | src/read-optional-json.ts returns null only for a missing file and throws with the path otherwise. Used in learnPathSection. Four tests | Not a ratchet. The helper is the rule |
| Lane 5 | Published docs held to no voice standard, with dated reports mixed in | tools/voice-scope.ts names README.md, CONTENT-BACKLOG, HACKING and PHILOSOPHY. The lint gate keeps a voice-file: key per file. Dated reports (docs/AUDIT-*.md and docs/audit-*/) are exempt records, stated in AUDIT.md section 4 and D7 | README 2 (the two emoji README-STANDARD requires), CONTENT-BACKLOG 2, HACKING 2, PHILOSOPHY 21 |

The aggregate voice counts fell with the cleanup and the exemption: backtick 3797 to 2309, em-dash 1158 to 1027, emoji 72 to 61, word-tell 57 to 48.

## Cleanup done

- README.md: status paragraph rewritten to the surfaces that are live, prose backticks removed, the stale project folder reference dropped. The route table already carried /learn, /resume and /badges from wave 1.
- CONTENT-BACKLOG and HACKING: every prose backtick and em-dash removed. Placeholders and globs are written as escaped plain text, so the rendered words are the same.
- PHILOSOPHY: lines 73 to 121 cleaned, as asked.
- plans/d2-content-backlog.md retitled Keep the content backlog current. It stays todo and human-owned, because closing it is the owner's call.
- The CONTENT-BACKLOG status line was already fixed in wave 1. The NOTE-STANDARD link example sits inside a code span and link-lint reports it clean, so no standard changed and the index was not regenerated.

## Two things the work turned up

- tools/lint-gate.ts crashed with ENOBUFS, because voice-lint output had outgrown Node's 1 MiB spawn buffer. The buffer is now 256 MiB. Before this fix the gate could not run at all on the current tree.
- The first baseline write had to take drift that predates wave 4, accumulated since the 2026-12-02 baseline: voice:backtick up 565, oxlint no-array-sort 25 to 49, no-shadow 0 to 10, and one to six in several other rules. The commit body names them. The cleanup then brought the voice numbers well under where they were.

## Gate results

| Check | Result |
|---|---|
| bun run check | exit 0, no output |
| bun test | 1327 pass, 0 fail across 91 files |
| bun run lint | exit 0 |
| bun tools/lint-gate.ts | lint gate: level |
| bun run lint:links | no dead relative links |
| bun run lint:runs | 113 reports, 0 problems |
| bun run standards:index --check | standards/INDEX.json is current |
| bun tools/skills-library.ts --page --check | skills page is current |
| bun tools/note-diagrams.ts --check (G9) | exit 0, no output |
| bun run diagrams:check (G10) | every diagram fence in served content is named and has a committed SVG |
| A1 and A4 greps | no output |
| when-check build-test and figures | run and recorded, 2 scored, hashes in docs/WHEN-CHECK-hashes.json, report docs/WHEN-CHECK-2026-12-09.md |
| pantry graph merge | 12784 nodes, 18541 edges written to graphify-out/merged-graph.json, which is not tracked, so it is not committed |

## Deferred

- src/server.ts line 74 (shortlinkPage swallow and per-request read): wave 3 is editing that file. It should use readOptionalJson and a per-slug cache.
- Other swallowed catches the lane did not name: tools/when-check.ts line 146, tools/quests.ts lines 86 and 175, tools/lesson-data.ts lines 94 and 135. They are not JSON reads of an optional config, and each deserves a look before it changes.
- Browser pass bars G11 and G12 (Playwright and the export verifier) were not run, because this session has no browser step and wave 3 has e2e specs in flight.
- The pantry doctor still reads the 47 old run reports as missing evidence. The lint gate does not, by design. Closing them means writing the evidence, not weakening the gate.
- voice-lint warns kept on purpose: the README title and footer emoji, PHILOSOPHY lines 1 to 72, and the word-tell warns in HACKING and PHILOSOPHY.
- The evidence rules in run-report-lint mirror pantry's evidenceGaps by hand, because PANTRY is unpublished and cannot be imported in CI. The two can drift. Moving the rules into one published package fixes that.
- The colour baseline counts any hash followed by three to eight hex characters, so an anchor such as #add would count. The old grep had the same limit. Read each file's hits when its number is lowered, because some may be anchors.
- The colour and complexity scanner tests were written alongside their modules rather than watched failing first. The run report gate, readOptionalJson and voice-scope tests were seen failing before the code existed.
