---
title: "Close the Window and There Is a Room Behind It"
audience: [build]
level: intro
subtitle: "On vacation I decided my portfolio needed a 3D room, on a static site, with no framework and no 3D engine. It took three days, three coding models, four renderers and eleven pictures. The fourth renderer was the one the first model told me could not work."
author: "Tjakoen Stolk"
status: DRAFT
type: note
layout: timeline
date: 2026-12-01
readingTime: "~19 min"
tags: [ai, web-platform, stack, design]
summary: >
  How I built the Desk View on my portfolio, told from the git log and the chat transcripts. Pressing
  the close button zooms the live site out onto a monitor in a painted 3D room, with day and night.
  It is plain CSS 3D on a static GitHub Pages site: 432 planes, no WebGL, no canvas, and nothing
  loads until the click. The room was settled in a throwaway mockup and a painting of it, and the
  final build cuts its paint straight out of that painting. It took 58 commits over three days and
  three coding models. The first built it out of boxes, the second turned it into a parallax
  painting and then a WebGL scene, and the third got it done in CSS 3D after I corrected it twelve
  times in one morning. The lesson I paid for was that my own handoff prompt carried the wrong
  recommendation from one model to the next.
social: |
  Press the close button on my portfolio and the site does not close. The camera pulls back and the
  whole site turns out to be on a monitor, on a desk, in a room with a sleeping cat.

  It is a static site on GitHub Pages. No framework, no 3D engine, no WebGL. The room is 432 pieces
  of plain CSS, and none of it loads until you click.

  The room was not designed in code. I settled it in a throwaway mockup, had Gemini paint that
  mockup, and handed the painting to the build. The paint on every surface is cut out of it, face
  by face, and hung on flat planes.

  It took three days and three coding models, and I spent most of that time wrestling them. One built
  boxes. One built a sliding painting, then switched to WebGL when I complained. The third got
  there, after I corrected it twelve times in one morning.

  The part I did not expect: the worst advice in the whole build came from my own handoff prompt.

  #AI #WebDevelopment #CSS #BuildInPublic
socialImage: "/media/notes/close-the-window-find-a-room-social.png"
socialImageAlt: "A square card filled by the Desk View in daylight: a painted room with a wooden desk, an office chair, a bookshelf with a sleeping gray cat, a framed drawing, a monitor showing the portfolio, a steaming mug, a lamp and a curtained window. The title Close the window and there is a room behind it is written across the wall above the desk, and a line along the bottom reads 432 planes of CSS, no WebGL, eleven pictures of design."
---

Press the close button in the title bar of this site and the site does not close. The camera pulls
back instead, and the page you were reading turns out to be on a monitor, on a wooden desk, in a
room with a bookshelf, a plant and a cat asleep on top of the shelf. Click the lamp and it is
night. Click the screen and you are back in the page, scrolled exactly where you left it.

I decided this was necessary while I was on vacation, which tells you most of what you need to know
about how I take vacations.

<figure class="shot">
  <img class="shot__img" src="/media/desk-view/day.jpg" width="2880" height="1800" loading="lazy" data-lightbox
       alt="A warm painted room in daylight. In the middle is a wooden desk with three drawers, and on it a monitor showing the home page of this portfolio, a keyboard, a steaming mug, a stack of books and a shade lamp. An upholstered office chair stands in front of the desk on a shaggy rug. To the left is a bookshelf with a trailing plant and a gray cat curled asleep on top, a small framed drawing hangs on the wall under a string of fairy lights, and on the right a curtained window shows a leafy tree. A black dachshund sleeps in a dog bed in the corner.">
  <figcaption class="shot__cap">The Desk View by day. The monitor is not a picture of the site. It is the site, the same live page in the same tab, so a page with something moving on it keeps moving in the room.</figcaption>
</figure>

