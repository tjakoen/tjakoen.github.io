---
title: "Have the AI Draw It Before It Builds It"
audience: [learn]
level: intro
subtitle: "You don't have to draw it yourself. The AI is good at it. What you need is one drawing, written down, that you and the AI have both read and agreed on, before it builds."
author: "Tjakoen Stolk"
status: PUBLISHED
type: note
series: harbor
seriesOrder: 3
date: 2026-11-27
readingTime: "~8 min"
tags: [ai, workflow, teaching, design]
summary: >
  Before the AI builds anything, get a drawing you both agree on. You don't have to draw it: the AI is
  very good at it, so describe the idea and let it draw. This note is a map of six drawings (use case,
  data flow, ERD, wireframe, mockup, design system), each answering one question, with links to learn
  them properly. The key is a common, documented understanding of the plan, saved in the project.
social: |
  The most expensive sentence in building with AI: "that's not what I meant."

  Usually said after four hundred lines.

  You don't have to draw the plan yourself. The AI is good at it. What you need is one drawing you
  both agree on, saved in the project, before anything gets built:
socialImage: "/media/notes/draw-it-before-the-ai-builds-it-social.png"
socialImageAlt: "A card from the Harbor path of Learn AI with me, titled Have the AI Draw It Before It Builds It, with the line: The most expensive sentence in building with AI: \"that's not what I meant.\""
---

When the AI does the typing, the scarce thing is intent, and a sentence is a thin way to carry it. So you
get the line everybody eventually says: "That's not what I meant." Usually after four hundred lines, built
fast and confident, exactly to the description you gave. The trouble is that the description only covered
the part of the idea you'd thought through.

A drawing finds the missing part before the building starts. It costs a few minutes and nothing has to
be undone.

## Why drawing matters more now

When you type the code yourself, you pick up the shape of the thing as you go. You know where the data
lives and which screen leads to which, because your fingers were there. When the AI types it, you get the
result without the walk. A drawing is the walk you skipped. It's a map you hold, so you can tell whether
what came back matches what you meant.
You know the system less than you think you do.

> A drawing is the walk you skipped.

And here's the main point of this note. You don't have to draw it. The AI is very good at drawing these.
Describe what you want in plain words and it'll produce the diagram in seconds. What matters isn't who
held the pen. It's that you and the AI end up with the same picture of the plan, written down where both of
you can read it. A shared, documented understanding is the goal, and a drawing is the cheapest way to
get one.

On my own projects I keep these in a design folder, and the AI generates whatever the code can produce,
like the ERD from the database schema. [My design standard](/standards/design-standard) says which drawing
is owed when. That's a heavier setup than you need. The point is only that these are old, useful
drawings, and you need to know they exist so you can ask for the right one and tell whether what comes
back is right. They're the basics of software engineering, and you may have met a few in class.

