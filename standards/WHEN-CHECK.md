---
title: WHEN-CHECK.md — the check on a standard's when line
summary: How the when line that decides whether an agent opens a standard is held to the folder by the tests, and how a second reader ranks the lines that no longer match their file.
when: >
  Read this BEFORE adding, renaming or rewriting the when line of any standard, before adding or
  renaming a section that another standard cites by number, and before running a pass that asks
  whether the lines still match their files. It owns the check on the when line: what the tests prove,
  what only a second reader can judge, and what neither can see. Don't skip because the tests are
  green - green means the pointers resolve, and a line can resolve and still lead nowhere.
---

# The check on a standard's when line

An agent that starts blank has to choose which standard to open, and the only thing it reads to
choose is the when line at the top of each file. That line is the one pointer in the folder that a
person writes by hand. Everything around it is generated: the standards index is
built from the headings, and the skills are hashed against their source, so neither can drift. The
when line can, and nothing used to hold it to the file it describes.

## Why the when line needs its own check

A when line fails in two ways, and neither one makes a noise. A weak line never fires, so the
standard it points at is never opened and the rule in it is never applied. A stale line fires and
points at the file that used to hold the answer, so the agent reads the wrong thing with full
confidence. A bigger context window does not help with either, because the model still has to be told
which file applies.

The idea for a separate check came from a thread under the note on
[vectorless RAG](https://portfolio.tjakoen.com/notes/vectorless-rag-by-accident/) with Stanimir
Tenev. His task logbook, Baton, rebuilds its board from the task folders every session, so the board
cannot drift. The next-step line of each task is still written by hand, so he checks those lines with
a second model that reads the line and the logbook and says whether they agree. The split is the same
here: what is generated is trusted, and what is written by hand is checked.

## What the mechanical checks cover

The standards index test, tools/standards-index.test.ts, holds every when line to three facts the folder can
prove. They run on every test run and cost nothing.

- Every when line opens with the words Read this, the phrase the agent scans for.
- Every standard a when line says it owns, or cites by section, is a standard that exists in the
  folder. GRAIN is the one allowed exception, because it is a repo and not a standard.
- Every numbered section a when line cites still exists in the standard it cites. A bare number
  matches a heading that starts with that number. A number with a letter, such as section 4b, matches
  either a heading that starts with 4b or a child heading marked (b) under section 4.

These checks catch a renamed standard and a renumbered section, which is how a line goes stale
without anyone touching it. They cannot say whether the line is still true. A when line that cites a
real section for a rule that moved out of it passes.

## The second-reader pass

The second-reader pass asks a different model whether a when line and its file still agree, and it is
run by hand. It stays out of the test run because it sends text to a model and costs money, and
because a test that calls a model gives a different answer on a different day.

For each standard with a when line, send the line, the summary and the heading tree from the index,
and ask the question below. It returns a score from 0 to 1 and one sentence. It ranks the lines and
does not decide anything: the owner reads the lowest few against the file and edits the line by hand.

```text
Below are the when line of a standard, its one-line summary, and its heading tree. The when line
tells a reader with no other context when to open this file.

Score from 0 to 1 how well the when line and the headings still agree. Lower the score if the when
line promises something no heading holds, or if a heading holds a rule that a reader following the
when line would never be led to the file to find. Answer with one line of JSON and nothing else:
{"score": 0.0, "sentence": "one sentence naming the mismatch, or saying there is none"}
```

The pass is written down as a tool, tools/when-check.ts. With no flag it sends nothing: it lists how
many standards it would send and prints the first prompt. With the run flag it sends each standard
through the claude command in print mode, with no tools and no saved session, and writes the dated
report described below. The tests for it use an injected reader, so they never reach a model. The first
pass ran on 2026-12-02 and its report is in the docs folder. It showed the limit of reading headings alone: a rule that lives in a table or in a prompt body scores low however true it is. A low score means the promise is hard to find from the headings, so read the file before editing the line. A run takes about half a minute a call, so all 30 standards took about 25 minutes, because each call loads the session-start hooks.

## What is held back

The pass sends the when line, the summary and the headings, never the body of the standard. A
standard marked confidential in its frontmatter is not sent at all, and the report names it as
skipped so the gap is visible.

Each run is recorded as a dated report in the docs folder. It carries the score for every standard sent, the
three lowest with the sentence the model gave for each, and what was changed in the when line as a
result. A score with no edit beside it says the owner read the file and found the model wrong, which
is worth keeping.

## When to run it

The mechanical checks run whenever the tests run, so there is nothing to schedule. Run the second
reader after the headings of a standard change, after any pass that adds or renames a section, and
before a release of the standards. A standard whose summary was rewritten is the likeliest to have a
when line that no longer matches.

The session-start freshness check says when a pass is due. It hashes exactly what the pass reads for
each standard, the when line, the summary and the heading tree, and compares that with the hash
recorded the last time a pass covered the standard. A standard whose hash moved, or that no pass has
covered, is listed as due, with the command that runs the pass for just those. The record keeps the when line beside its hash, so when the line itself moved the row prints the line that was covered over the line as it stands, and when only the summary or headings moved it says so. A flag that only says moved sends a reader to dig, and two lines side by side take a moment to judge. The check is free and
advisory. The pass is not free, so a person starts it, and records what it covered with the record
flag of the tool so the row clears.

## What this does not fix

A when line can be accurate and still weak. If its phrasing does not match how the task is actually
asked, the agent never reads it as a match, and no comparison with the file will show that, because
the file and the line agree. Only a read-back catches it: after a session finishes, ask which file it
opened for the task and why. The answer is a path, not a number, and it is the only evidence that the
line fired.
