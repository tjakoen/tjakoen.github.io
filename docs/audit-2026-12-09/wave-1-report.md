# Fix wave 1 report, 2026-12-09

The no-judgment fixes from the mechanical sections of lanes 1, 2, 4 and 5, applied by one session. Nothing was pushed.

## Applied

| Lane item | Change |
|---|---|
| Lane 1 M1 to M3 | `new Array(30).fill(0)` replaced by `Array.from({ length: 30 }, () => 0)` in `scripts/analytics-report.js` (two sites) and `src/analytics.ts`. `bun run lint` now exits 0. |
| Lane 1 M4 to M6 | Removed the unused `Knowledge` type import in `src/ai/desk-door.ts`, the unused `firstSentence` helper in `tools/note-to-quest.ts` and three unused constants in `tools/tour-gifs-learn-path.ts`. |
| Lane 1 M7 to M9 | `docs/HACKING.md` link text now matches its href. M8's href resolves to `docs/batch/CONVENTIONS.md`, so its text became `batch/CONVENTIONS.md`. |
| Lane 2 item 1 | `tools/screenshots.ts` uses mill's `escapeHtml` (the local copy was identical). |
| Lane 2 item 3 | `tools/standards-index.ts` rethrows every read error except `ENOENT`. |
| Lane 2 item 4 | One-line header comments on `src/note-series.ts`, `src/content-code.ts`, `src/ai/desk-browse.ts`. |
| Lane 2 item 5 | `peopleEntries` and `readingEntries` cache their map at module level. |
| Lane 4 item 1 (F5) | The reading spine fill mixes 62 percent accent instead of 70 percent, which darkens it past 4.5:1. The WCAG gate passes. |
| Lane 4 item 2 (F6) | `/learn` has one h1, "Learn", hidden with inline styles (see the note below). |
| Lane 4 item 3 (F11) | `/contact` serves a redirect page to `/mail`, and the export lists the route. |
| Lane 4 item 4 (F13) | Catalog images get intrinsic width and height and lazy loading; the 14 images in `the-site-has-ants` carry width and height read from the files. |
| Lane 4 item 5 (F7) | The catalog's injected style adds `pre, code { overflow-x: auto; max-width: 100%; }`. |
| Lane 4 item 6 (F10) | Under 640 px the window bar's nav, control and search buttons are at least 44 by 44. |
| Lane 5 item 1 | 57 chat plans with `status: done` moved to `plans/done/`. No open plan or doc depends on them. |
| Lane 5 item 2 | `docs/CONTENT-BACKLOG.md` status line rewritten. |
| Lane 5 item 4 | README route table gained `/learn`, `/resume`, `/badges`. |
| Owner decision | Guardrail paragraphs on named badge recipients and the named institution added to `docs/CONTENT-BACKLOG.md` and `docs/badges.md`. |

The first F6 attempt used the `visually-hidden` class. That class has no global rule, so the h1 took space and broke `learn.e2e.ts:86` (fit control). Inline styles fixed it.

## Skipped

- Lane 2 item 2 (`tools/badge-images.ts`): the local `escapeHtml` also escapes the single quote as `&#39;`, mill's does not. Swapping changes output, so it needs a decision.
- Lane 5 item 3 (`standards/NOTE-STANDARD.md:36`): the example is already inside inline code, so there was nothing to fence. The lane note is probably a link scanner reading it; `lint:links` reports no dead links.
- Lane 4 item 7, lane 5 item 6, `content/data/cv.json`, `src/plans.ts`, `tools/lint-gate.ts`, `AUDIT.md`: owned by other waves or by instruction.
- Lane 5 item 5 (`when-check` run and record): it needs a model run, so it was not run.
- Lane 5 item 1 reached 57 plans, not 55, because more were closed since the audit.

## Gate output

- `bun run check`: `$ tsc --noEmit`, no errors.
- `bun test`: `1297 pass`, `0 fail`, `Ran 1297 tests across 86 files.`
- `bun run lint`: exit 0, warnings only.
- `bun tools/lint-gate.ts`: still advisory; it reports `voice:word-tell: baseline 56 -> now 57 (+1)`, `no-array-reverse` +1 and `prefer-array-find` +1. Those are not from this wave.
- `bun run lint:links`: `link-lint: 112 rendered file(s), no dead relative links.`
- `bun run lint:runs`: `run-report-lint: 113 reports, 34 with a consulted list, 0 problems`
- `bun run standards:index --check`: `standards/INDEX.json is current` (no standard edited).
- `bun tools/note-diagrams.ts --check`: exit 0.
- Full `bunx playwright test --ignore-snapshots` with the first F6 attempt: `1 failed`, `3 skipped`, `799 passed`. The one failure was `learn.e2e.ts:86`, caused by that attempt; with the fix `learn.e2e.ts` plus the wcag filter gave `87 passed`, `3 skipped`.
- `bunx playwright test e2e/wcag.e2e.ts` in full: `18 passed (5.2m)`, including `/reading`.
- The full suite was not re-run end to end after the F6 fix; the affected specs (learn, wcag) were.
- Screenshots of `/reading` and `/learn` were taken in the browser pane; `/learn` now has one h1.
