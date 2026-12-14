---
title: standards/ — how I build, write, and work with AI
summary: The index - one line per standard, so a reader loads one file, not nineteen.
---

# 📐 standards/: how I build, write, and work with AI

[![Made with Claude, Codex and DeepSeek](https://img.shields.io/badge/Made_with-Claude_%C2%B7_Codex_%C2%B7_DeepSeek-D97757)](https://portfolio.tjakoen.com/notes/ten-times-zero)
[![License: Apache 2.0](https://img.shields.io/badge/license-Apache_2.0-blue)](LICENSE)
[![Published](https://img.shields.io/badge/published-portfolio.tjakoen.com%2Fstandards-2ea44f)](https://portfolio.tjakoen.com/standards)

The single source of truth for how I work across every repo: how I build software with an AI
partner, how anything under my byline reads, and how a new repo is set up. Public and portable:
any repo of mine references this folder instead of copying its own drifting rules.

I maintain these as the current working standards for repositories that adopt this folder. The
applicability line on each page says when it applies; read the linked file before relying on a rule.

**How to use this, human or AI:** read this index first, then read **only** the standard the task in
front of you needs. Each line below is the whole hook: that's the point, so you load one file, not
six.

Every standard here is also mounted as a skill, so an agent can reach it without being told the name.
The library, its install command and the way in are at [the skills page](/skills).

## The standards

| Read this when you're… | Standard | In one line |
|---|---|---|
| **Building anything with an AI** | [AI-DEVELOPMENT.md](AI-DEVELOPMENT.md) | The working relationship, the definition of done, the conventions and pitfalls every change is held to. The rulebook. |
| **Starting a whole piece of work, or feeling stuck in one** | [MAIN-FLOW.md](MAIN-FLOW.md) | The seven stages from orient to close, the standard that owns each, the artifact it leaves and the gate that ends it. The ordered view of this folder. |
| **Not sure which standard applies** | [WHICH-SKILL.md](WHICH-SKILL.md) | One table from the task in front of you to the standard that governs it, so a cold session loads one file instead of four. Routes only; the named standard owns the rule. |
| **Meeting a word that does not resolve in one read** | [GLOSSARY.md](GLOSSARY.md) | The estate's working vocabulary: desk, door, surface, intent, grade, lane, envelope, claim, handoff. One line each, the word as it is used here. |
| **Changing a standard's when line, or checking that the lines still match their files** | [WHEN-CHECK.md](WHEN-CHECK.md) | What the tests prove about the one hand-written pointer an agent reads before opening a standard, the second-reader pass that ranks the lines that have drifted, and what neither can see. |
| **Adding or tuning browser-local AI** | [LOCAL-AI-STANDARD.md](LOCAL-AI-STANDARD.md) | Decide which tasks need a model, measure real outcomes, tune the failing layer, and account for browser costs and limits. |
| **Structuring a repo so AI sessions compound** | [AI-REPO-STANDARD.md](AI-REPO-STANDARD.md) | The repo-side companion to AI-DEVELOPMENT: the kit you commit (the map, the contracts, the guardrails) so every AI session inherits what the last one learned. AI-DEVELOPMENT owns the working relationship; this owns the repo. |
| **Auditing a repo (or writing its AUDIT.md)** | [AUDIT-STANDARD.md](AUDIT-STANDARD.md) | The whole-repo pass: the nine quality dimensions, the severity words, the parallel subagent fan-out that runs it, and the report it owes. AI-REPO-STANDARD owns the per-repo runbook file; this owns what an audit actually looks at. |
| **Building a dashboard, a home page or a board of work** | [DASHBOARD.md](DASHBOARD.md) | Lead with what needs the reader, give every item one verb and one action, keep it to one scroll, and let the theme carry the colour. GRAIN owns the parts; this owns how they are put together. |
| **Planning a schema, a screen or a data flow** | [DESIGN-STANDARD.md](DESIGN-STANDARD.md) | The design folder: crow's-foot ERD and dictionary generated from the Supabase schemas, a Gane and Sarson DFD that feeds the privacy assessment, C4, flows, wireframes, Nygard ADRs, and traceability from requirement to test as the gate. |
| **Deciding where a file lives / unbloating a root** | [TREE.md](TREE.md) | The layout standard: keep the root a readable index, only load-bearing files earn a place there, everything else folds one level down into a named home. AI-REPO-STANDARD owns *which* files exist; this owns *where* they sit. |
| **Running a session / handing off** | [SESSION-LOOP.md](SESSION-LOOP.md) | The session lifecycle: orient, the loop, the recurring chores, memory (so lessons stick), the handoff, and model economy. |
| **Running one AI workflow across every repo** | [LOOP.md](LOOP.md) | The system *around* the sessions: the work-triggered heartbeat that makes skipped chores visible, the thin-kit shape, the accountability contract that keeps an unattended run honest. One floor above SESSION-LOOP. |
| **Finding out whether a rule is enforced or only written** | [HOOKS.md](HOOKS.md) | The machine-level hooks that fire in every session: the doctor at session start, the human-lane deny before a write, the envelope check before a spawn. What each one cannot do, the off switch for each, and the adapter contract that holds Claude Code, Codex and DeepSeek Harness to the same six signals with a ten-case conformance list. LOOP owns the rules; this owns the machinery under them. |
| **Pinning a model or choosing which tier runs a piece of work** | [MODELS.md](MODELS.md) | The portable model policy: six roles on three tiers, the main session on execution, escalation by delegation instead of a model switch, the effort ceiling, the registry as the only home of model identifiers, and five conformance levels. SESSION-LOOP section 6 owns the routing advice; this owns the role contract. |
| **Answering a code question without burning the window** | [GRAPH.md](GRAPH.md) | Ask the code graph a scoped question before you fan out grep, reads, and subagents. Query by symbol not prose, keep it fresh with a free per-edit hook, never commit the artifact. The retrieval half of the loop. |
| **Writing prose in my name** | [VOICE.md](VOICE.md) | The writing standard: cadence, the honesty clause, the machine-tells to refuse, and what a reader meets first. Owns *how it reads*, and what they read first. |
| **Drafting a note / blog post** | [NOTE-STANDARD.md](NOTE-STANDARD.md) | How a note is built (frontmatter, structure, footer), plus a runnable prompt. Owns the *artifact*; VOICE owns the words. |
| **Building a talk deck** | [TALK-STANDARD.md](TALK-STANDARD.md) | How a talk is built: the page contract, one idea and one figure a slide, the wiring the Learn questbook follows, and what a test enforces. Owns the *artifact*; FIGURES owns the figures, VOICE the words. |
| **Handing over a change someone has to look at** | [TOUR-STANDARD.md](TOUR-STANDARD.md) | How a CRUMB review tour is built: one step per changed surface, a verify line the reviewer can actually run, an honest status. Owns the *artifact*; LOOP owns the rule that a rendered change owes one. |
| **Asking the human something a run can't decide** | [DECISIONS.md](DECISIONS.md) | The four surfaces a question can land on (chat, the inbox, a tour's decision card, the handoff), what picks between them, what a request has to carry, and the one channel an answer comes back on. LOOP owns how much scrutiny a change earns; this owns where the question goes. |
| **Reading what a run says to me** | [BRIEF.md](BRIEF.md) | Where the ask goes, why a step is numbered and carries its prompt, why anything that renders arrives running and linked, and why a table beats a paragraph once there are three things to compare. DECISIONS owns which surface a message lands on; this owns the shape inside it. |
| **Turning a pasted ask into scoped work** | [INTAKE.md](INTAKE.md) | The arrival half of the envelope: four questions a person answers before a session starts spending, the test for when no brief is needed at all, and where the brief lands. LOOP section 4b owns what an envelope is; this owns getting one written before the work rather than after. |
| **Opening a session, or editing a prompt that lives in a file** | [PROMPT.md](PROMPT.md) | The five checks an opening prompt is held to and the polish pass that asks at most three questions before work starts, plus the debt rules for instruction files and skills. INTAKE owns the long paste; this owns everything shorter. |
| **Making a diagram or chart** | [FIGURES.md](FIGURES.md) | The figure standard: two tokenized inline-SVG scaffolds (data-viz + flow), one palette each; mermaid publishes only as a generated, labelled fence. |
| **Setting up a README** | [README-STANDARD.md](README-STANDARD.md) | Title emoji, the honest badge row, the "built with Claude" footer, plus a runnable prompt. |
| **Writing a commit message** | [COMMIT-STANDARD.md](COMMIT-STANDARD.md) | A gitmoji, an imperative title under 72 characters, then one bullet per thing the commit did. |
| **Deciding which stack layers a new project needs** | [KICKSTART.md](KICKSTART.md) | A paste-in prompt that interviews you, reads the live stack and the public repos, and proposes which BREAD layers your project actually needs (and which it does not). The on-ramp before the repo exists. |
| **Starting a new repo** | [CLAUDE.starter.md](CLAUDE.starter.md) | The `CLAUDE.md` template that wires a fresh repo into all of the above from day one. |
| **Checking a repo is still wired** | [CONFORMANCE.md](CONFORMANCE.md) | A paste-in prompt for a repo that already exists: run the mechanical doctor, then judge the eight things it cannot, above all whether the loop is automated or only remembered. The upkeep pass for everything the other two on-ramps set up. |

## How they fit together

- **AI-DEVELOPMENT + SESSION-LOOP** are the engineering pair: the first is the standards, the second
  is the session mechanics that run against them. Start here for any building work.
- **LOOP** sits one floor above the pair: SESSION-LOOP owns a single session, LOOP owns the system that
  spans them: the heartbeat, the shared kit shape, the contract that holds across a whole estate of
  repos worked the same way. Read it when the question is "how does *every* repo run," not "how does
  this session run."
- **AUDIT-STANDARD** is the checking half of that same pair: AI-REPO-STANDARD says a repo commits an
  `AUDIT.md` of its own mechanical checks, and this says what a real pass looks at beyond them, how
  severe a finding is, and how to fan the reading out across subagents instead of grinding it
  serially. Read it before any full pass, and before writing a repo's runbook.
- **TREE** is the layout companion to AI-REPO-STANDARD: the latter decides *which* files a repo commits,
  TREE decides *where* each one sits and keeps the root a readable index instead of a junk drawer. Read it
  when a root has grown past a screen or a file has no obvious home.
- **GRAPH** is the retrieval half of that loop: a narrow rule for answering a structural code question
  cheaply (ask the graph before you fan out) that SESSION-LOOP's model economy and LOOP's heartbeat both
  lean on. Read it the moment you catch yourself about to grep the whole tree.
- **HOOKS** is the enforcement half of LOOP: LOOP section 2 says a mechanical tier fires at session
  start and turn end, and section 4b says the envelope is enforced where the tooling allows, and HOOKS
  is where you find out which of that is real on a given machine. Read it when a session-start report
  or a blocked write surprises you, and before touching anything under the machine's tools directory.
  It is deliberately honest about the holes: the write guard does not see the shell, the envelope
  check reads presence rather than quality, and two harness guards disagreed on one path rule until
  the case list in section 4c caught it, which is the argument for running the list rather than
  reading it.
- **VOICE + NOTE-STANDARD + README-STANDARD + FIGURES** are the writing set: VOICE owns the prose,
  the others own specific artifacts and point back at it. Start here for any published words.
- **TOUR-STANDARD** is the handover half of the engineering pair: LOOP's contract says a change that
  renders owes a review tour, and this says how to write one worth walking. Read it when the thing you
  changed is something a person can look at, and read LOOP section 2 with it for the limit, because a
  tour you wrote about your own change makes review cheap without making it done.
- **DECISIONS** sits across the three of them and answers a question none of them owns: where a
  question goes. LOOP section 4b says how much scrutiny a change earns, TOUR-STANDARD says what a
  tour is, SESSION-LOOP section 5 says what a handoff contains, and DECISIONS says which of those a
  given question belongs on and how the answer gets back. Read it when you are about to interrupt a
  human, which is the moment the choice is actually made.
- **INTAKE** is the arrival half of the seam DECISIONS sits on. LOOP section 4b says a run
  declares an envelope and SESSION-LOOP section 5 says a handoff carries one out, but neither says
  where the first one comes from when work turns up as a pasted document with no lane and no cap.
  INTAKE is that step, and it is measured rather than assumed: of 54 work blobs that opened a
  session in the portfolio, 7 carried a named envelope. Read it when a paste runs longer than a
  screen and wants something changed.
- **BRIEF** is the shape side of DECISIONS. DECISIONS picks the surface a message lands on; BRIEF
  says what the message says once it is there: the ask on the first line, every step he runs numbered
  and carrying its prompt, a link to anything that renders, bullets for detail, a table once there are
  three things to compare. Read it before writing anything addressed to me rather than to the code,
  on any harness, in chat or in a report.
- **KICKSTART + CLAUDE.starter + CONFORMANCE** are the on-ramps and the upkeep, in order: KICKSTART
  runs *before the repo exists*, deciding which layers the project needs; CLAUDE.starter is how the
  repo you then create inherits the whole set from day one; CONFORMANCE is what you run months later
  to find out whether any of it is still running. The first two are wiring, the third is the only one
  that catches wiring going quietly dead.

## The one rule this folder lives by

Single source of truth, everywhere. Each fact has exactly one home here; every other mention is a
*pointer*, never a copy. Two copies of a rule drift, and then both are suspect. If you find the same
thing stated in two of these files, one of them is a bug: fix it to a link.

---
🤖 **Built with Claude, Codex and DeepSeek, rules included.** The standards that govern how I work with AI were themselves written with it, which is either very meta or very honest, and I am going with both. **I don't prompt and pray, I prompt and prove.** [How I actually work with AI, receipts and all →](https://portfolio.tjakoen.com/notes/ten-times-zero)
