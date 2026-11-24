---
title: "Code Got Cheap to Write. Nobody Priced the Keeping."
audience: [lead, build]
level: deep
subtitle: "Duplication in our main repository went from 14.4 to 26.0 percent in ten months. So I taught my code reviewer one more thing to say, and made it name the principle, point at the better way and prove it from the repository before it says a word."
author: "Tjakoen Stolk"
status: DRAFT
type: note
date: 2026-11-24
readingTime: "~11 min"
tags: [ai, leadership, code-review]
summary: >
  The third chapter of my code reviewer story at Career Team. AI made code cheap to write and
  expensive to keep: in ten months our main repository's app code grew 3.7 times and its duplicated
  lines went from 14.4 to 26.0 percent. The fix I am testing is a quality layer in the reviewer,
  where scripts find and check bloat and a model only drafts a comment that names the principle,
  points to the better way and cites the repository's own evidence. On a replay of 18 merged pull
  requests it kept 12 comments out of 475 candidates, none of them wrong, and the 9 of 9 it scored
  after my rulings was fitted to that same sample.
social: |
  Our main repository's duplicated lines went from 14.4% to 26.0% in ten months. App code grew 3.7
  times. The median pull request now adds about nine times as many lines as it did a year ago.

  AI made code cheap to write. Nobody priced the keeping.

  So I gave my AI code reviewer one more job: say when a change re-does something the codebase
  already has. Scripts find it and check it. The model only drafts the comment, and the comment has
  to name the principle, point to the better way and cite the file that proves it.

  On a replay of 18 merged pull requests it raised 12 comments from 475 candidates. None were wrong.
  It also threw away 13 drafts because code that looked the same behaved differently, which is the
  part I trust most.
socialImage: "/media/notes/cheap-to-write-expensive-to-keep-social.png"
socialImageAlt: "Three bars for the share of duplicated lines in one repository: 5.5 percent in November 2025, drawn faint because the repository was not yet consolidated, 14.4 percent in January 2026 and 26.0 percent in November 2026, under the title: Code got cheap to write. Nobody priced the keeping."
---

> This is the third chapter. The first is
> [Seven Hundred Commits to Teach a Reviewer It Was Wrong](the-reviewer-that-learned-to-be-wrong.md),
> and the second is [Eight Things a Review Comment Owes the Person Reading It](a-comment-is-a-cost.md).

## The number I had wrong first

The first chart I made for this note said our main repository went from 5.5 percent duplicated
lines to 26.0 percent in a year. It was a great chart. It was also wrong.

The repository at [Career Team](/leading) only became one repository on 2025-12-04, when the
separate ones were folded into a monorepo. My November 2025 snapshot held one of the old, smaller
repositories, and I had been comparing it with the whole house. The first like-for-like snapshot is
January 2026, and that one already sat at 14.4 percent. Now it is 26.0.

<svg viewBox="0 0 620 250" width="100%" role="img"
     aria-label="Share of duplicated lines in the main repository, measured with jscpd at 50 tokens with tests, form definitions and seed data left out: 5.5 percent in November 2025, shown faint because that snapshot is one smaller repository before the monorepo; 14.4 percent in January 2026; 26.0 percent in November 2026."
     style="max-width:560px;height:auto;font-family:Georgia,'Times New Roman',serif;
            --paper:#faf7f1;--edge:#e6ddd0;--ink:#2b2b2b;--muted:#6b6259;--bar:#cbc1b3;--accent:#d97757"
     xmlns="http://www.w3.org/2000/svg">
  <rect x="0.5" y="0.5" width="619" height="249" style="fill:var(--paper);stroke:var(--edge)"/>
  <text x="28" y="30" style="fill:var(--muted);font-size:15px">Duplicated lines on main (jscpd, 50 tokens)</text>
  <text x="28" y="76" style="fill:var(--muted);font-size:14px">Nov 2025</text>
  <rect x="170" y="60" width="66" height="24" style="fill:none;stroke:var(--bar);stroke-dasharray:4 3"/>
  <text x="246" y="77" style="fill:var(--muted);font-size:12.5px">5.5%, one old repository, not comparable</text>
  <text x="28" y="126" style="fill:var(--ink);font-size:14px">Jan 2026</text>
  <rect x="170" y="110" width="173" height="24" style="fill:var(--bar)"/>
  <text x="353" y="127" style="fill:var(--muted);font-size:12.5px">14.4%, 3,801 clones</text>
  <text x="28" y="176" style="fill:var(--ink);font-size:14px">Nov 2026</text>
  <rect x="170" y="160" width="312" height="24" style="fill:var(--ink)"/>
  <text x="492" y="177" style="fill:var(--muted);font-size:12.5px">26.0%, 19,322 clones</text>
  <text x="28" y="228" style="fill:var(--accent);font-size:13px">The honest comparison starts in January: 14.4 to 26.0 in ten months.</text>
