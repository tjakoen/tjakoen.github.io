# Lane 4: performance, mobile, dashboards, accessibility, dark mode

Audit date 2026-12-09. Read-only on source. Nothing was committed and no source file was edited.

## How this was measured

- **Server.** Port 3000 is held by a stale `bun --hot src/server.ts` (pid 11028, started Sun 6 Dec 13:08, cwd is this repo). `.claude/launch.json` names port 3001, which was also busy, so `preview_start` assigned **3003**. Every live number below comes from 3003. The 3000 server was left alone.
- **Export.** `PUBLIC_ORIGIN=https://portfolio.tjakoen.com bun run export` finished clean: 1888 of 1888 pages, 1702 data routes, 53 frozen modules, 2459 asset files.
- **Browser.** Playwright 1.x with the repo's own Chromium, six parallel shards, over 40 routes. Viewports are 375x812 (touch, mobile), 768x1024 and 1280x800. Mobile and desktop were both run in light and dark. Each run records layout shift, largest contentful paint, long tasks, horizontal overflow, targets under 44px, and an axe-core pass (WCAG 2.0, 2.1 A and AA). The raw data is in the session scratchpad and is not committed.
- **Caveat on timings.** Six shards ran against one dev server, so TTFB and LCP are inflated for server-rendered routes. The static site has no server cost; the slow-route findings below were each re-timed alone with `curl`. Layout shift and overflow do not depend on load.
- **Lighthouse is not installed** (`lighthouse not found`; not in `node_modules`). The vitals below are proxies taken from `PerformanceObserver` (layout-shift, largest-contentful-paint, longtask), not Lighthouse scores.
- **Screenshots** are in `docs/audit-2026-12-09/shots/`. A finding cites its file.

## Summary

The site is in good shape on the dimensions that usually go wrong: no horizontal overflow on any page at 375px (one exception at 768px), nothing over 100 ms on the main thread outside the catalog, reduced motion handled by 44 rules, one axe failure in 40 routes. The real problems are five: `/plans` takes 33 to 35 seconds to answer on the dev server, the mailbox is cramped on a phone, three pages shift their layout past the 0.1 threshold, one page ships 8.8 MB of GIF, and the `/learn` map has no heading. Two route names in the brief do not exist: `/contact` is a 404 (the Contact tab is `/mail`) and there is no `/analytics` snapshot yet.

## 1. Export size

| Measure | Value |
| --- | --- |
| `dist/` total | **325 MB**, 1891 HTML files |
| HTML | 79.7 MB; median page 66.5 KB, home 74 KB (16.4 KB gzip, 13.6 KB brotli) |
| CSS | 0.4 MB across 13 files; **`components.css` alone is 324 KB raw, 47 KB gzip, 38.5 KB brotli** |
| JS | 1.2 MB across 108 files; `site/nest-game.js` 221 KB raw (60 KB gzip), `desk-stage-scene.js` 79 KB, `learn-map/book.js` 78 KB, `site/site.js` 51 KB |
| JSON | 3.9 MB across 832 files; `knowledge.json` 1.5 MB |
| Images | PNG 871 files 87.5 MB; WebP 947 files 25.5 MB; JPG 72 files 17.3 MB; GIF 15 files 14.0 MB |
| Other | PDF 6 files 20.0 MB; fonts 4 files 0.1 MB |

`media/badges` is **105 MB of the 325** (32%) and `media/notes` is 23.6 MB. 768 of the 1891 HTML files are `/badges/*` pages and 737 are `/b/*` redirect pages, so 1505 of the pages are generated badge output.

Ten heaviest pages (raw HTML):

| # | Page | Size |
| --- | --- | --- |
| 1 | `/catalog` | 976 KB (132 KB gzip, 10 770 DOM nodes) |
| 2 | `/batch/docs/architecture` | 329 KB |
| 3 | `/notes/draw-it-before-the-ai-builds-it` | 282 KB |
| 4 | `/calendar` | 269 KB |
| 5 | `/learn-map/map.html` | 201 KB |
| 6 | `/notes` | 172 KB |
| 7 | `/plans/plan/portfolio-finish-line` | 169 KB |
| 8 | `/plans/plan/builder-ai-depth` | 162 KB |
| 9 | `/mail` | 159 KB |
| 10 | `/notes/how-the-model-layer-works` | 155 KB |

