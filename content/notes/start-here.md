---
title: "I'm Six Months In, Not an Expert, and I Built This Whole Path With AI"
audience: [learn]
level: intro
subtitle: "A guided path for students and juniors who use a chat assistant and have never built their own AI loop. It is my notes, in order, from someone who is still learning too."
author: "Tjakoen Stolk"
status: PUBLISHED
type: note
series: harbor
seriesOrder: 1
date: 2026-11-27
readingTime: "~11 min"
tags: [ai, workflow, teaching]
summary: >
  A short welcome to the Learn path, and who I am if we have not met. I am about six months into working
  with AI every day, I am not an expert, and most of this path was built in two days by talking to an AI. The Guide reads the Harbor in my own voice. It is for students and juniors
  who already know some programming and want to build their own AI workflow. I share how I work, you try
  things and make your own version, the first step is the free Claude Academy lessons, and you build one
  small project along the way: your portfolio, with an AI roadmap page.
social: |
  I'm six months into working with AI every day and I am not an expert.

  I built most of a whole learning path in about two days, by talking to an AI and writing notes.

  If you're a student or junior who uses ChatGPT and wants to build your own AI workflow, I wrote the
  ramp I wish I'd had. Start at the harbor:
socialImage: "/media/notes/start-here-social.png"
socialImageAlt: "A card from the Harbor path of Learn AI with me, titled I'm Six Months In, Not an Expert, and I Built This Whole Path With AI, with the line: I'm six months into working with AI every day and I am not an expert."
updated: 2026-12-03
changelog:
  - "2026-12-03 | Added why I made this, how the path works and how to use it, and said the voice clone for the rest runs on my own laptop and is not the best quality."
  - "2026-12-03 | The Guide now reads the whole Harbor in my own voice, and reading the note earns objectives and runes without playing it."
  - "2026-12-03 | Added that the notes past the Harbor will be read by an AI voice, labelled on screen, because I have not recorded them."
---

I'm going to say what I'm not first, because it saves us both some time. I'm not an AI expert. I have
no doctorate, no research lab and no title that makes me an authority on any of this. About six months
ago I started working with AI every day, and I haven't really stopped since.

Here is the part that still surprises me. Most of the learning path this note belongs to, the map, the
lessons, the notes in order, I built in about two days. I did it by talking to an AI, writing things
down, and reading what came back before I let any of it ship. The polish took longer. I want you to be
able to do that too. That's the whole reason this exists.

This isn't a tutorial or a step-by-step guide. It's my journey so far, the ideas I picked up, and an
invitation to make your own version. Where you disagree with me, good. Tell me what you did instead.

## Who I am, in case we haven't met

If you found this from a link, here's the short version. I'm Tjakoen. People call me TJ. I'm an engineering manager at
Career Team, where I lead a group of engineers and product specialists, and I teach software engineering
part-time at my alma mater, Holy Angel University, a couple hundred students a term. Most of my nine years in software went into
growing engineers and shipping products from nothing, which in practice is a lot of reading other
people's code and finding the problems politely. I'm also Filipino and Dutch, which explains nothing
here, but people ask.

The AI part is newer: six months, daily. I care about it because I've spent years trying to make two jobs
fit into one life, and this is the first thing that really helped. My [About page](/about) has the rest,
and I'd encourage you to check who's talking before you trust me.

## Why I made this

I'm a teacher at heart, and what I like making most is notes. Writing something down so another person
can pick it up is the part of teaching I never get tired of. The people I make them for are juniors and
students: the version of me from not long ago, and probably you.

I'm not a professional course maker, and I'm not an AI expert. I'm learning this as I go, like you, and
I wanted a place to share the journey while I'm still on it. This path is that place. It's my notes, set
out in an order you can follow, with a map and a Guide so it feels like a walk and not a pile.

## Why I started over

My notes were written for people who already know the vocabulary. I'd say harness or loop or session
as if everybody had been in the room when I learned them. If you were new, the first note on this site was
a wall. So here's a short ramp in front of it: the basics, in plain words, before the deeper notes start.

```mermaid label="The learning path as a line of six places, in order of difficulty: Harbor, Loop Forest, Model Mines, Guild Hall, GRAIN Keep and Summit. The Harbor comes first and holds the basics and Claude Academy. The Summit comes last and holds the deep technical notes."
flowchart LR
  H["Harbor<br/>basics, start here"] --> L["Loop Forest"] --> M["Model Mines"] --> G["Guild Hall"] --> K["GRAIN Keep"] --> S["Summit<br/>the deep technical notes"]
```

*The path as a line of six places. The Harbor comes first, then the mainland in order of difficulty, ending at the deep technical notes.*

## Who this is for

