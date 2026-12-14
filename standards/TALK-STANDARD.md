---
title: TALK-STANDARD.md — the talk standard
summary: How a talk deck is built here - the page contract, the shape of a talk version of a note, what a slide may carry, how every slide gets a figure, how the questbook follows it, and which of it a test enforces.
when: >
  Read this BEFORE building or editing any file under view/pages/talks: a talk version of a note, a talk
  given to a room, or the generator that cuts one from a note. It owns the artifact (the page contract,
  the slide anatomy, the figure rule, the wiring the Learn questbook follows, the index listing);
  NOTE-STANDARD owns the rule that every note has one, FIGURES owns how a figure is drawn, and VOICE owns
  how the words read. Don't skip because a deck already exists to copy - the decks differ on purpose in
  what they say, and the parts that must not differ are the ones this file lists.
---

# 🍪 TALK-STANDARD.md: the talk standard

A talk is a note cut down to the size of a projector. It keeps the ideas and drops the paragraphs, and it
puts a picture where the note had a sentence about a picture. This file owns that artifact. [NOTE-STANDARD](NOTE-STANDARD.md)
owns the rule that every note ships with one, [FIGURES](FIGURES.md) owns how each figure is drawn, and
[VOICE](VOICE.md) owns how every word reads. Read them together, not instead of each other.

There are two kinds of talk on this site and they share a page contract but nothing else.

| Kind | Source | Listed under | Carries |
| --- | --- | --- | --- |
| Talk version of a note | A note in content/notes, cut down | Talk versions of notes | The note's own sections, in its own words. No date, venue or audience. |
| A talk given to a room | An event | Talks I have given | The words said in the room, the date, the audience, sometimes a PDF. |

A talk version is never an event. A talk given to a room stays under Talks I have given whether or not a
note sits behind it.

## The page contract

Every deck, of either kind, is one HTML file at view/pages/talks/<slug>.html and the slug is the address:
/talks/<slug>. A talk version uses its note's slug, so the note and the talk share a stem.

- The body carries the talk screen marker and the deck-only marker, so the deck owns the window and the page
  has no app shell. The deck is GRAIN's presentation organism, never a copy of it.
- The deck container carries the deck, hash and present markers, a minutes estimate, and a channel equal to the
  slug. The hash marker is what makes #7 open slide 7, which the index and the questbook both rely on.
- The bar at the top has one line: a link back to all talks and a link to the note. Nothing else.
- Each slide is a section with a data-title (the name in the grid and the presenter view) and a data-id that is
  unique in the deck.
- Every slide ends with speaker notes in a hidden list. The notes are what the presenter says, not the slide
  again.
- A talk version loads the embed script from /site/talk-embed.js. That script is the only thing that lets the
  questbook move the deck, so a talk version without it is broken even though it opens.

## The shape of a talk version

- **Length.** Six to eighteen slides. The estimate is a minute a slide, rounded up to an even number, and it stays
  within three minutes of the slide count. A note that wants more than eighteen slides is two notes, and the talk
  follows the note, not the other way. When a note has more sections than fit, the smallest ones are merged into
  the section before them and that slide lists both ids.
- **The arc.** A title slide that names the note and says in one line what it is for. A slide that shows the
  shape of the talk as a figure. One to two slides for each of the note's sections, in the note's order. A last
  slide that points to the note and, when the note is in a series, to the next one.
- **One idea a slide.** A slide has an eyebrow, a headline and at most one of: a list of up to five short
  lines, a figure, a pull quote. If it needs a second of those, it is two slides.
- **The eyebrow is the note's section.** It says where in the note this slide lives, in the note's own heading.
  The headline is the claim of that section, a whole sentence a person could say aloud.
- **Cut, never rewritten.** Every headline and every list line is a sentence or a clause of the note, trimmed
  to fit, or a label for a figure drawn from the note's own words. A talk may not argue anything the note does
  not. When the note is wrong, fix the note and the talk follows.
- **No paragraphs.** A line over twelve words is a headline, not a bullet. Anything the audience should read
  but not hear belongs in the note.

## Every slide has a picture

The reason a talk exists is that a figure can carry what a paragraph cannot. So:

- At least half the slides in a talk version carry a figure, and the slides without one are the title, a pull
  quote and the last slide.
- A figure is drawn from the note's own words, in one of five shapes: a flow of steps, a stack of levels, a
  loop, a comparison of two sides, or a single large number with its label. Pick the shape the section has,
  and do not draw a flow for something that is not a sequence.
- Every figure follows [FIGURES](FIGURES.md): the flow scaffold, theme tokens only, never a hex colour, one
  node filled with ink for the thing the slide is about, status carried by weight and not by hue. Nothing is
  red, because a deck is read on a projector in a bright room and red reads as an error.
