---
title: "I Read 150 Lines Into a Microphone, Then Asked Myself If I Wanted To Keep Going"
audience: [learn]
level: intro
subtitle: "How the Learn path works, why I built it, and why the Guide has two voices, one of them a free clone made on my own laptop."
author: "Tjakoen Stolk"
status: DRAFT
type: note
date: 2026-12-03
readingTime: "~6 min"
tags: [ai, teaching, learn, voice]
summary: >
  The Learn path is a map of my notes, each one cut into short quests that a Guide reads aloud while it
  lights the sentence on the page. You pick a quest, listen or read, try the small thing at the end, and
  leave with your own way of working with AI and one small project. I recorded the Harbor in my own voice,
  and the rest is read by a free voice clone made on my laptop, which is labelled on screen because it is
  not the best quality.
social: |
  I recorded 150 lines of my own voice for a learning path. About 36 minutes. Then I asked myself whether
  I really wanted to keep doing that.

  So the rest of the path is read by a free voice clone, made on my own laptop from my recordings. It is
  not the best quality, and the Guide says so on screen, with a robot head and a label.

  If you are a student or a junior and want a map of notes you can listen to, here is how it works and why
  I made it:
socialImage: "/media/notes/how-the-learn-path-works-social.png"
socialImageAlt: "A card titled How the Learn path works, showing two lines side by side: The Harbor, in my own voice, and Everything after, a free clone made on my laptop and labelled on screen."
---

I read 150 lines into a microphone, and when I was done I asked myself whether I really wanted to do it
again. That is about 36 minutes of me talking to a laptop, one sentence at a time, as of December 3.
Everything else in this note follows from the answer.

## What this thing is

The Learn path is a map of my notes. Each note is a quest, and each quest is cut into short stops. You open
the map, pick a quest, and a book opens with the note on the left and the Guide on the right.

I'll be honest about who made it, because it decides how much to trust it. I'm a teacher, and what I like
making most is notes. I'm not a professional course maker, and I'm not an AI expert. I'm learning this as I
go, and I wanted a place to share the journey while I'm still on it. It's for juniors and students, which
is the version of me from not long ago, and probably you.

## How you use it

```mermaid label="How a quest runs: you pick a quest on the map, choose Begin quest or Read the note only, the Guide reads each stop and lights the sentence it is on, you try the small thing the stop ends with, and at the last stop the arrow offers the next quest and asks first."
flowchart LR
  Map["Pick a quest on the map"] --> Mode{"Begin quest or<br/>Read the note only"}
  Mode --> Book["Book: note left,<br/>Guide right"]
  Book --> Stop["Guide reads a stop,<br/>lights the sentence"]
  Stop --> Try["You try the<br/>small thing"]
  Try --> Next["Last stop: arrow offers<br/>the next quest, asks first"]
```

Press Begin quest and the Guide reads each stop to you and lights the sentence it is on, so you can follow
along or just listen. Press Read the note only and you get the page without the voice. There is play and
pause, arrows to move line by line, a speed button and a mute button. At the last stop of a quest the arrow
offers the next quest and asks first, so a stray tap does not carry you off.

Some lines earn an objective, and some carry a rune, which is one idea worth keeping. You earn them by
listening, or by reading and scrolling the note, so the voice is never a toll booth. Each stop ends with a
trial, the small thing to try, and you tick it yourself. Nothing can check that you did it, so the only
person you can fool is you.

Your progress, your level and your badges stay in your browser. You can save them to a file or a short
code and take them somewhere else.

## What I want you to leave with

Not a finished map. I want you to leave with your own way of working with AI, built from things I tried and
you changed, and one small project that shows it. That is the whole reason every stop ends with something
to do. A note you only read is a note you will agree with and forget.

> A note you only read is a note you will agree with and forget.

## The part where I recorded it myself

The Harbor is the first island, the short notes on the basics, and I recorded all of it in my own voice. I
built a small recorder for it, with a teleprompter that shows one sentence at a time, so I could read the
way I would talk.

