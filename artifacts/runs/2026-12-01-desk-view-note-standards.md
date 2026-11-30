---
title: Standards pass on the Desk View note
date: 2026-12-01
status: partial
lane: gated
branch: main
scope: [content/notes/close-the-window-find-a-room.md, content/media/desk-view, content/media/notes, tools/social-card-desk-view.ts, scripts/figure-lessons.js, scripts/figures.js, view/components/molecules/live-figure/live-figure.css]
scopeGrowth: none
touched: [content/notes/close-the-window-find-a-room.md, content/media/desk-view, content/media/notes/close-the-window-find-a-room-social.png, tools/social-card-desk-view.ts, scripts/figure-lessons.js, scripts/figures.js, view/components/molecules/live-figure/live-figure.css]
dirty: []
plans: [chat-2026-11-30-7ed4f4d7]
gates: ["bun run check | pass", "bun test | 1148 pass, 0 fail", "note-contract and note-diagrams | 9 pass, 0 fail", "lint:voice | 0 flags on the note", "lint:links | no dead relative links, 108 rendered files", "reading-time --check | ok, 20 min", "lint-gate | +1 unused var, view/learn-map/guild.js, not this run"]
diffstat: 11 files, +463 −77 across three commits
unpushed: "3 | c680554b, e408ff11, c8ee3821, not pushed"
consulted: [NOTE-STANDARD.md#frontmatter-template, NOTE-STANDARD.md#the-share-block, NOTE-STANDARD.md#the-footer-bottom-of-every-note, NOTE-STANDARD.md#guardrails-this-repo-is-public, VOICE.md#punctuation-formatting-conventions, VOICE.md#do-not-sound-like-the-machine, VOICE.md#the-honesty-clause-non-negotiable, FIGURES.md#three-figure-shapes-two-media-the-one-rule, FIGURES.md#the-data-viz-scaffold-copy-this-dont-freehand, FIGURES.md#the-flow-scaffold-steps-loops-relationships, skill:create-note, skill:note-standard, skill:voice, skill:figures]
doctor: "Not rerun this session. pantry_orient reported the audit-freshness warning, the graphify-freshness warning and one plan with a bad status."
verifiedBy: The dev server and Chromium through the in-app browser, plus the gates above
---

The note grew three things this session: a section on how the room's look was found, two figures at
the end, and a live figure for the five lessons. This is the standards pass over the result, run
against NOTE-STANDARD, VOICE and FIGURES rather than against a feeling.

## What the artifact owes, and where it stands

| Requirement | State |
|---|---|
| Frontmatter with the template's fields | Present, in the repo's order: title, audience, level, subtitle, author, status, type, layout, date, readingTime, tags, summary, social, socialImage, socialImageAlt |
| The share block, a 1200×1200 card and its alt text | Present. The card was rebuilt this session, full bleed on the day room |
| The exact sign-off footer | Present, unchanged |
| At least one figure | Twelve |
| No em-dashes, no backticks in prose | `lint:voice` reports zero on the note |
| Money vague, no student data, company unnamed | Nothing to trip it: no money, no students, the partner is unnamed, Career Team is not mentioned |

## Findings

**Fixed. The count of corrections disagreed with itself.** The summary, the social copy and the last
lesson all said twelve corrections in a morning. The body said twelve messages in that session and
eight of them corrections, which is what the transcript shows. The exact count now lives once, in the
body, and the other three places say a morning of corrections.

**Fixed. "Three models" in the intro.** The subtitle and the summary had moved to three coding models,
because Gemini painted the references and is not one of the three. The paragraph that introduces the
58 commits still said three models, which a reader comparing the two would catch.

**Fixed earlier in the session, listed for the record.** The opening caption claimed the page stays
scrollable and clickable in the room, which it does not, because the room is a view. A caption called
the WebGL room a 2004 life simulator. The proof section said I had been saying something for a year
when it is six months.

**Open. Twelve figures is over the range the standard records.** FIGURES and NOTE-STANDARD describe
two to five as typical and zero to eight as seen. This note is a visual build story, so pictures are
the argument, but twelve is still a choice rather than a rule. If it feels heavy, the per-day commit
chart near the top is the one to cut: the three-days figure later covers the same ground with more in
it.

**Open. Four numbers have no receipt I read.** About half an hour for the Codex prototype, the chair
built four times, 215 planes for the chair, and 432 planes for the room. The planes come from the run
reports. The half hour and the four builds are the previous session's reading, not mine, and the
Codex share I have shows a six-minute fix, not the prototype's build time.

**Open. The card looked unchanged.** The media route serves images with `max-age=31536000, immutable`,
so a rebuilt card at the same path is cached for a year in any browser that already fetched it. The
file on disk and in the commit is the new day-room card. A hard reload, or the same URL with a query
string, shows it. If the note publishes, that cache is worth a versioned filename rather than a
replacement.

**Open. The eleventh picture.** The count of eleven includes the two screenshots of the shipped room,
which are not design pictures. It is the count Tjakoen gave, and the note prints it as his.

**Open. What produced the render in the Codex section.** The Codex share shows the painted-layer
prototype and the WebGL rebuild, not that render. The sentence says what came back, which is true
either way, but the caption sits in the Codex section and implies Codex.

## The figures, against FIGURES

- The two data-viz charts use the 620 canvas, the fixed type scale, one accent each, and the palette
  declared once on the root.
- The four-renderers flow uses the page's theme tokens, one arrowhead marker with a page-unique id,
  one ink-filled emphasis node, and labels with a background halo.
- The five-lessons figure is HTML, because it has state: five cards are what the server sends, and
  the island replaces them with a stage and a list. Print, no script and the static export keep the
  cards, which carry the words on their own.
- Every figure has an accessible name. The live one sets its own label per selection and honours
  reduced motion by drawing the finished state.

## What needs a human

Two questions the audit cannot settle: what made the render in the Codex section, and whether eleven
is the number to print. Both are one line from Tjakoen.

The judgment half of VOICE is the smell test, and the honest read is that the opening is a confession,
the middle keeps the wrong turns in, and the close returns to the room. The section that could still
be argued is the one on AI short-form video, which is a guess and says so.