- Every figure has an accessible name that narrates it, so a listener with a screen reader gets the sequence
  and not the word figure.
- A figure's labels are the largest type on the slide that is not the headline. Three to six nodes. A seventh
  node is a second figure.

## Words and type

- Headlines are a whole sentence and stay under ninety characters. A headline longer than that is trimmed at a
  clause or becomes the lede under a shorter label.
- Lines of a list stay under ninety characters and there are at most five. Fragments are staged in the stand
  alone deck and flattened in the questbook and on small screens, so one press always means one slide.
- No em dashes, no backticks, no emoji, money kept vague, in a headline as much as in a note. VOICE has no
  off switch on a slide.
- A talk is a document, not an app view, and is listed with the other documents in the layout test.

## Wiring to the questbook

A talk version is played in an iframe on the left page of the Learn book while the lesson's script plays on
the right. Three attributes make that work and every talk version carries all three.

- **Sections.** A slide lists the note section ids it comes from. The title slide and any slide cut from the
  text before the first heading use the id intro. When a lesson beat names a section, the book moves the deck
  to the nth slide that lists that section, where n is the number of beats already played for it, clamped to
  the last.
- **Lit phrase.** An element that a spoken line is about carries a data-lit with a phrase from the note. When a
  beat's quote and that phrase match, in either direction after the case and spacing are folded, the element is
  outlined with the book's own highlight. A figure is lit by its accessible name when the beat is a figure line.
- **Fallback.** A beat whose quote lights nothing still moves the deck, and the slide's headline takes the
  highlight. A slide never goes unlit because the wording drifted.

The deck must read the same inside the book as outside it: the controls collapse into the corner, the bar and
the presenter view are hidden, and arrow keys move one slide.

## Small screens

A deck is read on a phone as often as on a projector, so the sizes never assume a wide window. Below seven
hundred and sixty pixels, or five hundred and twenty tall, the type scales up, the dots hide, and the controls
become a centred row of tap-sized buttons. A figure scales with its slide and never scrolls sideways.

## The index

The talks index has two lists with a heading each. A talk version is one entry under Talk versions of notes:
the title of the note, a line of its slide count and minutes, the note's summary, and a link to read the note.
The slide count on the entry must equal the deck, and a test reads both. A talk of a DRAFT note is not listed
and carries a noindex marker, and it joins the list in the same commit that publishes the note.

## Making one

The generator cuts the deterministic part and the person does the rest.

```bash
bun tools/note-to-talk.ts <slug> --dry-run
bun tools/note-to-talk.ts <slug>
bun tools/note-to-talk.ts --all
```

The generator reads the note's sections, its lesson script when one exists, and writes the deck, the
speaker notes from the spoken lines, and the lit phrases from the beat quotes. It refuses to overwrite a
deck that was edited by hand unless told to. What it cannot do is judge: whether a headline is the real claim
of its section, whether a figure shape fits, and whether a slide says more than the note does. That is the
read before a talk is called finished, and the create-talk skill walks it.

## Polishing a generated deck

A judged fix goes in a polish file, not in the deck. The file is `content/talks/<slug>.json`, and the
generator applies it on top of every cut, so a recut keeps the fix. A deck built with one carries
`data-polished`. The file holds a `slides` object keyed by slide id (the section slug, which may be given in
full because ids are cut at forty characters). Each entry may set `head`, `quote`, `lede`, `eyebrow`, `title`,
`beats`, `notes`, `drop`, or `fig`. A figure is `{ "kind": "flow" | "cards" | "stat", "labels": [...], "emph": 0 }`,
and a stat takes `n` and `label` instead of labels. An entry that names a slide that does not exist stops
the run with an error, so a typo cannot pass silently. Recut with `--force` after editing the file.

## What is enforced and what is judged

| Rule | Enforced by |
| --- | --- |
| Every note has a talk at view/pages/talks/<slug>.html | tools/talks.test.ts |
| The page contract: markers, slide ids unique, notes on every slide, embed script | tools/talks.test.ts |
| Slide count between six and eighteen, and the estimate within three minutes | tools/talks.test.ts |
| At least half the slides carry a figure, and every figure has an accessible name | tools/talks.test.ts |
| No hex colour and no red in a figure | tools/talks.test.ts and tools/color-lint.ts |
| Every slide lists note sections that exist in the note | tools/talks.test.ts |
| Every lesson beat finds a slide for its section | tools/talks.test.ts |
| The index entry matches the deck, and a draft's talk is unlisted | tools/talks.test.ts |
| A headline is the real claim of its section | a reader, with the skill |
| A figure's shape fits the thing it shows | a reader |
| Voice | a reader, plus the voice lint on the page copy |
