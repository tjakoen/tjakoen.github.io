---
title: Learn Questbook reading and layout
date: 2026-11-29
status: complete
lane: direct
branch: claude/panel-actions
scope: [view/learn-map/, view/unlisted/learn.html, e2e/learn.e2e.ts]
touched: [view/learn-map/book.js, view/learn-map/map.html, view/unlisted/learn.html, e2e/learn.e2e.ts, plans/chat-2026-11-28-ses_ddcf.md, artifacts/runs/2026-11-29-learn-questbook.md]
plans: [chat-2026-11-28-ses_ddcf]
consulted: [skill:loop-standard, skill:ai-development, skill:graph, skill:tour-standard, skill:design-standard, skill:brief, skill:prompt]
gates: [bun run check, bun test, bun tools/lint-gate.ts, Playwright Learn suite]
diffstat: The reader, map styles, Learn iframe and browser tests changed. The plan and this report record the work.
unpushed: No commits were created during this run.
verifiedBy: An independent reviewer found mobile focus and opener issues; a second source pass confirmed the fixes. The browser tests exercise both openers.
doctor: The startup checklist reported PANTRY unavailable. Opening PANTRY restored the project connection and the plan was claimed.
---

# Learn Questbook reading and layout

Open [Start here in Learn](http://localhost:3001/learn#quest=start-here) and choose **Begin quest**.
The Guide shows the current line, the chapter takeaways and a collapsed Log. The Log holds
the trial and objectives, with Objectives closed until the reader opens them. Script opens
the chapter transcript at the current line. The collection is called Runes.

The left page starts level with the right-hand tabs. The reading toolbar uses labeled icons
for text size, bionic reading, fullscreen and closing. A highlighted quote uses a single
background treatment and regular-weight text in bionic mode. The chapter heading and reading
bar take their colour from the active theme. Fullscreen keeps the close button visible and
fills the map viewport when the browser does not offer native fullscreen.

The selected side-panel layout keeps the scene and brief from option B. The main action
shares the stop list heading, as in option C. The note-only and location actions share
one row beneath the list.

## Evidence

- The Harbor diagram under **Why I started over** was rendered at desktop width with the complete
  frame and its marker arrows. Script opened at the current line, and the phone rendering showed
  the Log with Objectives collapsed.
- TypeScript, the run-report lint, the syntax check and the whitespace check were clean. The
  token-vocabulary run reported:

```text
2 pass
0 fail
5 expect() calls
Ran 2 tests across 1 file. [2.66s]
```

- After the layout refinements, the Learn Chromium suite reported `36 passed (1.7m)`. It covered
  left-page alignment, the collapsed Log in Guide, bionic quote styling, transcript pacing,
  the Harbor figure, trial progress, theme changes, fullscreen and mobile keyboard focus.
- After moving the takeaways out of the Log, the full Learn suite reported `36 passed (4.4m)`.
  It checked that the takeaways are visible while the Log is closed and that opening the Log
  still gives access to the trial and objectives.
- After combining the side-panel options, the Learn suite reported `36 passed (54.7s)`.
  A separate Chromium check confirmed the secondary actions share a row at 320, 390,
  and 1280 pixels.
- The first repository run exposed an undeclared CSS variable and timed out on several tests. The
  declaration is now explicit. The full unit rerun with a 20-second per-test budget reported:

```text
1136 pass
0 fail
7927 expect() calls
Ran 1136 tests across 73 files. [99.40s]
```

- The advisory lint gate reported `lint gate: 6 lint(s) regressed against tools/lint-baseline.json`.
  The baseline was not changed.

## What was not done

There is no audio recording in the reader. The speed control was checked against the transcript's
typing and line timing. Nothing was committed or pushed.

## What needs human eyes

The larger text settings and bionic emphasis are reading preferences. Review them on a long
chapter and at phone width for comfort.
