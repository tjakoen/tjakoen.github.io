---
title: "I Built a Game Map for Learning AI the Way I Learned It"
audience: [learn]
level: intro
subtitle: "A quest map with runes to collect and badges to earn, made from the notes I wrote while learning AI myself."
author: "Tjakoen Stolk"
status: PUBLISHED
type: note
date: 2026-12-04
readingTime: "~9 min"
tags: [ai, teaching, learn]
summary: >
  If you're a student or a junior who wants to learn to work with AI at your own pace, this is a place to
  start. I turned the notes I wrote while learning it into a game map: pick a quest, read it or listen to
  it, try one small thing, and collect runes (one idea each) and a badge for every region you finish.
  It follows the order I learned things in. Everything stays in your browser.
social: |
  Want to learn to work with AI, at your own pace, with no deadline and no account?

  I learned it by building things and writing down what happened. Notes are flat, so I turned them into a
  game map: pick a quest, read it or listen to it, try one small thing, and collect runes (one idea each)
  and a badge for every region you finish.

  It's a starting point for students and juniors, and I'm still learning too. Here is how it works:
socialImage: "/media/notes/how-the-learn-path-works-social-map.gif"
socialImageAlt: "A six second recording of the Learn path map on a first visit, held still: a pixel-art island with six regions, snow drifting and boats moving on the water, with the Learn AI with me panel, the search bar, the filter tabs and the map controls around it."
---

<a class="learn-quest" href="/learn"><svg class="learn-quest__icon" viewBox="0 0 9 8" width="45" height="40" shape-rendering="crispEdges" aria-hidden="true"><path fill="currentColor" d="M8 0h1v1H8zM7 1h1v1H7zM6 2h1v1H6zM5 3h1v1H5zM3 3h1v1H3zM4 4h1v1H4zM5 5h1v1H5zM3 5h1v1H3zM2 6h1v1H2zM1 7h1v1H1z"/></svg><span class="learn-quest__text"><strong>Learn AI with me</strong><small>Open the quest map and walk this path as an adventure</small></span><span class="learn-quest__go" aria-hidden="true">&#9654;</span></a>

I learned most of what I know about AI by building things and writing down what happened. The notes are
an honest record, and they are also flat. You read them, you nod, and a week later you couldn't tell me one
thing you took away.

> A note you only read is a note you will agree with and forget.

So I wanted to build something more fun, an interactive way for people to learn AI the way I did: by moving
through it, trying small things, and picking up ideas as you go. The result is a game map. As of December 4
it holds 27 quests across 6 regions, about five hours of reading in total, and you can walk through it in
whatever order you like.

It is meant as a starting point for students and juniors who want to learn to work with AI at their own
pace and in their own time. There is no schedule and no account. You can do one quest on a lunch break, leave it for
a week, and pick it up again, and your progress will be where you left it, in the same browser.

## Who made it, and why it is a game

I'm a teacher, and what I like making most is notes. I'm not a professional course maker and I'm not an AI
expert. I've been working with AI every day for about six months, and I wanted a place to share the
journey while I'm still on it. It's for students and juniors, which is the version of me from not long
ago, and probably you.

The game part is on purpose, and so is the pace. Learning something new is easier to keep up when there is
somewhere to go next and a small win at the end of each stretch, so the notes became quests, the ideas became runes you collect,
and the finished regions became badges. It's not a game with stakes. Nobody loses, and nothing is graded.
The fun is meant to get you to the next note, which is the part that teaches.

## A map you can wander

Each region is a stretch of the path. The Harbor covers the basics, Loop Forest is about working in loops,
Model Mines is about choosing and reading models, Guild Hall is about putting a team on AI work, GRAIN
Keep is about designing for an AI to operate, and the Summit holds the two arguments the rest rests on.
A small figure marks where you are, and a green tick marks a region you have finished.

