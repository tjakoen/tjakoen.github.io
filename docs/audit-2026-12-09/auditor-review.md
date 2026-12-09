# Auditor review of the fix waves, 2026-12-10

This is an independent review of the four fix waves that followed the audit of 2026-12-09. I did not write the fixes and I edited no code. I read the diffs, re-ran the gates serially, spot-checked the wave 3 numbers and checked the history rewrite and the commit metadata. The wave reports are the claims; this file is what held up.

## Verdict

| Wave | Verdict | Reason in one line |
|---|---|---|
| 1, portfolio gates | Accepted with notes | Fixes are real and the gates are green, but five UI fixes have no test that would fail if reverted. |
| 2a, pantry | Accepted with notes | The security fix is real and was seen failing first. Two rows have no test, and the history rewrite is not yet publishable. |
| 2b, batch | Accepted with notes | The strongest wave: red then green, tests drive the real entry points. One release decision is open. |
| 3, performance and layout | Rejected | The layout shift spec the wave committed fails on my machine in serial runs, and the wave called that a flake. The other items hold. |
| 4, gates and docs | Accepted with notes | The gates exist and count, but the lint gate runs in report mode, so the word "fails" in the wave report overstates what happens. |

There are no blockers in the sense of lost data or a hidden failure. There are two majors that stop me from calling the whole set finished: the red layout shift spec, and the lint gate that cannot fail a build.

## Findings

| File and line | Severity | Problem | Fix |
|---|---|---|---|
| e2e/layout-shift.e2e.ts:11 (the route and width loop) | major | With one worker, three runs in a row failed on /grain at 1280 px with exactly 0.10284, and failed on /grain at 768 px (0.1295) or /notes at 768 px (0.1354) in each run. With the default parallel workers it failed in 1 of 2 whole-file runs (0.1014) and passed in the other and in every single-test run. Wave 3 reports 0.018 at 768 px for /grain and 0.007 for /notes, and calls the 0.1028 case a flake with no isolated cause. The value is deterministic under a serial order, so it is not noise. | Treat it as a real regression until proven otherwise. The shift sources I saw on /grain were the hero call to action, the signature and the empty assistant panel, reaching 0.021 in one load. Reserve their space, then run the spec with the workers set to one before calling it done. |
| docs/audit-2026-12-09/wave-3-report.md (Snapshots section) | major | No visual baseline was regenerated, and the wave admits the /mail, /analytics, /plans and share block images will differ. The visual suite was never run with snapshots on macOS. | The owner runs the visual suite on macOS and accepts or rejects each diff by name before anything is pushed. |
| .github/workflows/ci.yml:22 and tools/lint-gate.ts | major | The CI file says the lint gate runs in report mode and exits 0 even when a count has risen. Wave 4 describes the new colour and complexity ratchets as failing on a new file or a higher count. They print, they do not fail. | Either word the wave 4 report as advisory, or make the gate exit non-zero for the new colour, fn-lines and fn-branches keys only. That is the owner's call of 2026-08-13 to reverse or keep. |
| tools/lint-baseline.json:58 and :73 | minor | The wave 4 baseline write took all drift since 2026-12-02 in one step: voice backtick up 565, no-array-sort 25 to 49, no-shadow 0 to 10, and rises of one to six in other rules. The commit body names them, so this is disclosed, but it also erased the evidence that the earlier waves added new no-shadow and no-array-sort hits. | Keep the disclosure. Add a line to AUDIT.md that a baseline reset names each rule it raised and by how much, which this commit already did by hand. |
| tools/run-report-lint.ts:33 | minor | The evidence rules start on 2026-12-10, so none of the four wave reports, all dated 2026-12-09, are held to them. Wave 1 and wave 4 have a gate section; the wave 2b report has no diffstat and no doctor line. | Date the new rule from the first day it can be met, or backfill the missing lines on the five reports of this audit. |
| src/plan-dates.test.ts:1 and src/server.ts:603 | minor | The tests pin the cache module in isolation. Nothing asserts that /plans uses it. Delete the wiring at src/server.ts:603 and every test still passes, and the 33 second page returns. | Add one test that renders the plans route twice against a counting git runner, or a first byte budget in an e2e. |
| view/unlisted/learn.html, src/server.ts (the /contact redirect), the 44 pixel window bar rule in portfolio-frame.css | minor | The wave 1 commit e1d1c6af touches no test file. The /learn h1 is caught by the wcag run. The /contact redirect and the 44 by 44 targets would survive a revert. | One e2e line each: /contact lands on /mail, and the window bar buttons measure at least 44 by 44 under 640 px. |
| pantry hub.ts (the /report route) and the /open/% route | minor | Rows P-8 and P-21 have no test, and the wave report says so. The first run of hub-guard.test.ts also opened the desktop app on the machine, because it hit the unguarded route. | Give /report a test that fails if it blocks the event loop, and a 400 test for /open/%. |
| pantry loopback-guard.ts:26 | minor | A request with no Host header and no Origin passes the guard. HTTP 1.1 always sends Host, so this is not exploitable today, but the rule reads as stricter than it is. | Say so in the file comment, or refuse a missing Host. |
| pantry history: 672052e, 31692d6, c22fbe0, 7a48c86, ea5dd06 | minor | Five commits have author and committer set to the lowercase name tjakoen, not Tjakoen Stolk. They carry no AI trailer. The rule asks for Tjakoen Stolk as both. | Leave them, since fixing them needs a second history rewrite, or fold them into the planned force push. The owner decides. |
| pantry origin/main | major | The rewrite changed every hash. origin/main still holds all 12 Co-Authored-By commits, and the local main has diverged from it. The trailers are gone locally and not remotely. | A force push of main, with the backup branch kept, once the owner agrees. I did not push. |
| docs/audit-2026-12-09/wave-2a-pantry-report.md (header) | minor | The report names commits 822eaa3 and b061826. After the rewrite they are 499f649 and b807222. The task brief said three wave commits; I found two, plus d91c820, a dependency bump that is not part of the wave. | Update the hashes in the report, or add a line that they changed in the rewrite. |
| batch export/export.ts:77 | minor | The distDir guard compares resolved paths and does not resolve symlinks, and on a case-insensitive filesystem a differently cased path would pass. The guard is tested through exportSite, which is the right level. | Use realpath on both sides. Not urgent. |
| batch (container gate) | minor | The containerised gate skips the real-browser audit test because the container has no chromium. The path is proven on the host only. | Note it in batch CLAUDE.md, and update the stale baseline of 60 tests there. |
| tools/color-lint.ts, tools/complexity-lint.ts | minor | Wave 4 says its scanner tests were written after the code and not seen failing. The scanners count a hex followed by three to eight characters, so an anchor would count. | Run each test once against a deliberately broken scanner. |