The recording was the easy part and the clean-up was not. Two things went wrong in ways I only found by
listening.

The first was the room. I ran the loudness step first, which levels the whole take, and it lifted my quiet
room's noise by about 6 dB, so a clean take sounded ambient. The fix was to put a noise gate before the
levelling, so the pauses are shut before anything gets louder. Order mattered more than any setting.

The second was my own thumb. Every take started with the thump of the key I pressed to begin, and then a
second small bump when I let go. The clean-up now finds that shape and cuts it, and leaves a take alone
when it starts straight into speech. I wrote a test for it using real takes, which is a sentence I never
expected to type.

There was a quieter surprise too. Across the lessons my reading pace drifted from about 167 words a minute
to about 214. That is a snapshot of my own recordings, and I did not notice it while I was reading. My pace was
not the same person from the first lesson to the last.

## Then I asked myself the question

150 lines in, I stopped and asked whether I really wanted to keep doing this. Reading my own notes into a
microphone, one line at a time, for every quest on the path, was a lot to sign up for, and the honest
alternative to a clone was a path that goes quiet after the first island.

I was never a fan of AI voices. That is a plain fact about me, and I would have said no to this a year ago.
But it was worth a try, and I don't mind how it sounds.

So the notes past the Harbor are read by a voice clone. It is free, it runs on my own laptop, and it was
made from my recordings. It is not the best quality, and I would rather you hear that from me than notice
it on your own.

## How the clone got made, and the 38 GB problem

Getting it to work was its own challenge, and a fun one. The voice model reads a line, writes a sound
file, and moves on. On my laptop, it also slowly held on to more memory with every line, until the model
had grown to 38 GB and the Mac started swapping to disk, and the job had to be restarted.
The fix was not clever. The job now restarts itself every few lines, so the memory never gets the chance to
grow.

```mermaid label="How a line of the Learn path becomes sound: the Harbor lines are my own recordings, cleaned with a noise gate before levelling and a cut of the key thump. The lines after the Harbor are generated by a free voice model on my laptop from those recordings, restarting every few lines to keep its memory in check. Either way the Guide labels which voice you hear."
flowchart TD
  Mic["I read a line"] --> Gate["Noise gate, then levelling"]
  Gate --> Cut["Cut the key thump"]
  Cut --> Own["Harbor: my own voice"]
  Cut -.-> Clone["Free voice model on my laptop<br/>(restarts every few lines)"]
  Clone --> Synth["Everything after the Harbor:<br/>the clone"]
  Own --> Label["The Guide says which voice<br/>you are hearing"]
  Synth --> Label
```

## Two voices, and which one you are hearing

| | My own voice | The clone |
|---|---|---|
| Where | The Harbor, 150 lines | Every quest after it |
| Made by | Me, one line at a time | A free model on my laptop, from my recordings |
| Quality | As good as my room and my reading | Not the best, and I say so |
| On screen | The Guide as usual | A robot head, the name Meccha-Tjakoen, and a label |

The words are the same either way. The label is there because you should always know which voice you are
listening to. I am not hiding the machine. A clone that passed as me would be a small lie about a thing I
care about, and I teach people to check what they are told.

The clone has finished reading every line of the path. That is 216 lines it made for the quests after the
Harbor, plus 23 alternate takes on lines I had already recorded. In the Harbor you can switch between my
voice and the clone's.

## What I have not shown

I have not shown that listening teaches better than reading. I like it, and the path works either way, but
that needs real learners and I have not asked them. The 36 minutes and the 150 lines are a snapshot of
December 3, and they will grow. And whether a clone that is not the best quality is good enough to carry a
lesson is a call each listener makes, which is the other reason the mute button is there.

I asked myself if I wanted to keep reading into a microphone. I didn't. So the Harbor sounds like me, the
rest sounds like my laptop doing an impression, and the Guide tells you which is which.

---

*The [judgment is human](ten-times-zero.md). The typing, by design, is not.*
