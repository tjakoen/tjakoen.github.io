# WHEN-CHECK run, 2026-12-02

This is the second-reader pass from [WHEN-CHECK](../standards/WHEN-CHECK.md), run on 2026-12-02 with the model haiku, run through three subagents. It was sent each standard's when line, summary and heading tree, never the body. It ranks the lines and does not decide: the owner read the lowest scores against the files and made the edits recorded at the end.

## Scores

A low score means the model found a mismatch between the when line and the headings.

| Standard | Score | The model's sentence |
|---|---|---|
| kickstart | 0.60 | The when line promises an interview, repo reading and a layer proposal before any scaffolding, but the file has only the headings 'The prompt' and 'After it plans', so the rule against scaffolding first has no heading. |
| conformance | 0.70 | The when line promises the mechanical doctor's coverage, the eight things only a model can judge, and rolling out across repos, and no heading names the doctor, the eight judgments, or the rollout; they may sit only inside 'The prompt' or 'What this does not do'. |
| main-flow | 0.70 | The when line promises rules before touching anything, committing, opening a PR and writing a handoff, and no heading names session start, commit, PR or handoff gates, nor verify-by-second-pass. |
| note-standard | 0.70 | The when line promises the figure requirement and where the file lives, but no heading names the figure requirement and none names file location. |
| claude.starter | 0.75 | The when line promises never to fork standard content and to wire existing repos, and the don't-skip-because-small-or-private rule, but no heading states the no-fork rule, the existing-repo wiring step, or the small-repo rule; the headings show only template sections. |
| ai-development | 0.80 | The when line promises the doc that drifts from the code and the rule not to skip because you have worked this way before, and no heading names either one; the pitfalls heading may cover the first, and nothing covers the second. |
| hooks | 0.80 | Heading 4c says 'four harnesses' while the summary names three and a ten-case list, and no heading names the case list the when line promises. |
| models-verify | 0.80 | The when line promises confirming an unverified model identifier and the 'checklist row is green' warning, and neither has a heading, and the dated run report from the summary has none either. |
| audit-standard | 0.85 | The when line says it governs writing and editing a repo's AUDIT.md, but no heading names AUDIT.md authorship; only the vague heading 'The two halves' might hold it. |
| design-standard | 0.85 | The when line promises guidance on choosing between two options, on integrations, on policies and screens, and on migrations, and no heading names options, integrations, or migrations; only the ADR, user flow, wireframe, and Supabase headings partly cover them. |
| session-loop | 0.85 | The when line says to read this before writing a plan file, but no heading covers plan files; section 8 covers session naming, not plan files. |
| voice | 0.85 | The when line names commit messages, release copy, social copy and product copy, but no heading names them; only Register by surface could cover them. |
| brief | 0.90 | The when line names a PANTRY plan or task note and a handoff prompt as covered surfaces, and no heading names either, though the shape headings and 'One shape, in the container each surface gives it' cover the shape itself. |
| commit-standard | 0.90 | The when line says VOICE owns how the words read and that a one-line fix still gets its gitmoji and a bullet, and no heading points to VOICE or states the small-change rule, though 'The shape' and 'Merges and squashes' cover the rest. |
| dashboard | 0.90 | The when line says FIGURES owns any chart inside a component and that the rule applies to internal pages, and no heading mentions FIGURES, charts, or the internal-page case, though the other eleven headings match the promised page content. |
| decisions | 0.90 | The when line names review tours that end in a question and approval steps as covered surfaces, and no heading names them, though 'The four ways' and 'What picks between them' cover the choice; the handoff shape is correctly deferred to SESSION-LOOP. |
| figures | 0.90 | The when line promises timelines, ratios and architecture diagrams, and no heading names them; the data-viz and flow scaffolds are the only places they could sit. |
| glossary | 0.90 | The when line says it owns vocabulary, not process, but the 'The loop' heading does not say whether it defines terms or describes process, so the boundary cannot be checked from headings alone. |
| graph | 0.90 | The when line promises 'map this directory', and no heading covers directory mapping; the query-by-symbol heading covers only symbol lookups. |
| intake | 0.90 | The when line promises a definition of done, and no heading names it; it can only sit inside 'The four questions' or 'The brief'. |
| local-ai-standard | 0.90 | Choosing a model profile has no heading of its own and sits only implicitly under 'Start from the visitor's task' or 'Keep each boundary legible'. |
| loop | 0.90 | The summary promises seven stages, each with an artifact and a gate, but no heading lists the stages; they must sit under 'What each stage owes the next'. |
| models | 0.90 | The when line says 'before adding an agent' but no heading covers adding an agent; the closest is section 2 on roles. |
| readme-standard | 0.90 | The when line names the made-with badge as its own item, but no heading isolates it; it is only implied by The standard and Category menu. |
| tour-standard | 0.90 | The when line promises a status vocabulary and surface selection, which no heading names; they sit inside The seven rules and are not findable from the headings. |
| which-skill | 0.90 | The when line promises routing for a session that is new to the estate and for answering from memory, but no heading names either case; Before the work and When nothing here fits only partly cover them. |
| ai-repo-standard | 0.95 | Every machinery item the when line names (CLAUDE.md, sync table, AUDIT.md, memory versus committed docs, machine-checkable rules) has a heading, and the repeated-mistake symptom is carried by heading 0 and heading 4. |
| prompt | 1.00 | There is no mismatch: the five checks, the polish pass, prompts that live in files, and rationalizations each have a heading that matches the when line. |
| tree | 1.00 | There is no mismatch: the whitelist, placement map, fold threshold, and honest limits headings match the when line's promises. |
| when-check | 1.00 | There is no mismatch: the mechanical checks, the second-reader pass, and when to run it each match a promise in the when line. |

## The three lowest

These are the ones to read against the file first: kickstart (0.60), conformance (0.70), main-flow (0.70).

## Not sent

No standard was marked confidential, so every one with a when line was sent.
Every reply carried a readable score.

## What was changed

No when line was edited. I read the three lowest against their files, and the reading changed what the scores mean.

- Kickstart (0.60): the model is right that the headings give no signal, since the file has only two, but the when line is accurate. The interview, the repo reading and the layer proposal are all in the prompt under the first heading.
- Conformance (0.70): partly right. The doctor and the rollout are described in the prompt body, and no heading names them, so a reader skimming headings would not find them.
- Main-flow (0.70): the model is wrong. The seven stages, with the commit and handoff gates, are in a table above the first heading, which the pass never saw.

The pass reads headings only. A low score says that a promise is not findable from the headings, not that the when line is false, and a rule that lives in a table or a prompt body scores low however true it is. The run was made with haiku through three subagents because the claude command was signed out, so the tool's own sending path has still not run.