</svg>

*The faint bar is the one I almost led with.*

Twelve points in ten months is still a lot. It just is not the story I wanted to tell, and I nearly
told it anyway because the bigger number made a better slide. That is the whole reason this series
exists: a number I like is the one I check twice.

## What ten months did to the codebase

I pulled every merged pull request since the consolidation, 15,416 of them, and a snapshot of main at
the start of each month. Three things moved together.

The first is size. The median merged pull request added 35 lines in December 2025. By October it
added 333.

<svg viewBox="0 0 620 320" width="100%" role="img"
     aria-label="Median lines added per merged pull request, by month, across all pull requests in the main repository: December 2025, 35; January 2026, 44; February, 63; March, 115; April, 150; May, 175; June, 152; July, 209; August, 296; September, 276; October, 333; November, 325."
     style="max-width:560px;height:auto;font-family:Georgia,'Times New Roman',serif;
            --paper:#faf7f1;--edge:#e6ddd0;--ink:#2b2b2b;--muted:#6b6259;--bar:#cbc1b3;--accent:#d97757"
     xmlns="http://www.w3.org/2000/svg">
  <rect x="0.5" y="0.5" width="619" height="319" style="fill:var(--paper);stroke:var(--edge)"/>
  <text x="28" y="30" style="fill:var(--muted);font-size:15px">Median lines added per merged pull request</text>
  <line x1="60" y1="260" x2="590" y2="260" style="stroke:var(--edge)"/>
  <g style="fill:var(--bar)">
    <rect x="67" y="242" width="30" height="18"/>
    <rect x="111" y="237" width="30" height="23"/>
    <rect x="155" y="228" width="30" height="32"/>
    <rect x="199" y="201" width="30" height="59"/>
    <rect x="243" y="183" width="30" height="77"/>
    <rect x="287" y="170" width="30" height="90"/>
    <rect x="331" y="182" width="30" height="78"/>
    <rect x="375" y="153" width="30" height="107"/>
    <rect x="419" y="108" width="30" height="152"/>
    <rect x="463" y="118" width="30" height="142"/>
  </g>
  <g style="fill:var(--ink)">
    <rect x="507" y="89" width="30" height="171"/>
    <rect x="551" y="93" width="30" height="167"/>
  </g>
  <g style="fill:var(--muted);font-size:12.5px" text-anchor="middle">
    <text x="82" y="236">35</text>
    <text x="522" y="83">333</text>
    <text x="566" y="87">325</text>
  </g>
  <g style="fill:var(--muted);font-size:12.5px" text-anchor="middle">
    <text x="82" y="278">Dec</text>
    <text x="126" y="278">Jan</text>
    <text x="170" y="278">Feb</text>
    <text x="214" y="278">Mar</text>
    <text x="258" y="278">Apr</text>
    <text x="302" y="278">May</text>
    <text x="346" y="278">Jun</text>
    <text x="390" y="278">Jul</text>
    <text x="434" y="278">Aug</text>
    <text x="478" y="278">Sep</text>
    <text x="522" y="278">Oct</text>
    <text x="566" y="278">Nov</text>
  </g>
  <text x="28" y="306" style="fill:var(--accent);font-size:13px">The typical pull request got about nine times bigger in under a year.</text>
</svg>

*A median, so one giant generated pull request cannot move it.*

The second is the code on main. App code, with tests, form definitions and seed data left out, went
from 0.80 million lines in January to 2.97 million in November. Test code went from 0.12 million to
3.17 million, and it overtook the app in October.

