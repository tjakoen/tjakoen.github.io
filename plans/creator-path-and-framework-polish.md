---
id: creator-path-and-framework-polish
status: todo
track: next
depends: []
touches: []
owner: human
---

# The creator path, and a fix list for GRAIN diagrams, the framework docs and the builder

Written on 2026-12-05 after a long chat about what comes after six months of tuning the loop. The loop is
efficient now, and efficiency does not say where to point it. This plan holds the two decisions that came
out of that chat so the next session starts from them and not from a blank page.

## The decision about direction

Freeze loop tuning for 90 days. No new hooks, model routing or standards unless something breaks. The goal
for that stretch sits outside the machinery and has a number: three conversations with people who run an
engineering team or a program, by the end of January 2027. Those conversations test whether the Build the
Floor and voice file work is worth paying for, and the questions people ask become the next project.

Content follows the same goal, and it keeps a human in it. AI drafts, draws, voices and builds cards. The
author supplies the claim, one first-person story per piece, a face or a voice, and the final yes. A clip
is a trailer for a note and shows something that really happened, because generated shortform is
everywhere and the receipts are the edge.

The 12 week rhythm:

- Weeks 1 and 2: pick the weekly slot, read aloud and publish the first two Harbor notes, and put a workshop
  link on each.
- Weeks 3 to 6: one Harbor note a week, one clip cut from it, one social card, and one short first-person
  story each week.
- Weeks 7 to 9: one build-log note from a real work session where the AI was wrong and the author caught it.
- Week 10: review by one number, the inbound conversations the content produced. Change the angle before
  adding output.
- Weeks 11 and 12: drop the weakest format, double the strongest, and make the first workshop offer.

## The fix list for the portfolio

Three areas came up. This plan names them and does not start them.

- [ ] GRAIN diagrams. The component draws four notations as server-side SVG: crow's-foot ERD, Gane and
      Sarson DFD, C4, and a flowchart. Its edge geometry takes a straight line from box centre to box edge, so
      edges can run diagonal. drawio-design by Mitchell Stares, itself a port of diagram-design by Cathryn
      Lavery, makes the opposite choice: explicit bend points, ports fanned along a box edge, and a checker
      that fails diagonals and shared ports. It also puts the accent on one or two focal elements, has 52
      types against four, and renders a preview and looks at it before it ships. Decide which of those four
      ideas GRAIN borrows, then write the plan for it. Read the checker's code first, because this
      comparison used the README and GRAIN's module header only.
      The borrow list below came from reading drawio-design's SKILL.md and layout budget, and GRAIN's
      diagram module and doc. The checker script itself is still unread.
- [x] Borrow 1, a checker for GRAIN diagrams. Done on 2026-12-05 in the grain repo as commit 1df5db2: the
      diagram organism gained diagram-check.ts, which fails a slanted edge, two edges sharing a port, a label
      on a box and overlapping boxes, and warns past nine nodes or twelve edges. The grid rule was left out,
      because GRAIN sizes boxes from text width and has no grid. Run on the real renderers, it finds 4 slanted
      edges among the 5 flows of the Avero DFD, and none in a straight chain or a small ERD. The test pins
      that count as a ceiling, so borrow 2 has a number to lower. Not pushed, and grain has not been released.
- [x] Borrow 2, orthogonal routing. Done on 2026-12-05 in the grain repo as commit f22e243: a new
      diagram-route.ts picks a side of each box, fans the ports along it and joins them in right angles, and
      the DFD and layered renderers use it. The Avero DFD went from 4 slanted flows to none, the checker
      ceiling is now zero, and a branching flowchart reads as a flowchart. Left alone: the ERD still draws one
      line per relation, a diamond with two edges on one side still shares a point, a wide label can still
      cover the whole run of a short edge, and nothing here has been released or pushed.
- [x] Borrow 3, a budget and a focal rule. Done on 2026-12-05. FIGURES already held the focal rule, stricter
      than drawio-design's: exactly one emphasis. The budget was the gap, so FIGURES gained a Hold the budget
      line in its flow non-negotiables, at about nine nodes and twelve edges. The grain checker now also warns
      on a second emphasised flow. The when line for figures is still stale per WHEN-CHECK, and re-reading it
      needs a model pass that was not run.
- [ ] Found on 2026-12-07 when the router met the notes. Grain 0.1.47 was published by another session on
      2026-12-06 and already carries the checker and the router. The portfolio still pins 0.1.46. Bumping the
      pin makes the note-diagrams test fail, as designed, because the six drawings in the model-layer notes
      are committed HTML. Regenerating them and reading the renders showed the router is mixed on real
      flowcharts: the straight and Z-shaped runs are cleaner, but a decision with two exits forks from one
      vertex with crowded labels, and an edge that skips a row still runs straight through the box in
      between. The checker names the first problem: 7 shared ports across the six drawings, plus 3 over the
      budget. The pin bump and the regenerated notes were reverted and nothing was committed. Next: send a
      decision's exits out of its left and right vertices, detect and route around a box in the way, make the
      note drawings pass the checker in the portfolio test, and only then bump the pin.
- [ ] Borrow 4, render and look. Held until the router fix above, because a screenshot only helps once
      something checks it. The cheaper gate is a portfolio test that runs the checker over every note drawing.
- [ ] Not now: more diagram types such as swimlane, sequence and state machine, and an export to editable
      draw.io files. Both are large, and nobody has asked for either.
- [ ] Framework pages and docs. Review the GRAIN, BATCH and MILL pages and docs as a stranger would, from the
      landing page to the first working result. Record what a new reader cannot do in ten minutes.
- [ ] The builder. A first look at /grain/builder on 2026-12-05 shows an empty canvas, five block types, a
      large model download before the AI part does anything, and the reliability evidence folded away. Earlier
      measurements put the small on-device model at 7 of 15 on the test prompts. Decide whether the fix is
      more blocks, a better first minute without the download, or a stronger model path.

## Credit

If the diagram work is written up, credit both Mitchell Stares for drawio-design and Cathryn Lavery for
diagram-design, with links to each repository and its MIT license. Any post to Mitchell Stares on LinkedIn
is a draft for the author to send. No session sends it.

## Open items for the author

- [ ] Name five people who run a team or a program and have said AI is hard for them.
- [ ] Choose the weekly slot, a day and a format.
- [ ] Record one 60 second clip over a real screen recording with no AI voice.
- [ ] Read aloud the Harbor note make-it-check-its-own-work.
- [ ] Decide which of the three fix-list areas goes first.
