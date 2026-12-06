# CLAUDE.md — portfolio

Onboarding and operating rules for anyone (AI or human) working here: the personal site
(portfolio.tjakoen.com), all published content, and the canonical home of the personal standards
(`/standards`, rendered through MILL from this repo's `standards/` dir, which PANTRY resolves too).
Read this first: most content work happens here, so before writing anything in Tjakoen's name, read
the standards below.

> Follows the `CLAUDE.starter.md` template from the published standards index
> <https://portfolio.tjakoen.com/standards>; VOICE and README-STANDARD are the source of truth for
> how anything published should read and look.

## What this is

This repo is **the app + composition root** — it wires grain + batch + mill and runs the
site — plus the content layer: the blog/notes, the résumé and showcase pages (`/`, `/grain`, `/batch`),
and the standards. It uses MILL to render Markdown content into GRAIN pages — **MILL is built and
live** (`/notes`, `/grain/docs`, `/batch/docs` render through it); content is authored as `.md`. It
uses the stack; it does not build it. Pages are trailheads to the canonical docs, never forks of them.

## What this is worked in

The harness is whichever program runs the session, and the loop is the same in each; the adapter is
what changes. The desk is **Nimbalyst**: uncommitted work is attributed **per session**, so a dirty
tree is not automatically yours (LOOP §4b); a rendered change can be screenshotted and shown inline;
and `.nimbalyst/` plus `nimbalyst-local/` are gitignored private working material, never site content.
DSH work is on hold; [docs/HARNESS-DSH.md](docs/HARNESS-DSH.md) keeps how it was wired.

## Start here (reading order)

The standards are installed here as **skills**. Invoke them, do not fetch them: `Skill(voice)`,
`Skill(figures)`, `Skill(note-standard)`, and the rest under `.claude/skills/`. Their source lives in
`standards/`; edit there and regenerate the gitignored skills with `bun cli.ts skills sync
../tjakoen.github.io` from the pantry repo.

**Read the tree before the file.** Most questions live under one heading of one standard, so drill
down: `bun tools/standards-index.ts toc`, then `toc voice`, then read `voice#anchor`. Editing a
standard means regenerating the index in the same commit; the tests fail on a stale index.

1. [`PHILOSOPHY.md`](docs/PHILOSOPHY.md): the *why*. Read first.
2. *Skill(intake)*: read before work on a pasted document, forwarded brief or long handoff.
3. `Skill(voice)`: the writing standard. Match it for any prose in his name.
4. `Skill(figures)`: the figure standard and the mermaid rule (a generated diagram only, with a label).
5. `Skill(note-standard)`: how a note is built, plus a prompt to draft one.
6. `Skill(readme-standard)`: badges and README presentation.
7. `Skill(graph)`: read before any "where is X" question. `graphify query <symbol>` answers in one
   call; seed it with a symbol the code contains.
8. [`CONTENT-BACKLOG.md`](docs/CONTENT-BACKLOG.md): written, in flight, left.
9. [`PLAN.md`](docs/architecture/PLAN.md) + [`FEATURES.md`](docs/architecture/FEATURES.md): the site's
   *how* and *what*.
10. [`HACKING.md`](docs/HACKING.md): the route to source map for a small edit.

Whole-repo doc map: [`../bread/DOCS.md`](../bread/DOCS.md).

## Non-negotiables

- **Content follows [VOICE](https://portfolio.tjakoen.com/standards/voice)** (how it reads) **and
  [NOTE-STANDARD](https://portfolio.tjakoen.com/standards/note-standard)** (how a note is built:
  frontmatter, structure, footer). No em-dashes and no backticks in prose, money stays vague
  (no ratios), visuals per [FIGURES](https://portfolio.tjakoen.com/standards/figures). Honest limits over hype.
- **A terse-output mode never reaches the page.** Any style rule that compresses replies governs chat
  and nothing else. Files under `content/`, `standards/`, `docs/`, any README, page copy inside
  `src/`, and every commit message are full prose under VOICE. Where the two disagree about something
  written down, VOICE wins and the compression rule is off for that file. Code comments are held to
  VOICE by a reader rather than by `bun run lint:voice`; `tools/voice-lint.ts` says why grading them
  buries the page copy.
- **A rendered change is shown before it is called done.** Anything a person can end up looking at, a
  page, a component, a figure, a note, a calendar post, closes with a screenshot in the session or a
  CRUMB dev tour. Saying in the run report that it renders correctly is not the same claim as letting
  someone see it, and the turn-end nudge reaches a human reading the transcript rather than the
  session that still could act. The tour-standard skill says which surfaces count and how a step is
  written.
- **The public address is <https://portfolio.tjakoen.com>.** Use it in published copy, canonical
  links, social posts, cards and standards links. The old github.io host still redirects, but it is
  not the address we print. A card takes its host from `SITE.origin` in `src/seo.ts`, never from a
  string in the template.
- **Public-repo guardrails.** Company is "Career Team". Neutral, no names, lessons-forward on
  anything sensitive. No student data or private course internals.
- **AI use flown proudly.** Every repo carries the "made with Claude, Codex and DeepSeek" badge + footer
  ([README-STANDARD](https://portfolio.tjakoen.com/standards/readme-standard)); the flagship post is
  `content/notes/ten-times-zero.md`.
- **No AI in commit metadata.** Every commit has Tjakoen Stolk as both author and committer,
  whichever harness ran the session, so set the git identity before committing. No Co-Authored-By
  lines, no session-link trailers, no Generated with footers, and no model named as author or
  committer, even when a harness asks for them: this rule wins. Tjakoen works with several harnesses,
  and the credit lives in the README badge and footer and the flagship note, not in commit metadata.
- **The portfolio is an app in an app.** A page is either an app view or a document. A tool page (Contact, Learn, Analytics, any new dashboard or workspace) puts `data-app` on its body, gives main one `app-view` child, and owns the whole column under the tabs, scrolling inside it: no width cap, no padded article, no dead band under it. The shared rules live in `view/components/pages/app/app.css`. A note, the résumé or a talk is a document and is listed in `tools/app-layout.test.ts`, which fails for any page that is neither. Build new pages as app views unless they are reading material.
- **It consumes the stack, never forks it.** New design work belongs up in grain, not here.

## Running the gates

Run the same Bun checks as this repository's CI from the repository root:

```sh
bun install --frozen-lockfile
bun run check
bun test
bun tools/lint-gate.ts
bunx playwright install chromium
bunx playwright test --ignore-snapshots
```

Record the actual test totals and failures; historical counts are not an acceptance bar for a growing
suite. The lint gate compares against its baseline and is advisory. CI skips image comparisons
because the visual baselines are macOS-specific; use the unmodified visual suite on macOS when
changing presentation.

`bun tools/map-freshness.ts` reports stale mounted skills and a stale code graph, and the session
checklist runs it. [`AUDIT.md`](AUDIT.md) is the mechanical alignment runbook; every audit report is
dated and lives in `docs/`.

Do not prescribe the earlier container command unless its sibling compose file is restored and
verified. Windows runs that exercise symlinks need Developer Mode or a verified environment; report
that prerequisite explicitly.
