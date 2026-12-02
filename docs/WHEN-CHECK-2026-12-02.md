# WHEN-CHECK run, 2026-12-02

This is the second-reader pass from [WHEN-CHECK](../standards/WHEN-CHECK.md), run on 2026-12-02 with the model haiku. It was sent each standard's when line, summary and heading tree, never the body. It ranks the lines and does not decide: the owner read the lowest scores against the files and made the edits recorded at the end.

## Scores

A low score means the model found a mismatch between the when line and the headings.

| Standard | Score | The model's sentence |
|---|---|---|
| conformance | 0.60 | The when line promises what the mechanical doctor already covers and the eight things only a model can judge, but no heading names either, so a reader scanning the headings would not be led to that split or to the eight checks, which seem to sit inside 'The prompt'. |
| kickstart | 0.60 | The when line promises an interview, repo reading, and a layer proposal before any scaffolding, but the headings only name "The prompt" and "After it plans", so nothing in the heading tree shows the layer-choice or no-scaffolding-first guidance the when line depends on. |
| note-standard | 0.70 | The when line promises the stakes-first opener, the figure requirement and where the file lives, but no heading names any of these, so a reader scanning the headings would not be led to those rules. |
| readme-standard | 0.70 | The when line promises the title emoji, the made-with AI-use badge rule (a missing one is a real miss), and the don't-skip-if-internal rule, but no heading names the title emoji or the AI-use badge, and the headings don't signal that a reader must open the file for the miss rule. |
| loop | 0.72 | The when line promises guidance on uncommitted or unpushed work piling up across sessions, but no heading names stranded or unpushed work; it is only implied under the heartbeat's skipped-chores framing, so a reader looking for it would not be sure to find it. |
| models-verify | 0.72 | The when line promises the verifier's pass criteria and the triggers for registry changes and unverified model identifiers, but no heading names those; the 'The prompt' and 'Phase B checks' headings don't clearly hold the pass criteria, and the 'don't skip because the checklist row is green' rule has no heading. |
| claude.starter | 0.80 | The when line promises a first-wiring step and an insistence that small, private, or prototype repos must not skip the file, but no heading states the wiring step or that anti-skip rule, so a reader led here by it has to hunt through the non-negotiables and Docs sections for them. |
| figures | 0.80 | The when line promises a rule that no figure publishes without an accessible name and a refusal of unlabelled mermaid fences, but those rules have no heading of their own and sit only under the data-viz and flow non-negotiables or the figure-shapes section, so a reader scanning headings may not find them. |
| local-ai-standard | 0.80 | The when line promises guidance on choosing a model profile and auditing an existing feature before tuning, but no heading names model selection or profile choice, so that rule sits under the visitor-task and boundary headings where a reader choosing a model may not be led to it. |
| models | 0.80 | The when line covers pinning, roles, the strong tier, the registry and harness claims, and the headings hold those, but sections 12 to 16 and 18 (escalation records, supervisor, context budget, continuation checkpoints, Model Scout, where records live) hold rules that a reader pinning a model would not be led here to find. |
| session-loop | 0.80 | The when line promises guidance before writing a plan file, but no heading names plans, and the headings add model economy, delegation and session naming, which the when line never mentions. |
| tour-standard | 0.80 | The when line promises rules for choosing surfaces, writing review and verify lines, and the status vocabulary, but the headings never name these, so they are only reachable by opening "The seven rules", a generic heading. |
| voice | 0.80 | The when line promises guidance for commit messages, release copy and social copy, but no heading names those surfaces (only "Register by surface" and "What a reader meets first" are close), so a reader on a commit would not be led to a section that covers it. |
| graph | 0.82 | The when line says to consult the graph before any code-search question, but heading 4 ('When not to reach for it') carves out exceptions the when line never mentions, and no heading covers its 'map this directory' or 'find all uses of' examples. |
| ai-development | 0.85 | The when line's promises (what the human owes up front, the bar, the recurring pitfalls) map onto headings 1, 3 and 5, but the 'Seeing the work' and 'Reusable prompt' rules under headings 4 and 7 are not signposted by the when line, so a reader following it would not be led to them. |
| main-flow | 0.85 | The when line promises an ordered view of the library's seven stages and their owning standards for newcomers, but no heading names that ordered list; it is only implied under 'What each stage owes the next'. |
| when-check | 0.85 | The when line promises a rule for adding or renaming sections that other standards cite by number, but no heading names that rule, so a reader would have to find it under 'What the mechanical checks cover'. |
| glossary | 0.88 | The when line promises vocabulary for plans, notes, reviews and handoffs, but no heading names reviews or notes, and the terms that list covers are spread under generic headings like "Work and ownership" and "Rules about words" rather than grouped where a reader would look. |
| hooks | 0.88 | The when line promises which event each hook fires on, the deliberate limits, the off switches and the adapter case list, and the headings deliver those, but the when line never mentions the output gates in 4b or the red-flags list in 7, so a reader would not know to open this file for them. |
| commit-standard | 0.90 | The when line's warning that a one-line fix still needs its gitmoji and a bullet has no heading of its own, so a reader would have to find it inside 'The shape'. |
| dashboard | 0.90 | The headings cover the when line's promises (order, what each item owes, board and drawer, one-scroll, two-width check), but nothing in them says that chart rules belong to FIGURES, which the when line names as the owner of any chart inside a dashboard. |
| decisions | 0.90 | The when line's named surfaces (decision request, review tour, handoff, prompt card, approval step) are covered by the 'four ways' and 'how the answer comes back' headings, but the headings never name review tours or prompt cards, so a reader would have to infer that they fall under the four ways. |
| design-standard | 0.90 | The when line names requirements and migrations, which no heading addresses directly. Requirements are not a listed artifact, and migrations appear only as Supabase declarative schemas, so a reader looking for migration rules may not be led to the right section. |
| intake | 0.90 | The when line's promises (the four-question envelope, the definition of done, and the no-skip warning) all have headings, but the when line does not signal the 'when it does not fire' exception test in heading 2, which a reader might need. |
| which-skill | 0.90 | The when line's triggers for a new session and for answering from memory have no heading of their own, though the phase tables under the headings route them, so the mismatch is minor. |
| brief | 0.92 | The when line names handoff prompts, review and ticket replies, and PANTRY plan notes, which only the container heading (8) reaches, and it never names them; the rest of the headings match the promised scope. |
| prompt | 0.92 | The when line's promises (five checks, at most three questions, and debt rules for prompt files) each map to a heading, and the 'don't skip because it looks clear' warning is covered by Rationalizations; the only soft spot is that 'debt rules' is never named as such, so a reader may not expect them under section 4. |
| tree | 0.92 | The when line promises root-slot criteria, a placement map, a fold threshold and the limits of the rule, and headings 2, 3, 4 and 5 each hold one of those, so there is no real mismatch; headings 6 and 7 (hardening ladder, checklist) go beyond the promise without contradicting it. |
| ai-repo-standard | 0.93 | The when line's triggers (CLAUDE.md, sync tables, AUDIT.md, memory vs. committed docs, machine-checkable rules) each have a matching heading, and the repeated-mistake symptom is covered by the 'hard-won lessons' part of section 4, so the only gap is that the symptom is not named as a symptom in any heading. |
| audit-standard | 0.93 | The when line's promises (the nine dimensions, severity, the parallel fan-out, the report artifact, and when to run an audit) each have a matching heading; the only soft spot is that writing or editing a repo's AUDIT.md has no heading of its own and sits under the report section. |

## The three lowest

These are the ones to read against the file first: conformance (0.60), kickstart (0.60), note-standard (0.70).

## Not sent

No standard was marked confidential, so every one with a when line was sent.
Every reply carried a readable score.

## What was changed

No when line was edited. I read the three lowest against their files.

- Conformance (0.60): the model is right that no heading names the mechanical doctor or the eight judgments. Both are in the prompt body and under the section on what the pass does not do, so the line is accurate and hard to find.
- Kickstart (0.60): the same finding as the earlier run. The file has two headings, and the interview, the repo reading and the layer proposal all sit in the prompt under the first.
- Note-standard (0.70): the model is right that no heading names the figure requirement. It is a bullet under Structure, so the line is accurate and the rule is one level down.

This is the run through the tool's own path: the claude command in print mode with haiku, one call per standard, 30 scored and none unreadable. It took about 25 minutes, because every call loads the session-start hooks. An earlier run the same day went through three subagents and is in the git history of this file. The two agree on the lowest group. They differ on main-flow, which the subagent run scored 0.70 and this run scored 0.85; reading the file had shown the 0.70 was wrong, since the stages sit in a table above the first heading.

The pass reads headings only. A low score says a promise is hard to find from the headings, not that the when line is false.