You're probably a student in your third or fourth year, or a junior just starting out. You use ChatGPT
or something like it, you've never set up your own AI workflow, and you're not sure where you'd begin.

I'm assuming you know some programming (front end, back end, the usual web stack, JavaScript, React,
Next) and can use git and GitHub. I won't teach those here. Keep learning them while you read this. AI is
a reason to learn them harder, not a way to skip them. If you can't read the code it hands you, you can't
tell when it's wrong, and telling when it's wrong is most of the job.

## Builders, not coders

What I enjoyed about programming was never the typing. It was building: taking something that didn't
exist, deciding what it should be, and watching it stand up. The code was how I got there.

So I'd like you to see yourself as a builder. Think of an architect and a bricklayer. Both matter.
The architect decides what the building is, where the weight goes and what would make it fall over.
You can hand the bricklaying to an AI. You can't hand it the drawing, because it can't think for you.

> You can hand the bricklaying to an AI. You can't hand it the drawing.

```mermaid label="The builder decides what to make, the AI does the typing, and the builder checks the result against the drawing."
flowchart LR
  Draw["You decide and draw"] --> Build["The AI types"] --> Check["You check and explain"]
  Check --> Draw
```

There's a second line I care about. Plenty of people ship what they don't understand and can't fix. I call
that blind vibe coding. I'm after the orchestrator, who decides what gets built, checks each step, and can
explain and repair the result. [Ten Times Zero Is Still Zero](ten-times-zero.md) is where I claim the
word vibe coder anyway, with one word in front: professional.

I won't promise this makes you employable, or fast, or finished. It's a way of looking at the work.

## What you'll find here

The path starts at the Harbor, an island of its own, with short notes on the basics. After that you
cross to the mainland, where the notes run from easy to deep. Each note is cut into short stops. You can
read them yourself or play the Guide alongside the note. Each stop has a small thing to try, and each
quest ends with an optional step for the project. Do it, or try something different with the idea.
Either way, that's where it sticks.

The Guide reads each stop to you, and for the whole Harbor it's my own voice. I recorded every line,
about 36 minutes of me talking, as of December 3. The words type out as I say them, and you can pause,
change the speed or mute it. At the last stop of a quest the arrow takes you on to the next one, and
asks first, so a stray tap doesn't move you.

I haven't recorded everything. After the Harbor I asked myself whether I really wanted to keep doing
this, reading my own notes into a microphone one line at a time. So the notes past the Harbor are
getting a voice clone instead, made on my own computer from my recordings. Getting it to work turned out
to be its own challenge, and a fun one to solve. I was never a fan of AI voices, but it was worth a try,
and I don't mind how it sounds. It's a free model running on my laptop, so it isn't the best quality,
but it means the whole path can be heard. When it's there, the Guide says so on screen, with a robot
head and a label, so you always know which voice you're hearing. The words are the same either way.

<figure class="shot" aria-label="The Learn map, from the Harbor to the mainland quests">
  <img class="shot__img" src="/media/notes/learn-map-light.png" loading="lazy"
       style="content:light-dark(url('/media/notes/learn-map-light.png'),url('/media/notes/learn-map-dark.png'));width:100%;height:auto"
       alt="The pixel-art Learn map with Harbor on its own island, numbered quests on the mainland, and the route in the guide panel.">
  <figcaption>Start in the Harbor. The numbered stops carry you through the mainland.</figcaption>
</figure>

The path reads in two halves. The first is for students and builders, and the second is for people who
lead teams or work at senior level. It's one map, so cross over whenever you like. The last Harbor note
says more about where the road splits.

You don't have to play the Guide to make progress. Scrolling the note counts too. When a line's
paragraph has stayed on screen long enough to read, that line earns its objective and the rune that goes
with it. Flick past and you earn nothing.

Your progress saves to a file you keep. It's self-reported, which means nothing here can check that
you did the work, so the only person you can fool is yourself.