Heaviest single files: `media/decks/version-one.pdf` 7.5 MB, `from-code-to-career.pdf` 5.5 MB, `media/notes/model-layer-infographic.gif` **4.9 MB**, `model-layer-architecture.gif` **3.9 MB**, `knowledge.json` 1.5 MB, `close-the-window-find-a-room-social.png` 1.08 MB.

Images in the 383 non-badge pages: 368 `<img>` tags, **38 without width and height** (`/catalog` 18, `/notes/the-site-has-ants` 14, `/notes/start-here` 3, two more notes), **12 without `loading`** (all on `/catalog`), 0 without `alt`. 91 MB of PNG exists in total; six PNGs exceed 200 KB.

Export warning: the exporter reports three links outside the export (`builder-canvas.js`, `preview-view.js`, `xray-panel.js`). All three files exist in `dist/modules/portfolio/ai/`, so the warning is stale rather than a broken link.

## 2. Core Web Vitals proxies

Render-blocking on every page (home measured): 4 stylesheets plus 5 head scripts without `defer` or `async`. The synchronous ones are `theme-default.js`, `theme-boot.js` (both need to be early, which is correct), `site/site.js` (**51 KB, 16.8 KB gzip**), `site/events.js` and `scripts/tabs.js`. Fonts use `font-display: swap` and none are preloaded.

| Route | Load (ms, solo) | LCP (ms) | CLS | Long tasks (ms) | Note |
| --- | --- | --- | --- | --- | --- |
| `/` | 832 | 244 to 596 | 0.07 to 0.08 desktop | none | CLS 0.081 desktop |
| `/notes` | 708 | 244 to 604 | **0.112 at 768px** | none | |
| a note (`ten-times-zero`) | n/a | 320 to 836 | 0.003 | none | clean |
| `/learn` | 1488 | 112 to 1888 | 0.001 | 50 to 67 | no h1 (finding F6) |
| `/grain` | 539 | 472 to 796 | **0.101 to 0.116** | none | |
| `/batch` | 1008 | n/a | 0 | none | |
| `/mail` (Contact) | 1034 | 584 to 1068 | **0.262 at 768px, 0.299 desktop** | none | worst CLS on the site |
| `/analytics` | 660 | 548 to 864 | **0.265 at 768px, 0.126 desktop** | none | |
| `/calendar` | 1198 | 1520 | 0.002 | 52 | |
| `/catalog` | 968 | 696 to 1380 | 0.05 | **138 to 191** | only page with a long task over 100 ms |
| `/plans` | **33 000 to 35 000** | 29 680 | 0.005 | none | server time, finding F1 |
| `/standards` | 1304 cold, 13 750 under load | 4984 to 15 068 | 0.017 | none | cold render |

LCP over 2.5 s appears only on routes whose server render was slow under the shared load (`/standards`, `/drafts`, `/plans`, `/grain/docs`), so those are server findings, not rendering ones. `/drafts` re-timed alone is 0.17 s.

## Findings