<svg viewBox="0 0 600 320" width="100%" role="img"
     aria-label="The six drawings and the one question each answers. Use case diagram: who uses it, and what can they do. Data flow diagram: where does information go. ERD: what does it remember. Wireframe: what is on each screen. Mockup: how does it look. Design system: what are the reusable parts."
     style="display:block;width:100%;max-width:560px;height:auto;margin:0 auto 1.5rem;font-family:Georgia,'Times New Roman',serif;font-size:13.5px">
  <defs>
    <marker id="fl-six" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto">
      <path d="M0,0 L10,5 L0,10 z" style="fill:var(--color-muted)"/>
    </marker>
  </defs>
  <g style="fill:none;stroke:var(--color-line);stroke-width:1">
    <rect x="16" y="14" width="190" height="36" rx="6"/>
    <rect x="16" y="64" width="190" height="36" rx="6"/>
    <rect x="16" y="114" width="190" height="36" rx="6"/>
    <rect x="16" y="164" width="190" height="36" rx="6"/>
    <rect x="16" y="214" width="190" height="36" rx="6"/>
    <rect x="16" y="264" width="190" height="36" rx="6"/>
  </g>
  <g style="stroke:var(--color-muted);stroke-width:1.5;fill:none">
    <line x1="206" y1="32" x2="242" y2="32" marker-end="url(#fl-six)"/>
    <line x1="206" y1="82" x2="242" y2="82" marker-end="url(#fl-six)"/>
    <line x1="206" y1="132" x2="242" y2="132" marker-end="url(#fl-six)"/>
    <line x1="206" y1="182" x2="242" y2="182" marker-end="url(#fl-six)"/>
    <line x1="206" y1="232" x2="242" y2="232" marker-end="url(#fl-six)"/>
    <line x1="206" y1="282" x2="242" y2="282" marker-end="url(#fl-six)"/>
  </g>
  <g text-anchor="middle">
    <text x="111.0" y="36.5" style="fill:var(--color-fg)">Use case diagram</text>
    <text x="250" y="37" text-anchor="start" style="fill:var(--color-fg)">Who uses it, and what can they do?</text>
    <text x="111.0" y="86.5" style="fill:var(--color-fg)">Data flow diagram</text>
    <text x="250" y="87" text-anchor="start" style="fill:var(--color-fg)">Where does information go?</text>
    <text x="111.0" y="136.5" style="fill:var(--color-fg)">ERD</text>
    <text x="250" y="137" text-anchor="start" style="fill:var(--color-fg)">What does it remember?</text>
    <text x="111.0" y="186.5" style="fill:var(--color-fg)">Wireframe</text>
    <text x="250" y="187" text-anchor="start" style="fill:var(--color-fg)">What is on each screen?</text>
    <text x="111.0" y="236.5" style="fill:var(--color-fg)">Mockup</text>
    <text x="250" y="237" text-anchor="start" style="fill:var(--color-fg)">How does it look?</text>
    <text x="111.0" y="286.5" style="fill:var(--color-fg)">Design system</text>
    <text x="250" y="287" text-anchor="start" style="fill:var(--color-fg)">What are the reusable parts?</text>
  </g>
</svg>

*Six drawings, each answering one question. Ask for the one whose question you cannot yet answer.*

## Six drawings, one question each

