# Lane 5: content, standards, docs and the reading path (2026-12-09)

Read-only audit. Nothing was edited except this file. Nothing was committed. No note status was changed.

## Gates run

| Command | Result |
|---|---|
| `bun tools/voice-lint.ts content/notes/*.md` | 0 tell, 11 warn (read below) |
| `bun tools/note-diagrams.ts --check` | exit 0 |
| `bun tools/standards-index.ts` check and `bun test tools/standards-index.test.ts` | 26 pass, 0 fail; INDEX.json is current |
| AUDIT.md section 3, N3 (footer) | clean |
| N4 (social block) | 13 published notes lack it; 11 are dated before 2026-09-01 (snapshot rule) and 2 are companions (named below); no real failure |
| N5 (figure) | only `what-a-number-is-for.md`, which is DRAFT; no published failure |
| N7, N10 | clean |
| N9 (`$[0-9]`, salary, exact ratios) | clean; `ten-times-zero.md:239,304` are awk code, `grain-dashboards-that-say-their-baseline.md:54` is a figure placeholder (€48.2k as demo data) |

N4 exceptions, named: `how-my-sessions-walk-the-tree.md` (companion: true, line 5) and `how-the-model-layer-works.md` (companion: true, line 8). Pre-2026-09-01: the-console-i-built-to-stop-drowning, feels-like-an-app, origin-story, the-browser-grew-up, build-the-floor, one-loop-every-repo, whitepaper-one-vocabulary, the-check-that-never-ran, how-i-turned-github-into-a-classroom, why-i-teach, watch-its-hands.

The 11 voice warns, read: `whitepaper-one-vocabulary.md:213-223` are check marks and crosses in a comparison table (symbols, not decoration; acceptable). `feels-like-an-app.md:21`, `ten-times-zero.md:564` and `whitepaper-one-vocabulary.md:382` hit the free-with-the-model word list; the lines read plainly in context and are judgment calls, not failures.

## Findings

