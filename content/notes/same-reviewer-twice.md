---
title: "Which Pull Requests Need My Eyes?"
audience: [build, lead]
level: intermediate
subtitle: "I approved a pull request I couldn't explain. Then I saw how the Claude Code team decides which changes need a human approval."
author: "Tjakoen Stolk"
status: DRAFT
type: note
date: 2026-11-19
readingTime: "~9 min"
tags: [ai, code-review, workflow, claude]
summary: >
  A quiet AI review tells me what the reviewer found. It doesn't tell me whether I can skip reading
  the change. My review kit and the Claude Code team's share several design choices, but their team
  already varies human approvals by risk. I'm building a risk tier for my kit and haven't shown
  that it calls the right changes.
social: |
  I approved a pull request I couldn't explain. My AI reviewer was quiet, so I clicked approve.

  The Claude Code team already varies human approvals by risk. I'm building a way to see which
  changes need my eyes, and I'm keeping the approval rules in place while I find out if it works.
socialImage: "/media/notes/same-reviewer-twice-social.png"
socialImageAlt: "Which pull requests need my eyes? Below it: I approved a pull request I couldn't explain. My AI reviewer was quiet, so I clicked approve."
---

## I approved a pull request I had not read

Not a big one. A few lines, a renamed prop, a test that still passed, and my review kit had already
been through it and found nothing worth saying. I clicked approve on the strength of that silence,
and about four seconds later I realized I could not have told you what the change did.

It was fine. That is not the point. The point is that I had become a rubber stamp with a GitHub
login, and the reviewer I built to save my attention had quietly trained me to stop paying it.

So in the week before Anthropic ran its webinar, *How the Claude Code team does code review*, I had
one question on a sticky note. Which pull requests actually need my eyes, and can the rest stop
waiting for me?

I went in expecting to take notes. I came out with a scorecard.

## Then Morgan Lunt put my architecture on a slide

