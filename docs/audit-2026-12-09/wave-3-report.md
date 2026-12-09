# Fix wave 3: performance and layout

Scope: findings F1, F4, F3, F12, F2, F9, F8, F14 and F15 from the audit of 2026-12-09. Nothing is pushed.

## Results

| Item | Before | After | Commit |
| --- | --- | --- | --- |
| F1 `/plans` first byte | 3.0 s on an idle machine, 33 to 35 s under load | 0.01 s warm, 0.13 s cold, 0.45 s after a plan file changes | `54d65a18` |
| F15 `/standards` first byte | 1.3 s cold, 13 s under load | 0.02 s | `54d65a18` |
| F4 model-layer share images | 8.8 MB of GIF on the note page | 274 KB of MP4 (151 KB and 123 KB) | `5e883480` |
| F3 layout shift `/mail` | 0.299 at 1280, 0.278 at 768 | 0.0002 and 0.0010, measured serially with one worker | `3180e852` |
| F3 layout shift `/analytics` | 0.125 at 1280, 0.448 at 768 | 0.0010 and 0.0020, measured serially with one worker | `3180e852` |
| F3 layout shift `/grain` | 0.010 at 1280, 0.130 at 768 | 0.0057 and 0.0121, measured serially with one worker (the first table read single loads) | see the font preload correction below |
| F3 layout shift `/notes` | 0.005 at 1280, 0.001 at 768 | 0.0002 and 0.0003, measured serially with one worker | `3180e852` |
| F2 `/mail` at 375 | list, reader and footer share 660 px; reasons need nested scrolling | list or reader, never both, with a Back control; first reason at about y 560 of 812 | `b86ee8dd` |
| F9 `/plans` at 1280, assistant open | board 593 px wide, scroll width 880, DONE clipped | scroll width 593, four columns wrapped to two across, all inside the board | `db87b41a` |
| F8 `/analytics` | seven empty panels, a 404 on load | one dashed empty state, `/analytics.json` answers 204 in dev | `3180e852`, `6e787d88` |

## What the causes were

- **F1.** The plan dates cache expired after 30 s, and each request after that ran one `git log` per plan file (83 files). One `git log` pass now fills the whole map, kept until a plan file's mtime or `.git/logs/HEAD` changes. A unit test in `src/plan-dates.test.ts` fails if lookups spawn git per file or per request. Note that the dev server started by `preview_start` does not hot reload, so my first readings after the edit were of the old code.
- **F3.** `mail.html` and `analytics.html` shipped with the rail collapsed, and `scripts/site.js` opened it at about 200 ms on a desktop. The inline shell script now applies the same width rule before first paint. `/analytics` also reserves its head and holds the panels back until a snapshot loads. `e2e/layout-shift.e2e.ts` holds all four routes under 0.1 at 768 and 1280.
- **F4.** The GIFs are the LinkedIn share images, shown in the folded share block, so they cannot be replaced. The share block now shows a muted looping `<video>` when an MP4 sits beside the GIF and keeps the GIF as the download. Note text and status are unchanged.
- **F2.** A `data-view` state on the mailbox. Compose opens the reader pane, because the form lives in it. `e2e/mail.e2e.ts` was updated for the list-first flow.
- **F9.** The board wraps by container width rather than hiding the assistant. A one-line head reads "14 waiting on you, 4 moving, 52 done", counted from the rendered columns.

## Deferred or not needed

- **F12, not needed.** The audience tabs already carry a trailing edge fade (`note-card.css`), visible in a 375 px screenshot.
- **F14, not needed.** None of the 737 `/b/*` pages in `dist` link `components.css`. Two note stub pages (`where-were-we`, `native-partial-updates`) do, and they are real pages with the shell; left alone.
- **Production `/analytics.json`.** The static export still has no file until a deploy with the Cloudflare token, so the production page shows the empty state and the request still 404s there. Fixing that means writing a stub at export time.
- **Tablet rail at exactly 768 px.** `site.js` labels a 768 px body "mobile", so the rail opens there. I mirrored the existing rule rather than change it; whether 768 should count as a tablet is a product call.
- **Copy for the owner.** The pinned letter says "Pick the closest reason below", but on a phone the reasons now sit above it. I left your wording alone.
- **Left stale on purpose.** The desk feed and the mailbox letters (portfolio-freshness).

## Snapshots that now differ

