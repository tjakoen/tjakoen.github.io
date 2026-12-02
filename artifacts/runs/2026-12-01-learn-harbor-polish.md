---
title: Polish Harbor and establish the Learn quest pattern
date: 2026-12-01
status: complete
lane: gated
branch: main
scope: [view/learn-map/, view/unlisted/learn.html, content/notes/, content/lessons/, content/quests/, content/diagrams/, content/media/notes/, src/server.ts, tools/export.ts, tools/lesson-data.ts, .opencode/skills/build-learn/, docs/LEARN-READING-MAP.md, e2e/learn.e2e.ts]
touched: [view/learn-map/, view/unlisted/learn.html, content/notes/, content/lessons/, content/quests/index.json, content/diagrams/, content/media/notes/, src/server.ts, tools/export.ts, tools/lesson-data.ts, .opencode/skills/build-learn/SKILL.md, docs/LEARN-READING-MAP.md, e2e/learn.e2e.ts]
plans: []
consulted: [skill:intake, skill:skill-creator, skill:tour-standard, skill:loop-standard]
gates: [bun run check, bun test, lesson data verify, quest route verify, diagram cache gate, lint baseline, Playwright Learn suite, static export]
diffstat: Thirteen Harbor drafts were revised, 25 lesson pairs were checked, and 27 quests received an optional project task across six stages. The route went from 233 authored rune checkpoints to 55.
unpushed: No commits from this run. The changes are in the working tree.
---

# Polish Harbor and establish the Learn quest pattern

Readers can expand the Questbook inside Learn, move between stages from a stop panel, and mark stops
done from the note page or in note-only mode. Runes announce themselves quietly and open their
achievement when selected. Past rune keys and the existing stop and objective indexes still use the
same save format. The optional project cards show the learner what they can build next and how to
attach public evidence to the guild card.

The book's controls sit in one bar on the right page: the transport and the two reading buttons
(**Mark stop done** and **Next stop**) share the transport's existing button style, with no change to
the transport itself. The line counter and the Ch 1 button are gone, and the Play button turns into
**Reset** when a chapter ends instead of offering to finish and rest. On a phone the
note page keeps **Done** and **Next stop**, and the lesson page adds the transport. Stop numbers now
come from the quest rather than the lesson file, so a note cut into two lesson parts reads in one
sequence, and **Next stop** crosses from one part into the next.

Diagrams in the Questbook are GRAIN's. The book imports the same generated viewer island the note pages
load, `scripts/diagram-island.js`, and the map serves the component's own `diagram.css`. Before this,
the book only upgraded Mermaid figures and never mounted the GRAIN figures that already carried a
toolbar, so their zoom buttons did nothing and, with the stylesheet missing, the drawings rendered as
black shapes.

A rune earned no longer interrupts with a dialog or sits in the page. It arrives as a small card in
the bottom-right corner, above the control bar, naming the rune and its drawing. Selecting the card
opens the achievement and returns focus to Play; the card can be dismissed, clears itself after twelve
seconds, and holds at most three at once. The Runes tab still lists everything collected.

The Harbor notes now introduce and reuse the portfolio roadmap as a single project. The later region
pass worked in lesson scripts, trials, and rune placement. The skill holds the procedure; the
[supporting reading map](../../docs/LEARN-READING-MAP.md) names the published and draft notes that
would fit beside specific quests.

## Evidence

```text
$ bun run check
$ tsc --noEmit

$ bun test
 1155 pass
 0 fail

$ bun tools/lesson-data.ts verify
25 lessons are current and every beat finds its quote

$ bun tools/quests.ts verify
index and map path are current, 27 quests

$ bun run diagrams:check
[diagram-cache] every diagram fence in served content is named and has a committed SVG

$ bun tools/lint-gate.ts
lint gate: level. 4590 flag(s) total (oxlint + voice-lint), matching or under the 4590 in tools/lint-baseline.json (generated 2026-12-01).

$ PORT=3195 bunx playwright test e2e/learn.e2e.ts --workers=4 --ignore-snapshots
  56 passed (26.4s)

$ bun run export
[export] done: 1843/1843 pages, 1698/1698 data routes, 52 frozen modules, 2007 asset files.
```

The independent review caught stale objectives when a save was loaded from the Questbook, diagram
touch scrolling, and evidence button focus in WebKit. The import regression now plays the next
line and asserts the imported objectives are still there. A direct mobile Chromium gesture scrolled
the note from over a diagram without shifting it; a direct WebKit run restored focus to Add evidence
after opening a region badge, returning to the guild card, and closing it.
The static export includes the GRAIN viewer module, task definitions, and both map images. It
reported three expected warnings for existing operable preview modules outside the export.

## What was not done

No published note was edited. The Harbor set and supporting drafts still need the owner's publication
decision. Learn is still an unlisted route. Nothing was committed, pushed, or deployed.

## What needs human eyes

Read the changed Harbor drafts for voice and pacing before publishing. The room comparison shows an
illustrated same-prompt example and real images from different points in the room build.

- [Expanded Questbook and GRAIN diagram](../reviews/learn-harbor/expanded-diagram.png)
- [Note-only reading and the project card on a phone](../reviews/learn-harbor/phone-roadmap.png)
- [The control bar and the rune card on a wide screen](../reviews/learn-harbor/rune-toast-desktop.png)
- [The rune card on a phone](../reviews/learn-harbor/rune-toast-phone.png)
- [A GRAIN diagram, wired, in the Questbook](../reviews/learn-harbor/questbook-grain-diagram.png)