The idea came from two portfolios I kept going back to, [this one](https://github.com/henryjeff/portfolio-website)
and [edh.dev](https://edh.dev/), where the site lives inside a 3D scene. I wanted that feeling, and
I wanted it as proof. I have spent six months saying my design system and my little framework can
carry real work, and the two things I point at first are both flat: [the ant colony](the-site-has-ants.md)
that lives on this site, and the quest map on [/learn](/learn). Nobody has ever asked whether they
can do 3D. I wanted the answer to be yes anyway.

Three rules made it harder than copying the idea:

- **The site is static.** It is files on GitHub Pages. There is no server to lean on.
- **Vanilla first.** No framework and no 3D engine pulled in for one Easter egg. If the browser can
  do it natively, the browser does it, which is the same bet [I made for the whole site](the-browser-grew-up.md).
- **A visitor who never clicks pays nothing.** That pushed me toward CSS 3D and away from WebGL,
  before I knew whether CSS 3D could look like anything.

It took 58 commits across two repositories, six releases of the design system, three days and three
models. I went back through the git log, the run reports and the chat transcripts to write this,
and the transcripts are less flattering than my memory was.

### Three days, on one chart

<svg viewBox="0 0 620 250" width="100%" role="img"
     aria-label="Bar chart of the commits behind the Desk View over three days, split between the design system repository and the portfolio. November 28, built with Claude: 8 and 3, 11 in total. November 29, Codex overnight and then Fable: 5 and 3, 8 in total. November 30, Fable: 26 and 13, 39 in total. 58 commits in all."
     style="max-width:560px;height:auto;font-family:Georgia,'Times New Roman',serif;
            --paper:#faf7f1;--edge:#e6ddd0;--ink:#2b2b2b;--muted:#6b6259;--bar:#cbc1b3;--accent:#d97757"
     xmlns="http://www.w3.org/2000/svg">
  <rect x="0.5" y="0.5" width="619" height="249" style="fill:var(--paper);stroke:var(--edge)"/>
  <text x="28" y="30" style="fill:var(--muted);font-size:15px">Commits behind the Desk View, per day</text>
  <rect x="330" y="19" width="12" height="12" style="fill:var(--ink)"/>
  <text x="348" y="30" style="fill:var(--muted);font-size:12.5px">design system</text>
  <rect x="450" y="19" width="12" height="12" style="fill:var(--bar)"/>
  <text x="468" y="30" style="fill:var(--muted);font-size:12.5px">portfolio</text>
  <text x="28" y="66" style="fill:var(--ink);font-size:14px">Nov 28 · Claude builds it out of boxes</text>
  <rect x="28" y="76" width="78" height="20" style="fill:var(--ink)"/>
  <rect x="106" y="76" width="29" height="20" style="fill:var(--bar)"/>
  <text x="143" y="91" style="fill:var(--muted);font-size:12.5px">11</text>
  <text x="28" y="124" style="fill:var(--ink);font-size:14px">Nov 29 · Codex overnight, then Fable</text>
  <rect x="28" y="134" width="49" height="20" style="fill:var(--ink)"/>
  <rect x="77" y="134" width="29" height="20" style="fill:var(--bar)"/>
  <text x="114" y="149" style="fill:var(--muted);font-size:12.5px">8</text>
  <text x="28" y="182" style="fill:var(--ink);font-size:14px">Nov 30 · Fable: the chair, the speed, the night</text>
  <rect x="28" y="192" width="253" height="20" style="fill:var(--ink)"/>
  <rect x="281" y="192" width="127" height="20" style="fill:var(--bar)"/>
  <text x="416" y="207" style="fill:var(--muted);font-size:12.5px">39</text>
  <text x="28" y="238" style="fill:var(--accent);font-size:13px">The quiet day in the middle is the one where the renderer changed three times.</text>
</svg>

*Commits are a snapshot from the two repositories, and they undercount the middle day on purpose:
most of what happened on Nov 29 was thrown away before it was committed.*

## Nov 28 · It shipped the first night and looked like a box

I started in Claude, and my first message said what the whole thing was for:

> I did a lot of 2d and I wanna show that my framework and design system can support 3d

We went through several rounds of mockups before any of it touched the repository. Then it went quickly. The
first commit in the design system is at 20:52, the release that ships it is 41 minutes later, and
the portfolio commit that wires it in is titled *Add a Desk view button that zooms the app window
out onto a 3D desk*. By 21:51 it was merged.

The hard part was already right that first evening, and it stayed right through everything after.
The page is one live node. It is never cloned, never screenshotted and never moved into an iframe.
The zoom is one camera move over the real page, so your scroll position, a half-typed form and an
open tab all survive the trip out and back. That idea came through three models untouched.

The look did not survive at all. What went live that night was a monitor on a long block, with a
lamp beside it. I told Claude twice that the block looked like it was floating, and a few messages
later I was calling it the giant rectangle desk.

<figure class="shot">
  <img class="shot__img" src="/media/desk-view/first-night.webp" width="1280" height="800" loading="lazy" data-lightbox
       alt="The first version of the Desk View: a dark-framed monitor on a pale stand standing on a beige floor, with a keyboard lying flat in front of it, a soft shadow under the base and nothing else in the frame. The monitor shows the portfolio's home page. A light and dark toggle and a zoom in button sit in the top right corner, and a caption at the bottom reads that the page is live and non-interactive.">
  <figcaption class="shot__cap">The first room, such as it was. A correct monitor, a keyboard on the floor, and a beige nothing behind it.</figcaption>
</figure>

It was correct, and it had the charm of a floor plan. The geometry was never the problem.

## The room came from a picture

I could not describe the room I wanted, and I had been handing models a description and asking them
to invent a look out of words. Words are bad at that. So I went and found a picture: a stock device
mockup, a monitor on a low plinth, sunlight across a wall, a curtain shadow, and the words YOUR
DESIGN HERE where my site would go.

<figure class="shot">
  <img class="shot__img" src="/media/desk-view/first-reference.webp" width="740" height="494" loading="lazy" data-lightbox
       alt="A stock device mockup: a slim silver monitor on a low white plinth, in a pale room with strong diagonal sunlight and curtain shadows across the wall behind it. The screen is blank white with the words YOUR DESIGN HERE in large black type, a horizontal rule, and the words Device Mockup and Customizable Color Option at the bottom.">
  <figcaption class="shot__cap">The first reference. A stock mockup, borrowed, placeholder text still in it. It is the most ordinary version of the idea, and it moved the work further than hours of description.</figcaption>
</figure>

I am not embarrassed by that. I am slightly embarrassed by how much it helped. A screen, in a room,
with light on the wall. I had been describing a desk and a lamp for hours, and it had not occurred to
me to start from the plainest version of the thing and work outward.

Claude rebuilt the scene against that picture. Still line art, still the site's own tokens, but now a
real desk in a real room, a window with blinds, and light falling where light would fall.

Then I asked for cozy in one line: a bookshelf with a cat on top, things on the desk, warm light.
What came back had a shelf, a trailing plant, a mug with steam, framed art, fairy lights and a rug,
and the cat had a tail that flicked.

<figure class="shot">
  <img class="shot__img" src="/media/desk-view/flat-room.webp" width="1400" height="438" loading="lazy" data-lightbox
       alt="Two screenshots of the same mockup room side by side, day on the left and night on the right. Both show a room with a wooden desk and drawers, a monitor showing the portfolio, an office chair, a tall bookshelf with a black cat sitting on top, a framed picture, a plant, a mug and a desk lamp, a window on the right, fairy lights across the wall and a rug on the floor. The night half is the same room in warm brown light.">
  <figcaption class="shot__cap">The cozy mockup, day and night. Nothing in it is photographic and all of it is a place. It was a single HTML file, thrown away by the next message, and it settled the room.</figcaption>
</figure>

It was better, and it was still nowhere near the picture in my head. The mockup was a room built from
line drawings, and what I wanted was a room that had been painted. So I took that mockup to Gemini
and asked it to paint the thing, by day and by night.

<figure class="shot">
  <img class="shot__img" src="/media/desk-view/reference-day.jpg" width="2000" height="1493" loading="lazy" data-lightbox
       alt="The painted reference for the room: a soft painted room in daylight with a wooden desk and drawers, an upholstered office chair with curved arms, a monitor, a bookshelf with a trailing plant and a black cat sitting on top, a framed print, a shaggy rug and a curtained window. The text on the monitor is garbled, as generated images tend to be.">
  <figcaption class="shot__cap">The painted reference, which is the mockup's composition with the line art taken away. This is the one I gave every model after this, and it was only ever meant to set the look.</figcaption>
</figure>

Eleven images in all, from the first screenshot of the empty room to the WebGL room the next
morning. They are the design record for this note, and the painted one is the specification. The
shelf, the cat, the fairy lights, the window on the right, the steam over the mug: none of that was
decided in CSS. By the time a model touched the geometry that shipped, the room was already a
picture and the only open question was how to build it.

Which is my own rule, and it took me two sessions to notice I was allowed to follow it. Design
before build. Iterate on paper, then type. The mockup was the paper. I had been treating the chat as
the paper, and a chat gives you a build, not a design. [I have written about this before](draw-it-before-the-ai-builds-it.md),
and I still broke it: the drawing was supposed to come first, and I only found out why after two
models had built the wrong room.

Then I sent all three references to Claude. My usage was nearly gone by then, and my message with the
images ends *We're running out of tokens so just make me a prompt*. Claude wrote a handoff for the
next model. It wrote a careful one, with a section called *What I learned building the CSS 3D version
(do not repeat)*. The first lesson on the list said CSS 3D boxes cannot reach a painted, soft look,
and to stop pushing them toward it. The recommended approach, a few lines down, was *layered
illustration with parallax, not geometry*.

I pasted that into Codex without arguing with it. Keep it in mind, because it is the most expensive
paragraph in this story.

## Nov 29, overnight · Codex did what the prompt said

Codex read the handoff and built what it recommended: the room as painted layers that slide a
little when you drag. It took about half an hour of work, the tests passed, and the report was
thorough about frame rates.

It looked like a backdrop with furniture placed in front of it. Here is what I typed over the
next hour, typos included, because the typos are part of the record:

> wont those 2d elements not work well with 3d?

> I thought you would 3d model?

> it also isnt 3d, just a cheap parralax

> Cant we make it truly 3D? The whole point of this is to feature that the portfolio can do 3d

That last message is the first time Codex heard why I wanted the thing. I had said it to Claude in
the first message of the first session, and the handoff prompt between them carried the desk, the
cat and the lamp and left the reason behind. Codex agreed at once, and then overcorrected. What came
back was a render: real depth, the light falling across the desk, the actual page on the monitor.

<figure class="shot">
  <img class="shot__img" src="/media/desk-view/codex-target.webp" width="1440" height="900" loading="lazy" data-lightbox
       alt="A rendered room in warm daylight: a wooden desk with three drawers, a gray upholstered office chair in front of it, a monitor showing a page titled TJ's Desk, a bookshelf on the left with a trailing plant and a black cat lying on top, a framed picture on the wall, a lamp, a mug and a stack of books, a curtained window with a tree outside on the right, and a shaggy rug. The surfaces are smooth and three-dimensional rather than painted.">
  <figcaption class="shot__cap">The render that came back when I asked for real 3D. It is the most accomplished picture in this note, and it is the direction I did not want.</figcaption>
</figure>

I did not want it. It is the room as a renderer sees it, and I wanted the room as an illustrator
sees it. I could not say that sentence yet, which is why the twelve minutes after it went the way
they did.

Then it built the room out of textured meshes in WebGL.

<figure class="shot">
  <img class="shot__img" src="/media/desk-view/webgl-attempt.webp" width="1440" height="1080" loading="lazy" data-lightbox
       alt="The WebGL attempt: a flat-shaded 3D room with a plain orange-brown desk and drawers, a blocky brown office chair, a gray monitor showing the portfolio, a low bookshelf with a dark cat lying on top, a wall cabinet, a simple lamp and a window with rounded green hills outside. It has real depth and none of the painted softness of the reference.">
  <figcaption class="shot__cap">The WebGL version. It really is 3D, and it is made of the same shapes as the render above.</figcaption>
</figure>

It was real 3D, and it was the wrong answer twice over. It looked nothing like the reference, and
on a slowed-down processor the entry sampled 13 frames a second. The bigger problem was that it
proved the opposite of my point. A WebGL scene shows that WebGL can do 3D, which nobody doubted.
I wanted to show that my own stack could, using what the browser gives every page for free.

It also explained something I had been noticing for months. AI short videos are full of rooms that
look like this: flat-shaded, chunky, slightly plastic, everything lit the same. I never knew why one
look kept turning up across so many people, and now I have a guess. Ask a coding model to make
something 3D and this is where it goes, because this is what the shortest path to 3D looks like when
nobody has given it a picture to match.

So I asked the question I should have opened with: is WebGL ideal here, and did we not want CSS 3D?
Codex said it would test CSS 3D first for this feature. That was the same Codex that had started
from a prompt telling it CSS 3D was a dead end. It wrote me a new prompt for the next model, and
I pushed the branch at 08:36.

<svg viewBox="0 0 420 356" width="100%" role="img"
     aria-label="The four renderers the Desk View went through, in order. First, CSS boxes and line art, built with Claude on November 28: the layout was right and the look was flat. Second, painted layers with parallax, built with Codex: I called it a cheap parallax. Third, WebGL meshes, built with Codex: real depth, 13 frames a second on a slow processor, and beside the point. Fourth and final, CSS 3D planes wearing the painting, built with Fable: the one that shipped."
     style="display:block;width:100%;max-width:470px;height:auto;margin:0 auto 1.5rem;
            font-family:Georgia,'Times New Roman',serif;font-size:13.5px">
  <defs>
    <marker id="fl-closewindow0" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto">
      <path d="M0,0 L10,5 L0,10 z" style="fill:var(--color-muted)"/>
    </marker>
  </defs>
  <g style="fill:none;stroke:var(--color-line);stroke-width:1">
    <rect x="50" y="12" width="320" height="40" rx="6"/>
    <rect x="50" y="108" width="320" height="40" rx="6"/>
    <rect x="50" y="204" width="320" height="40" rx="6"/>
  </g>
  <rect x="50" y="300" width="320" height="40" rx="6" style="fill:var(--color-fg);stroke:var(--color-fg)"/>
  <g style="stroke:var(--color-muted);stroke-width:1.5;fill:none">
    <line x1="210" y1="52" x2="210" y2="106" marker-end="url(#fl-closewindow0)"/>
    <line x1="210" y1="148" x2="210" y2="202" marker-end="url(#fl-closewindow0)"/>
    <line x1="210" y1="244" x2="210" y2="298" marker-end="url(#fl-closewindow0)"/>
  </g>
  <g text-anchor="middle">
    <text x="210" y="36.5" style="fill:var(--color-fg)">1. CSS boxes and line art (Claude)</text>
    <text x="210" y="132.5" style="fill:var(--color-fg)">2. Painted layers with parallax (Codex)</text>
    <text x="210" y="228.5" style="fill:var(--color-fg)">3. WebGL meshes (Codex)</text>
    <text x="210" y="324.5" style="fill:var(--color-bg)">4. CSS 3D planes wearing the painting (Fable)</text>
  </g>
  <g text-anchor="middle" style="fill:var(--color-muted);font-size:12px;stroke:var(--color-bg);stroke-width:3;paint-order:stroke">
    <text x="210" y="83">right layout, flat look</text>
    <text x="210" y="179">"just a cheap parralax"</text>
    <text x="210" y="275">real depth, 13 fps, beside the point</text>
  </g>
</svg>

*Four renderers in about a day and a half. The fourth is the first one again, with the lesson the
first one was missing.*

## Nov 29, morning · Then I tried the bigger model

At 08:30 I opened a new session on Fable 5.2, Anthropic's newest model, and my first message was not
a technical brief:

> Im at a loss with the model im using

> Time to try with the magic of of Fable.

Under it were four pictures and one line about them: the first three are what I want, the fourth is
what I got. The three were the references. The fourth was the WebGL room. It is the best brief I
wrote in the whole build, and it is not words at all.

Thirty-seven minutes later it reported a rebuilt room: CSS 3D, no renderer, 318 planes, about
171 KB, and zero scene requests before the click.

The idea that made it work answers the lesson from the first night. CSS boxes cannot look painted,
true. So the boxes stopped trying. A small build script takes the reference painting, cuts out
each visible face of each object, the drawer fronts, the desk top, the rug, and flattens that cut
to fit the plane it belongs to. The geometry is real, plain rectangles placed in space under one
perspective. The paint comes from the picture I already liked. The first model had concluded that
I had to choose between geometry and paint, and the second had believed it.

The rebuild had the room. The life came forty minutes later, in one message of small things: the cat
asleep with its tail moving and its breathing calm, steam that leaves the mug instead of hovering
beside it, leaves moving on the tree outside, stars at night, a real drawing in the frame on the
wall, and the shelf lettered with the titles from my reading list. Almost all of it shipped, and the
shelf still letters the reading list I actually keep. One of them I dropped myself: I had asked for
the shelf to open that list on a click, then decided the titles alone were better.

The drawing in the frame is one I made for my partner years ago, when we lived apart and sent each
other a drawing every day. It is in the room because I wanted the room to be mine.

And then I spent five hours correcting it anyway. I sent twelve messages in that session and eight of
them were corrections. A sample:

> Moving the camera around makes everything flash like crazy

> It also still flashes when the camera moves

> Still flashes on zoom out

> The office chair looks bad, wheels are 2d, missing a wheel inconsistent textures

> I still dont like the chair, its the focal point and needs to be perfect

So it was not magic. I complained about the flashing three times and the chair four times, and at
one point the screen stopped sticking to the monitor and followed the camera around, a regression
the model owned in four words: *That was my doing.*

What changed was what happened after each complaint. The flashing is the example I keep coming
back to. The model's own checks had been clean every time, and I kept saying it flashed. It turned
out the flashing only shows in a real, visible Chrome window. The headless browser the tests run
in never showed it, so every automated check had been honestly reporting a room I was not looking
at. Once it knew that, it found four separate causes stacked on top of each other and removed
them one at a time, until eleven runs in a row showed no blank frames. Codex, given a complaint,
had changed the renderer. Fable, given the same kind of complaint, went looking for the cause.

That is one project and one tired person's impression, and I will come back to how little it
proves.

## Nov 30 · The chair, the first click, and the night

The last day has 39 of the 58 commits and five of the six releases, and almost all of it is finish
work, which is where the hours go.

**The chair got built four times.** One of those builds was the reference painting sliced into
four depth layers, which I rejected in two lines: *I dont like that apprach on the chair. Model a
proper chair.* The final one is real geometry, 215 planes of it, about half the room. It is the
thing you look at first, so it got half the budget.

**The first click felt broken.** On the live site the first press took about a second, and then
the room appeared already zoomed out, with no camera move at all. A safety timeout was swapping
the zoom for a crossfade whenever loading ran long, and the first load always ran long. The fix
was to show the button as busy the instant it is pressed, start fetching at that same instant,
and always play the camera move once the room is ready.

**A speed-up broke the chair.** Moving the chair's fade into the camera loop took the late frames
to zero, and made the chair flash on the click. That was one release fixing what the previous
release had caused, which is the regression I complained about, on the model I liked.

**The dog was the last request.** I had just adopted a dachshund, and the cat asleep on the shelf is
my old cat Aegon, so the new dog had to be in the room too: asleep in a dog bed, chewing a bone, in
the same art style. It came back with the bone floating near its mouth and a mouth I did not like,
so it went back once, and the bone came back yellow.

**Night is one layer.** I had a night version of the reference painting, and the plan was a second
set of cut-out textures. It did not work, because the night painting is a slightly different
picture and none of the cuts lined up. The answer was cheaper and better: keep the day room, and
lay one large plane over it that multiplies everything toward dusk, with a warm hole where the
lamp is. Whatever gives off light, the fairy bulbs, the lamp, the cat's eyes, is drawn after that
plane so it stays bright. Night costs no extra images at all. It cost two rounds anyway: the chair
flashed on the flip between the two, and at full zoom out the curtain on the right of the window was
missing.

<figure class="shot">
  <img class="shot__img" src="/media/desk-view/night.jpg" width="2880" height="1800" loading="lazy" data-lightbox
       alt="The same room at night. The walls are dusk purple, the fairy lights glow warm, the shade lamp on the desk is lit and casts a warm pool over the desk top, and the monitor shows the portfolio in its dark theme. The window shows a starry sky behind the tree. The cat on the bookshelf is awake with two bright yellow eyes, and the dachshund in the corner is asleep with small z letters above it.">
  <figcaption class="shot__cap">Night, after one click on the lamp. The lamp also flips the real site to its dark theme, which is why the monitor changed. The cat wakes up at night. The dog does not.</figcaption>
</figure>

The last commit is at 23:03, a little over fifty hours after the first one.

## What a visitor actually pays

This is the part I care about most, because an Easter egg that slows the site down for everyone who
never finds it is a bad trade. The numbers below are snapshots from my own machine and from the
run reports, so treat them as that.

- **Before the click:** one small script of 72 lines, about 4.5 KB, that knows how to load the
  rest. A test fails the build if any part of the room is requested before the button is pressed.
- **After the click:** the scene script, its stylesheet, and about 190 KB of paint in small WebP
  files. The room itself is 432 flat planes. There is no canvas element on the page and no WebGL
  context. A guard in the test suite checks for that too, in case a future session gets ideas.
- **While it runs:** the reported entry was 52 to 54 frames a second on a processor slowed down
  four times, against a bar of 50. That is a pass with no headroom.
- **Where it stays off:** phones, devices with two cores or less, and anyone who asked their
  system for reduced motion gets a still room.

## What I would tell someone trying this

Five things, in the order they cost me the most.

<svg viewBox="0 0 470 402" width="100%" role="img"
     aria-label="Five steps, in the order they cost me the most. One, say why in one line and keep it. Two, find the picture. Three, read the handoff before you paste it. Four, look at it in a real window, the step that needs a person. Five, switch when you are wrestling. Under them all: the constraint did the design."
     style="display:block;width:100%;max-width:470px;height:auto;margin:0 auto 1.5rem;
            font-family:Georgia,'Times New Roman',serif;font-size:13.5px">
  <defs>
    <marker id="fl-closewindow1" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto">
      <path d="M0,0 L10,5 L0,10 z" style="fill:var(--color-muted)"/>
    </marker>
  </defs>
  <g style="fill:none;stroke:var(--color-line);stroke-width:1">
    <rect x="20" y="12" width="310" height="42" rx="6"/>
    <rect x="20" y="84" width="310" height="42" rx="6"/>
    <rect x="20" y="156" width="310" height="42" rx="6"/>
    <rect x="20" y="300" width="310" height="42" rx="6"/>
  </g>
  <rect x="20" y="228" width="310" height="42" rx="6" style="fill:var(--color-fg);stroke:var(--color-fg)"/>
  <g style="stroke:var(--color-muted);stroke-width:1.5;fill:none">
    <line x1="175" y1="54" x2="175" y2="82" marker-end="url(#fl-closewindow1)"/>
    <line x1="175" y1="126" x2="175" y2="154" marker-end="url(#fl-closewindow1)"/>
    <line x1="175" y1="198" x2="175" y2="226" marker-end="url(#fl-closewindow1)"/>
    <line x1="175" y1="270" x2="175" y2="298" marker-end="url(#fl-closewindow1)"/>
  </g>
  <g text-anchor="middle">
    <text x="175" y="38" style="fill:var(--color-fg)">1. Say why, in one line, and keep it</text>
    <text x="175" y="110" style="fill:var(--color-fg)">2. Find the picture</text>
    <text x="175" y="182" style="fill:var(--color-fg)">3. Read the handoff before you paste it</text>
    <text x="175" y="254" style="fill:var(--color-bg)">4. Look at it in a real window</text>
    <text x="175" y="326" style="fill:var(--color-fg)">5. Switch when you are wrestling</text>
  </g>
  <text x="20" y="376" style="fill:var(--color-accent);font-size:13px">The constraint did the design.</text>
</svg>

*The five things, in the order they cost me the most. The fourth one is the only one that needs a person.*

**The reason has to survive the handoff.** I said why on day one: show that my stack can do 3D
with what the browser already has. The handoff prompt listed a desk, a chair, a cat and a lamp,
and that sentence was not in it. The next model built the objects it was given. One line of
purpose would have ruled out both the parallax and the WebGL, and I only typed it again once I
was annoyed.

**Find the picture before you ask for the build.** The room was settled in a throwaway mockup, and
then in a painting of that mockup, and neither one was the real build. I had been handing models a
description and asking them to invent a look from words, and a look is the one thing a description
cannot carry. A picture is a specification you can point at, and pointing is most of the work.

**Read the handoff before you paste it.** A handoff prompt is a model's conclusions written in a
confident voice. Mine said CSS 3D could not get the look, and the next model treated that as a
fact about the world, when it was a fact about one evening's attempt. The final build is the
approach that prompt warned against. I now read the *do not repeat* section of a handoff the way
I read a pull request, looking for the claim nobody checked.

**For visual work, your eyes are the test.** Every suite was green while the room flashed. The
tests were not wrong. They were looking through a browser that does not draw to a screen. If the
work is something a person looks at, a person has to look at it, in the real window, and the model
has to be told that what it measured and what you saw are different things.

**Switch when you are wrestling, and expect to keep wrestling.** Changing models helped. It did not
turn the job into dictation. I still wrote twelve corrections in a morning. The difference was
that each correction moved the work forward and stayed fixed more often than not.

**The constraint did the design.** No WebGL meant no engine to hide behind, which forced the paint
onto the planes and the night into one layer. Both are simpler than what an engine would have
given me, and both are the parts I would show another developer first.

## What I have not shown

The model comparison is weak evidence, and I would rather say so than have it quoted. It is one
project. Codex started from a handoff that pointed it at the wrong approach, and Fable started
from a prompt that had already learned from two failures, so they did not run the same race. All
I can honestly claim is that I was stuck twice and unstuck once.

The low-end numbers come from a throttled laptop, not from a cheap laptop. I have not watched this
run on old hardware.

And I do not know if anyone will find it. It is a close button that does not close. I am told that
is not what people expect from a close button.

## Three days

The part that still gets me is the calendar. Three days, on vacation, and the gaps were full. The
same week I shipped a chapter flow on [/learn](/learn), kept a side project moving, and did my day
job. Today I did the last of it from a laptop parked beside me while I worked, a prompt every so
often and a glance at the screen.

<svg viewBox="0 0 620 272" width="100%" role="img"
     aria-label="Three days, and what else was running. November 28: the box version ships, and the same day lands the Harbor notes, the notes feed and the loop wiring. November 29: Codex, then WebGL, then Fable, and the same day lands the Learn Questbook. November 30: the chair, the first click and the night, and the same day lands the Learn chapter flow. The desk was a thread through three days that were already full."
     style="max-width:560px;height:auto;font-family:Georgia,'Times New Roman',serif;
            --paper:#faf7f1;--edge:#e6ddd0;--ink:#2b2b2b;--muted:#6b6259;--bar:#cbc1b3;--accent:#d97757"
     xmlns="http://www.w3.org/2000/svg">
  <rect x="0.5" y="0.5" width="619" height="271" style="fill:var(--paper);stroke:var(--edge)"/>
  <text x="28" y="30" style="fill:var(--muted);font-size:15px">Three days, and what else was running</text>
  <line x1="96" y1="52" x2="96" y2="212" style="stroke:var(--edge);stroke-width:1"/>
  <g style="fill:var(--ink)">
    <circle cx="96" cy="72" r="3.5"/>
    <circle cx="96" cy="140" r="3.5"/>
    <circle cx="96" cy="208" r="3.5"/>
  </g>
  <g text-anchor="end" style="fill:var(--ink);font-size:14px">
    <text x="84" y="77">Nov 28</text>
    <text x="84" y="145">Nov 29</text>
    <text x="84" y="213">Nov 30</text>
  </g>
  <g style="fill:var(--ink);font-size:14px">
    <text x="112" y="66">The box version ships</text>
    <text x="112" y="134">Codex, WebGL, then Fable</text>
    <text x="112" y="202">The chair, the first click, the night</text>
  </g>
  <g style="fill:var(--muted);font-size:12.5px">
    <text x="112" y="88">also: the Harbor notes, the notes feed, the loop wiring</text>
    <text x="112" y="156">also: the Learn Questbook</text>
    <text x="112" y="224">also: the Learn chapter flow</text>
  </g>
  <text x="28" y="262" style="fill:var(--accent);font-size:13px">The desk was a thread through three days that were already full.</text>
</svg>

*Days and beats are from the commits. The "also" line is what else landed in this repository on the
same day; the day job and the other project are not in any log.*

That is the part I did not expect. I was in the zone in a way I have not been in years, fixated on
one thing, and all I did was talk to [my loop](one-loop-every-repo.md). Not type, talk. A whole team
in one person, in the gaps between other work.

And the result is better than I expected. I am not being modest about the rest of this note: the room
is close to the picture in my head, and it took three days. *AI is amazing* is a sentence I would
normally edit out, so here it is with the reason attached. My imagination is the limit now, not my
hands. I can be a builder instead of a coder, and I can do a lot in very little time, including for
no reason except that I wanted to see if it would work.

The honest part, and the one I would keep if I could keep only one paragraph:

I did not type the 432 planes. I did not draw the room either: I picked it out of eleven pictures
and then argued with the build about it. I looked at a chair five times and said no four times, and I
noticed, late, that the reason for the whole thing had fallen out of a prompt. The looking and the
noticing were my share of the work, and they turn out to be the part that cannot be handed off.

In July I wrote that I built a whole stack because no to-do app would have me. The to-do app still
does not exist. It does have a very nice room to not exist in.

---

*The [judgment is human](ten-times-zero.md). The typing, by design, is not.*