<svg viewBox="0 0 620 330" width="100%" role="img"
     aria-label="Lines of code on main at the start of each month, January to November 2026. App code without tests, form definitions or seed data: 0.80 million, 0.83, 0.89, 0.97, 1.06, 1.26, 1.52, 1.58, 1.93, 2.35, 2.97 million, a 3.7 times rise. Test code: 0.12 million, 0.14, 0.18, 0.26, 0.43, 0.75, 0.95, 1.13, 1.59, 2.41, 3.17 million, a 26 times rise that passes app code in October."
     style="max-width:560px;height:auto;font-family:Georgia,'Times New Roman',serif;
            --paper:#faf7f1;--edge:#e6ddd0;--ink:#2b2b2b;--muted:#6b6259;--bar:#cbc1b3;--accent:#d97757"
     xmlns="http://www.w3.org/2000/svg">
  <rect x="0.5" y="0.5" width="619" height="329" style="fill:var(--paper);stroke:var(--edge)"/>
  <text x="28" y="30" style="fill:var(--muted);font-size:15px">Lines on main, millions, Jan to Nov 2026</text>
  <line x1="60" y1="260" x2="590" y2="260" style="stroke:var(--edge)"/>
  <line x1="60" y1="146" x2="590" y2="146" style="stroke:var(--edge);stroke-dasharray:2 4"/>
  <text x="56" y="264" text-anchor="end" style="fill:var(--muted);font-size:12.5px">0</text>
  <text x="56" y="150" text-anchor="end" style="fill:var(--muted);font-size:12.5px">2M</text>
  <polyline points="70,214 121,213 172,209 223,205 274,199 325,188 376,173 427,170 478,150 529,126 580,90"
            style="fill:none;stroke:var(--ink);stroke-width:2.5"/>
  <polyline points="70,253 121,252 172,250 223,245 274,235 325,217 376,206 427,195 478,169 529,122 580,79"
            style="fill:none;stroke:var(--muted);stroke-width:2;stroke-dasharray:6 4"/>
  <text x="586" y="94" text-anchor="end" style="fill:var(--ink);font-size:14px" dy="18">app 2.97M</text>
  <text x="572" y="72" text-anchor="end" style="fill:var(--muted);font-size:14px">tests 3.17M</text>
  <text x="74" y="206" style="fill:var(--ink);font-size:12.5px">app 0.80M</text>
  <text x="74" y="276" style="fill:var(--muted);font-size:12.5px">Jan</text>
  <text x="580" y="276" text-anchor="end" style="fill:var(--muted);font-size:12.5px">Nov</text>
  <text x="28" y="314" style="fill:var(--accent);font-size:13px">App code grew 3.7 times. Tests grew 26 times and passed it.</text>
</svg>

*The solid line is what someone has to read. The dashed one is what someone has to keep green.*

The third is AI. The share of commits carrying an AI co-author line sat under 1 percent until
February, then reached 6 percent in April and 15.6 percent in September. Plenty of tools leave no
such line, so the real share is higher. All this shows is that the growth and the AI use rose
together. It does not show that one caused the other, and I am not going to pretend it does.

## The outside numbers have the same shape