## Delete-the-fix check, by wave

| Finding | Would a test fail if the fix were reverted | Evidence |
|---|---|---|
| Pantry B3 and P-7, origin and content type guards | Yes | hub-guard.test.ts and mcp-transport.test.ts cover text/plain, foreign Origin, foreign Host, loopback pass and no-Origin pass. The wave saw 9 failures before the fix. |
| Pantry P-4, P-5, P-6, P-10, P-11, P-20 | Yes | Each has a test the wave saw failing. |
| Pantry P-8, P-21 | No | Stated in the wave report. |
| Batch B-1 cycle | Yes | The cycle tests never returned before the fix. |
| Batch B-2 to B-5, B-12, B-14 | Yes | The tests are red before and green after, and the distDir guard is tested through exportSite inside a throwaway directory. |
| Batch B-7 optional peer dependency | No | A package.json field. Documented, not tested. |
| Portfolio F1, plans first byte | Partly | The module is tested. The wiring is not. |
| Portfolio F3, layout shift | The test exists and fails today | See the first finding. |
| Portfolio F2, /mail on a phone | Yes | e2e/mail-mobile.e2e.ts and the updated mail.e2e.ts both passed in my run (22 passed). |
| Portfolio F9, plans board | Yes | e2e/plans-board.e2e.ts is new. I did not run it alone. |
| Portfolio F4, F8 | No | A media swap and an empty state, with no assertion. |
| Wave 1 mechanical lint and doc fixes | Yes, by the gates | bun run lint exits 0 and lint:links is clean. |

## Wave 3 numbers, spot-checked

| Claim | My reading |
|---|---|
| /plans first byte 0.01 s warm, 0.13 s cold | 0.093 to 0.105 s on the first two requests of a fresh server. The claim of 33 seconds is gone, but I did not reproduce 0.01. |
| /standards first byte 0.02 s | 0.022 and 0.025 s. Matches. |
| /mail first byte | 0.0075 s. |
| /mail at 375 px | Layout shift 0.0000, and the 22 mail specs pass, including the list or reader switch. I did not measure the first reason position at y 560. |
| CLS /mail and /analytics | 0.0000 at 375 px and 0.0010 at 1280 px for /analytics. Matches. |
| CLS /grain at 1280 | 0.0102 and 0.0273 in two single loads, 0.1028 in a serial spec run. Does not hold as a gate. |
| CLS /grain and /notes at 768 | 0.1295 and 0.1354 in serial spec runs, against 0.018 and 0.007 in the wave table. Does not hold. |

