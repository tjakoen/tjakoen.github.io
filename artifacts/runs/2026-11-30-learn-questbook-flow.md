---
title: Learn questbook flow, rune meaning and badge rewards
date: 2026-11-30
status: complete
lane: direct
branch: main
scope: [view/learn-map/, e2e/learn.e2e.ts]
touched: [view/learn-map/book.js, view/learn-map/guild.js, view/learn-map/map.html, e2e/learn.e2e.ts, artifacts/runs/2026-11-30-learn-questbook-flow.md]
plans: [chat-2026-11-28-ses_ddcf]
consulted: [skill:loop-standard, skill:commit-standard, skill:voice, skill:brief]
gates: [bun run check, Playwright Learn suite]
diffstat: The reader and the guild gained meaning text, a badge overlay and a chapter-aware close; the tests name each one.
unpushed: 0 commits at the time of writing; the work sits in the working tree.
doctor: The session started on the Codex plan and moved to opencode-go/deepseek-v4.1-flash after a quota failure, which MIL recorded as a downgrade.
---

# Learn questbook flow, rune meaning and badge rewards

Asked in chat: keep the transport compact, explain what a rune and a badge stand for, make
runes openable again, give a badge its own celebration, and leave the panel on the chapter the
reader had open.

## What changed

- The controls stay at their own width and the line count sits at the right of the row.
- A rune's overlay explains the idea in the Guide's own words, quotes the line it came from, and
  names its chapter. The Runes tab lists each one as a button that reopens it.
- A badge says what it means in its own words, what it takes, and how many steps are read. A step is a
  Guide line, counted from the objectives the reader has covered, not a chapter.
- Finishing a region opens a badge celebration that lists what was done and what was carried.
- A badge opened from the guild card has a **Back to guild card** button, and its close button and
  Escape return to the card instead of dropping the reader out to the map. A badge opened from a
  share link has no back button, because no card was opened.
- Closing the Questbook selects the chapter that was open, so the panel and the camera follow the
  reader.
- The transport carries **Ch 1**, which returns to the quest's own first chapter, and the zoom stack
  carries a fit control that pulls back to the whole island in the space right of the panel.
- Wheel zoom and the zoom buttons share one path: the drawn level swaps while the stage already holds
  the size on screen, then eases to 1, so a level change cannot pop. One wheel notch moves a fifth of
  the distance, never a third.

## Evidence

```text
$ bun run check
tsc --noEmit

$ PORT=3001 bunx playwright test e2e/learn.e2e.ts --ignore-snapshots --workers=2
47 passed (33.6s)
```

The zoom test samples the on-screen scale every frame through a gesture in each direction and fails
on any frame that grows while zooming out, shrinks while zooming in, or moves more than a quarter.

Seven of those tests are new: the transport width and the line count, the rune explanation and its
reopen, the panel after a close, the badge overlay on a finished region, the badge page's
"What it marks" line with its way back, a shared badge link having no back button, the fit control, and even wheel zoom in both directions.

## What was not done

- No per-rune `means` field exists in the lesson data, so the explanation is the beat text from the
  Guide. A rune may carry its own `means` when someone writes one, and the overlay prefers it.
- Badge wording is composed from the region's quests. It is not authored prose per region.

## What needs human eyes

The badge wording for a region with one quest, and the rune overlay at 200 percent text, are the two
places the copy could still read awkwardly.
