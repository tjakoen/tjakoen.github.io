---
id: split-the-five-large-files
title: Split the five files nobody can hold in their head
status: todo
---

The 2026-12-29 audit named five files too long to read: `src/content.ts`, `src/server.ts`,
`scripts/nest-game.js`, `view/learn-map/map.html` and `view/learn-map/book.js`. Splitting them is a
redesign, so it waits for the owner to say which one goes first.

## Proposed order

1. `src/server.ts`: move the HTML post-processing steps, the static serving and the PROOF mount into
   their own modules, leaving composition behind. Smallest risk, and the tests already cover the routes.
2. `src/content.ts`: one module per collection family (notes, drafts, decks, docs, events).
3. `view/learn-map/book.js` and `map.html`: split by screen, with the existing learn e2e suite as the guard.
4. `scripts/nest-game.js`: last, because it is a toy and nothing else depends on it.

## Done when

Each split lands as its own commit with no behavior change, the unit and browser suites pass, and no
new module passes the line budget the lint gate already tracks.