The webinar was given by Morgan Lunt, a Member of Technical Staff on Claude Code, and it walked
through the reviewer Anthropic runs on its own pull requests. The same design is written up in their
public post, [How the Claude Code team does code review](https://claude.dev/blog/solving-code-review-at-anthropic/),
and the product side lives in the [Claude Code code review docs](https://code.claude.com/docs/en/code-review).
The comparison below uses the engineering post for their internal workflow and the docs for the public product.

About ten minutes in I stopped taking notes and started ticking boxes. Several finder agents running
side by side, each looking for a different kind of problem. Mine runs six lenses in parallel:
security, accessibility, a staff-engineer read, tests, migrations and React performance. Verifiers
whose job is to knock findings down. Mine sends skeptics after every finding, in batches of six on
Sonnet, with a dedicated skeptic for anything that would block a merge. Style and cleanup filtered
out. I had dropped nits from verification entirely, because when I measured them they were the
category most often wrong.

That is a strange feeling, by the way. Half pride, half the suspicion that I had just spent three
months reinventing something a team with far more people had already shipped. Both halves are true.

## Where the two reviewers met

The question on my sticky note was which changes needed my eyes. Before I could compare our answers,
I wanted to see how much of the review we were already asking machines to do.

This is my scorecard from the night. The left column is my kit before the webinar. The right is the
Claude Code team's internal reviewer as described in their write-up. A shared idea can show up again
as a difference in how we built it. Verification and evals both do.

| Shared idea | My kit | Claude Code team |
| --- | --- | --- |
| Parallel review | Six specialist lenses | Several finder agents |
| Verify findings | Skeptics try to refute them | A separate group votes |
| Filter low-value findings | Skip skeptic verification for nits | Drop style, diagnostics and cleanup findings |
| Limit comment volume | Six comments, including at most three nits | Cap nits and label severity |
| Narrow the next pass | An increment tier | Review only the new diff after the first few passes |
| Avoid repeats | Keep a history of flagged findings | Don't repost findings |
| Group related bugs | Combine three findings that share a fix | Flag the bug class |
| Learn from responses | Track what happens to each comment | Score findings as fixed, wrong, intentional or not worth fixing |
| Replay cases | Disposition evals and fixture replays | Daily evals drawn from incidents and reverts |
| Fix recurring problems upstream | A calibration skill | Update a skill, lint rule or instruction file |
| Leave approvals to people | The kit never approves | The reviewer posts findings, and its approval can't fill a human slot |

A few of the matches are close enough to be funny. My kit keeps a file of everything it has already
flagged on a pull request so it never posts the same finding twice, and their post says the same
thing in nearly the same words. Mine collapses three or more findings that share one fix into a
single comment, and theirs flags the bug class rather than every instance of it. Mine caps a review
at six inline comments, about three thousand characters and three nits, and says out loud how many
it cut. Theirs labels severity and caps the nits.

None of that is because I am clever. It is because both of us ran into the same wall, which is that
a reviewer who talks too much stops being read. Once you take that wall seriously, the design mostly
writes itself. I wrote about how mine got there, one wrong turn at a time, in
[Seven Hundred Commits to Teach a Reviewer It Was Wrong](the-reviewer-that-learned-to-be-wrong.md).

## Where theirs was ahead

Five places, and I want to be specific about them, because a scorecard where I only list my wins is
a press release.

**They cap the rounds.** After three rounds, their reviewer asks the author to step back and
reconsider the approach. Mine kept going as long as the author kept pushing. The Claude Code team
added the cap alongside three other changes: reviewing only the new diff after the first few passes,
flagging bug classes and dropping repeat findings. Their chart measures the changes together.

<svg viewBox="0 0 620 262" width="100%" role="img"
     aria-label="Anthropic's figures before and after four changes to re-review. Mean reviews before a pull request passed fell from 2.08 to 1.32. The share of pull requests needing five or more rounds fell from 8.9 percent to 1.5 percent."
     style="max-width:560px;height:auto;font-family:Georgia,'Times New Roman',serif;
            --paper:#faf7f1;--edge:#e6ddd0;--ink:#2b2b2b;--muted:#6b6259;--bar:#cbc1b3;--accent:#d97757"
     xmlns="http://www.w3.org/2000/svg">
  <rect x="0.5" y="0.5" width="619" height="261" style="fill:var(--paper);stroke:var(--edge)"/>
  <text x="28" y="30" style="fill:var(--muted);font-size:15px">Review rounds before and after Anthropic's changes</text>
  <text x="28" y="66" style="fill:var(--ink);font-size:14px">Mean reviews before a pull request passed</text>
  <rect x="28" y="76" width="333" height="22" style="fill:var(--bar)"/>
  <text x="369" y="92" style="fill:var(--muted);font-size:12.5px">2.08 before</text>
  <rect x="28" y="104" width="211" height="22" style="fill:var(--ink)"/>
  <text x="247" y="120" style="fill:var(--muted);font-size:12.5px">1.32 after</text>
  <text x="28" y="160" style="fill:var(--ink);font-size:14px">Pull requests that needed five or more rounds</text>
  <rect x="28" y="170" width="356" height="22" style="fill:var(--bar)"/>
  <text x="392" y="186" style="fill:var(--muted);font-size:12.5px">8.9% before</text>
  <rect x="28" y="198" width="60" height="22" style="fill:var(--ink)"/>
  <text x="96" y="214" style="fill:var(--muted);font-size:12.5px">1.5% after</text>
  <text x="28" y="248" style="fill:var(--accent);font-size:13px">Anthropic measured the four changes together.</text>
</svg>

*Their numbers, from their post. Mine have only just started counting.*

I have since added a round cap and a convergence metric to my kit, so it now tracks how many reviews
a pull request takes to pass. I do not have enough pull requests through it yet to draw my own
version of that chart, and I am not going to borrow their bars and pretend they are mine.

**Their verifiers vote.** Mine sends one skeptic after each blocking finding. Theirs puts several
verifiers on a finding and lets them vote, which is the obvious next step for a design that already
trusts disagreement. I just had not taken it.

**They test on clean code.** My evals are balanced between findings that should be raised and
findings that should be dropped, and I replay old fixtures to make sure a fix stays fixed. What I do
not have is a set of pull requests that are known to be clean, where the right answer is silence.
That is the eval that would catch a reviewer slowly getting chattier, and I did not have it.

**They label the old stuff.** Their reviewer has an explicit severity for a problem that was already
in the code before the pull request touched it. Mine handles that case in prose, which works, but a
label is easier to filter and easier to count.

**They mine their reverts.** Their engineers confirmed bugs in past incident-causing PRs, using the fixes and
reverts to build an eval set. They run that set daily. Mine learns
from what the author did with each comment. It does not yet learn from the changes that got merged,
shipped and then pulled back, which is the most honest signal a reviewer could ask for.

## The part I came in for

None of those five was on my sticky note. The sticky note said risk.

Here is what I want, stated as plainly as I can. A pull request that renames a prop and touches
nothing else should not sit in my queue waiting for me to click a button I am not really pressing. A
pull request that changes how a migration runs, or what a permission check lets through, should find
me fast and tell me why. Today both arrive the same way, and both wait.

The Claude Code team already scales human approval by risk. Eligible low-risk changes can merge
without a human approval once automated checks clear. Medium-risk changes need one person and
high-risk changes need two. The lighter paths are for trusted authors, and sensitive paths can still
require a person. The team tracks human approvals, reverts and incidents. Their write-up says they
haven't built an automatic circuit breaker that tightens approvals when those numbers get worse.

That is the design I am building for my review kit's board now. It is not finished, and here is the
shape it is heading towards.

<svg viewBox="-1 0 426 420" width="100%" role="img"
     aria-label="The risk tier I am building. A pull request opens. My review kit reviews it. It scores the risk, which is the part being built. A small, low-risk pull request goes to a dashed node asking whether it could be approved without me, which is an open policy question and not something the kit does. Anything riskier is flagged to me, which is the emphasis node. Both paths feed the guardrails, approvals per pull request, reverts and incidents, and a line from the guardrails runs back to the risk score, so they move the threshold."
     style="display:block;width:100%;max-width:470px;height:auto;margin:0 auto 1.5rem;
            font-family:Georgia,'Times New Roman',serif;font-size:13.5px">
  <defs>
    <marker id="fl-same-reviewer-twice0" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto">
      <path d="M0,0 L10,5 L0,10 z" style="fill:var(--color-muted)"/>
    </marker>
  </defs>
  <g style="fill:none;stroke:var(--color-line);stroke-width:1">
    <rect x="115" y="16" width="170" height="36" rx="6"/>
    <rect x="95" y="80" width="210" height="36" rx="6"/>
    <rect x="85" y="144" width="230" height="36" rx="6"/>
    <rect x="10" y="230" width="175" height="50" rx="6" style="stroke-dasharray:4 3"/>
    <rect x="70" y="340" width="260" height="50" rx="6"/>
  </g>
  <rect x="215" y="230" width="175" height="50" rx="6" style="fill:var(--color-fg);stroke:var(--color-fg)"/>
  <g style="stroke:var(--color-muted);stroke-width:1.5;fill:none">
    <line x1="200" y1="52" x2="200" y2="78" marker-end="url(#fl-same-reviewer-twice0)"/>
    <line x1="200" y1="116" x2="200" y2="142" marker-end="url(#fl-same-reviewer-twice0)"/>
    <line x1="200" y1="180" x2="99" y2="228" marker-end="url(#fl-same-reviewer-twice0)"/>
    <line x1="200" y1="180" x2="301" y2="228" marker-end="url(#fl-same-reviewer-twice0)"/>
    <line x1="97" y1="280" x2="158" y2="338" marker-end="url(#fl-same-reviewer-twice0)"/>
    <line x1="303" y1="280" x2="242" y2="338" marker-end="url(#fl-same-reviewer-twice0)"/>
    <path d="M330,365 H410 V162 H317" style="stroke-dasharray:4 3" marker-end="url(#fl-same-reviewer-twice0)"/>
  </g>
  <g text-anchor="middle">
    <text x="200" y="38.3" style="fill:var(--color-fg)">A pull request opens</text>
    <text x="200" y="102.3" style="fill:var(--color-fg)">My review kit reviews it</text>
    <text x="200" y="166.3" style="fill:var(--color-fg)">It scores the risk (being built)</text>
    <text x="97.5" y="251" style="fill:var(--color-fg)">Small and low risk</text>
    <text x="97.5" y="269" style="fill:var(--color-muted);font-size:12px">approve without me?</text>
    <text x="302.5" y="251" style="fill:var(--color-bg)">Needs my eyes</text>
    <text x="302.5" y="269" style="fill:var(--color-bg);font-size:12px">flagged to me, with why</text>
    <text x="200" y="361" style="fill:var(--color-fg)">The guardrails</text>
    <text x="200" y="379" style="fill:var(--color-muted);font-size:12px">approvals per PR, reverts, incidents</text>
  </g>
  <g text-anchor="middle" style="fill:var(--color-muted);font-size:12px;
       stroke:var(--color-bg);stroke-width:3;paint-order:stroke">
    <text x="200" y="410">the guardrails move the threshold</text>
  </g>
</svg>

*The dashed box is a question, not a feature. The kit does not approve anything, and it will not.*

I want to be careful about that dashed box, because it is the easiest thing in this note to
overread. My review kit never approves a pull request. It comments, it can ask for changes, and it
can mark its own threads resolved once a fix lands, and that is where its authority stops. Anthropic's
reviewer does not approve either. It posts findings, and inside Anthropic an open finding holds the merge until someone deals with it. Whether a small, low-risk pull request
should ever merge without a human click is a policy decision, and at Career Team it is a decision for
people, made in a room, with the guardrail numbers on the table. The kit's job is to make that
decision cheap to take and cheap to reverse, by being right about which pull requests are which.

What I have built so far is the first half. The board can already show me which reviews found
nothing, and the risk tier on top of it is in progress. I haven't shown that the tier calls the right changes.
First I'd run it alongside our existing review and compare its calls with what people decide needs
a closer look. If the team ever changes the approval policy, I'd track incidents alongside reverts.
A bad call can get caught before merge, and a change can cause an incident without being reverted.

## What I have not shown

The match itself proves less than it feels like it does. Two teams arriving at the same design is a
good sign that the design is sensible, and it is no sign at all that mine works as well as theirs.
They have revert and incident evals running daily on far more pull requests than I will ever see.
I have an outcomes log, a few months of scored comments and a team small enough that one busy week
moves every number.

The round cap is new. I can tell you it is there. I cannot yet tell you it did for me what it did for
them.

And the risk tier is a plan with a diagram, which is the stage where everything looks right. The
guardrails are the honest part of it, because they are the bit designed to tell me when I am wrong.

## Back to the sticky note

I still have it. It still says the same thing, which pull requests need my eyes and can the rest
stop waiting for me, and the webinar did not answer it. It did something more useful. It showed me
that the people who build the model I review with had already started sorting changes by risk and
were still working out when to tighten the rules.

So that is what I am doing, slowly and with the numbers on. The next pull request that renames a
prop will still wait for me. The difference is that this time I am going to read it.

---

*The [judgment is human](ten-times-zero.md). The typing, by design, is not.*