| # | Route or file:line | Severity | Dimension | Problem | Fix |
| --- | --- | --- | --- | --- | --- |
| F1 | `/plans` (`src/server.ts:537` mount, `src/plans.ts`) | **blocker** | performance | Every request takes **33.1, 35.1 and 35.9 s** to first byte on the dev server (19.1 s on the older :3000 server); the page then answers 153 KB. `/drafts` is 0.17 s and `/` is 0.03 s, so the cost is in the plans render, not the shell. The export crawl pays it too. 139 files sit in `plans/`. Cause not isolated (read-only lane): likely a per-request read and parse of every plan file with no cache. | Cache the parsed plan set keyed on the plans directory mtime; render from the cache. Measure again; the target is under 1 s. |
| F2 | `/mail` at 375px; `shots/mail-m-light.png` | **major** | mobile, app view | The Contact page is the page that turns a visit into a message. At 375x812 the list, the open message and the footer note ("Unread and Archive live in your browser") share 660 px, the bar and folder rail take 251 px of it, and the message reader is left about 190 px. The reply body is cut mid-sentence by the footer and the five "reason" buttons (I'm hiring, Teaching or a talk, and the rest) cannot be reached without scrolling inside a nested pane. Desktop is fine (`shots/mail-d-dark.png`). | On widths under 640 px show list or reader, not both: open the message full-height with a Back control, and hide the footer note behind the reader. Put the "I'm hiring" reasons above the fold. |
| F3 | `/mail` 768 and 1280; `/analytics` 768 and 1280; `/grain` 768 and 1280; `/notes` 768 | **major** | Core Web Vitals | Layout shift over the 0.1 "good" line: `/mail` **0.299** (desktop) and 0.262 (tablet), `/analytics` **0.265** (tablet) and 0.126, `/grain` 0.101 to 0.116, `/notes` 0.112 (tablet), `/` 0.081. The 0.25 line for "poor" is crossed twice. Mobile is 0 everywhere, so the shift comes from the desktop shell (the assistant aside and the tab strip hydrating after first paint), not from the page content. | Reserve the aside and tab-strip space in the server HTML (fixed `grid-template-columns` and a min-height on the tab strip) so hydration does not reflow. Re-measure `/mail` first. |
| F4 | `notes/necessity-and-the-model-layer`; `media/notes/model-layer-infographic.gif`, `model-layer-architecture.gif` | **major** | export weight | One note loads **8.8 MB of GIF** (4.93 MB and 3.87 MB). Together they are 63% of all GIF in the site (14.0 MB). | Convert to looping muted MP4 or WebM (typically 10 to 20 times smaller), or to animated WebP; keep a poster. |
| F5 | `/reading`; `shots/reading-m-light.png` | **major** | accessibility, WCAG gate | axe `color-contrast` serious, 3 nodes, reproduced in light and dark and with reduced motion on or off: the "DES" category chip is **#eae0c9 on #8a5e12, ratio 4.33**, at 12 px (needs 4.5). `/reading/` is in the sitemap (`sitemap.xml:536`), so `e2e/wcag.e2e.ts` should be failing on it. I did not run the full gate (576 routes by 8 chunks by 2 schemes), so whether it is red today is unconfirmed. | Darken the chip fill or lighten its text to reach 4.5. Run `bunx playwright test e2e/wcag.e2e.ts` to confirm the gate. |
| F6 | `/learn`; `shots/learn-m-light.png` | **major** | accessibility, structure | `/learn` has **0 `<h1>`** at every viewport (every other audited route has exactly one). The page is a map; a screen reader has no title and no landmark heading to start from. | Add a visible or visually-hidden `<h1>` ("Learn: the questbook") ahead of the map. |
| F7 | `/catalog` at 768px; `shots/catalog-t-light.png` | **major** | mobile, performance | Horizontal overflow at 768 (scrollWidth 805 vs 768) from `<code>` blocks. At 375 the page exposes **1273 of 1676 interactive elements under 44 px**, because the sidebar lists all 768 `/badges/*` pages as links. The HTML is 976 KB with 10 770 DOM nodes and a 138 to 191 ms long task on load. This is a developer reference, but it ships in the public export. | Drop `/badges/*` from the catalog's page list (group them as one entry), add `overflow-x: auto` to code blocks, add `loading="lazy"` and dimensions to the 12 and 18 images. |
| F8 | `/analytics`; `shots/analytics-m-light.png`, `shots/analytics-d-dark.png` | **major** | dashboard | Seven panels render as titled empty boxes ("Events per day", "Where events came from", "Most read" and others) with nothing in them. The only explanation is one line in the page head, right-aligned and small. Skill(dashboard) section 7 asks for a dashed box that names the next step in every empty panel; section 2 asks the head to name the period and when the page was last true. There is also a 404 console error on load. | Collapse the page to one empty state ("No snapshot yet. It publishes after the next deploy with the Cloudflare token set.") until data exists, or give each panel its own dashed empty state. Find and fix the 404 request. |
| F9 | `/plans` at 1280 with the assistant open; `shots/plans-d-dark.png` | **major** | dashboard, layout | With the assistant pane open the board is 600 px wide and the **DONE column is cut off** at its right edge; its card text is clipped ("Autonomy earne", "H…"). The title row lacks a comparison or a "what needs you" lead; the board mixes 134 plans with no ranking statement. | Let the board scroll horizontally with a visible edge fade, or hide the aside on `body[data-screen=plans]` even when the chat is toggled. Add a one-line head: "N waiting on you, M moving, K done". |
| F10 | all pages at 375px (site chrome) | minor | mobile | Header buttons are **36x32** (address bar) and **38x34** (theme), under 44x44. The brand link is 62x24. The WCAG 2.2 AA minimum of 24x24 is met, so the gate stays green; the 44 px comfort target is not. On `/notes` 82 of 325 interactive elements are under 44 px, on `/` 19 of 186. | Pad the three header controls to 44x44 on `max-width: 640px`. |
| F11 | `/contact` | minor | routing | `/contact` returns **404** (the Contact tab lives at `/mail`). The 404 page is good: a heading, a plain explanation, five links back (`shots/contact-m-light.png`). Anyone who guesses or prints `/contact` lands there. | Add `/contact` as a redirect to `/mail`. |
| F12 | `/notes` tab strip at 375px | minor | mobile | The audience tabs clip the third label ("How I buil…") with no scroll cue other than the cut. | Add an edge fade or a visible scrollbar thumb. |
| F13 | `/catalog`, `/notes/the-site-has-ants` | minor | export weight | 38 images carry no width or height (catalog 18, ants note 14); 12 catalog images have no `loading`. | Add the attributes at the template that emits them. |
| F14 | `dist/components.css` | minor | performance | One **324 KB** stylesheet (47 KB gzip) blocks render on every page, including the 737 redirect and 768 badge pages. | Split page-specific blocks out; at minimum keep `/b/*` redirect pages free of it. |
| F15 | `/standards` cold render | minor | performance | 1.3 s first byte alone, 13 s under shared load. The static export is unaffected. | Same caching approach as F1. |
| F16 | focus ring on the window chrome | minor | accessibility | Tabbing the home page reaches nine controls in the window chrome (Close, Refresh, address, theme, preview, Menu) before any page content, and the chrome buttons show a **1 px** outline against the 2 px used elsewhere. The skip link works (2 px, first tab stop). | Raise the chrome outline to 2 px; keep the skip link. |

## 3. Mobile

All 40 routes were opened at 375x812 and 768x1024. Findings:

- **Horizontal overflow:** none at 375 on any route. One at 768 (`/catalog`, F7). Elements reported past the right edge on other pages (suggestion chips, the `matrix` table on the ten-times-zero note) sit inside scroll containers; `scrollWidth` equals the viewport.
- **Tab bar:** at 375 a fixed 60 px bottom bar (Menu, Browse, Tour) replaces the sidebar; the sidebar rail and aside are fixed overlays at 480 and 640 px high, collapsed by default with a scrim. No overlap with content was seen on any screenshot except F2 on `/mail`.
- **Fixed-height traps:** no `100vh` in `view/` or `src/` CSS. The one trap is the mailbox at 660 px (F2).
- **Page height at desktop:** `/notes` 7 902 px and `/catalog` 130 015 px are the only pages beyond a viewport; every other app view fits its pane and scrolls inside it, as the app-in-an-app rule asks.
- Good: `/learn` map (`shots/learn-m-light.png`), `/calendar` (`shots/calendar-m-light.png`) and the home page (`shots/home-m-light.png`) read well at 375 with thumb-sized primary buttons.

## 4. Dashboard and app-view pages against Skill(dashboard)

The app views are the pages with `data-app`: `/learn`, `/mail`, `/analytics`.

| Page | Owes its reader | What it does | Gap |
| --- | --- | --- | --- |
| `/mail` | A way to send a message | Clear, calm, one primary action (Compose), five reasons | F2 on mobile |
| `/analytics` | What stands out, and when | Six panels, none with data; no head period | F8 |
| `/learn` | Where to start, next quest | Map, search, filters, "Open the guide", level chip | no h1 (F6); strong next move |
| `/plans` (proof board) | What needs the owner | Three columns with counts; "Human" and "AI" tags on cards | F9: DONE clipped; no "waiting on you" lead; no verb chips (section 4) |
| `/calendar` | Dates and what shipped | Year grid, legend, feed with Events, Notes, All | fine; feed is the next move |

Skill(design-standard) governs the design folder (ERD, DFD, ADR, wireframes), not visual styling, so it was not used as a visual yardstick.

## 5. Accessibility

- axe-core (WCAG 2.0 A, AA and 2.1 AA) over 40 routes at 375px light, 375 dark and desktop light: **one violation class**, `/reading` colour contrast (F5). Everything else is clean, including `/mail`, `/learn`, `/grain/builder`, `/catalog`.
- `<html lang>` present on every route; one `<main>` on every route; viewport meta on every route.
- Reduced motion: **44 `prefers-reduced-motion` blocks** in `components.css` plus one each in `crumb.css`, `desk-stage.css`, `cmdk.css`, `lightbox.css`, `grain.css` and two in `global.css`. With the preference set, `document.getAnimations()` returns 0 on the home page. Without it, 0 to 4 animations are live on any page. Good.
- Scroll behaviour: `smooth` is declared 5 times in `components.css` and reset to `auto` inside the reduced-motion block.
- The committed gate `e2e/wcag.e2e.ts` always emulates `reducedMotion: "reduce"`, so it never scans the motion-enabled state. The contrast failure in F5 shows in both states, so this gap did not hide it; it could hide a state where an animation changes a colour.
- The gate excuses one case (a tab partly under the Welcome tab) and one (an ant button overlapped by another). Both are documented in the file and look reasonable.
- Focus order: skip link first, then window chrome, then explorer, then content (F16).

## 6. Dark mode

Every route was loaded with `prefers-color-scheme: dark` at 375 and 1280. No contrast failure appears in dark mode that is not also in light (F5 is the same in both). `/mail` desktop dark (`shots/mail-d-dark.png`), `/plans` dark (`shots/plans-d-dark.png`) and `/analytics` dark (`shots/analytics-d-dark.png`) render with consistent tokens, bordered cards and no stray light surfaces. Caveat: the frames named "dark" still show the warm cream "brioche" palette, so the `prefers-color-scheme: dark` emulation appears not to change the colours. I did not read the theme code to confirm why. If a night palette is expected, that is a product question; I could not tell from a read-only pass whether it is a defect.

## MECHANICAL

1. **F5.** Darken the `.reading` category chip background from `#8a5e12`, or use the dark ink on it, so contrast is at least 4.5:1 (any pair: fill `#7a520f` against `#f5eedd` is about 6.0:1). Then `bunx playwright test e2e/wcag.e2e.ts -g "part 1"` and the full set.
2. **F6.** Add `<h1 class="visually-hidden">Learn</h1>` as the first child of the `/learn` main. The `visually-hidden` class already exists (used on `/reading`).
3. **F11.** Add a `/contact` to `/mail` redirect in the same place the `/b/<id>` redirects are defined (`tools/export.ts` badge shortlink routes show the pattern).
4. **F13.** Add `width` and `height` to the images emitted for `/catalog` and `notes/the-site-has-ants`, and `loading="lazy"` on the catalog's 12.
5. **F7.** In the catalog stylesheet: `pre, code { overflow-x: auto; max-width: 100%; }`.
6. **F10.** In the portfolio frame stylesheet: `@media (max-width: 640px) { .topbar-ctl button { min-width: 44px; min-height: 44px; } }`.
7. **F4.** Replace the two GIFs with MP4 or WebM through the note's media markup; keep the GIF as the poster frame.

## Not covered

- **Lighthouse scores.** Not installed; only PerformanceObserver proxies were taken.
- **The full WCAG gate.** `e2e/wcag.e2e.ts` was not run (576 routes by 2 schemes by 8 chunks). My axe pass covered 40 routes, so the 536 others, including the 135 `/plans/plan/*` pages and the 38 calendar pages, are unscanned here.
- **Notes beyond two.** Only `ten-times-zero` was audited as a note; the 43 others share its template but were not opened.
- **`/standards/*`, `/docs`, `/skills` and the generated `/badges` and `/b` pages** were audited for overflow, axe and screenshots only on a sample.
- **Real devices and Safari.** Chromium only, emulated touch. No iOS or WebKit run.
- **Throttled network and CPU.** All timings are on localhost with no throttling.
- **The `/plans` cause.** The 33 to 35 s was timed but not profiled.
- **Keyboard walk beyond the first 14 tab stops** on the home page, and screen-reader behaviour.
- **Screenshots of every finding at every width.** Fifteen frames are in `shots/`; layout-shift findings (F3) are numeric only, because a shift does not show in a still.
