---
run: wave-2b batch fixes
date: 2026-12-09
repo: batch (branch main, nothing pushed, nothing published)
source: docs/audit-2026-12-09/lane-6-pantry-batch.md, section 4 and MECHANICAL
---

# Wave 2b: batch fixes

The batch findings from lane 6 were fixed test-first in nine commits on `main` in the batch repo, plus one docs commit in the portfolio repo. Nothing was pushed and nothing was published to npm.

## Fixed

| Row | What changed | Commit |
|---|---|---|
| B-1 | `render.ts` threads a component chain and throws `component cycle: a-b > a-b > ...` past 32 levels. Depth bound, not a repeat check, so bounded data-driven recursion (a tree component with `each`) still renders. Three tests: self-inclusion, mutual inclusion, bounded recursion. | 8e4acc7 |
| B-2 | Style bundle banner is `relative(root, file)`, never absolute. Added `style-bundle.test.ts`. | 3c05f0e |
| B-3 | `pages.ts` uses function replacers for the head and body injections. Test injects `$&`, `$$` and a backtick-dollar sequence. | be5b2bf |
| B-14 | Added webmanifest, wasm, map, ttf, otf, mp4, webm, mp3, md, csv. Text types carry `charset=utf-8` (also closes the charset half of B-16). Unknown extension is `application/octet-stream` plus `nosniff`. An extensionless route stays `text/html`, because it is a page. | 183ced0 |
| B-4 | `assertSafeDist` refuses the filesystem root, home, cwd, and any ancestor of cwd before `rm`. | ab8ed08 |
| B-5 | Every crawl fetch has `AbortSignal.timeout` (`timeoutMs`, default 30 s). `ExportReport.ok` is true only when every page and data route succeeded; an incomplete export logs `INCOMPLETE`. | ab8ed08 |
| B-12, B-13 | Stream caps: 500 sessions, 8 per session, 429 over the cap; id must match `[\w-]{1,64}` or 400; a shared unref'd `: ping` timer every 25 s; empty sets deleted in `emit`; `Connection` header dropped. Added `stream.test.ts` (8 tests). | b75b611 |
| B-7 | `@playwright/test` is an optional `peerDependency` (`peerDependenciesMeta.optional`); README and ARCHITECTURE say so. | 0a3aa81, c1b5e191 (portfolio) |
| B-8 | `audit()` closes the browser in `finally` and turns a launch failure into an install instruction. | 406ef61 |
| B-9 | `renderTables` now renders the probed endpoints, which its comment promised and `endpointLine` was built for. | 406ef61 |
| B-11 (part) | Endpoint probes time out at 10 s. | 406ef61 |
| B-28 | New `stream.test.ts`, `style-bundle.test.ts`, `audit.test.ts` (kb, renderTables, audit launch failure, audit against a local page). | b75b611, 3c05f0e, 406ef61 |
| B-17 | ARCHITECTURE sections 1.3 and 7 now say BATCH is Bun-only, the Runtime port covers two file calls, and name the Bun and node:fs calls that bypass it. The port was not refactored. The doc lives in the portfolio repo (`docs/batch/ARCHITECTURE.md`), per batch CLAUDE.md. | c1b5e191 (portfolio) |
| B-26 / M-10 | Description reads "works with htmx". | 0a3aa81 |
| M-9 (batch) | `sort` became `toSorted` at `sitemap.ts:35`, `export.ts` dead-link list, and two test files. Each was a fresh array. | d067cdc |
| B-29 (part) | The cycle test the row asked for exists (B-1). Per-URL-attribute tests are not written. | 8e4acc7 |

## Red then green

- B-1: the new cycle tests never returned; a 15 s alarm killed the process (exit 142). After the fix, 15 pass.
- B-2, B-3, B-14: 7 failures before the fixes, 0 after.
- B-4: the first attempt would have called `rm -rf` on the repo, its parent and home against unfixed code, and the auto-mode classifier blocked it. The guard is therefore a pure function tested with injected `cwd` and `home`; red was a missing-export error, and the integration check runs inside a nested temp directory.
- B-12: 7 of 8 stream tests failed before the fix.
- B-8, B-9: the launch-failure and endpoint-list tests failed before, pass after.

## Deferred (needs judgment or a decision)

| Row | Why deferred |
|---|---|
| B-6 | Refactor of `exportSite` into helpers. Style, no bug; bigger diff than a fix wave should carry. |
| B-10, B-11 (rest) | Removing the `any` casts needs a DOM lib decision for the whole tsconfig; the 200 ms sleep needs a chosen readiness signal. |
| B-15 | Symlink containment and percent-decoding change what the static server serves; needs a decision on behavior. |
| B-16 (rest) | Streaming, ETag and Cache-Control are caching policy. Charset was done under B-14. |
| B-18, B-19, B-20, B-21, B-22 | Render and text-escaping hardening; each alters output and wants its own test design. B-19 (escape component names) is the one most worth doing next. |
| B-23, B-24, B-25 | Watcher return shape, promise caching and a bounded transpile cache change public shapes or semantics. |
| B-27 | Unreleased `copyAssetDir` behavior at version 0.3.0. Bump and publish or revert is the owner's call; the changes in this run make a `0.4.0` release the honest choice. Not published. |
| B-29 (rest) | One test per `URL_ATTRS` class. |

## Things to know

- B-12 is a behavior change: a consumer passing a session id outside `[\w-]{1,64}` now gets a 400. Pantry and the portfolio route pass `?session=` straight through; check their ids before bumping.
- `static.ts` now sends `; charset=utf-8` on text types, so any consumer asserting an exact `Content-Type` string will see the new value.
- `audit.test.ts` runs the real-chromium test only where chromium exists (`test.skipIf`); it ran here. In a container without chromium it skips and the launch-failure test still runs.
- The gates baseline in batch CLAUDE.md (60 pass) is stale; the suite is now 92. Not edited here.

## Gate output (host)

```
tsc --noEmit            exit 0
bun test                92 pass / 0 fail / 218 expect() calls / Ran 92 tests across 10 files. [2.81s]
oxlint                  exit 0
```

Containerised gate (`docker compose --profile gates run --rm gates-batch` from the bread repo): started, did not finish inside the 300 s foreground limit, run moved to background. Its result is appended below if it completed.

## Not done

Nothing pushed, nothing published. The portfolio commit touched only `docs/batch/ARCHITECTURE.md`; other staged changes there belong to other sessions and were left alone. Human eyes: the ARCHITECTURE wording in sections 1.3 and 7, and the 429/400 behavior of the stream.

## Containerised gate (completed)

`docker compose --profile gates run --rm gates-batch`, exit 0. Last lines verbatim:

```
 91 pass
 1 skip
 0 fail
 213 expect() calls
Ran 92 tests across 10 files. [500.00ms]
$ oxlint
Found 0 warnings and 0 errors.
Finished in 32ms on 26 files with 137 rules using 8 threads.
```

The one skip is `audit measures a local page and probes endpoints`: the container has no chromium, so the real-browser path is unproven there and was proven on the host only.