<div class="live-fig live-fig--regions" data-live-figure="regions" data-surface="figure:regions">
<img class="regions-static__img" src="/media/notes/learn-tour-map.png" width="960" height="566" loading="lazy" data-lightbox
alt="The whole Learn path map: a pixel-art island with six regions, the Harbor in the bottom left, the Summit in the top right and a tiny figure standing near the Harbor.">
<table class="regions-static">
<caption>The map and its six regions, in the order the path visits them.</caption>
<thead><tr><th scope="col">Region</th><th scope="col">What it covers</th><th scope="col">Quests</th></tr></thead>
<tbody>
<tr><th scope="row">The Harbor</th><td>The basics. Where you start, and the longest stretch of the path.</td><td>1 to 13 (13 in all)</td></tr>
<tr><th scope="row">Loop Forest</th><td>Working in loops: plan, run, check, repeat.</td><td>14 to 17 (4 in all)</td></tr>
<tr><th scope="row">Model Mines</th><td>Choosing a model and reading what it says back.</td><td>18 to 20 (3 in all)</td></tr>
<tr><th scope="row">Guild Hall</th><td>Putting a team on AI work.</td><td>21 to 23 (3 in all)</td></tr>
<tr><th scope="row">GRAIN Keep</th><td>Designing so an AI can operate it.</td><td>24 to 25 (2 in all)</td></tr>
<tr><th scope="row">The Summit</th><td>The two arguments the rest rests on.</td><td>26 to 27 (2 in all)</td></tr>
</tbody>
</table>
</div>

*A tour of the map. Press Next to zoom in to the Harbor and follow the path region by region, and Previous to go back. The numbers are the quests inside each region.*

You can wander, or you can press Start at the Harbor and follow the order I would read them in, which is
close to the order I ran into the ideas myself. Both are fine. On a first visit, press Start.

## How you use it

```mermaid label="How a quest runs: you pick a quest on the map, choose Begin quest or Read the note only, the book opens with the note on the left and the Guide on the right, the Guide reads each stop and lights the sentence it is on, you try the small thing the stop ends with, and at the last stop the arrow offers the next quest and asks first."
flowchart LR
  Map["Pick a quest on the map"] --> Mode{"Begin quest or<br/>Read the note only"}
  Mode --> Book["Book: note left,<br/>Guide right"]
  Book --> Stop["Guide reads a stop,<br/>lights the sentence"]
  Stop --> Try["You try the<br/>small thing"]
  Try --> Next["Last stop: arrow offers<br/>the next quest, asks first"]
```

A quest is one of my notes, cut into short stops. Pick one and you get two choices.

- **Begin quest** opens a book with the note on the left and the Guide on the right. The Guide reads each
  stop aloud and lights the sentence it is on, so you can follow along or just listen.
- **Read the note only** gives you the page with no voice, for when you're on a train or just faster
  without it.

The controls are the ones you'd expect. There is play and pause, an arrow for the next line and the
previous one, a speed button and a mute button, and the P, M and S keys do the first, the mute and the
speed if you'd rather stay on the keyboard. On a phone they sit in two tidy rows. At the last stop of a
quest the arrow offers the next quest and asks first, so a stray tap doesn't carry you off.

Each stop ends with a trial, which is the small thing to try. Write one sentence, draw one picture, run
one check. You tick it yourself. Nothing can check that you did it, so the only person you can fool is you.
Covering every line of a stop, by listening or by reading it in the note, ticks the trial for you, and
clicking Next line through a stop in a few seconds does not count, because a line only counts once it has
stayed on screen long enough to read.

<figure class="shot">
  <img class="shot__img" src="/media/notes/learn-book-runes.jpg" width="1788" height="1055" loading="lazy" data-lightbox
       alt="The questbook open over the map. The note is on the left with one sentence outlined, and on the right the Runes tab shows four collected runes with pixel icons, each with its name and the line it came from. Below are the objectives bar and the play controls.">
  <figcaption class="shot__cap">The book. The note is on the left, and the Guide, the Script and the Runes tabs are on the right.</figcaption>
</figure>

## Runes: the ideas you collect

Some lines in a note carry a rune. A rune is one idea from a stop, small enough to remember, and each one
has a small pixel icon of its own. You collect it the first time its line is played or read, which means
listening works, and so does reading the note and scrolling, so the voice is never a toll booth.

Why have them at all? Because I wanted you to leave with a handful of ideas, not a feeling that you read a
lot. Open a rune and the book tells you what it means in the Guide's words, and shows the line it came from and
the stop it belongs to. The Runes tab keeps the whole set, so a week later you can look at four words
and remember the paragraph. There are 55 of them across the path right now, and a rune is worth 25 XP.