| file:line | severity | dimension | problem | fix |
|---|---|---|---|---|
| content/data/cv.json:37, content/data/cv.json:196 vs content/badges/adet-2125-midterm--adrias.md:16-17 | blocker (owner decision) | factual / guardrail | The résumé claims "Student data stays off servers" while the public repo tracks 1,506 files under `content/badges/` (767 `.md` pages) that carry each recipient's full name (`recipientName`) and GitHub handle (`recipientHandle`), with names also in file names such as `apsi-2240-prelim--javiealfaro.ob.json`. CLAUDE.md says "No student data". docs/badges.md:5 says recipient names appear only on individual certificates, yet the names are committed as source. | Decide the consent basis. Either record the opt-in in docs/badges.md and soften the cv.json claim to what is true ("grading data stays off servers; badge recipients opt in"), or move recipient data out of the public repo. Do not publish a fix before the owner picks. |
| content/events/2026-s1-hau-dorm-finder.md:25-27, 2026-s1-hourly.md:25-27, 2026-s1-life-quest.md:25-27, 2026-s1-memora.md:25-27 (pattern in all 2026-s1-*.md student-project pages) | major (owner decision) | guardrail | Student GitHub logins and repository links (`@yv-or`, `@Ezekielley`, `@aaronsalunga098-ai`, `@JoshPhilipPuangco`) appear on public calendar pages. These are student identifiers in a repo whose rule is no student data. | Confirm each student agreed to be named, store that in the page frontmatter, or replace handles with the project name only. |
| content/events/*.md, content/data/cv.json:27,149,156, content/notes/start-here.md:50, content/notes/one-loop-three-harnesses.md:329,364, src/content.ts:476,484, src/server.ts:80 | major (owner decision) | guardrail | The 2026-07-29 content audit left real-org names open. Still present: Holy Angel University (and "HAU" in slugs and certId values) across 30+ files. It is the owner's public teaching post, and the résumé names it, so this reads as intended, but it was never recorded as a decision. Company is correctly "Career Team" everywhere checked. | Record the decision in CONTENT-BACKLOG guardrails: the teaching institution is named; student identity is not. |
| content/data/cv.json (résumé page, Contact block) | minor | guardrail | The résumé prints a personal phone number and a personal Gmail address on a public page. Not a student or salary leak, but it invites scraping. | Owner call: keep, or show only the Message button. |
| content/badges/*.ob.json:3 and :17 (737 files) | minor | factual | Open Badges assertions use `https://tjakoen.github.io/...` as id and badge URL. CLAUDE.md says the public address is portfolio.tjakoen.com and src/seo.ts:22 sets that origin. The old host still redirects, so this works today, but it is the address we say we do not print. | Re-issue with the canonical host, or note in docs/badges.md why issued ids stay fixed (an issued assertion id should not change). |
| docs/CONTENT-BACKLOG.md:3 | major | docs rot | The header says "Status: captured, not written", yet the file lists published notes with dates up to 2026-12-04 and plans/d2-content-backlog.md is still status todo (last touched 2026-10-10). The status line contradicts the body. | Change the status line to what the file now is (a log of written, in-flight and left). Close or retitle plans/d2-content-backlog.md. |
| README.md:25-33 | minor | factual | The route table lists four routes and the status paragraph (README.md:11-18) says the productivity views are "Notes, Calendar, Mail, and About". The live site's tabs are Projects, Notes, Calendar, Contact, Plans, About, Learn, Tour, plus /resume, /teaching, /leading, /talks and /badges. `/learn` is the most developed surface and is absent from the README. | Add /learn, /resume, /badges to the route table; rewrite the status paragraph. |
| plans/chat-*.md (59 files; 55 status done, 4 open) | major | docs rot | 55 finished chat plans sit in `plans/` next to live work; only 10 are in `plans/done/`. The board lists dead work beside real work. Open ones: chat-2026-11-17-a4ca1216 (todo since 2026-11-17; the slop note it plans exists as content/notes/slop-stays-out-of-grain.md), chat-2026-11-26-f03a36b6 (doing since 2026-11-26), chat-2026-12-04-383d674f-2 (doing), chat-2026-12-03-383d674f (todo, touched 2026-12-07). | Move the 55 done chat plans to `plans/done/`. Close chat-2026-11-17-a4ca1216 after checking the Hallmark sources task. Ask the owning sessions whether the two doing plans are alive. |
| plans/ (26 non-chat plans, status todo) | minor | docs rot | Several have not changed in a month or more: reading-list.md (2026-07-20), d2-content-backlog.md (2026-10-10), loop-tutorial.md (2026-11-08), ai-workflow-loop.md (2026-11-09). | Park or close each; the next planning pass should not carry them silently. |
| standards/NOTE-STANDARD.md:36 | minor | dead link | The relative link `ten-times-zero.md` is shown as an example but resolves nowhere from `standards/`. | Mark it as an example inside a code fence, or link `../content/notes/ten-times-zero.md`. |
| standards/*.md, docs/*.md, README.md (`bun tools/voice-lint.ts`) | major | voice | Run over standards, docs and README the linter reports 1,673 tells (em-dashes, backticks in prose). Worst: docs/AUDIT-2026-07-29.md 159, docs/CONTENT-BACKLOG.md 144, docs/HACKING.md 96, docs/AUDIT-2026-08-09.md 96, docs/AUDIT-2026-11-25.md 92, standards/AI-REPO-STANDARD.md 78, standards/LOOP.md 61. CLAUDE.md says docs and READMEs are full prose under VOICE, so this is a real gap, but `lint:voice` is run on `content/` only, so nothing fails. Many tells in standards are examples of the rule and in tables or console text (VOICE's console exception). | Do not fix by count. Decide per file: published docs (README.md, CONTENT-BACKLOG.md, HACKING.md, PHILOSOPHY.md lines 73-121) get cleaned; dated audit reports are records and are exempt. Say so in AUDIT.md section 4. |
| README.md:8,13-16,35,55 | minor | voice | The README carries backticked routes and file names in prose (the title emoji on line 1 is required by README-STANDARD and is fine). | Same per-file decision as above. |
| docs/WHEN-CHECK-2026-12-02.md and docs/WHEN-CHECK-hashes.json (session-start freshness report, no single line) | minor | standards | The session hook reports the when-line for `build-test` and `figures` is behind its source (no pass has covered build-test; figures changed since the last pass). | Run `bun tools/when-check.ts --run --only build-test,figures` then `--record`, as the hook says. |
| content/notes/ten-times-zero.md (receipt paragraph on the notes index) | minor | factual | The index summary says each of 1,147 commits was "co-authored with an AI", while CLAUDE.md bans Co-Authored-By trailers. The sentence means the work, not the trailer, but a reader checking `git log` will find no trailers. | Reword to "written with an AI" or add that credit lives in the README, not in commit metadata. |

## Reading path (rendered, https://portfolio.tjakoen.com)

First-time visitor, `/`: the headline ("I lead teams, build tools, and teach software engineering") and the one-paragraph summary are clear, and the Career Team wording is correct. The next steps are many: five selected-work links, five "More to explore" links, four recent notes, three walkthroughs, a feed. No single "start here" is named for a stranger. **Learn is missing from "More to explore"** although it is the newest and fullest surface.

`/notes`: 40 notes. The filter chip "Start here" is attached to 30 of them, so the tag no longer says where to start. The pinned first card is the flagship, a 25-minute, 15-section note, which is a heavy first read. The 13-note Harbor series is the actual on-ramp and sits fourth.

`/learn`: clear. The map opens with a welcome card, then a panel that says what the path is and a single "Start at the Harbor" button. This is the best first step on the site.

`/resume` (recruiter): complete and consistent with cv.json. Message, LinkedIn, GitHub and PDF buttons are all above the fold, and "Where to next" ends the page. Gaps: no dated achievement numbers beyond team size; "Show details" is collapsed, so a skimming recruiter sees one line per role.

| file:line | severity | dimension | problem | fix |
|---|---|---|---|---|
| src/server.ts:753 and the home card list (view/pages/index.html) | minor | UX | No single next step for a first-time visitor; Learn not offered in "More to explore". | Add one primary call to action (Learn or Start here) and list Learn with the others. |
| content/notes/*.md frontmatter (`audience`/tags "Start here", 30 of 40) | major | UX | A filter meant to name the on-ramp matches three quarters of the notes. | Reserve "Start here" for the Harbor series and a handful of entry notes. |

## MECHANICAL (exact fixes)

1. `git mv plans/chat-*.md plans/done/` for the 55 chat plans whose `status:` is done (list: `grep -l '^status: done' plans/chat-*.md`).
2. docs/CONTENT-BACKLOG.md:3, replace "captured, not written" with a line that says the file logs written, in-flight and remaining pieces.
3. standards/NOTE-STANDARD.md:36, fence or re-path the `ten-times-zero.md` example.
4. README.md route table, add `/learn`, `/resume`, `/badges`.
5. `bun tools/when-check.ts --run --only build-test,figures`, then `--record --only build-test,figures`.
6. Drop "Start here" from the 20-odd notes that are not entry points (needs the owner's list first, so semi-mechanical).

## Judgment calls (prose rewrites, not applied)

| file | call |
|---|---|
| content/data/cv.json:37,196 | Reword the student-data claim after the badge-consent decision. |
| content/notes/ten-times-zero.md (index summary) | "co-authored" wording. |
| docs/PHILOSOPHY.md:73-121 | Clean the em-dashes and backticks, or declare the file a design record outside VOICE. |
| home page | Choose the one call to action. |

## Not covered

- Factual claims inside each note against code or git history were sampled (README claims, cv.json, facts.md, CLAUDE.md references), not checked note by note across all 54 notes.
- Duplicate or contradictory rules between the 36 standards were not diffed; only INDEX.json freshness and the link target of NOTE-STANDARD were checked. The dead-link scan covered markdown links beginning `./`, `../` or a bare file name in CLAUDE.md, README.md, AUDIT.md, docs/*.md and standards/*.md only.
- The skills library page and quest/lesson/tour content under `content/quests`, `content/lessons`, `content/tours` were not read.
- Student names in `content/badges/*.ob.json` were not enumerated; counts come from file listings.
- The visitor paths were judged on the live site at 2026-12-09 on one tablet-width viewport; mobile and the recruiter PDF were not opened.
- `src/` page copy was grepped for guardrail terms only, not read.
