---
id: chat-2026-11-28-ses_ddcf
status: done
track: chat
depends: []
touches: [view/learn-map/, view/unlisted/learn.html, e2e/learn.e2e.ts]
owner: ai
---

# Learn: make the Questbook easier to read and navigate

Keep the active line in view and move the chapter transcript and objectives to their own tabs.
Add reading controls and a full-screen view, then verify pacing and the Harbor figure highlight.

- [x] Update the Questbook and verify the reading flow.

The final Learn browser suite passed all 36 tests. See the
[run report](../artifacts/runs/2026-11-29-learn-questbook.md).

## What we learned

- Topic: Learn Questbook
- Changed: Added reading controls, transcript and objectives tabs, the Runes label, a complete diagram highlight, and fullscreen with return to the original map control.
- Why: The Guide has room for the current line while the rest is available on demand.
- Dropped: nothing
- Remember: The current player is a timed transcript. Chromium verified typing and line pacing, not audio.
- Closed: 2026-11-28T17:00:09.331Z by a session on Tjakoens-MacBook-Air.local