<figure class="shot">
  <img class="shot__img" src="/media/notes/learn-rune-card.jpg" width="1788" height="1055" loading="lazy" data-lightbox
       alt="A card over the book titled Rune earned, for the rune Builders Not Coders. It shows a pixel icon, a paragraph under What it means, the line it came from under From the note, the stop it belongs to, and plus 25 XP.">
  <figcaption class="shot__cap">Opening a rune shows what it means, and the line it came from.</figcaption>
</figure>

XP is the other half of keeping score. A finished stop pays 100 XP and a rune pays 25, and the totals move
you up through five levels.

| Level | Name | XP needed |
|---|---|---|
| 1 | Newcomer | 0 |
| 2 | Apprentice | 200 |
| 3 | Journeyman | 600 |
| 4 | Adept | 1200 |
| 5 | Master | 2400 |

XP is a way to see how far you have walked. It doesn't prove anything, and I'd rather say that than dress
it up.

## Badges: something to show for it

Finish every stop in a region and you earn its badge. There are six, one for each region, and the first one
is Walks the Harbor, which takes 13 quests, 38 stops and 26 runes.

<figure class="shot">
  <img class="shot__img" src="/media/notes/learn-badge-page.jpg" width="1788" height="1055" loading="lazy" data-lightbox
       alt="A badge page titled Walks the Harbor with a green medal, earned by a student named Sam in December 2026. The left column shows 38 of 38 stops, 150 of 150 steps and 26 of 26 runes, plus what the badge means and what it takes. The right column lists the runes they learned, grouped by quest, each with its pixel icon.">
  <figcaption class="shot__cap">A badge page. The name here is made up, and so is the progress behind it.</figcaption>
</figure>

A badge page says who earned it and in which month, what the region means, and what it took. The right
side lists the runes that person collected, grouped by quest, and anyone looking can open one to see the
idea. That's the part I care about. A badge that says "finished" tells you nothing, and a badge that shows
the ideas the person actually met tells you something.

You can copy a short link to your own badge and send it to anyone. It opens without an account, because
the link itself carries what the page needs. I'll be honest about the limit, though. A static site has no
secret to sign anything with, so a badge is self-reported. Anyone could write a link by hand, and the page
says so. It's a way to show your work and not a certificate, and I made that call on purpose.

## Your progress stays with you

Your progress, level and badges live in your browser. You can save them to a file or to a short code and
load them on another device. I don't have accounts, and I can't see what you've done.

## About the voice

The Harbor is in my own voice. I read all 150 lines into a microphone, about 36 minutes of it, and when I
was done I asked myself whether I really wanted to do that for every quest after it. I didn't. So the rest
is read by a free voice clone I made on my laptop from those recordings, and the Guide shows a robot head
and a label whenever you're hearing it. Getting it to run was its own small adventure: the model slowly ate
memory with every line until it hit 38 GB and the Mac started swapping, so the job now restarts itself every
few lines. It's not the best quality, and I'd rather you hear that from me. The mute button is there for
exactly that reason.

## What I haven't shown

I haven't shown that listening teaches better than reading. I like it, and the path works either way, but
that needs real learners and I haven't asked them. I've checked it at phone width in a browser and not on a
spread of real phones. The counts here are a snapshot of December 4, and they will grow. If something looks
broken or reads wrong to you, tell me, because that's how it gets better.

## Your turn

Here is the challenge, and it is a small one. Open the map, press Start at the Harbor, and do the first
quest. Read it or listen to it, and then try the one small thing it ends with. That is all. Don't plan a
course or promise yourself a week of study. Do one quest, collect the first rune, and see whether you want
the next one.

I didn't learn AI in a straight line, and you don't have to either. Take the quests at the speed that suits
you, skip the ones that don't, and come back when you're ready. What I want you to leave with is not a
finished map. It is a few ideas you can say in your own words, and one small thing you built because of
them. The path starts at the Harbor, so go and take the first step.

---

*The [judgment is human](ten-times-zero.md). The typing, by design, is not.*
