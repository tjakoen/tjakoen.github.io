---
name: portfolio-freshness
description: Read this BEFORE committing work in the portfolio repo, and whenever the commit hook says a surface is behind. It finds which pages a visitor reads have fallen behind the work (the desk feed, the "what shipped recently" letter in the mailbox, the calendar, the plans board, the analytics snapshot, the résumé data) and updates them in the same change. Don't skip because the commit is small: the surfaces go stale one skipped commit at a time.
---

# Portfolio freshness

The portfolio describes work that keeps moving, and several pages describe it by hand. This skill is
the procedure that keeps them in step. The check is `tools/portfolio-freshness.ts`; a PreToolUse hook
(`.claude/hooks/portfolio-freshness.sh`) runs it when a session types `git commit` and prints what is
behind. The hook only reports. The words are written here, under VOICE, by the session that did the
work, because that session knows what shipped.

## 1. Run the check

```sh
bun tools/portfolio-freshness.ts
```

Each line says `STALE`, `ok` or `skip`, what the evidence is, and the fix. `skip` means no evidence
was available (no analytics snapshot locally) and is not a failure. For each STALE line, do the step
below, then rerun until the line reads `ok` or you have decided, out loud, to leave it.

## 2. Update each stale surface

Load `Skill(voice)` before writing a word of prose. Everything below carries Tjakoen's byline.

- **Desk feed** (`content/data/desk-feed.json`). Read `git log --since=<newest entry date> --format='%cs %s'`,
  group the feature commits (the sparkle gitmoji) by theme, and write three to six entries in the file's
  own shape: `id`, `date`, `kind: "shipped"`, `title`, `body`, `tags`, `links`, `link`, `icon`. One entry
  per theme, not per commit. Every `href` must resolve on the running site.
- **Mailbox** (`content/data/mailbox.json`). The live letter has id `shipped` and the date the checker
  reads. Rename the old one to `shipped-<its date>` and move it to the `archive` folder, then write the
  new `shipped` letter dated today. Say what shipped since the old letter, in plain sentences, and keep
  the letter's honest tone: it is a real letter inside a costume. Do not touch the pinned `write` letter.
  The `welcome` letter ("About this mailbox") says what the panel can do, so reread it against the
  panel whenever the mail page changed, and update its text and date. The CI letters are declared
  costume: roll their dates forward with the deploy, and say nothing a real run did not do.
- **Calendar** (`content/events/*.md`). Events are things that happened, so do not invent one. Ask
  Tjakoen what happened since the newest event (a talk, a cohort, a launch), then add one file per event
  in the existing frontmatter shape, with `date:`, `kind`, `location`, `tags`, `summary`.
- **Plans** (`plans/*.md`). The checker flags a `doing` or `blocked` plan nobody touched for two weeks,
  and a `done` plan with open tasks. For each, read the plan, then check the code and the run report in
  `artifacts/runs/`. Set the status the evidence supports and tick only tasks that are finished. Never
  take a plan another session holds.
- **Analytics.** The snapshot is pulled at deploy, where the Cloudflare secrets live. Locally,
  `bun run analytics:pull` works only with `CF_ACCOUNT_ID` and `CF_ANALYTICS_TOKEN` in the environment.
  Without them, leave it and say so.
- **Résumé data** (`content/data/cv.json`). Ask what changed in role, teaching load and skills before
  editing. Do not guess from git.

## 3. Close it

1. `bun test` and `bun run check` pass.
2. Show the rendered change. A feed entry, a letter or a calendar event is something a person looks at,
   so screenshot it or run a CRUMB tour before calling it done.
3. `bun tools/portfolio-freshness.ts` again. Anything still STALE is named in the commit body as left on
   purpose, with the reason.
4. Commit by pathspec, per COMMIT-STANDARD. Update the surface in the same commit as the work when it can
   be, or in a following `📝` commit, never in a later session.

## Tuning

The thresholds live in `THRESHOLDS` in `tools/portfolio-freshness.ts`. A new surface is one entry in
`SURFACES` and one test in `tools/portfolio-freshness.test.ts`. Prefer evidence from git over a clock;
use a clock only where nothing else exists, and say so in the finding.