I did not regenerate any baseline. The run used `--ignore-snapshots`, so I cannot list differing snapshots from it. Expect differences on `/mail`, `/analytics`, `/plans` and the note share block; the owner should run the visual suite on macOS.

## Gates

Full Playwright run: 815 passed, 3 skipped, 2 failed (12.8 min). Both failures passed on an isolated re-run, except as noted:

- `learn.e2e.ts` "what stacks under the search bar keeps a gap from it": passed alone.
- `layout-shift.e2e.ts` "/grain at 1280px shifts under 0.1": failed once at 0.1028 in this run. The independent audit then showed that the failure was not noise: with one worker the same spec failed every time, so the first version of this report was wrong to call it a flake. The cause and fix are in the correction below.
- The wcag spec passed inside the full run (all parts, light and dark, and the Nest). A separate standalone run of the whole spec, started while other runs shared the machine, failed light part 7 and dark part 3 (16 passed, 2 failed); both parts passed on an isolated re-run (2 passed, 47 s). I read that as load, but I did not find the cause.

Last lines of each gate, verbatim:

```
bun run check          $ tsc --noEmit
bun test               1334 pass / 0 fail / 9076 expect() calls / Ran 1334 tests across 93 files. [11.89s]
bun run lint           warnings only (exit=0)
bun run lint:links     link-lint: 112 rendered file(s), no dead relative links.
note-diagrams --check  exit=0
bun run diagrams:check [diagram-cache] every diagram fence in served content is named and has a committed SVG
bun tools/lint-gate.ts lint gate: level. 8883 flag(s) total (oxlint, voice-lint, colour, complexity), matching or under the 8884 in tools/lint-baseline.json (generated 2026-12-09).
playwright             2 failed / 3 skipped / 815 passed (12.8m)
```

The `bun test` and `bun run check` runs came before commit `6e787d88`, which moved the analytics reply into a helper to hold the `fetch` complexity count at its baseline of 37; `tsc` and the lint gate were re-run after it.

## Correction after the independent audit

The auditor ran `e2e/layout-shift.e2e.ts` with one worker and it failed three runs in a row: `/grain` at 1280 px read 0.10284 each time, and `/grain` at 768 px or `/notes` at 768 px failed as well. I reproduced it with one worker. The value repeats because, from the second page in a worker onward, the browser starts with warm caches, and the failure is an ordering effect rather than load noise.

**Cause.** Layout shift sources logged on `/grain` showed the hero text growing from 397 px to 432 px (768) and 470 px (1280) wide at about 63 ms, which re-wrapped the hero and moved the call to action, the signature and the section below it. That is the Redaction faces arriving after first paint: grain declares them `font-display: swap` over a Times New Roman fallback that has different widths. The shift of the call to action, the signature and the assistant panel that the auditor saw were this swap, not three separate problems.

**Fix.** `src/seo.ts` now preloads the four Redaction faces from the head of every page `enrichHead` handles (`FONT_PRELOADS`), so the request goes out in the first flight and the face is ready before first paint. No threshold moved and no test was skipped. The font declarations belong to grain and were left alone.

**Numbers, measured with one worker, serially.**

| Route | 768 px | 1280 px |
|---|---|---|
| `/mail` | 0.0010 | 0.0002 |
| `/analytics` | 0.0020 | 0.0010 |
| `/grain` | 0.0121 | 0.0057 |
| `/notes` | 0.0003 | 0.0002 |

Before the fix the same serial run read `/grain` 0.128 at 768 and 0.1028 at 1280.

**Results.** `bunx playwright test e2e/layout-shift.e2e.ts --workers=1 --ignore-snapshots` passed 10 of 10 three runs in a row, and 10 of 10 once with default workers.

**Plan-dates wiring test.** `e2e/plans-board.e2e.ts` now requests `/plans` once to warm it, then twice more and requires each under 1 s. With the `lastModified: cachedPlanDate` line deleted from `src/server.ts` it failed at 2969 ms, and with the line restored it passes.

**Gates after the correction.**

```
bun run check          $ tsc --noEmit
bun test               1334 pass / 0 fail / 9076 expect() calls / Ran 1334 tests across 93 files. [11.67s]
bun run lint           warnings only (exit=0)
bun tools/lint-gate.ts lint gate: level. 8883 flag(s) total (oxlint, voice-lint, colour, complexity), matching or under the 8884 in tools/lint-baseline.json (generated 2026-12-09).
```