And before any of it, one stop outside this site. The free lessons at
[Claude Academy](https://academy.claude.com) cover the basics of working with Claude, and this path
assumes you've done them. What I show works with any harness, from Claude Code to Codex to DeepSeek. If
one isn't working the way you want, work with the AI to make it work. That's an honest answer even if you
don't yet know what it means. You'll learn by doing it.

## How it works

Every note on the path is a quest, and every quest is cut into short stops. The Guide reads a stop to you
line by line and lights the sentence it's talking about on the page, so you can follow along or just
listen. Some lines carry a rune, one idea worth keeping. Each stop ends with a small thing to try, and the
runes and badges you earn are saved in your browser.

```mermaid label="How a note becomes a quest: the note is cut into short stops, the Guide reads each stop, you try the small thing it ends with, and the runes and badges you earn are saved in your browser."
flowchart LR
  Note["A note"] --> Stops["Short stops"] --> Guide["The Guide reads"] --> Try["You try it"] --> Keep["Runes, saved"]
```

The goal is not for you to finish a map. I'd like you to leave with your own way of working with AI,
built from things I tried and you changed, and one small project that shows it. That is the whole reason
every stop ends with something to do.

## How to use it

1. Open the map and pick a quest. Start at the Harbor. The numbered pins run in order, and the first one
   is this note.
2. Press Begin quest to open the book, with the note on the left and the Guide on the right. If you only
   want the note, press Read the note only.
3. Play the Guide, or just read. Play, pause and the line arrows sit at the bottom, next to a speed button
   and a mute button. The words type out as the Guide says them, and the sentence it's on lights up in the
   note. The other tabs show the script, your runes and the sources.
4. Do the small thing at the end of the stop, then tick its trial yourself. Every line you hear or read
   earns an objective, a rune earns a little more, and your level climbs as you go. It's all self-reported.
5. Move on when you're ready. At a quest's last stop the arrow offers the next quest and asks first. Your
   progress stays in this browser, and you can save it to a file or a short code to take somewhere else.

## What you'll build along the way

One small project runs through the Harbor: your portfolio. If you already have one, you'll add to it. If
not, start with a blank page and one heading, then add the roadmap as you go. A single static page is
enough, and you can host it free on GitHub Pages.

Its centerpiece is an AI roadmap page: one entry per lesson, in your own words, about what you learned
working with AI. It's also a home for your certificates and badges, including the Claude Academy ones you've
earned. In Learn, a rune marks one idea worth keeping, such as the difference between laying bricks and
deciding what to build. The runes you pick up tell the story of what you learned on the way to a region
badge. You earn the badge by finishing the region's stops. I'm still learning too, and these are
self-reported milestones. The work on your roadmap is what someone else can see for themselves.

<figure aria-label="The builder rune and the Harbor badge">
  <img src="/media/notes/learn-rune-builder.png" width="84" loading="lazy" alt="The pixel-art Builders, not coders rune">
  <img src="/media/notes/learn-badge-harbor.png" width="84" loading="lazy" alt="The pixel-art Walks the Harbor badge">
  <figcaption>A rune remembers one idea. The Harbor badge tells what you learned across the region.</figcaption>
</figure>

```mermaid label="The Harbor project: start with a portfolio, add a roadmap, record what you learned, and link to evidence."
flowchart LR
  Portfolio --> Roadmap --> Entry["What I learned"] --> Evidence["Work someone can open"]
```

Once your roadmap is online, use **Add evidence** on a quest's project card to open your guild card.
Paste the public URL of the roadmap and save it. If the page is still on your machine, come back when
there's a link someone else can open.

The design and the words are yours. I won't design it or write it for you. I'll guide, you fill in the
blanks, and later we'll get into design systems so it can look like you. Make it a timeline, a zine, a
game, whatever fits. My starter and my stack are suggestions. And because it's public, keep your keys,
passwords and personal details out of it, and claim only what you really learned.

## Build your own, don't copy mine

What I do works for me. I'm not promising it works for you, and I'm not telling you this is the way.
I'm not the one writing the standards. I'm one of the people reading what others do and working out
what fits, and now I'm sharing what I landed on.

I showed my team what I was doing. Most of the juniors now have their own Claude-built dashboard for
managing their work, and no two look alike. It's a bit messy and it isn't standard. That's fine. Team
standards are a later job, and each of them built something that fits how they think. [Show Them the
Board](show-them-the-board.md) tells that story.

So copy what's useful, change the rest, and ask your AI to explain anything you don't follow. It's very
good at teaching you what other people built. If you make something, tell me. Email me, message me on
LinkedIn, or use the contact page on my [portfolio](/mail). I'd like to see it.

## It's moving fast, and that's the good part

Six months in, this moves absurdly fast, and that can be scary. It's also what makes it exciting. A student
with an idea and an afternoon can build something real now. It might also help your job search: when
someone asks in an interview how you work with AI, you can go deep. I can't promise that gets anyone
hired. I can say it's the direction I see the industry going.

```mermaid label="Six months of learning: from basic Claude prompts to working with AI daily and building the Learn path."
flowchart TD
  Before["Six months earlier: basic Claude prompts"] --> Daily["Daily practice: build, check, adjust"] --> Now["At the time of writing: built the Learn path"]
```

Keep your phone close. When an idea shows up, write it down, then hand it to your AI to plan. I'll show
you how I do that later in the path.

## Where to start

Go to Claude Academy first if you haven't. Then come back for the first Harbor note, about the strange
new teammate you've just been handed.

I'm still learning this. You can be better at it than I am, and you probably will be, if you keep
going. I just started a little earlier.

---

*The [judgment is human](ten-times-zero.md). The typing, by design, is not.*
