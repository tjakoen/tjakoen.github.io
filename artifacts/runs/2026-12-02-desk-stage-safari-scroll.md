---
title: The Desk view keeps the page's scroll position in Safari
date: 2026-12-02
status: complete
lane: direct
branch: main
scope: [patches/, tools/]
scopeGrowth: none
touched: [patches/@tjakoen%2Fgrain@0.1.45.patch, tools/desk-stage-patch.test.ts, artifacts/runs/2026-12-02-desk-stage-safari-scroll.md]
dirty: []
plans: []
gates: ["portfolio tsc | pass", "portfolio bun test | 1181 pass, 0 fail, 2 skip", "desk-stage browser spec | 7 pass", "lint gate | level, 4590 of 4590", "WebKit repro | 1600 to 1600 to 1600, motion and reduced motion", "voice lint on the new test | 0 flags"]
diffstat: "two files in the repository, and the installed grain scene they patch"
unpushed: "2 commits ahead of origin, one of them not this run's | push left to the owner"
consulted: [COMMIT-STANDARD.md#the-shape, VOICE.md#sentence-mechanics-rhythm, VOICE.md#diction-reach-for-avoid-quick-pass-full-tell-list-below]
doctor: "26 checks, 1 failing: the PANTRY hub is down. The repository's other uncommitted paths belong to earlier sessions and were left alone."
verifiedBy: "The reported flow replayed in WebKit against this repository's own server, with motion on and with reduced motion, before and after the change; the Desk view browser spec in Chromium; the full unit suite."
---

The complaint was one sentence: zoom out to the Desk view, and the page on the monitor has
jumped back to its top. It was real in Safari and nowhere else, which is why the Chromium suite
stayed green through two days of Desk view work.

## What changed

- The grain Desk view scene now reads every scroll pane inside the page before the page becomes
  the stage's box, and puts each one back once the box exists. It does the same on the way back
  to the flat page.
- The restore uses `scrollTo`, not the `scrollTop` setter. WebKit keeps the scroll `scrollTo`
  asks for and drops the one the setter writes in the frame the pane is laid out again; that
  difference is the whole fix.
- The change ships in the same bun patch that already carries the Desk view's Safari perspective
  fix, so the package stays on 0.1.45 and the site keeps consuming grain rather than forking it.
- `tools/desk-stage-patch.test.ts` fails if a grain bump drops the patch, because the bug it
  fixes is invisible outside Safari and nothing else in the suite would say so.

## Why

The portfolio sets the flat page to `display: contents` so the shell is still the one container
body queries. When the Desk view stages, that page becomes an absolutely positioned box of the
viewport's size, and the reading pane moves into a new containing block. Chrome and Firefox keep
the pane's offset across that move. WebKit resets it to zero, silently, with the pane still
reporting the same client and scroll heights. The scene already carried the window's scroll to
the page for consumers whose document scrolls; this covers the consumers whose shell owns the
scroll, which is every page on this site.

## Gate output

- `bun run check` (tsc): pass.
- `bun test`: 1181 pass, 0 fail, 2 skip.
- `bunx playwright test e2e/desk-stage.e2e.ts`: 7 pass. One run under four parallel workers saw
  the slow-first-load case tip over its wait; it passes alone and passes in the suite at two
  workers, which is the load this repository's own config note warns about.
- `bun tools/lint-gate.ts`: level, 4590 flags against a baseline of 4590.
- WebKit, against this repository's server: the note page scrolled to 1600 stayed at 1600 when
  the room opened and stayed at 1600 on return, with motion on and with reduced motion. Before
  the patch the same run read 1600, then 0, then 0.
- The capture walks about 1100 nodes on the notes feed and costs 1.7 ms on the click.

## What was not done

- Firefox was not run: its Playwright browser is not installed on this machine. The change is a
  no-op there by construction, because Firefox keeps the offset and the restore writes the value
  the pane already holds.
- The browser spec is Chromium only, matching CI, so Safari is covered by the manual run above
  and by the source guard, not by an automated test. A WebKit spec would fail CI, which installs
  chromium alone.
- The fix is not upstream in grain yet. When it lands there in a release, this hunk comes out of
  the patch file and the guard test with it.