[GitClear's 2025 study](https://www.gitclear.com/ai_assistant_code_quality_2025_research)
of 211 million changed lines found blocks of duplicated code rose about eightfold during 2024, the
first year copied lines outnumbered moved ones. GitClear sells code analytics, so read it as a vendor
with a stake, but its later report says the rise kept going every year since.
[DORA 2024](https://services.google.com/fh/files/misc/2024_final_dora_report.pdf) tied each 25
percent rise in AI adoption to a 7.2 percent drop in delivery stability, which is a survey and a
correlation, not a trial. And in [METR's 2025 trial](https://metr.org/blog/2025-07-10-early-2025-ai-experienced-os-dev-study/),
experienced maintainers working in their own mature repositories took 19 percent longer with AI
while believing they had been 20 percent faster.

That last one is the one I keep coming back to. It feels faster. The writing is faster. What it
leaves behind is a second formatter, a third copy of an upload config, a wrapper that only calls the
function underneath it. Each one is small, each one passed review, and each one is a thing someone
reads, tests and keeps forever.

So here is my side, and I will defend it out loud. **AI made code cheap to write and expensive to
keep.** The review layer we had was built for a world where writing was the slow part. It catches
bugs. It was never asked to catch the codebase getting heavier, and nobody else is asking either.

## What the reviewer already knew

My reviewer was not silent about this. Its outcome log, which scores every finding by what the
author did next, already had comments about duplication, reuse and cleanup in it. They just did
worse than everything else. Out of 2,484 scored findings, those comments were ignored 37 percent of
the time. Every other topic was ignored 23 percent of the time.

<svg viewBox="0 0 620 200" width="100%" role="img"
     aria-label="From the reviewer's outcome log of 2,484 scored findings. Comments about duplication, reuse and cleanup were ignored 37 percent of the time, against 23 percent for every other topic. Comments that carried a one-click suggestion were fixed 85 percent of the time, against 73 percent without one, though only 27 comments had a suggestion."
     style="max-width:560px;height:auto;font-family:Georgia,'Times New Roman',serif;
            --paper:#faf7f1;--edge:#e6ddd0;--ink:#2b2b2b;--muted:#6b6259;--bar:#cbc1b3;--accent:#d97757"
     xmlns="http://www.w3.org/2000/svg">
  <rect x="0.5" y="0.5" width="619" height="199" style="fill:var(--paper);stroke:var(--edge)"/>
  <text x="28" y="30" style="fill:var(--muted);font-size:15px">From the reviewer's own outcome log</text>
  <text x="28" y="62" style="fill:var(--ink);font-size:14px">bloat comments ignored</text>
  <rect x="250" y="48" width="111" height="18" style="fill:var(--ink)"/>
  <text x="369" y="62" style="fill:var(--muted);font-size:12.5px">37%</text>
  <text x="28" y="88" style="fill:var(--muted);font-size:14px">every other topic</text>
  <rect x="250" y="74" width="69" height="18" style="fill:var(--bar)"/>
  <text x="327" y="88" style="fill:var(--muted);font-size:12.5px">23%</text>
  <text x="28" y="124" style="fill:var(--ink);font-size:14px">fixed, with a suggestion</text>
  <rect x="250" y="110" width="255" height="18" style="fill:var(--ink)"/>
  <text x="513" y="124" style="fill:var(--muted);font-size:12.5px">85% (27 comments)</text>
  <text x="28" y="150" style="fill:var(--muted);font-size:14px">fixed, without one</text>
  <rect x="250" y="136" width="219" height="18" style="fill:var(--bar)"/>
  <text x="477" y="150" style="fill:var(--muted);font-size:12.5px">73%</text>
  <text x="28" y="184" style="fill:var(--accent);font-size:13px">It already raised bloat. It just raised it in a way people could skip.</text>
</svg>

*Twenty-seven is a small number, so the second pair is a hint, not a result.*

That reframed the job. The reviewer did not need to learn to see bloat. It needed to say it in a way
an author could trust and act on in one click. The outside research pointed the same way:
[RevMate](https://arxiv.org/abs/2411.07091), a model-drafted reviewer tried at Mozilla and Ubisoft,
had reviewers accept only 7 to 8 percent of its comments overall, but about 18 percent of the ones
that proposed a refactoring.

So a comment in the new layer has three parts, and it does not get posted without all of them:

- **The principle, by name.** DRY, YAGNI, a middle man. Taken from a fixed catalog built on Fowler's
  refactoring vocabulary, never made up on the spot.
- **The better way.** A suggestion block the author can commit, or one sentence when the fix reaches
  outside the lines they changed.
- **The repository's own evidence.** The helper's file and line, how many files already use it, the
  other two copies. Not "best practice says." This codebase says.

That last part is the one I care about most. "You should reuse things" is an opinion. "This file
already exports the formatter you just wrote, and 12 files import it" is a fact the author can check
in ten seconds.

## Scripts find it, a model only drafts it

Every version of my reviewer has taught me the same lesson: a model that searches freely finds
things, and some of them are not there. So this layer is built the other way around.

<svg viewBox="0 0 700 170" width="100%" role="img"
     aria-label="The bloat layer's pipeline, left to right. The changed lines go to a find script with no model, which runs clone detection, an unused-export check, a forwarder scan and a helper lookup. Its candidates go to the model, which may only judge whether two pieces of code mean the same thing and draft the comment. A verify script then checks the helper exists, the signature fits and the suggestion applies. Only what passes is posted. Anything that fails at the model or the verify step is dropped, never hedged."
     style="display:block;width:100%;max-width:700px;height:auto;margin:0 auto 1.5rem;font-family:Georgia,'Times New Roman',serif;font-size:13px">
  <defs>
    <marker id="fl-cheap1" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto">
      <path d="M0,0 L10,5 L0,10 z" style="fill:var(--color-muted)"/>
    </marker>
  </defs>
  <g style="fill:none;stroke:var(--color-muted)">
    <rect x="8" y="30" width="110" height="52" rx="4"/>
    <rect x="148" y="30" width="120" height="52" rx="4"/>
    <rect x="298" y="30" width="120" height="52" rx="4"/>
    <rect x="578" y="30" width="114" height="52" rx="4"/>
    <rect x="298" y="122" width="270" height="36" rx="4" style="stroke-dasharray:4 3"/>
  </g>
  <rect x="448" y="30" width="120" height="52" rx="4" style="fill:var(--color-fg)"/>
  <g style="fill:var(--color-fg)">
    <text x="63" y="52" text-anchor="middle">changed lines</text>
    <text x="208" y="52" text-anchor="middle">find</text>
    <text x="358" y="52" text-anchor="middle">draft</text>
    <text x="635" y="52" text-anchor="middle">post</text>
    <text x="433" y="145" text-anchor="middle">dropped, never hedged</text>
  </g>
  <g style="fill:var(--color-muted);font-size:11.5px">
    <text x="63" y="70" text-anchor="middle">only the diff</text>
    <text x="208" y="70" text-anchor="middle">script, no model</text>
    <text x="358" y="70" text-anchor="middle">the only model step</text>
    <text x="635" y="70" text-anchor="middle">at most 2 a review</text>
  </g>
  <text x="508" y="52" text-anchor="middle" style="fill:var(--color-bg)">verify</text>
  <text x="508" y="70" text-anchor="middle" style="fill:var(--color-bg);font-size:11.5px">script, no model</text>
  <g style="fill:none;stroke:var(--color-muted);stroke-width:1.4">
    <path d="M118 56 L146 56" marker-end="url(#fl-cheap1)"/>
    <path d="M268 56 L296 56" marker-end="url(#fl-cheap1)"/>
    <path d="M418 56 L446 56" marker-end="url(#fl-cheap1)"/>
    <path d="M568 56 L576 56" marker-end="url(#fl-cheap1)"/>
    <path d="M358 82 L358 120" marker-end="url(#fl-cheap1)"/>
    <path d="M508 82 L508 120" marker-end="url(#fl-cheap1)"/>
  </g>
  <text x="372" y="106" style="fill:var(--color-muted);font-size:11.5px;stroke:var(--color-bg);stroke-width:3;paint-order:stroke">behaves differently</text>
  <text x="514" y="106" style="fill:var(--color-muted);font-size:11.5px;stroke:var(--color-bg);stroke-width:3;paint-order:stroke">fails a check</text>
</svg>

*The model sits between two scripts and is not allowed to go looking.*

A find script, with no model in it, looks only at the lines the pull request changed. It runs clone
detection against the rest of the repository, checks for new exports and options that nothing uses,
scans for functions that only forward their arguments, and looks new functions up in an index of the
shared helpers. Each hit becomes a candidate with its evidence attached.

The model gets the candidates and the catalog, and it may not search for anything new. It does two
jobs. It decides whether the two pieces of code really mean the same thing, null and empty and
rounding included, and if they do, it drafts the comment.

Then a second script checks the draft. Does the helper exist at the head commit? Does the call
compile? Does the suggestion apply cleanly? Does the claimed majority hold when you count it again?
A draft that fails is dropped, not softened. A softened comment is the "you might consider" kind,
and chapter two was about how much those cost.

Bloat findings never block a merge, and they get at most two of a review's inline slots. The kit
change is opt-in and off by default, so nobody's reviews change until they turn it on.

## The replay, and the 0.75

Before any of it went near a real pull request, I replayed it on the 18 largest merged pull requests
of the last six months from one team, at the commit each one merged from, posting nothing. The bar I
set was a precision of 0.8, and no suggestion that was both verified and wrong.

<svg viewBox="0 0 620 250" width="100%" role="img"
     aria-label="The replay on 18 merged pull requests, 71,221 scanned lines. The find script produced 475 candidates. 83 survived mechanical triage and reached the model. 12 comments were kept. Scored by hand, 9 were right, 3 were noise and 0 were wrong."
     style="max-width:560px;height:auto;font-family:Georgia,'Times New Roman',serif;
            --paper:#faf7f1;--edge:#e6ddd0;--ink:#2b2b2b;--muted:#6b6259;--bar:#cbc1b3;--accent:#d97757"
     xmlns="http://www.w3.org/2000/svg">
  <rect x="0.5" y="0.5" width="619" height="249" style="fill:var(--paper);stroke:var(--edge)"/>
  <text x="28" y="30" style="fill:var(--muted);font-size:15px">18 merged pull requests, replayed, nothing posted</text>
  <text x="28" y="70" style="fill:var(--muted);font-size:14px">candidates</text>
  <rect x="170" y="56" width="380" height="20" style="fill:var(--bar)"/>
  <text x="558" y="71" style="fill:var(--muted);font-size:12.5px">475</text>
  <text x="28" y="110" style="fill:var(--muted);font-size:14px">reached the model</text>
  <rect x="170" y="96" width="66" height="20" style="fill:var(--bar)"/>
  <text x="244" y="111" style="fill:var(--muted);font-size:12.5px">83</text>
  <text x="28" y="150" style="fill:var(--ink);font-size:14px">comments kept</text>
  <rect x="170" y="136" width="10" height="20" style="fill:var(--ink)"/>
  <text x="188" y="151" style="fill:var(--muted);font-size:12.5px">12</text>
  <text x="28" y="190" style="fill:var(--ink);font-size:14px">scored by me</text>
  <text x="170" y="190" style="fill:var(--ink);font-size:14px">9 right, 3 noise, 0 wrong</text>
  <text x="28" y="230" style="fill:var(--accent);font-size:13px">Most of the work is throwing things away.</text>
</svg>

*From 475 candidates to 12 comments, and the 463 drops are the design working.*

It scored 0.75. Under the bar.

None of the twelve was wrong. Three were noise. Two flagged a new version of a dashboard copying
the old one, which looks like duplication until you remember the old one is due to be deleted and the
copy is a parallel rewrite. The third flagged an optional setting with a default and no caller yet,
which I would call an extension point, not dead weight.

So I made three rulings. A copy from a versioned sibling, where the new path is the old path with
"v2" or "next" in it and the old one is still live, is not raised. An unused option that has a
default is not raised; one with no default still is. And a re-implemented helper is raised whatever
its size. If we have a util, we use the util.

With those three, the same replay scores 9 of 9.

That is the second wrong turn, and I would rather say it than have someone find it. **The 9 of 9
was fitted to the very sample it was scored on.** I looked at twelve comments, wrote rules that
removed the three I did not like, and then counted again. Of course it came out perfect. The honest
reading is "zero wrong on 18 pull requests, and a precision I do not know yet." The cases that will
tell me are pull requests outside this replay, on both sides of each ruling, and those are the
evals the kit carries next.

## The part I trust most

The number I trust in this replay is not the 9 of 9. It is 13.

Thirteen drafts were dropped because the two pieces of code looked the same and behaved differently.
A date helper that printed a different format and returned a dash for null. A tag stripper that only
stripped one tag. A number formatter with no decimals against one with up to three. Every one of
those would have been a confident, well-cited, wrong comment, the kind that teaches an author to stop
reading the bot.

[Did the layer catch anything on a live pull request yet, or is it still off everywhere?]

That is what I mean by a quality layer: a reviewer that names the principle, shows the better way, proves it from the repository, and keeps its mouth shut
when the proof does not hold.

## What I have not shown

I have not shown that the layer stops the duplication rising. The repository went from 14.4 to 26.0
percent before any of this existed, and nothing here has run long enough to bend that line. I have
not shown that AI caused the growth either; the trailers only prove they rose together, and they
undercount. The replay ran every behavior check by reading code, because the scratch copies had no
dependencies installed, so no spec actually ran. And the precision after my rulings is a number I
gave myself.

What I have shown is smaller. The reviewer can find bloat on real pull requests, say it in a shape
an author can act on, and throw away 463 of 475 candidates to keep the 12 it can stand behind.

The first chart I made for this note was the wrong one, and the reviewer would have caught the
equivalent in code. Same principle, same repository, a closer look at the evidence. It just took me
a second pass to apply it to myself.

## Sources

- GitClear, [AI Copilot Code Quality, 2025](https://www.gitclear.com/ai_assistant_code_quality_2025_research),
  and its follow-up on the [maintainability gap](https://gitclear.com/the_ai_code_quality_maintainability_gap).
- DORA, [Accelerate State of DevOps Report 2024](https://services.google.com/fh/files/misc/2024_final_dora_report.pdf).
- METR, [Measuring the Impact of Early-2025 AI on Experienced Open-Source Developer Productivity](https://metr.org/blog/2025-07-10-early-2025-ai-experienced-os-dev-study/).
- RevMate, an LLM review assistant studied at Mozilla and Ubisoft, [arXiv 2411.07091](https://arxiv.org/abs/2411.07091).
- Martin Fowler, the [refactoring catalog](https://refactoring.com/catalog/) the principle names come from.
- [jscpd](https://github.com/kucherenko/jscpd), the clone detector behind the duplication numbers.

---

*The [judgment is human](ten-times-zero.md). The typing, by design, is not.*
