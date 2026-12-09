# HACKING.md — change something yourself, fast

The map I reach for when I want to make a *small* edit without spinning up an AI: where every URL's
source lives, and which file to open for the usual tweaks. The site is deliberately no-build — Bun
renders it on every request — so the loop is just **edit → refresh**. There is no bundler, no
compile step, no framework to fight.

> Companion to [`README.md`](../README.md) (what the site is) and [`PLAN.md`](architecture/PLAN.md) (where it's
> going). This file is the *how do I touch it* doc. If a route or a source location moves, update the
> table here — it's the single source for the wiring map.

## The one rule that makes this navigable

**Every URL resolves to a file, through one of five mechanisms.** The composition root
([`src/server.ts`](../src/server.ts)) wires them; nothing is hidden. Once you know which of the five a URL is,
you know where to edit.

| Mechanism | What it serves | Source |
|---|---|---|
| **Hand-authored page** | the bespoke screens | `view/pages/**/*.html` |
| **MILL content** | notes + rendered layer docs (Markdown) | `content/notes/*.md`, and this repo's own `docs/<layer>/` (canonical home, option b) |
| **Generated** | catalog, CSS bundle, sitemap/robots/llms | built at request time from components + the pages tree |
| **The AI door** | the interaction endpoints | [`src/routes/ai-routes.ts`](../src/routes/ai-routes.ts) |
| **Static asset** | styles, scripts, fonts, images, vendor libs | mapped dirs (mostly up in `grain/packages/grain/`) |

## Route → source map (public entry points and their sources)

**Pages** — hand-authored HTML, URL mirrors the file under [`view/pages/`](../view/pages/):