On the /grain flake: the failing value is the same to five digits across three serial runs, which points at an ordering effect inside one worker and not at random load. A single test run alone passes every time. I did not find the line of CSS or the font load that causes it. The elements that moved in my traces were the hero call to action, the signature and the assistant empty state.

## History rewrite and commit metadata

| Check | Result |
|---|---|
| Co-Authored-By on this repo, all history | 0 commits |
| Co-Authored-By on pantry main | 0 commits |
| git diff backup/pre-trailer-rewrite-2026-12-09 main --stat in pantry | Empty. The trees are identical. |
| Co-Authored-By on pantry origin/main | 12 commits, still present until a force push. |
| Generated-with footers or AI trailers, 26 commits here | None. The words claude and session in two commit bodies are prose about the plan sync, not trailers. |
| Author and committer, 26 commits here | All Tjakoen Stolk. |
| Author and committer, 9 batch commits | All Tjakoen Stolk, no trailers. |
| Pantry commits authored as tjakoen | 5, listed in the findings. |
| Pantry commits with GitHub as committer | 12, web merges, author Tjakoen Stolk. Normal. |

## Gate output, verbatim

Portfolio repo, run serially. The exit codes were not captured by my loop, so I report the last lines and read them as the exit.

```
### bun run check
$ tsc --noEmit

### bun test
 1334 pass
 0 fail
 9076 expect() calls
Ran 1334 tests across 93 files. [11.59s]

### bun run lint
(warnings only, last line: src/ai/desk-door.ts:146:59: warning promise(always-return): Each then() should return a value or throw)

### bun tools/lint-gate.ts
lint gate: level. 8883 flag(s) total (oxlint, voice-lint, colour, complexity), matching or under the 8884 in tools/lint-baseline.json (generated 2026-12-09).

### bun run lint:runs
run-report-lint: 113 reports, 34 with a consulted list, 0 problems
```

Pantry:

```
$ tsc --noEmit
 1004 pass
 0 fail
 2649 expect() calls
Ran 1004 tests across 51 files. [9.62s]
bun run lint: warnings only, no errors
```

Batch:

```
tsc --noEmit: no output
 92 pass
 0 fail
 218 expect() calls
Ran 92 tests across 10 files. [1224.00ms]
oxlint: no output
```

End to end, each spec alone:

```
e2e/mail.e2e.ts and e2e/mail-mobile.e2e.ts:  22 passed (9.2s)
e2e/layout-shift.e2e.ts, default workers, run 1:  10 passed (8.4s)
e2e/layout-shift.e2e.ts, default workers, run 2:  Received: 0.1013770906554328 / 1 failed / 9 passed (8.5s)
e2e/layout-shift.e2e.ts, workers=1, three runs:  2 failed / 8 passed each time (19.5s), /grain at 1280 = 0.10284063778983223 each time
e2e/layout-shift.e2e.ts -g "/grain at 1280", three runs:  1 passed each
```

The wcag spec, run alone, serially after the other specs, with nothing else on the machine:

```
e2e/wcag.e2e.ts:96:3 › the open Nest passes axe WCAG 2.2 AA (dark)
  18 passed (4.6m)
```

That clears the wave 1 note about two failures in the wave 3 standalone run: with the machine quiet, all 18 parts pass, so I read those two as load.

## What I did not cover

- The full Playwright suite, as instructed, and the visual snapshot suite. I cannot say what the baselines look like now.
- I did not edit anything to run a delete-the-fix mutation. The verdicts in that table come from reading the tests against the diff and from the reports' own red then green records, not from reverting the fixes.
- Wave 3 items F2 (first reason position), F4 (the MP4 swap in a browser), F9 (the plans board) and F8 were not driven in a browser by me beyond the specs named above.
- The pantry P-9 and the deferred rows of all waves, since no wave claimed them.
- The batch containerised gate and the Docker run. I read the report's last lines only.
- The cause of the /grain shift. I narrowed it to a serial ordering effect and three elements, not to a rule.
- The pantry history on branches other than main, and the batch and portfolio remotes.
- The lanes' own findings that no wave claimed, including the student data and the real organisation name, which stay owner decisions.

## Next step

Fix the layout shift spec first, then decide whether the lint gate should block. The pantry force push waits on the owner. Nothing here was pushed, merged or deleted.
