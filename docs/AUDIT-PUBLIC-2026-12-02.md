# Public-facing audit, 2026-12-02

This pass judged what a stranger can read: the README, the notes, the docs and standards, and the
content directories that the public repository serves. It followed AUDIT.md sections 1, 3 and 4 and
added a privacy scan, because a public repository is where a leaked name or address does the most
harm and no gate looks for one. The code-quality half was done the day before in
[AUDIT-2026-12-01.md](AUDIT-2026-12-01.md) and is not repeated. The gate is green apart from one
unit test that timed out once under load. The finding that mattered most is not in the gate: the
repository publishes about 750 badge pages that name individual students. The owner confirmed
those students consented, so it is downgraded to a missing record.

## Findings

| Location | Severity | Dimension | Problem | Fix and status |
|---|---|---|---|---|
| *content/badges/* (1505 tracked files) | none | Input validation | Learner pages name students. The owner confirmed on 2026-12-02 that the students consented. | Accepted by the owner. No change. |
| *content/badges/*.ob.json* (about 750 files), *artifacts/runs/2026-11-27-lint-drift-learn-map.md:34* | none | Input validation | The issuer address appears in the badge files and one run report. | Accepted by the owner as a non-issue. No change. |
| *plans/decisions/answers.jsonl:43*, *plans/memory-dream-2026-11-21.md:8*, *tools/dream.test.ts:159*, 12 files under *artifacts/* | minor | Readability | Absolute home-directory paths exposed the username and the local layout. | Fixed. Each path now reads */Users/example*; the dream tests pass (35 pass, 0 fail). |
| *content/notes/how-my-sessions-walk-the-tree.md*, *content/notes/how-the-model-layer-works.md* | none | Readability | Both are PUBLISHED with no *social:* block. | Accepted by the owner: companion notes need no share block. |
| *content/badges/* (737 files) | minor | Readability | Badge ids and image links still use the old *tjakoen.github.io* host, against the rule to print *portfolio.tjakoen.com*. | Accepted by the owner as fine. No change. |
| *content/notes/what-a-number-is-for.md* | minor | Readability | A DRAFT with no figure. N5 requires one before it publishes. | Accepted by the owner as fine. No change. |
| *content/notes/whitepaper-one-vocabulary.md:213-223, 382*, *content/notes/feels-like-an-app.md:21*, *content/notes/ten-times-zero.md:564* | minor | Readability | Eleven voice-lint warnings: emoji in published prose and a word that came free with the model. Zero tells. | Accepted by the owner as fine. No change. |
| *bun test*, test name not captured | minor | Tests | One test timed out at 5000 ms in the full run (1201 pass, 1 fail, 150 s). A second run printed no timeout. | Open. Rerun with the reporter that names the test, then raise its timeout or remove the contention. |
| PANTRY doctor, run ledger | minor | Tests | The doctor says 44 of 110 run reports lack evidence, while *lint:runs* says 0 problems. The two checks cover different scopes. | Carried from 2026-12-01. Name the scope difference in the doctor output. |

## Rubric status

| Dimension | Evidence |
|---|---|
| Clean code | Not re-run; covered 2026-12-01. |
| DRY and atomicity | Not re-run; covered 2026-12-01. |
| Design-system use | Not re-run; covered 2026-12-01. |
| Efficiency | Not in scope for public content. |
| Error handling | Link gate, diagram gate and run-report gate pass. |
| Input validation | Two findings: the learner pages and the issuer address. Secrets scan of tracked files found no key, token or password. |
| Types | Typecheck exits 0. |
| Tests | 1201 pass and 1 timeout on the first run; the browser suite was not run. |
| Readability | Footer check (N3) clean. Figure check (N5) one draft. Social check (N4) two published notes. Voice lint 0 tells, 11 warnings. Dead-link lint clean. |

## Other checks that came back clean

- Commit metadata: 0 matches for Co-Authored-By or Generated with in the last 200 commits. Every
  author is Tjakoen Stolk; 14 committers read GitHub, which is the web merge button.
- Notes: 39 PUBLISHED and 14 DRAFT. No salary figure, no exact ratio, no student email and no
  sibling note linked by absolute URL. The only dollar signs are shell code in *ten-times-zero.md*.
- README: the badge row, the AI-use badge and the license split are present and resolve.
- The gitignore keeps *.nimbalyst/*, *nimbalyst-local/* and *artifacts/briefs/* out of the tree.

## Gate output

```text
bun install --frozen-lockfile   Checked 140 installs across 157 packages (no changes)   exit 0
bun run check                   $ tsc --noEmit                                         exit 0
bun test                        1201 pass, 1 fail, 8622 expect() calls, 1202 tests in 78 files [150.44s]   exit 1
bun run lint                    warnings only                                          exit 0
bun tools/lint-gate.ts          4591 flags, matching the 4591 in the baseline          exit 0
bun run lint:links              109 rendered files, no dead relative links             exit 0
bun run lint:runs               110 reports, 31 with a consulted list, 0 problems      exit 0
bun run standards:index --check standards/INDEX.json is current                        exit 0
bun tools/note-diagrams.ts --check                                                     exit 0
bun run diagrams:check          every diagram fence is named and has a committed SVG   exit 0
```

## What was not covered

- The browser suite, the export verifier and the WCAG sweep were not run, so the rendered site and
  its sitemap are unchecked here.
- The live site at portfolio.tjakoen.com was not fetched; this pass read the repository.
- Whether drafts stay off the public sitemap was taken from the 2026-12-01 commit, not re-tested.
- Image and deck content under *content/media* was not read; the student screenshots in the badge
  showcase are the part that most needs a human look.
- The sibling skills checkout (*D6*) and the PANTRY skill drift were not touched. The when-check
  skill is behind its source and needs a sync from the PANTRY repository.

## Done means

The owner reviewed the findings on 2026-12-02: the student pages, the issuer address, the missing
share blocks, the old host, the draft figure and the voice warnings are accepted as they are. The
absolute paths are fixed. The unit-test timeout and the doctor scope difference stay open as minors.