| URL | File |
|---|---|
| `/` | `view/pages/index.html` — Recent binds `recentNotes` (notes AND calendar posts merged, `content.ts` `listRecentNotes`) and the feed walkthrough binds `latestEvents` (`listLatestEvents`, the newest event as a one-item array, `molecules/walk-latest`) |
| `/about` | `view/pages/about.html` (tabbed profile app; the Lessons tab's roles + résumé roles link to `/notes?tag=<tag>`) |
| `/ai-disclosure` | `view/pages/ai-disclosure.html` (how I use AI in projects, writing, and teaching) |
| `/resume` | `view/pages/resume.html` (the résumé board; each experience role links to its tagged notes) |
| `/mail` | `view/pages/mail.html` + `content/data/mailbox.json` (the messages) — bound through the `mail-folder`/`mail-row`/`mail-reader`/`mail-related` molecules |
| `/calendar` | `view/pages/calendar.html` (the feed page, incl. the Events/Notes/All filter tabs, whose choice lives in the URL as `?feed=notes|all` so a filtered feed is linkable) + `content/data/desk-feed.json` (shipped posts) — the feed cards are the `feed-card` molecule, coloured per kind; see the events collection below for `/calendar/<slug>` |
| `/grain` | `view/pages/grain/index.html` (GRAIN showcase; the live "watch the AI act" surface) |
| `/batch` | `view/pages/batch/index.html` (BATCH showcase) |
| `/bread` | `view/pages/bread/index.html` (the stack umbrella page) |
| `/mill` | `view/pages/mill/index.html` (MILL page) |
| `/proof` | `view/pages/proof/index.html` (PROOF page) |
| `/pantry` | `view/pages/pantry/index.html` (PANTRY page) |
| `/docs` | `view/pages/docs/index.html` (developer-docs hub — plan in [`../../bread/DEV-DOCS.md`](../../bread/DEV-DOCS.md)) |
| `/teaching` | `view/pages/teaching/index.html` (the teaching record: courses, assessment, the classroom) |
| `/reading` | `view/pages/reading.html` (the people I learn from, each linked to the notes where their idea shows up) |

**Content** — Markdown through MILL, wired in [`src/content.ts`](../src/content.ts) (not hand-authored HTML):

| URL | Source |
|---|---|
| `/notes`, `/notes/<slug>` | `content/notes/<slug>.md` (the `/notes` index is a portfolio-owned feed, `renderNotesFeedPage`; entries render through MILL) |
| `/notes/<slug>.md` | the same file, served raw (the "honest source" toggle) |
| `/calendar/<slug>` | `content/events/<slug>.md` — the social-feed events collection (`index: false`, so the `/calendar` feed page above still wins the bare path); each entry page gets the photo-grid post template from its frontmatter (`shellChrome` `renderPhotoGrid`), plus the copy-and-post share block when the entry has a `social:` block (`renderShareBlock`, `molecules/share-block`) |
| `/grain/docs`, `/grain/docs/<slug>` | this repo's own `docs/grain/*.md` (canonically homed here, option b — not the `@tjakoen/grain` package) |
| `/batch/docs`, `/batch/docs/<slug>` | this repo's own `docs/batch/*.md` (canonically homed here, option b — not the `@tjakoen/batch` package) |
| `/mill/docs`, `/mill/docs/<slug>` | this repo's own `docs/mill/*.md` |
| `/proof/docs`, `/proof/docs/<slug>` | this repo's own `docs/proof/*.md` |
| `/crumb/docs`, `/crumb/docs/<slug>` | this repo's own `docs/crumb/*.md` |
| `/pantry/docs`, `/pantry/docs/<slug>` | this repo's own `docs/pantry/*.md` |

**Generated** — no file to edit directly; change the *inputs*:

| URL | Built from |
|---|---|
| `/catalog` | every component's `.md` (`grain/catalog` harvests the component tree) |
| `/components.css` | every component's `.css`, bundled (`batch/assets/style-bundle`) |
| `/sitemap.xml`, `/robots.txt` | the pages tree + content routes |
| `/llms.txt` | [`src/llms.ts`](../src/llms.ts) (the AI-facing index) |
| `/search.json` | the sitemap + catalog (feeds ⌘K and the explorer tree) |
| `/knowledge.json`, `/notes.json`, `/recent.json` | the desk corpus, note index and recent notes from `src/content.ts`, exposed by `src/server.ts` |

**The AI door + client runtime** — [`src/routes/ai-routes.ts`](../src/routes/ai-routes.ts) and `batch/http/modules.ts`:

| URL | What |
|---|---|
| `/intent` | the single write door (a human click or an AI decision, same envelope) |
| `/stream` | the SSE channel render ops push back over |
| `/ai/manifest` | the machine-readable index of what's operable |
| `/modules/*` | grain's TypeScript, transpiled to browser JS on request (no build) |

**Static assets** — served from mapped dirs (see `config.ts` `assetDirs`); **most live up in
`grain/packages/grain/`**, because the look is the design system's, not the site's:

| Prefix | Directory |
|---|---|
| `/styles/*` | `grain/packages/grain/styles` (tokens, base, grade mechanism, themes) |
| `/scripts/*` | `grain/packages/grain/scripts` (the client islands) |
| `/assets/*` | `grain/packages/grain/assets` (the icon sprite) |
| `/fonts/*` | `grain/packages/grain/fonts` (the Redaction grades — grain = AI) |
| `/site/*` | `tjakoen.github.io/scripts` (the site's own island: `site.js`, `desk-commands.js`) |
| `/vendor/*` | `tjakoen.github.io/vendor` (vendored libs) |

## "I want to change X" — the file to open

| I want to… | Open | Notes |
|---|---|---|
| **Fix wording on a page** | the `view/pages/**/*.html` for that URL (table above) | plain HTML; refresh to see it |
| **Edit / add a note or blog post** | `content/notes/<slug>.md` | Markdown + frontmatter; see [`standards/NOTE-STANDARD.md`](../standards/NOTE-STANDARD.md). A new file = a new `/notes/<slug>` route automatically |
| **Change a color / the theme** | `grain/packages/grain/styles/variables.css` (**only** here) | never hardcode a color in a component — override the token. Themes: `grain/packages/grain/styles/themes/*.css` |
| **Change how a component looks** | `grain/packages/grain/components/<layer>/<name>/<name>.css` | one component owns its styling; edit its `.css`, not the page |
| **Change a component's markup** | `grain/packages/grain/components/<layer>/<name>/<name>.html` | some layout components are CSS-only (no `.html`) — see [`batch/CONVENTIONS.md`](batch/CONVENTIONS.md) §4 |
| **Add a whole new page** | a new `view/pages/<name>/index.html` (or `view/pages/<name>.html`) | it's live at `/<name>` on the next refresh; add it to the sitemap? — it's derived, so no |
| **Change the global page shell** (head, scripts) | the `PAGE_HEAD` / `PAGE_ASSETS` constants in [`src/server.ts`](../src/server.ts) | one place, injected into every page — don't hand-list assets in a page's `<head>` |
| **Add a usage event** (what readers try, shown on /analytics) | call `window.track("name", "label")` or add `data-track="name:label"` ([`scripts/events.js`](../scripts/events.js)); the Worker and its deploy steps are in [`workers/events`](../workers/events/README.md), the page in [`view/unlisted/analytics.html`](../view/unlisted/analytics.html) |
| **Add a page that is a tool, not an article** | put `data-app` on the body and one `app-view` child in main ([`app.css`](../view/components/pages/app/app.css)); `tools/app-layout.test.ts` fails a page that is neither an app view nor a listed document |
| **Change / turn off visitor analytics** | `CF_BEACON_TOKEN` + `analyticsBeacon` in [`src/seo.ts`](../src/seo.ts) | Cloudflare Web Analytics, cookieless, injected into every page's head with the rest of the machine-readable head. Production only (`NODE_ENV`), so the deployed pages count and a local run never does. The token is public by design and lives in the source; clear the constant to turn it off, or set `CF_BEACON_TOKEN` in the env to override it for a rotation or a local trial |
| **Change the view counts in the status bar** | [`src/analytics.ts`](../src/analytics.ts) (how they render) + [`tools/analytics-pull.ts`](../tools/analytics-pull.ts) (where they come from) | baked in at export time from `.cache/analytics.json`, not live — the static site has no backend to ask. The pull sums 30 day windows, because Cloudflare returns time buckets and one query answered with one bucket; it gets 60s and one retry; if it still fails, the build reuses the previous numbers, either from the cache file or from the snapshot the last deploy published at `/analytics.json`, and the bar dates them ("as of 8 Nov"). No data at all = an empty span that collapses, which is the normal local state. `bun run analytics:pull --probe` prints the live GraphQL schema |
| **Change the visitor's DESK behavior** | src/ai/desk-reasoner.ts and src/ai/desk-door.ts | deterministic actions and browser-local grounded answers share the client door; dev:stub deliberately uses scripted responses |
| **Change Builder generation or editing** | src/ai/builder-canvas.ts, src/ai/block-composer.ts | the model proposes registered structure; code reconciles the request and derives copy from supplied phrases before visitor review |
| **Change a scripted framework demo** | grain/packages/grain/ai/reasoner.ts | choreography remains useful for demos and deterministic tests; it is distinct from the live DESK and Builder models |
| **Add / change an AI verb or surface** | `grain/packages/grain/ai/contract.ts` first, then walk the alignment row in [`../../bread/CLAUDE.md`](../../bread/CLAUDE.md) | this is *not* a minor edit — it ripples into tests + docs |

## The dev loop

```sh
# from the repo root (paths in src/config.ts assume it)
bun run dev        # http://localhost:3000 — hot reload, no build
bun run check      # tsc --noEmit — must stay green
bun run test       # unit + integration
bun run shots      # capture screenshots + a gallery (to *see* a change headless)
```

Edit a page, a component's CSS, or a note → **just refresh**. The server recomposes on the request;
component/style changes hot-reload. Only a change to `src/server.ts` or other server code needs a restart
(the `bun run dev` watcher handles most of it).

The assistant's compiled grounding corpus contains published notes, framework docs and authored
facts. It excludes badge records, events and internal standards. Cold requests share one build;
development watchers invalidate it after note, docs or facts edits. A failed browser fetch can be
retried on the same page rather than remaining cached as a failure.

Changed how a page *looks* on purpose? The visual-regression suite (`e2e/visual.e2e.ts`) will fail
because the pixels moved — that's it working. Re-bless the baseline once you're happy:
`bun run test:e2e visual --update-snapshots`.

## The three things that will trip you

1. **Colors live in exactly one file.** `grain/packages/grain/styles/variables.css`. A hardcoded `#hex` in a
   component is a bug the audit catches — re-skin by overriding a token, never by editing a component.
2. **The look is up in `grain/packages/grain/`, not here.** If you're hunting for a style and it isn't in
   `tjakoen.github.io/view/components/`, it's a GRAIN component — look in `grain/packages/grain/components/`. The site only
   owns its *bespoke* surfaces (the frame, the hero desk cards); everything reusable is the design
   system's.
3. **No build step is a feature, not a missing step.** There's nothing to compile. If a change isn't
   showing, it's a stale server process or a hard-refresh away — not a build that didn't run.
