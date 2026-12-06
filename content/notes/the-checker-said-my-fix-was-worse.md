---
title: "The Checker Said My Fix Was Worse"
audience: [build]
level: intermediate
subtitle: "I borrowed a diagram checker from someone else's project, built it before the fix, and it told me the fix I was proud of broke real flowcharts."
author: "Tjakoen Stolk"
status: DRAFT
type: note
date: 2026-12-07
readingTime: "~5 min"
tags: [grain, diagrams, testing, ai]
summary: >
  I borrowed the checks in drawio-design by Mitchell Stares, built them into GRAIN's diagrams before
  touching the router, and used them to catch my own first fix making real flowcharts worse. Three
  releases later the six drawings in my notes pass, one still has a crossing, and the credit belongs
  to two people who drew this line before me.
social: |
  Four of the five flows in my data flow diagram ran on a slant, and I had never noticed.

  Mitchell Stares wrote drawio-design, a port of Cathryn Lavery's diagram-design, and its checker fails
  slanted edges and shared ports. I built that check into GRAIN first, then wrote the fix. The check
  caught my first fix making real flowcharts worse. Credit to both of them, and the full story is in
  the note.
socialImage: "/media/notes/the-checker-said-my-fix-was-worse-social.png"
socialImageAlt: "The checker said my fix was worse. Below it: four of the five flows in my diagram ran on a slant, and I never noticed."
---

## Four of the five flows ran on a slant

I had a data flow diagram for a small booking app, five flows between seven boxes, and it had been in
my own docs for weeks. When I finally ran a script over the drawn SVG, four of the five flows were
slanted lines from the middle of one box to the edge of another. Not wrong, exactly. Just the kind of
line a person draws when they are tired and a tool is doing the geometry.

I only ran the script because of a link. Mitchell Stares wrote [drawio-design](https://github.com/MitchStares/drawio-design),
a skill that teaches an AI to draw diagrams for draw.io, and it is a port of diagram-design by Cathryn
Lavery. Both are MIT licensed. Most of what is in the README is taste: a budget of about nine boxes,
one accent on the thing that matters, edges that bend at right angles. The part that stopped me was a
checker that *fails* a diagram instead of suggesting a better one.

GRAIN draws four notations as SVG on the server: crow's foot ERDs, data flow diagrams, C4 and
flowcharts. It had no checker, and its edges ran straight from box center to box edge. So I had the
mechanism for the defect and nothing to count it with.

## I built the checker before the fix

This is the order I would defend. A checker that runs on the code you already have tells you how bad
things are, and a fix with no checker only tells you that you feel better.

The checker reads the SVG a renderer returns and reports slanted edges, an edge coming in on a point
where another leaves, a label sitting on a box, boxes on top of each other, and more than nine nodes or
twelve edges. It is a few hundred lines. It never throws on a shape it cannot read. Run on the
renderers as they stood, it found the four slanted flows in my diagram and none in a straight chain,
so I pinned that number as a ceiling in a test and went to lower it.

## The fix that read well

The router came next: pick a side of each box, give every edge its own port along that side, and join
the ports at right angles. The Avero diagram went from four slanted flows to none. A branching
flowchart looked like a flowchart. I was pleased with it.

Then I bumped the version in this site and regenerated the six drawings in two of my notes, and
looked at them. The straight runs were cleaner. The decisions were not. A diamond with two exits sent
both from one vertex with the labels crowding each other, and an edge that skipped a row ran straight
through the box in between. The checker agreed about the first problem: seven shared ports across the
six drawings. I reverted the version bump and the regenerated notes and committed nothing.

> The checker had caught my fix being worse on the real thing, and the real thing was my own notes.

I had written the first fix against one small example. The notes were the first honest test.

```mermaid label="How the work went. The checker was written first and measured the old drawings. The router fixed the example. Regenerating the real notes showed the router was worse on decisions, the checker confirmed it, and a second fix plus two new rules brought all six drawings to zero failures."
flowchart TD
  Borrow["Borrow the checks from drawio-design"] --> Checker["Build the checker first"]
  Checker --> Count["Measure: 4 of 5 flows slanted"]
  Count --> Router["Write the right-angle router"]
  Router --> Example["The example passes"]
  Example --> Notes["Regenerate the six real drawings"]
  Notes --> Worse["Worse: 7 shared ports, an edge through a box"]
  Worse --> Fix["Decision exits, go around boxes, two new rules"]
  Fix --> Clean["Six drawings, zero failures"]
```

## What each step measured

| Step | The Avero diagram | The six drawings in the notes |
|---|---|---|
| Straight lines, center to edge | 4 of 5 flows slanted | Not measured yet |
| First router | 0 slanted | 7 shared ports, plus edges through boxes seen by eye |
| Decision exits and obstacles | 0 slanted | 0 failures, 3 over the node budget, 1 fork |

The three over the budget are real. Three of the drawings hold ten or eleven boxes, and the checker is
right that nine is easier to hold. I have not split them. That is a warning, not a failure, and it is
mine to answer.

## The defect the checker could not see

After the second fix the checker passed every drawing. I rendered them anyway, because the checker had
already been wrong once about what it could see. One drawing, the delegate flow, had two edges running
along the same vertical line for a stretch, so they read as one thick line. The checker passed it.
There was no rule for that.

So I added one: two middle runs closer than eight pixels fail, and the router now pushes the later
one a lane away. It also found a second case I had not spotted in a different drawing. That is the
pattern I trust now. The checker finds what it has rules for, my eyes find the next rule, and the rule
goes back into the checker so I never have to find that one again. Both versions of this went out as
grain 0.1.49, and this site now has a test that fails if any note drawing has a defect the checker
can name.

## What is still not right

The delegate drawing still has one crossing, where a long run from one box crosses the arrow into
another. It no longer overlaps anything, and it still reads a little busy. In the work drawing, a
label sits on a line. The checker allows both. The ERD still draws each relation as one straight line
and I have only tested it on a small example. And the checker does not tell me whether a drawing is
*good*, only whether it has a defect somebody once wrote a rule for. I have not shown that readers
understand these diagrams faster. I have shown that they are cleaner by a count I can repeat.

## Whose ideas these are

The checks, the budget and the idea that a diagram can fail come from drawio-design by Mitchell Stares,
which is itself a port of [diagram-design](https://github.com/cathrynlavery/diagram-design) by Cathryn Lavery. The
focal rule, one accent on the flow that is the point, comes through the same chain, and it matched
something my own figures standard already said. I took the rules and wrote my own router and checker
for GRAIN's SVG, so any bug in them is mine. The repository's release notes credit both.

I would have skipped the checker. It is the dull part, and the router is the part with the satisfying
before and after pictures. It was also the part that told me, politely and with a count, that the
pictures were lying.

---

*The [judgment is human](ten-times-zero.md). The typing, by design, is not.*
