# 🖥️ portfolio: the personal site

[![Made with Claude, Codex and DeepSeek](https://img.shields.io/badge/Made_with-Claude_%C2%B7_Codex_%C2%B7_DeepSeek-D97757)](content/notes/ten-times-zero.md)
[![CI](https://github.com/tjakoen/tjakoen.github.io/actions/workflows/ci.yml/badge.svg)](https://github.com/tjakoen/tjakoen.github.io/actions/workflows/ci.yml)
[![Code: Apache 2.0](https://img.shields.io/badge/code-Apache_2.0-blue)](LICENSE)
[![Content: all rights reserved](https://img.shields.io/badge/content-all_rights_reserved-lightgrey)](NOTICE)

Tjakoen's personal site (`portfolio.tjakoen.com`), a **custom BATCH + GRAIN app** that doubles as the
strongest possible proof the stack works: AI-first design, served as plain static files, with a
lightweight AI demo that runs entirely in the visitor's browser.

> **Status: live and running.** THE EDITOR shell (the whole site as one VS-Code-style window),
> the `/grain` and `/batch` showcases, the hero desk on `/` (watch the AI act), the `/catalog`, and the
> notes + rendered layer docs (through MILL) are all built and served today by [`server.ts`](src/server.ts),
> and the zero-ops GitHub Pages deploy is live (`batch/export` via
> [`.github/workflows/pages.yml`](.github/workflows/pages.yml)). The productivity views (Notes,
> Calendar, Mail, and About) are all live. New here and want to make a small edit? →
> **[HACKING.md](docs/HACKING.md)** (route → source map + "which file do I open").

## Quick start

Needs [Bun](https://bun.sh), pinned to 1.3.14, the same version CI runs. There
is no bundler and no build step: Bun runs the TypeScript straight from source, so the dev server is
the whole toolchain.

```sh
bun install
bun run dev              # http://localhost:3000  (hot reload, no build)
```

Then visit:

| Route | What |
|---|---|
| `/` | the hero desk: watch the AI drive the real surfaces |
| `/bread` | the stack directory: every layer, one card shape |
| `/notes` | the blog and the whitepaper, rendered through MILL |
| `/catalog` | the live GRAIN component catalog |
| `/learn` | the questbook: a game map of the notes and lessons on how I learned to build with AI |
| `/resume` | the résumé, a document page that also prints |
| `/badges` | the course badge credentials, one verifiable page per recipient |

The checks this repo holds itself to, all runnable locally:

```sh
bun test                 # the unit suite
bun run check            # TypeScript, no emit
bun run export           # the static build GitHub Pages publishes
```

## What it is (and isn't)

- It's a **consumer** of the stack: a bespoke app, re-skinning GRAIN via its public seams.
- It **uses [MILL](https://github.com/tjakoen/grain/blob/main/packages/mill/PLAN.md) only for content**
  (the notes/blog + the rendered BATCH/GRAIN docs). MILL does **not** build the site: the bespoke
  surfaces (hero desk, calendar, mail) are the portfolio's own work.
- Organizing concept: a **populated productivity app** (Notes · Calendar · Mail · About) with the AI
  **desk** as an assistant that operates them. Not the "Project" product in `project/`.

## Read next

- **[PLAN.md](docs/architecture/PLAN.md)**, the execution plan: export → Pages, in-browser AI demo, the build pieces.
- **[FEATURES.md](docs/architecture/FEATURES.md)**, the feature menu (north star, the desk, anti-features, reuse table).
- **[CONTENT-BACKLOG.md](docs/CONTENT-BACKLOG.md)**, the content to author (guardrails: public repo, neutral).
- **[GRAIN-PAGE.md](view/pages/grain/GRAIN-PAGE.md)** · **[BATCH-PAGE.md](view/pages/batch/BATCH-PAGE.md)**, the `/grain` and `/batch` showcase plans.
- **[PHILOSOPHY.md](docs/PHILOSOPHY.md)**, the beliefs the site proves.

---
🤖 **Built with [my AI loop](content/notes/one-loop-three-harnesses.md), and it is also the proof.** One loop runs Claude, Codex and DeepSeek on this repo. I made the calls, the models typed them, and the pages you are reading are the receipts. **I don't prompt and pray, I prompt and prove.** [How I actually work with AI, receipts and all →](content/notes/ten-times-zero.md)

The [AI usage policy](content/legal/ai-usage.md) explains what contributors disclose and who reviews the work.