**Use case diagram: who uses it, and what can they do?** Stick figures on the left, ovals on the right,
lines between them. The figures are people (or other systems) and the ovals are things they can do. For your
portfolio: a visitor, maybe a recruiter, reads your roadmap and opens the evidence links. You, the owner,
add entries. Now you know there are two kinds of user, and that "owner adds entries" is a feature of its
own. [Lucidchart](https://www.lucidchart.com/pages/tutorial/uml-use-case-diagram) and
[Visual Paradigm](https://www.visual-paradigm.com/guide/uml-unified-modeling-language/what-is-use-case-diagram/) have clear
walkthroughs.

```mermaid label="Use case diagram for the portfolio: a visitor reads the roadmap and opens an evidence link, and the owner adds an entry."
flowchart LR
  visitor([Visitor]) --> read[Read the roadmap]
  visitor --> open[Open an evidence link]
  owner([Owner]) --> add[Add an entry]
```

*A use case diagram for the portfolio, generated from three lines of text: two kinds of user, and "add an entry" as a feature of its own.*

**Data flow diagram: where does information go?** Boxes for the outside world, circles for what your
system does, open boxes for where data rests, and arrows for data in motion. It asks who sends what to
whom, and AI-built systems can quietly send data somewhere you didn't plan. A static portfolio can skip
this one. [IBM's guide](https://www.ibm.com/think/topics/data-flow-diagram) is a good place to start.

```mermaid label="Data flow diagram for the portfolio: the owner sends a new entry to the site, the site keeps it with the roadmap entries, and sends the page to the visitor."
flowchart LR
  owner[Owner] -->|new entry| site((The site))
  site -->|keeps| data[(Roadmap entries)]
  data -->|entries| site
  site -->|the page| visitor[Visitor]
```

*A data flow diagram for the same portfolio: who sends what to whom, and where it rests.*

**ERD, the entity relationship diagram: what does it remember?** The boxes are the things your system
keeps, like roadmap entries and badges, and the lines say how they relate. An entry has a date, a title,
what you learned and an evidence link. A badge has a name, an issuer and a link. Change your mind about
this halfway through and you're rewriting, not editing.
[Atlassian](https://www.atlassian.com/work-management/project-management/entity-relationship-diagram)
covers the idea, and [freeCodeCamp](https://www.freecodecamp.org/news/crows-foot-notation-relationship-symbols-and-how-to-read-diagrams/)
explains the crow's foot lines.

```mermaid label="Entity relationship diagram for the portfolio: a roadmap entry holds a date, a title, what you learned and an evidence link, and a badge holds a name, an issuer and a link."
erDiagram
  ENTRY {
    string date
    string title
    string learned
    string evidence_link
  }
  BADGE {
    string name
    string issuer
    string link
  }
```

*An ERD for the same portfolio: the two things it keeps, and the fields of each.*

**Wireframe: what is on each screen, and where?** Gray boxes. No colors, no fonts, no polish. A box
labeled "roadmap list", a box labeled "badges". It makes you decide what each screen is for without
anyone arguing about the shade of blue.

**Mockup: how does it look?** A wireframe with real colors, type and spacing. It's the one you can show
someone and watch their face. A prototype is a mockup you can click through.
[Aha](https://www.aha.io/roadmapping/guide/product-management/wireframe-mockup-prototype) and
[ProductPlan](https://www.productplan.com/learn/wireframes-vs-mockups-vs-prototypes) explain how the three
differ, and admit people use the words loosely.

<figure aria-label="A wireframe and a mockup for the same roadmap entry">
  <svg viewBox="0 0 440 180" width="100%" role="img" aria-label="On the left, three gray placeholders show the order of the title, entry, and evidence link. On the right, the same layout has real content, type, spacing and an accent link.">
    <g style="fill:var(--color-fg, var(--q-ink));font:14px Georgia,serif">
      <text x="12" y="22">Wireframe</text>
      <text x="234" y="22">Mockup</text>
    </g>
    <g fill="none" style="stroke:var(--color-muted,var(--q-muted))">
      <rect x="12" y="35" width="194" height="124" rx="4"/>
      <rect x="234" y="35" width="194" height="124" rx="4"/>
    </g>
    <g style="fill:var(--color-muted,var(--q-muted));opacity:.45">
      <rect x="25" y="49" width="103" height="14" rx="2"/>
      <rect x="25" y="77" width="168" height="45" rx="2"/>
      <rect x="25" y="135" width="62" height="10" rx="2"/>
    </g>
    <g style="fill:var(--color-fg,var(--q-ink));font-family:Georgia,serif">
      <text x="247" y="64" font-size="19">My AI roadmap</text>
      <text x="247" y="93" font-size="13">I drew the page first</text>
      <text x="247" y="113" font-size="11">Nov 27 · Design</text>
      <text x="247" y="143" font-size="12" text-decoration="underline">See the first drawing</text>
    </g>
  </svg>
  <figcaption>Same content order. The wireframe decides what goes where; the mockup decides how it looks.</figcaption>
</figure>

**Design system: what are the reusable parts, and what are the rules?** The buttons, inputs and colors,
named once and used everywhere, so the thousandth screen looks like the first. I built one, GRAIN. The idea underneath it is Brad Frost's
[atomic design](https://atomicdesign.bradfrost.com): small parts that combine into bigger ones. The
next note, [Small Parts, Big Screens](small-parts-big-screens.md), shows it in plain words.

```mermaid label="A first look at atomic design: a label, field, and button make the search form that sits in the page header."
flowchart TD
  Parts["Atoms: label, field, button"] --> Form["Molecule: search form"]
  Form --> Header["Organism: page header"]
```

You won't need all six. For your portfolio, a use case diagram and a wireframe are plenty, and an ERD is
nice once the roadmap grows. Reach for the one that answers the question you can't currently answer, and
ask your AI to draw it.

## Let the AI hold the pen

Paste in the brief from the last note and ask for the drawing you want: "Draw a use case diagram for
this." Ask for it as Mermaid, a plain-text way of describing diagrams that GitHub and many other tools turn
into a picture. A text file is something you can save, compare and change. For a wireframe, ask for a plain
HTML page of gray boxes you can open in a browser. For an ERD, ask for the tables and how they connect. If
you'd rather sketch on paper, go ahead and send a photo, since it can read it. Either way, the AI draws and
you decide.

Here is the same request two ways: “Draw the roadmap page for my portfolio.” With only that sentence,
the AI could decide that a visitor needs filters and a login. Give it a sketch showing a title, one
column of entries, and a link on each entry, and it can work from those decisions. That is an
illustration of the difference, not a record of two model runs.

```mermaid label="The same prompt with and without a sketch: without a reference the agent picks the layout; with one it can follow and question the layout you drew."
flowchart TD
  Prompt["Draw the roadmap page for my portfolio"] --> Guess["No sketch: filters, login, dashboard"]
  Prompt --> Sketch["With a sketch: title, entries, evidence links"]
  Sketch --> Compare["Read the drawing together before building"]
```

I ran into this on the room in [Close the Window, Find a Room](/drafts/close-the-window-find-a-room).
There was a lot of back and forth. The reference pictures finally gave us something specific to
compare the result with: where the furniture sat, what the chair looked like, and how the room felt.

<figure class="shot" aria-label="The early room and the later reference image">
  <img class="shot__img" src="/media/desk-view/first-night.webp" loading="lazy" alt="The early desk room, a simple box with straight walls and basic furniture.">
  <img class="shot__img" src="/media/desk-view/reference-day.jpg" loading="lazy" alt="The painted reference showing where the chair, drawers, bookshelf, and window belong.">
  <figcaption>The early room and the reference I used to steer later tries. These came from different points in the build.</figcaption>
</figure>

**The drawing works when you and the AI can point to the same picture and agree on what it says.**

Then read it, and correct it. That's the job. "No, a visitor can't add entries, only I can." "There's no
admin, remove it." Corrections are cheap because nothing's been built yet, and each one is a gap between
what you meant and what it assumed. If you can't tell whether a box is right, ask it to explain that box.
A plausible drawing can still be wrong.

When you both agree, save it in the project, in a file next to your brief. That's the step that matters.
The AI forgets everything between sessions, so a drawing in the chat disappears. A drawing in the project
is a plan every future session reads, and you read, and anyone who joins reads. A common, written-down
understanding is what stops "that's not what I meant."

Put a pointer in the instruction file your harness already reads, such as AGENTS.md or CLAUDE.md:

> Before changing the roadmap, read the brief and drawings in plans/roadmap/. If the change and the drawings disagree, flag the difference before you build.

That's a small version of [the loop](loop-setup.md) and [vectorless RAG](vectorless-rag-by-accident.md):
the agent follows a pointer to the relevant files instead of relying on a conversation it no longer has.

Here is the source for one small Mermaid drawing. The arrow describes the relationship; the
viewer reads this text and draws it.

```text
flowchart LR
  Visitor --> Roadmap
```

```mermaid label="A visitor opens the roadmap, drawn from the two lines of Mermaid above."
flowchart LR
  Visitor --> Roadmap
```

## Make the teammate ask questions

Your AI never asks questions on its own, but you can make it. Once you have a drawing, ask: "Here's the
diagram. What's missing? What would a user need that I haven't shown? Ask me five questions before you
build anything." That turns a teammate who guesses into one who checks. You're borrowing its patience for
the dull questions you'd skip.

Ask it to name the assumptions it made first. Then have it ask about the decisions that would change
the drawing: who can edit, what happens when a link is missing, and what the visitor should see first.
Answer those questions and revise the drawing together.

If the build starts drifting, ask the AI to read the brief and drawing again and show you where they
disagree with the work. Decide whether to correct the build or update the plan. Once you have used that
check a few times, [save it as a skill](save-it-as-a-skill.md) so a fresh session can run the same audit.

## Your turn

Take the brief for your portfolio. Ask your AI for a use case diagram as Mermaid, with one visitor, you as
the owner, and a few things each can do. Read it, fix one thing you disagree with, then ask it what's
missing. Then ask for a wireframe of the roadmap page as a plain HTML page of gray boxes. Save both next to
the brief. If you'd rather, draw it by hand, or draw something stranger, a timeline or a map. If the answer
to "what's missing" is something you hadn't thought of, the exercise worked. Tell me what it found.

**Where I might be wrong.** A drawing is only worth keeping while it matches the code. One made once and
never touched is wrong by the third change, and a wrong diagram is worse than none because people trust it.
For something tiny, you may skip all of this and I won't argue. Keep them small, and ask the AI to update
them when the plan changes.

---

*The [judgment is human](ten-times-zero.md). The typing, by design, is not.*
