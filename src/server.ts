// portfolio/server.ts — the composition root: the ONLY place BATCH + GRAIN + MILL + portfolio meet.
import { extname, join, normalize, resolve, sep } from "node:path";
import { config } from "./config.ts";
import { monthDayLabel } from "./day.ts";
// --- BATCH (substrate) ---
import { bunRuntime } from "@tjakoen/batch/platform/bun-runtime.ts";
import { watchComponents } from "@tjakoen/batch/platform/watch.ts";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { watch, readFileSync, existsSync } from "node:fs";   // the portfolio's own client modules: see the hot-reload block below
import { makeStatic } from "@tjakoen/batch/http/static.ts";
import { makePageServer } from "@tjakoen/batch/http/pages.ts";
import { createSitemap } from "@tjakoen/batch/http/sitemap.ts";
import { renderLlms } from "@tjakoen/batch/http/llms.ts";
import { createStyleBundle } from "@tjakoen/batch/assets/style-bundle.ts";
import { createStream } from "@tjakoen/batch/http/stream.ts";
import { makeModuleServer } from "@tjakoen/batch/http/modules.ts";
// --- GRAIN (AI design system) ---
import { createCatalog } from "@tjakoen/grain/catalog/catalog.ts";   // grain's self-documenting catalog (grade toggle = grain vocabulary)
import { createAccepts } from "@tjakoen/grain/ai/accepts.ts";
import { makeStubReasoner } from "@tjakoen/grain/ai/reasoner.ts";
import { createInteractionLayer } from "@tjakoen/grain/ai/interaction-layer.ts";
import { createStreamLogSink } from "@tjakoen/grain/ai/timeline-log.ts";
import { ACTIONS } from "@tjakoen/grain/ai/contract.ts";
import { buildVocabReference } from "@tjakoen/grain/ai/vocab-reference.ts";
// --- portfolio (THE app) ---
import { renderPage as renderComponents, refresh } from "./render.ts";
import { buildAiRoutes } from "./routes/ai-routes.ts";
// /grain/builder demo: the ONE pure seam that turns a raw `?ask=` query param into everything the page
// renders (matchSpec's own result + the CSS state flags) — see builder-page.ts's own banner.
import { buildBuilderView } from "./ai/builder-page.ts";
// P5: the preview route's two string jobs, the catalog default and the markup pane. See its banner.
import { openCatalogPane, markupPane } from "./ai/builder-preview.ts";
// The composition, rendered: a loop over the blocks calling the one renderer, because
// `render(name, data, props)` takes the component name as a runtime string.
// plus the hidden template library the browser clones from, which is what lets /grain/builder compose on
// a static host where no server sees the ?ask= in the address.
import { renderCanvas, renderLibrary } from "./ai/canvas.ts";
// GRAIN's own byline, and this is the ONE place the portfolio says it. /grain/builder hands every export
// a signature, and a signature each app writes for itself is a signature that drifts, so the line
// comes from grain and the page parks the markup for the browser to read back.
import { madeWith } from "@tjakoen/grain/scripts/made-with.js";
// --- MILL mount (portfolio content: /notes + layer docs) — see mill/serve.ts "HOW TO MOUNT" ---
import { createPortfolioContentRoutes, createPortfolioDraftRoutes, createPortfolioDeckRoutes, listPortfolioDeckRoutes, listPortfolioContentRoutes, listRecentNotes, invalidateRecentContent, listLatestEvents, listNoteRoutesByDate, renderNotesFeedPage, buildPortfolioKnowledge, invalidatePortfolioKnowledge, listPortfolioNotes, listNoteCalendarEvents, listEventCalendarEvents, kindLabel, parsePhotos, FOLDED_NOTES, renderFoldedNotePage, publishedDraftStub, shellPage, COLLECTION_DIRS, type CalendarEvent } from "./content.ts";
const BADGES_DIR = COLLECTION_DIRS["/badges"];
// Short share aliases: /b/<id> → the full cert. The generator writes this map on --emit. Loaded once
// at boot (authoring a badge = a redeploy anyway). A miss is a 404, not a crash.
const SHORTLINKS: Record<string, string> = (() => {
  const file = join(BADGES_DIR, "shortlinks.json");
  try {
    const parsed: unknown = JSON.parse(readFileSync(file, "utf8"));
    const map: Record<string, string> = Object.create(null);
    if (parsed && typeof parsed === "object") {
      for (const [id, slug] of Object.entries(parsed)) if (typeof slug === "string") map[id] = slug;
    }
    return map;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") console.error(`[shortlinks] cannot read ${file}:`, error);
    return Object.create(null);
  }
})();
// The redirect page a shortlink serves: it carries the badge's own OG card + title so the SHORT url
// unfurls with the badge on LinkedIn, then sends a real visitor on to the full cert. A rendered page,
// not a 301, so the OG tags are actually served (and the static export freezes the body).
function shortlinkPage(certSlug: string, origin: string): string {
  const cls = certSlug.split("--")[0];
  const dest = `/badges/${certSlug}`;
  const img = `${origin}/media/badges/og-${cls}.png`;
  // Read the cert's own title + skill so the SHORT url unfurls with a headline, not just a picture:
  // a LinkedIn card with an image and no title reads as broken. Falls back to a neutral title.
  let title = "Badge credential", desc = "A verified course credential.";
  try {
    const md = readFileSync(join(BADGES_DIR, `${certSlug}.md`), "utf8");
    const fm = md.match(/^---\n([\s\S]*?)\n---/)?.[1] ?? "";
    const pick = (k: string) => fm.match(new RegExp(`^${k}:\\s*(.*)$`, "m"))?.[1]?.replace(/^"(.*)"$/, "$1").trim();
    const badgeName = pick("badgeName"), who = pick("recipientName"), skill = pick("subtitle");
    if (badgeName && who) title = `${badgeName} · ${who}`;
    else if (badgeName) title = badgeName;
    if (skill) desc = `${skill} — issued by Tjakoen Stolk, Instructor, School of Computing, Holy Angel University.`;
  } catch { /* fall back to the neutral wording above */ }
  const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
  const t = esc(title), d = esc(desc);
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">
<title>${t}</title>
<meta name="description" content="${d}">
<link rel="canonical" href="${origin}${dest}">
<meta http-equiv="refresh" content="0; url=${dest}">
<meta property="og:type" content="article">
<meta property="og:title" content="${t}"><meta property="og:description" content="${d}">
<meta property="og:url" content="${origin}${dest}">
<meta property="og:image" content="${img}">
<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${t}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${t}"><meta name="twitter:description" content="${d}">
<meta name="twitter:image" content="${img}">
<meta name="robots" content="noindex"></head>
<body><p>Redirecting to <a href="${dest}">your credential</a>.</p></body></html>`;
}
import { portfolioLlmsDoc } from "./llms.ts";   // /llms.txt content (the llmstxt.org AI-facing index)
import { enrichHead, rewriteLegacySiteLinks } from "./seo.ts";          // per-page canonical + Open Graph + Twitter + JSON-LD
import { analytics, injectViews } from "./analytics.ts";   // the status bar's view counts, baked in at build time
// --- PROOF mount: portfolio serves its OWN plans/ as a rendered board at /plans (proof = a layer) ---
import { createProofRoutes } from "@tjakoen/proof/routes.ts";
import { PLANS_DIR, PLANS_PREFIX, fixPlanBodyLinks, listPlanRoutes, withPlanStateLine } from "./plans.ts";
import { createPlanDates } from "./plan-dates.ts";
import { fileURLToPath } from "node:url";
// --- CRUMB mount: the guided-tour layer. Serves tour DATA (tours/*.md → JSON) under /crumb; the
// client crumb-live.js drives grain's passthrough lamp + a <dialog> popover + real navigation. ---
import { createCrumbRoutes } from "@tjakoen/crumb/routes.ts";

// The invariant page shell, injected here at the ONE composition root so no page (hand-authored or
// MILL-rendered) hand-lists it — single source, zero drift. A page's own <head> carries only its
// title/meta; everything global comes from these constants.
//
// The CATALOG is a self-contained GRAIN page (it lists its OWN design-system styles and needs no
// shell/door), so it gets a LIGHTER set — just the FOUC guard (head) + ⌘K/theming islands (body).
const CATALOG_HEAD = `<script src="/site/theme-default.js"></script><script src="/scripts/theme-boot.js"></script>`;
const CATALOG_ASSETS = `<link rel="stylesheet" href="/styles/cmdk.css"><script src="/scripts/cmdk.js" defer></script><script src="/scripts/theme.js" defer></script><style>
/* Live component examples belong to their specimen. Contain fixed-position demos so they cannot
   float over the rest of the catalog while someone scrolls through the entries. */
.cat .panel__live { contain: paint; }
@media (max-width: 640px) {
  /* Long example markup must scroll inside its code panel, not widen the whole page. */
  .cat { min-width: 0; overflow-x: clip; }
  .cat-main { min-width: 0; width: 100%; box-sizing: border-box; }
}
</style><script>
/* The catalog renders the console specimen from GRAIN, whose icon-only expand button needs a name. */
document.querySelectorAll(".cat .console__grow:not([aria-label])").forEach((button) => button.setAttribute("aria-label", "Expand console"));
/* Name the GRAIN sidebar specimen's chat field at the portfolio composition boundary. */
document.querySelectorAll('.cat input[data-surface="chat-input"]').forEach((input) => {
  if (!input.getAttribute("aria-label")) input.setAttribute("aria-label", "Ask the desk");
  if (!input.placeholder) input.placeholder = "Ask the desk…";
});
</script>`;
// The full page shell for every rendered page (portfolio + MILL content). HEAD (render-
// blocking): theme-boot FOUC guard → design-system styles (tokens → base → grade → per-component
// bundle) → site.js (the portfolio startup redirect, must run before first paint). BODY-END: the
// ⌘K/theming islands + shell.js (rail/console/mode toggles, the terminal mirror) + ai-dispatch
// (the one door's client) + the OPT-IN islands — tabs.js (open-pages strip: mounts only on a
// [data-open-tabs] strip), terminal.js (interactive console: only [data-terminal="interactive"]),
// xray.js (dev x-ray: dormant until toggled), desk-commands (registers only if the terminal seam
// exists). page-islands.js imports image-viewer, live-figure, and reading-progress code only when
// their page markers exist, so those page-specific features do not add bytes to every route.
const PAGE_HEAD = `<script>(function(){var m=document.cookie.match(/(?:^|; )desk_session=([^;]+)/);var id="";try{if(m&&sessionStorage.getItem("desk-consent")!=="deny"&&sessionStorage.getItem("desk-history-scope")!=="tab")id=decodeURIComponent(m[1])}catch(e){};if(!/^[A-Za-z0-9_-]{1,128}$/.test(id)){id=(crypto.randomUUID&&crypto.randomUUID())||"s-"+Math.random().toString(36).slice(2)+performance.now()}window.__DESK_SESSION__=id})();</script><script src="/site/theme-default.js"></script><script src="/scripts/theme-boot.js"></script><link rel="icon" type="image/svg+xml" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Ccircle cx='8.0' cy='1.6' r='1.45' fill='%23854F0B'/%3E%3Ccircle cx='11.2' cy='1.6' r='1.45' fill='%23854F0B'/%3E%3Ccircle cx='14.4' cy='1.6' r='1.45' fill='%23854F0B'/%3E%3Ccircle cx='17.6' cy='1.6' r='1.45' fill='%23854F0B'/%3E%3Ccircle cx='20.8' cy='1.6' r='1.45' fill='%23854F0B'/%3E%3Ccircle cx='24.0' cy='1.6' r='1.45' fill='%23854F0B'/%3E%3Ccircle cx='4.8' cy='4.8' r='1.45' fill='%23854F0B'/%3E%3Ccircle cx='8.0' cy='4.8' r='1.45' fill='%23FAC775'/%3E%3Ccircle cx='11.2' cy='4.8' r='1.45' fill='%23FAC775'/%3E%3Ccircle cx='14.4' cy='4.8' r='1.45' fill='%23FAC775'/%3E%3Ccircle cx='17.6' cy='4.8' r='1.45' fill='%23FAC775'/%3E%3Ccircle cx='20.8' cy='4.8' r='1.45' fill='%23FAC775'/%3E%3Ccircle cx='24.0' cy='4.8' r='1.45' fill='%23FAC775'/%3E%3Ccircle cx='27.2' cy='4.8' r='1.45' fill='%23854F0B'/%3E%3Ccircle cx='1.6' cy='8.0' r='1.45' fill='%23854F0B'/%3E%3Ccircle cx='4.8' cy='8.0' r='1.45' fill='%23FAC775'/%3E%3Ccircle cx='8.0' cy='8.0' r='1.45' fill='%23FAC775'/%3E%3Ccircle cx='11.2' cy='8.0' r='1.45' fill='%23FAC775'/%3E%3Ccircle cx='14.4' cy='8.0' r='1.45' fill='%23FAC775'/%3E%3Ccircle cx='17.6' cy='8.0' r='1.45' fill='%23FAC775'/%3E%3Ccircle cx='20.8' cy='8.0' r='1.45' fill='%23FAC775'/%3E%3Ccircle cx='24.0' cy='8.0' r='1.45' fill='%23FAC775'/%3E%3Ccircle cx='27.2' cy='8.0' r='1.45' fill='%23FAC775'/%3E%3Ccircle cx='30.4' cy='8.0' r='1.45' fill='%23854F0B'/%3E%3Ccircle cx='1.6' cy='11.2' r='1.45' fill='%23854F0B'/%3E%3Ccircle cx='4.8' cy='11.2' r='1.45' fill='%23FAC775'/%3E%3Ccircle cx='8.0' cy='11.2' r='1.45' fill='%23FAC775'/%3E%3Ccircle cx='11.2' cy='11.2' r='1.45' fill='%23FAC775'/%3E%3Ccircle cx='14.4' cy='11.2' r='1.45' fill='%23FAC775'/%3E%3Ccircle cx='17.6' cy='11.2' r='1.45' fill='%23FAC775'/%3E%3Ccircle cx='20.8' cy='11.2' r='1.45' fill='%23FAC775'/%3E%3Ccircle cx='24.0' cy='11.2' r='1.45' fill='%23FAC775'/%3E%3Ccircle cx='27.2' cy='11.2' r='1.45' fill='%23FAC775'/%3E%3Ccircle cx='30.4' cy='11.2' r='1.45' fill='%23854F0B'/%3E%3Ccircle cx='4.8' cy='14.4' r='1.45' fill='%23854F0B'/%3E%3Ccircle cx='8.0' cy='14.4' r='1.45' fill='%23FAC775'/%3E%3Ccircle cx='11.2' cy='14.4' r='1.45' fill='%23633806'/%3E%3Ccircle cx='14.4' cy='14.4' r='1.45' fill='%23FAC775'/%3E%3Ccircle cx='17.6' cy='14.4' r='1.45' fill='%23FAC775'/%3E%3Ccircle cx='20.8' cy='14.4' r='1.45' fill='%23FAC775'/%3E%3Ccircle cx='24.0' cy='14.4' r='1.45' fill='%23FAC775'/%3E%3Ccircle cx='27.2' cy='14.4' r='1.45' fill='%23854F0B'/%3E%3Ccircle cx='4.8' cy='17.6' r='1.45' fill='%23854F0B'/%3E%3Ccircle cx='8.0' cy='17.6' r='1.45' fill='%23FAC775'/%3E%3Ccircle cx='11.2' cy='17.6' r='1.45' fill='%23FAC775'/%3E%3Ccircle cx='14.4' cy='17.6' r='1.45' fill='%23633806'/%3E%3Ccircle cx='17.6' cy='17.6' r='1.45' fill='%23FAC775'/%3E%3Ccircle cx='20.8' cy='17.6' r='1.45' fill='%23FAC775'/%3E%3Ccircle cx='24.0' cy='17.6' r='1.45' fill='%23FAC775'/%3E%3Ccircle cx='27.2' cy='17.6' r='1.45' fill='%23854F0B'/%3E%3Ccircle cx='4.8' cy='20.8' r='1.45' fill='%23854F0B'/%3E%3Ccircle cx='8.0' cy='20.8' r='1.45' fill='%23FAC775'/%3E%3Ccircle cx='11.2' cy='20.8' r='1.45' fill='%23633806'/%3E%3Ccircle cx='14.4' cy='20.8' r='1.45' fill='%23FAC775'/%3E%3Ccircle cx='17.6' cy='20.8' r='1.45' fill='%23FAC775'/%3E%3Ccircle cx='20.8' cy='20.8' r='1.45' fill='%23FAC775'/%3E%3Ccircle cx='24.0' cy='20.8' r='1.45' fill='%23FAC775'/%3E%3Ccircle cx='27.2' cy='20.8' r='1.45' fill='%23854F0B'/%3E%3Ccircle cx='4.8' cy='24.0' r='1.45' fill='%23854F0B'/%3E%3Ccircle cx='8.0' cy='24.0' r='1.45' fill='%23FAC775'/%3E%3Ccircle cx='11.2' cy='24.0' r='1.45' fill='%23FAC775'/%3E%3Ccircle cx='14.4' cy='24.0' r='1.45' fill='%23FAC775'/%3E%3Ccircle cx='17.6' cy='24.0' r='1.45' fill='%23633806'/%3E%3Ccircle cx='20.8' cy='24.0' r='1.45' fill='%23633806'/%3E%3Ccircle cx='24.0' cy='24.0' r='1.45' fill='%23633806'/%3E%3Ccircle cx='27.2' cy='24.0' r='1.45' fill='%23854F0B'/%3E%3Ccircle cx='4.8' cy='27.2' r='1.45' fill='%23854F0B'/%3E%3Ccircle cx='8.0' cy='27.2' r='1.45' fill='%23FAC775'/%3E%3Ccircle cx='11.2' cy='27.2' r='1.45' fill='%23FAC775'/%3E%3Ccircle cx='14.4' cy='27.2' r='1.45' fill='%23FAC775'/%3E%3Ccircle cx='17.6' cy='27.2' r='1.45' fill='%23FAC775'/%3E%3Ccircle cx='20.8' cy='27.2' r='1.45' fill='%23FAC775'/%3E%3Ccircle cx='24.0' cy='27.2' r='1.45' fill='%23FAC775'/%3E%3Ccircle cx='27.2' cy='27.2' r='1.45' fill='%23854F0B'/%3E%3Ccircle cx='4.8' cy='30.4' r='1.45' fill='%23854F0B'/%3E%3Ccircle cx='8.0' cy='30.4' r='1.45' fill='%23854F0B'/%3E%3Ccircle cx='11.2' cy='30.4' r='1.45' fill='%23854F0B'/%3E%3Ccircle cx='14.4' cy='30.4' r='1.45' fill='%23854F0B'/%3E%3Ccircle cx='17.6' cy='30.4' r='1.45' fill='%23854F0B'/%3E%3Ccircle cx='20.8' cy='30.4' r='1.45' fill='%23854F0B'/%3E%3Ccircle cx='24.0' cy='30.4' r='1.45' fill='%23854F0B'/%3E%3Ccircle cx='27.2' cy='30.4' r='1.45' fill='%23854F0B'/%3E%3C/svg%3E"><link rel="stylesheet" href="/styles/variables.css"><link rel="stylesheet" href="/styles/global.css"><link rel="stylesheet" href="/styles/grain.css"><link rel="stylesheet" href="/components.css"><script src="/site/site.js"></script><script src="/site/events.js"></script><link rel="stylesheet" href="/crumb.css">`;
// The desk stage ships in a grain release newer than some installs. Without the script there is
// nothing to wrap and no button to show, so the whole feature stays off and the site is exactly what
// it was, instead of linking a script that would 404.
const HAS_DESK_STAGE = existsSync(join(config.grainDir, "scripts", "desk-stage.js"));
const DESK_STAGE_SCRIPT = HAS_DESK_STAGE ? '<script src="/scripts/desk-stage.js" defer></script>' : "";
const PAGE_ASSETS = `${CATALOG_ASSETS}<script src="/scripts/shell.js" defer></script>${DESK_STAGE_SCRIPT}<script src="/scripts/catalog-peek.js" defer></script><script type="module" src="/scripts/ai-dispatch.js"></script><script type="module" src="/scripts/terminal.js"></script><script type="module" src="/scripts/xray.js"></script><script type="module" src="/modules/portfolio/ai/xray-panel.js"></script><script type="module" src="/scripts/notepad.js"></script><script type="module" src="/site/desk-commands.js"></script><script type="module" src="/site/page-islands.js"></script><script type="module" src="/crumb-live.js"></script>`;
// ONE page server now — the portfolio IS the app (composition root folded in). Every page
// composes with LIVE data (the welcome page's Recent = the newest notes from MILL frontmatter);
// the static export freezes what this renders (§18 — projection, not re-render). The /about demo
// page and the Desk use the same recent feed.
// Dev seam for the DESK's client door (plan: desk-hero-demo P1): the export stamps
// data-ai-transport="client" on the frozen site (tools/export.ts), so a visitor always gets the
// real WebLLM desk. The server's own SSE door runs grain's makeStubReasoner, whose chat.send
// answers "Noted, I'll fold that into your plan" to anything you type. That stub is demo plumbing
// for the /grain scenarios, and in the desk sidebar it reads as the desk making things up, with no
// way to ever show the honest offline state (only the desk door sets body[data-desk="offline"]).
// So `bun run dev` now sets DESK_CLIENT=1 and gets the SAME door visitors get (2026-08-14, owner
// call). `bun run dev:stub` sets STUB_DESK=1 to force the SSE stub back, and STUB_DESK wins over
// DESK_CLIENT so the override works on any command. The bare `bun src/server.ts` (what
// `bun run start` and the Playwright webServer boot) stamps NOTHING, so every e2e spec keeps
// driving the transport it stamps for itself. On a machine without WebGPU the door still arms and
// the deterministic paths (nav, filter, archive, theme, the demo-worthy ones) run model-free.
const stampDevDoor = (html: string): string =>
  Bun.env.DESK_CLIENT && !Bun.env.STUB_DESK
    ? html.replace(/<body\b/, '<body data-ai-transport="client" data-ai-door="/modules/portfolio/ai/desk-door.js"')
    : html;
// /calendar's Agenda (Pass 2 — Calendar): data/desk-feed.json is hand-authored dressing — the
// desk's own shipped-things posts, read server-side ONLY (never a client fetch, so it carries no
// export dataRoute, unlike /notes.json etc.) — merged with real note publish dates
// (content.ts's listNoteCalendarEvents) into one calendarEvents array. Read once at boot, same
// idiom as PROOF_CSS above; a new post means a restart, same as a new note or plan.
interface DeskFeedPost {
  id: string; date: string; title: string; body: string; tags: string[]; link: string; icon: string;
  kind?: string; location?: string; photos?: string[]; links?: Array<{ href: string; label: string }>;
}
// Boot-time loads of the hand-authored content/data/*.json dressing. A missing or malformed file
// otherwise throws a bare SyntaxError with no path, so name the file that failed: a broken deploy
// then says which spec to fix rather than a stack trace pointing at Bun's JSON parser.
async function loadDataJson<T>(name: string): Promise<T> {
  const path = join(import.meta.dir, "..", "content", "data", name);
  try {
    return (await Bun.file(path).json()) as T;
  } catch (err) {
    throw new Error(`server: failed to load content/data/${name} — ${(err as Error).message}`, { cause: err });
  }
}
const deskFeedPosts: DeskFeedPost[] = await loadDataJson<DeskFeedPost[]>("desk-feed.json");
async function buildCalendarEvents(): Promise<CalendarEvent[]> {
  // Three sources merged into ONE feed (Apps-v2 Pass C): note publish dates + the hand-authored
  // desk-feed "shipped" posts + the MILL-authored events collection (hackathons/talks/highlights).
  const [noteEvents, eventEvents] = await Promise.all([listNoteCalendarEvents(), listEventCalendarEvents()]);
  const postEvents: CalendarEvent[] = deskFeedPosts.map((p) => {
    const kind = p.kind ?? "shipped";
    return {
      id: `post-${p.id}`,
      domId: `evt-post-${p.id}`,
      date: p.date,
      dateLabel: p.date,
      kind,
      kindLabel: kindLabel(kind),
      title: p.title,
      body: p.body,
      tags: p.tags,
      tagsLabel: p.tags.join(", "),
      tagsAttr: p.tags.join(" "),
      locationLabel: p.location ?? "",
      photos: parsePhotos(p.photos),
      links: p.links ?? [],
      link: p.link,
      icon: p.icon,
    };
  });
  // newest-first, same convention as the old hardcoded feed (a stable id breaks date ties).
  return [...noteEvents, ...postEvents, ...eventEvents]
    .toSorted((a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id));
}
// /mail (Apps-v2 Pass B): data/mailbox.json is hand-authored dressing too — every "message" is page
// copy written ahead of time (never a real received mail), read server-side ONLY (no client fetch,
// so no export dataRoute), same boot-read idiom as deskFeedPosts. The view models below are what the
// mail-folder/mail-row/mail-reader molecules bind to; folder counts are computed from the messages
// so they can never drift, and the list/reader dates are server-formatted absolute (export-safe,
// never rots — the island rewrites the list's [data-relativize] spans to "N days ago" client-side).
interface MailLink { href: string; label: string; }
interface MailMessageRaw {
  id: string; folder: string; from: string; subject: string; snippet: string;
  date: string; whenLabel?: string; body: string; links: MailLink[];
}
interface MailboxData { folders: Array<{ id: string; label: string }>; messages: MailMessageRaw[]; }
const mailbox: MailboxData = await loadDataJson<MailboxData>("mailbox.json");
// One day formatter for the whole site; see src/day.ts for why the digits are parsed by hand.
const mailFolders = mailbox.folders.map((f) => ({
  ...f, count: mailbox.messages.filter((m) => m.folder === f.id).length,
}));
const mailMessages = mailbox.messages.map((m) => {
  const whenFull = m.date ? monthDayLabel(m.date, true) : (m.whenLabel ?? "");
  return {
    id: m.id, folder: m.folder, from: m.from, subject: m.subject, snippet: m.snippet,
    body: m.body, links: m.links,
    domId: `msg-${m.id}`, href: `#msg-${m.id}`,
    surface: `item:mail-${m.id}`,                                        // AI target address (AI-INTERFACE §4): item.archive accepts kind "item"
    whenText: m.date ? monthDayLabel(m.date, false) : (m.whenLabel ?? ""),   // list column: short "Jul 14" or the literal label
    whenDate: m.date,                                                   // "" for undated → binding omits data-date (no relativize)
    whenTitle: m.date ? whenFull : "",                                  // absolute stays in title when the list span relativizes
    metaLabel: `${m.from} → You · ${whenFull}`,                          // reader meta line (always absolute)
  };
});

// /resume + /about's CV tab (About pages pass): data/cv.json is the single source for the résumé —
// the full chronological timeline plus education/skills/languages/certs — read server-side only at
// boot (no client fetch, no export dataRoute), same idiom as deskFeedPosts/mailbox. Rendered by the
// cv-entry/cv-bullet/cv-link/cv-skill molecules on BOTH /resume (the page) and /about's CV tab, so the
// content lives in exactly one place. /cv serves the same sheet and auto-prints (see fetch below).
interface CvRoleRaw {
  title: string; company: string; location: string; start: string; end: string;
  current?: boolean; roleTag?: string; summary: string; bullets: string[];
  links?: Array<{ href: string; label: string }>;
  photo?: string; photoAlt?: string;   // optional experience photo (0..1); empty today, fill in cv.json later
}
interface CvProjectRaw { name: string; href: string; summary: string }
interface CvData {
  summary: string; roles: CvRoleRaw[];
  education: Array<{ school: string; credential: string; start: string; end: string; notes: string[] }>;
  stats: Array<{ value: string; label: string; sub?: string }>;
  primarySkills: Array<{ text: string; href?: string }>;
  skills: Array<{ group: string; items: string[] }>;
  languages: string[];
  certs: Array<{ name: string; issuer: string; date: string }>;
  projects: CvProjectRaw[];
}
const cv: CvData = await loadDataJson<CvData>("cv.json");
// Experience + education share the cv-entry molecule (same shape). Bullets/notes become {text}
// objects so the nested each="bullets" binds a field (the renderer binds fields, not bare strings).
const toCvEntry = (e: {
  domId: string; roleTag?: string; title: string; company: string; dateRange: string;
  location?: string; summary?: string; bullets: string[]; links?: Array<{ href: string; label: string }>;
  photos?: Array<{ src: string; alt: string }>;
}) => ({
  domId: e.domId, roleTag: e.roleTag ?? "", title: e.title, company: e.company, dateRange: e.dateRange,
  locationLabel: e.location ?? "", summary: e.summary ?? "",
  bullets: e.bullets.map((text) => ({ text })), links: e.links ?? [], photos: e.photos ?? [],
});
const cvRoles = cv.roles.map((r, i) => toCvEntry({
  domId: `xp-${i}`, roleTag: r.roleTag, title: r.title, company: r.company,
  dateRange: `${r.start} – ${r.end}`, location: r.location, summary: r.summary,
  bullets: r.bullets, links: r.links,
  // optional experience photo: a role with a "photo" path in cv.json renders one, none renders nothing
  // (same 0..n gate as links[]). Every role is photoless today; drop a path in later with no code change.
  photos: r.photo ? [{ src: r.photo, alt: r.photoAlt ?? `${r.title}, ${r.company}` }] : [],
}));
const cvEducation = cv.education.map((e, i) => toCvEntry({
  domId: `edu-${i}`, title: e.credential, company: e.school,
  dateRange: `${e.start} – ${e.end}`, bullets: e.notes ?? [],
}));
const cvProjects = cv.projects.map((project) => ({
  name: project.name, href: project.href, summary: project.summary,
}));
const cvSkills = cv.skills.map((s) => ({ group: s.group, itemsLabel: s.items.join(" · ") }));
const cvCerts = cv.certs.map((c) => ({ text: `${c.name} (${c.issuer}), ${c.date}` }));
const cvStats = cv.stats.map((s) => ({ value: s.value, label: s.label, sub: s.sub ?? "" }));
const cvPrimary = cv.primarySkills.map((s) => ({ text: s.text, href: s.href ?? "" }));
const cvLanguages = cv.languages.join(" · ");
const cvSummary = cv.summary;

// /about's Contact tab: the same data-first move as cv.json above, one JSON spec instead of a
// hand-typed form. grain's b-field/b-choice/b-option atoms render one item per array entry; every
// item carries every key so the renderer never logs an unknown-binding warning (an absent key warns,
// an explicit null stays quiet). required/selected are bound as the literal string, never "",
// because a bound empty value drops the attribute outright.
interface ContactFieldRaw {
  surface: string; label: string; name: string; type: string;
  placeholder: string | null; value: string | null; required: "required" | null;
}
interface ContactChoiceRaw {
  surface: string; label: string; name: string;
  options: Array<{ value: string; label: string; selected: "selected" | null }>;
}
// A message box is its own array rather than a field with a type, because `each` renders one
// component per item and a component cannot choose which component it is: b-memo renders a textarea,
// b-field an input (the grain plan's section 4). No `type` key here for the same reason a textarea
// has no type attribute.
interface ContactMessageRaw {
  surface: string; label: string; name: string;
  placeholder: string | null; value: string | null; required: "required" | null;
}
// A tick box is its own array for the same reason a message box is: b-check renders one, b-field
// cannot. Its `surface` is a check: address rather than a field: one, because check.set is the verb
// that operates a tick box and field.set would write the value the form submits instead of the state
// it shows. `checked` takes the literal string or null, the boolean-attribute rule the required key
// already follows.
interface ContactCheckRaw {
  surface: string; label: string; name: string; type: "checkbox" | "radio"; value: string | null;
  checked: "checked" | null; required: "required" | null; hint: string | null; error: string | null;
}
interface ContactFormData {
  fields: ContactFieldRaw[]; messages: ContactMessageRaw[]; choices: ContactChoiceRaw[];
  checks: ContactCheckRaw[];
}
const contactForm: ContactFormData = await loadDataJson<ContactFormData>("contact-form.json");
const contactFields = contactForm.fields;
const contactMessages = contactForm.messages;
const contactChoices = contactForm.choices;
const contactChecks = contactForm.checks;

const renderPage = async (html: string, data: Record<string, unknown> = {}) =>
  renderComponents(html, { ...data, recentNotes: await listRecentNotes() });

const renderAppPage = async (html: string) =>
  stampDevDoor(await renderPage(html, {
    latestEvents: await listLatestEvents(),
    calendarEvents: await buildCalendarEvents(),
    mailFolders, mailMessages,
    cvRoles, cvEducation, cvSkills, cvCerts, cvStats, cvPrimary, cvLanguages, cvSummary, cvProjects,
    contactFields, contactMessages, contactChoices, contactChecks,
  }));

// /grain/builder demo: the same shell every page gets, but rendered by hand rather than through
// servePage()->makePageServer() (registered below), because it needs the REQUEST's own `?ask=` query
// string and makePageServer only ever sees a bare pathname. Reads the same physical file
// view/pages/grain/builder.html would otherwise serve untouched, injects PAGE_HEAD/PAGE_ASSETS the same way
// makePageServer's own injectBeforeHeadEnd/injectBeforeBodyEnd do (so it carries every global script
// and style every other page gets), then expands it through the same component engine (renderPage).
const renderBuilderPage = async (html: string, data: Record<string, unknown>) => {
  let out = await renderPage(html, data);
  if (out.includes("</head>")) out = out.replace("</head>", `${PAGE_HEAD}</head>`);
  if (out.includes("</body>")) out = out.replace("</body>", `${PAGE_ASSETS}</body>`);
  return stampDevDoor(out);
};
const servePage = makePageServer(bunRuntime, config.pagesDir, renderAppPage, PAGE_ASSETS, PAGE_HEAD);
// The learning map (/learn). Its page lives in view/unlisted, outside the pages tree, so it is added to
// the sitemap by hand below (which also puts it in /search.json and the export). The desk terminal's
// `learn` command still opens it. The map itself is static files in view/learn-map, served below, and
// those files stay noindex: the page is the entry, the iframe's files are not pages.
const serveUnlisted = makePageServer(bunRuntime, join(config.pagesDir, "..", "unlisted"), renderAppPage, PAGE_ASSETS, PAGE_HEAD);
const LEARN_MAP_DIR = join(config.pagesDir, "..", "learn-map");
const LEARN_MIME: Record<string, string> = { ".html": "text/html; charset=utf-8", ".json": "application/json; charset=utf-8", ".png": "image/png", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".webm": "audio/webm" };
// GRAIN's diagram component ships its own stylesheet, and the Questbook shows the same figures the notes
// do. Serving it from the package keeps one copy: a figure that works on its page works in the book.
const DIAGRAM_CSS = fileURLToPath(import.meta.resolve("@tjakoen/grain/components/organisms/diagram/diagram.css"));
const LIVE_FIGURE_CSS = join(config.pagesDir, "..", "components", "molecules", "live-figure", "live-figure.css");
async function serveLearnMap(pathname: string, req: Request): Promise<Response> {
  let rel: string;
  try { rel = decodeURIComponent(pathname.slice("/learn-map/".length)); }
  catch { return new Response("Not found", { status: 404 }); }
  if (rel === "diagram.css") {
    return new Response(Bun.file(DIAGRAM_CSS), { headers: { "Content-Type": "text/css; charset=utf-8", "X-Robots-Tag": "noindex, nofollow", "Cache-Control": "no-cache" } });
  }
  if (rel === "live-figure.css") {
    return new Response(Bun.file(LIVE_FIGURE_CSS), { headers: { "Content-Type": "text/css; charset=utf-8", "X-Robots-Tag": "noindex, nofollow", "Cache-Control": "no-cache" } });
  }
  const file = resolve(LEARN_MAP_DIR, rel);
  const mime = LEARN_MIME[extname(file)];
  if (!mime || !file.startsWith(LEARN_MAP_DIR + sep)) return new Response("Not found", { status: 404 });
  const f = Bun.file(file);
  if (!(await f.exists())) return new Response("Not found", { status: 404 });
  const headers = { "Content-Type": mime, "X-Robots-Tag": "noindex, nofollow", "Cache-Control": "no-cache", "Accept-Ranges": "bytes" };
  // A recording is played from the middle after a pause or a speed change, so audio answers byte-range requests.
  const range = mime.startsWith("audio/") ? /^bytes=(\d*)-(\d*)$/.exec(req.headers.get("range") ?? "") : null;
  if (range && (range[1] || range[2])) {
    const end = range[2] ? Math.min(Number(range[2]), f.size - 1) : f.size - 1;
    const start = range[1] ? Number(range[1]) : f.size - Number(range[2]);
    if (start > end || start >= f.size) return new Response(null, { status: 416, headers: { ...headers, "Content-Range": `bytes */${f.size}` } });
    return new Response(f.slice(start, end + 1), { status: 206, headers: { ...headers, "Content-Range": `bytes ${start}-${end}/${f.size}`, "Content-Length": String(end - start + 1) } });
  }
  return new Response(f, { headers });
}
// Give every page's main content region a catalog hover-root so grain's usage→specimen bridge
// (grain/scripts/catalog-peek.js) works SITE-WIDE, not only on /grain: with the Catalog pane open,
// hovering any catalogued GRAIN component (a button, field, list, badge, tab…) reveals its entry in
// the pane. Pages that already declare their OWN [data-peek-root] (only /grain, scoped to its
// showcase) are left alone, so their tuned scope is preserved. `<main class="app-shell__main" id="main-content">` is
// the one content wrapper every page (static + MILL + the reference/plans chrome) shares.
function withPeekRoot(html: string): string {
  if (html.includes("data-peek-root")) return html;
  // The root is the whole shell, not just <main>: most pages carry few or no catalogued components
  // in their content, so a <main>-only root left the hover dead everywhere except /grain. The
  // shell's own chrome (tab bar, file tree, side rail, status bar) is GRAIN and is on every page.
  const shell = html.replace(/<div class="app-shell(?=[\s"])/, '<div data-peek-root class="app-shell');
  if (shell !== html) return shell;
  return html.replace('<main class="app-shell__main"', '<main data-peek-root class="app-shell__main"');
}

// Restore the shell's collapsed rail and terminal state before the first paint. grain's shell.js
// reads the same localStorage keys, but it loads deferred, so the page painted open first and the
// shell's grid transition then animated it shut: a collapsed rail or terminal flashed open on every
// rail navigation. This inline script sits first inside the shell element and runs while the parser
// is still there, so the page paints in its saved state and there is nothing to animate. shell.js
// still owns the toggles and the writes; this only reads, and it sets exactly what shell.js would.
// One default it adds: on a desktop window between 640 and 1280 pixels, with no saved choice yet, the chat
// column starts hidden so the page keeps its width. Toggling it saves a choice that wins from then on.
// It also drops the site-wide catalog root (withPeekRoot) on a touch screen. Without a hovering
// pointer, grain's bridge turns any tap on a catalogued element that is not a link or button into
// "open the Catalog sheet", and with the root on the whole shell that caught folder rows in the
// Menu drawer and plain taps on the page, raising a catalog the phone layout otherwise hides.
// The /grain showcase keeps its own root, where tapping a component to see its entry is the point.
const SHELL_STATE_SCRIPT = `<script>(function(s){try{var g=function(k){return localStorage.getItem("grain.shell."+k)==="1"};` +
  // The rail takes the width rule scripts/site.js applies later (collapsed on a tablet, open on a
  // desktop) unless the visitor chose or the page arrives collapsed on purpose, so the first paint
  // is the final one and nothing shifts when site.js runs.
  `var rc=localStorage.getItem("grain.shell.rail-collapsed");` +
  `if(rc==="1")s.setAttribute("data-rail-collapsed","true");` +
  `else if(!s.hasAttribute("data-rail-arrival")){var bw=document.body.getBoundingClientRect().width;` +
  `s.setAttribute("data-rail-collapsed",rc===null&&bw>768&&bw<=1100?"true":"false")}` +
  `var ah=localStorage.getItem("grain.shell.aside-hidden");` +
  `if(ah==="1"||(ah===null&&innerWidth>640&&innerWidth<1280))s.setAttribute("data-aside-hidden","true");` +
  `if(g("console-hidden"))s.setAttribute("data-console-hidden","true");` +
  `if(g("console-expanded"))s.setAttribute("data-console-expanded","");` +
  `if(g("console-open"))s.setAttribute("data-console-open","");` +
  `if(!matchMedia("(hover: hover) and (pointer: fine)").matches)s.removeAttribute("data-peek-root");` +
  // The shell's columns glide when a panel opens or closes. On load that glide played every time a
  // later script settled the layout (the tablet rail collapse, a page's own panel widths), so the
  // page visibly slid into place. Hold the transition off until the page has loaded and painted
  // twice, so a visitor's own toggles still glide and the first paint is already the final one.
  `s.style.transition="none";addEventListener("load",function(){requestAnimationFrame(function(){requestAnimationFrame(function(){s.style.transition=""})})})` +
  `}catch(e){}})(document.currentScript.parentElement)</script>`;

// The desk stage (grain's organism): the whole app window becomes the screen of a 3D monitor on a
// desk, behind the Desk view button in the title bar. It wraps what is inside <body> and nothing
// else, so the shell is still the one container body queries. Only pages with the shell get it: a
// bare fragment, a redirect or a print sheet has no window to turn into a screen.
function withDeskStage(html: string): string {
  if (!HAS_DESK_STAGE) return html;
  if (!/<body\b[^>]*\bclass="[^"]*\bapp-window-backdrop\b/.test(html) || !html.includes('class="app-shell')) return html;
  const close = html.lastIndexOf("</body>");
  if (close < 0) return html;
  const wrapped = html.slice(0, close) + "</div></div>" + html.slice(close);
  return wrapped.replace(/(<body\b[^>]*>)/, '$1<div class="desk-stage" data-desk-stage data-desk-stage-books="/reading" data-desk-stage-picture="/media/desk/life-you-me.webp" data-view="flat"><div class="desk-stage__page">');
}

function withShellState(html: string): string {
  return html.replace(/<div [^>]*?class="app-shell[\s"][^>]*>/, (open) => open + SHELL_STATE_SCRIPT);
}

const DOCS_PROJECTS = {
  batch: "BATCH",
  grain: "GRAIN",
  mill: "MILL",
  proof: "PROOF",
  crumb: "CRUMB",
  pantry: "PANTRY",
} as const;

function addContextReturn(html: string, pathname: string): string {
  const addToArticle = (source: string, returnLink: string) =>
    source.replace(/(<article class="note"[^>]*>[\s\S]*?<h1\b[^>]*>[\s\S]*?<\/h1>)/, `$1${returnLink}`);
  const match = pathname.match(/^\/(batch|grain|mill|proof|crumb|pantry)\/docs(?:\/|$)/);
  if (match && !pathname.endsWith(".md")) {
    const project = match[1] as keyof typeof DOCS_PROJECTS;
    const returnLink = `<p class="docs-context-link"><a href="/${project}">← ${DOCS_PROJECTS[project]} project overview</a></p>`;
    return addToArticle(html, returnLink);
  }

  if (/^\/standards\/[^/]+\/?$/.test(pathname) && !pathname.endsWith(".md")) {
    const returnLink = '<p class="docs-context-link"><a href="/standards">← All standards</a><br><span>Maintainer: Tjakoen Stolk. Current working standard.</span></p>';
    return addToArticle(html, returnLink);
  }

  return html;
}

function addPlanPathBreaks(html: string, pathname: string): string {
  if (!/^\/plans\/plan\/[^/]+\/?$/.test(pathname)) return html;
  return html.replace(/(<dt>TOUCHES<\/dt><dd>)([\s\S]*?)(<\/dd>)/i, (_match, start, paths, end) =>
    `${start}${paths.replaceAll("/", "/<wbr>").replaceAll(", ", ",<wbr> ")}${end}`,
  );
}

// Finalize every full-document HTML response: (1) enrich the head (seo.ts) with canonical + Open
// Graph + Twitter + schema.org JSON-LD derived from the page's own title/description + path; (2) mark
// the content region as a catalog hover-root; (3) fill the status bar's view counts (analytics.ts)
// from the counts pulled at build time. All three no-op on non-HTML and on fragments (enrichHead
// needs a </head>, injectViews needs the frame's span), so it is safe to wrap broadly; the static
// export inherits all of them (it crawls this server) and rewrites the origin to the deploy URL.
async function finalizePage(req: Request, res: Response | Promise<Response>): Promise<Response> {
  const r = await res;
  if (!r.headers.get("content-type")?.includes("text/html")) return r;
  const u = new URL(req.url);
  let html = rewriteLegacySiteLinks(await r.text());
  html = addContextReturn(enrichHead(html, u.pathname, u.origin), u.pathname);
  html = addPlanPathBreaks(html, u.pathname);
  html = withPeekRoot(html);
  html = withShellState(html);
  html = injectViews(html, u.pathname);
  html = withDeskStage(html);
  return new Response(html, { status: r.status, headers: r.headers });
}
const serveContent = createPortfolioContentRoutes(
  async (html: string) => stampDevDoor(await renderPage(html)),
  PAGE_ASSETS, PAGE_HEAD,
);
// The unlisted drafts section (content.ts draftCollections): same shell, plus a noindex of its own.
const serveDrafts = createPortfolioDraftRoutes(
  async (html: string) => stampDevDoor(await renderPage(html)),
  PAGE_ASSETS, PAGE_HEAD,
);
const serveDecks = createPortfolioDeckRoutes(
  async (html: string) => stampDevDoor(await renderPage(html)),
  PAGE_ASSETS, PAGE_HEAD,
);   // the deck viewer shares the content mount's shell, assets and head   // MILL mount (same global assets + head) — desk-door marker stamped so the WebLLM path can arm
// PROOF mount: the portfolio consumes @tjakoen/proof directly and renders its OWN plans/ folder as a
// board at /plans, wrapped in the portfolio's page shell (proof owns the body, the host owns <head>).
// Server-rendered only for now — the live SSE auto-refresh (watchPlans + board-live.js) is a follow-up
// so it gets its own stream, kept separate from the desk's interaction stream.
const PROOF_CSS = fileURLToPath(import.meta.resolve("@tjakoen/proof/board.css"));
// Host-owned layer on top of the vendored board.css (never edit the package — this repo just
// serves it, same "proof owns the body, the host owns <head>" split as the mount above). Fixes a
// /plans layout bug: the assistant aside sat empty on the plans screen yet still claimed its full
// column, so the DONE column clipped off-screen with no visible way to reach it. Concatenated
// AFTER the base rules below (see the /proof.css route) so it always wins the cascade.
const PROOF_CSS_OVERRIDES = `
/* portfolio override: the plans screen has no assistant conversation to show, so give the board
   the width back instead of leaving it dead-blank (mirrors app-shell.css's own
   [data-aside-hidden="true"] behavior, keyed off the screen instead of a JS toggle). */
body[data-screen="plans"] .app-shell { --shell-aside: 0rem; }
body[data-screen="plans"] .app-shell__aside { border-left: 0; overflow: hidden; }

/* the plans screen IS the board, not prose — the shared .board wrapper caps content at the
   readable ~768px text measure, which squeezed the four columns into a narrow scrolling strip
   instead of letting them spread. Drop the cap here so the board uses the full main width. */
body[data-screen="plans"] .board { max-width: none; }

/* The assistant column leaves the board about 590px at 1280, and four columns need about 880: the DONE
   column ran off the edge with its scrollbar below the fold. When the board is too narrow for four
   across, wrap to two across (one across when narrower still) so every column is on screen. */
body[data-screen="plans"] .board { container: plansboard / inline-size; }
.proof-state { margin: 0 0 var(--space-4, 1rem); font-family: var(--font-mono); font-size: var(--text-sm); color: var(--ink-muted); }
@container plansboard (max-width: 56rem) {
  .proof-board { grid-auto-flow: row; grid-auto-columns: unset; grid-template-columns: repeat(2, minmax(0, 1fr)); overflow-x: visible; }
}
@container plansboard (max-width: 28rem) {
  .proof-board { grid-template-columns: minmax(0, 1fr); }
}

/* a visible scroll cue (a plain native scrollbar, not just an implicit overflow) + a smaller
   column floor so more of the board fits before anything needs to scroll at all. */
.proof-board {
  grid-auto-columns: minmax(13rem, 1fr);
  scrollbar-width: thin;
  scrollbar-color: var(--ink-faint, #999) transparent;
}
.proof-board::-webkit-scrollbar { height: 0.6rem; }
.proof-board::-webkit-scrollbar-thumb { background: var(--ink-faint, #999); border-radius: var(--radius-sm, 3px); }
.proof-board::-webkit-scrollbar-track { background: transparent; }

/* Changed-file chips are metadata, not the board's width. Allow long paths to wrap inside a card. */
.proof-card__chip { min-width: 0; max-width: 100%; overflow-wrap: anywhere; }

/* mobile: stack the columns instead of a sideways scroll — a thumb doesn't have the horizontal
   room a mouse-driven overflow assumes. */
@media (max-width: 640px) {
  .proof-board { grid-auto-flow: row; grid-auto-columns: unset; overflow-x: visible; }
  .proof-facts__row { display: grid; grid-template-columns: minmax(0, 6rem) minmax(0, 1fr); align-items: start; }
  .proof-facts dt, .proof-facts dd { min-width: 0; }
  .proof-facts dd { overflow-wrap: anywhere; }
}
`;
// PROOF asks each plan file when it last changed. plan-dates.ts answers all of them from one git pass
// kept until a plan file or the repository HEAD changes (no clock), so /plans never re-spawns git.
const cachedPlanDate = createPlanDates(PLANS_DIR);
const proofRoutes = createProofRoutes({
  plansDir: PLANS_DIR,
  prefix: PLANS_PREFIX,
  lastModified: cachedPlanDate,
  chrome: (title, body) => renderAppPage(shellPage({
    title: title === "Plans" ? title : `${title} · Plans`,
    description: proofDescription(title, body),
    screen: "plans",
    section: ` data-section="docs"`,
    board: title === "Plans" ? withPlanStateLine(body) : body,
    inject: PAGE_ASSETS,
    injectHead: `${PAGE_HEAD}<link rel="stylesheet" href="/proof.css">`,
  })),
});

function proofDescription(title: string, body: string): string {
  if (title === "Plans")
    return "The public work board for this site and its software stack, generated from the underlying plan files.";
  const firstParagraph = body.match(/<p\b[^>]*>([\s\S]*?)<\/p>/i)?.[1] ?? "";
  const summary = firstParagraph
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/\s+/g, " ")
    .trim();
  if (!summary) return `Implementation plan for ${title} on TJ Stolk's portfolio.`;
  if (summary.length <= 180) return summary;
  const clipped = summary.slice(0, 177).replace(/\s+\S*$/, "");
  return `${clipped}…`;
}
// --- CRUMB: the guided-tour layer. tours/*.md → parsed JSON under /crumb (createCrumbRoutes); the
// client crumb-live.js + crumb.css are static assets this host serves from the package. The tour
// never writes — it reuses grain's traveling lamp (passthrough mode, B0) to light surfaces. ---
const CRUMB_TOURS = fileURLToPath(new URL("../content/tours", import.meta.url));
const CRUMB_LIVE = fileURLToPath(import.meta.resolve("@tjakoen/crumb/crumb-live.js"));
const CRUMB_CSS = fileURLToPath(import.meta.resolve("@tjakoen/crumb/crumb.css"));
const crumbRoutes = createCrumbRoutes({ toursDir: CRUMB_TOURS });   // prefix defaults to /crumb

// HOST-side workaround, same idiom as PROOF_CSS_OVERRIDES above (never edit the vendored
// package): @tjakoen/proof's board.ts emits a plan card's link as the root-absolute "/plan/<id>"
// regardless of the mount prefix it's actually given — a package bug (confirmed live: it 404s
// under this app's "/plans" mount). Rewrite it to the route PROOF itself answers
// (`${PLANS_PREFIX}/plan/<id>`, see routes.ts's `rel.startsWith("/plan/")` check) so a real click
// doesn't 404 and the export's dead-link check (tools/verify-export.ts) doesn't flag it.
async function fixProofCardLinks(res: Response): Promise<Response> {
  const ct = res.headers.get("content-type") ?? "";
  if (!ct.includes("text/html")) return res;   // /plans.json etc. carry no such href
  const html = await res.text();
  const pageTitle = html.match(/<title>([\s\S]*?) · Plans<\/title>/)?.[1];
  let fixed = html.replaceAll('href="/plan/', `href="${PLANS_PREFIX}/plan/`);
  fixed = fixed.replaceAll('href="/plans/plan"', `href="${PLANS_PREFIX}"`);
  fixed = fixed.replace(
    /(<p class="proof-lede">\d+ plans?\. )The files are the source of truth; this board is a window\./,
    "$1This board tracks the site's work, including ideas and work in progress. For finished work, start with <a href=\"/projects\">selected projects</a> or read the <a href=\"/plans/plan/portfolio-finish-line\">portfolio plan</a>.",
  );
  if (pageTitle && !/<h1\b/i.test(fixed)) {
    fixed = fixed.replace(/(<a class="proof-back"[^>]*>[\s\S]*?<\/a>)/,
      `$1\n<h1 class="proof-masthead">${pageTitle}</h1>`);
  }
  return new Response(fixPlanBodyLinks(fixed), { status: res.status, headers: res.headers });
}
const styles = createStyleBundle(bunRuntime, config.styleRoots);        // per-component CSS + GRAIN's AI module → /components.css
// The bundle joins every component's CSS with a path comment above each file, which made it the
// largest download on every page. Minifying it here drops the comments and whitespace, and keeps
// the absolute paths of this machine out of the exported site. The result is cached against the
// source text, so the watcher's refresh still takes effect on the next request.
let minifiedFor = "", minifiedCss = "";
async function componentsCss(): Promise<string> {
  const source = await styles.css();
  if (source === minifiedFor) return minifiedCss;
  const dir = await mkdtemp(join(tmpdir(), "components-css-"));
  try {
    const entry = join(dir, "components.css");
    await Bun.write(entry, source);
    const out = await Bun.build({ entrypoints: [entry], minify: true });
    minifiedCss = out.success && out.outputs[0] ? await out.outputs[0].text() : source;
  } catch {
    minifiedCss = source;
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
  minifiedFor = source;
  return minifiedCss;
}
// The sitemap covers EVERYTHING this server actually serves: the portfolio pages tree + MILL's
// content routes + PROOF's plan routes (SEO is first-class — content pages must be discoverable,
// and the export derives its allowlist from the same lists). Routes are computed at boot;
// authoring a note/plan = a restart/redeploy anyway (the export freezes per deploy).
const contentRoutes = await listPortfolioContentRoutes();
const deckRoutes = await listPortfolioDeckRoutes();          // /decks/<file>, the in-shell PDF viewer
const planRoutes = await listPlanRoutes();
// Individual badge CERT pages (/badges/<class>--<handle>) are kept OUT of the sitemap and, since
// /search.json reads sitemap.routes() too, out of search: a recipient's cert is reachable by its
// own share link, not enumerated as a crawlable list of student names. Badge-CLASS pages (no "--")
// stay listed. The `--` is the cert-slug marker.
const isBadgeCertRoute = (p: string) => /^\/badges\/[^/]*--[^/]*$/.test(p);
const listableContentRoutes = contentRoutes.filter((r) => !isBadgeCertRoute(r));
const sitemap = createSitemap(config.pagesDir, () => [...listableContentRoutes, ...deckRoutes, ...planRoutes, "/reference", "/catalog", "/learn"]);   // pages tree + MILL content (minus per-recipient certs) + PROOF's plans + the generated reference
// the catalog builds its own shell, so it receives the SAME global assets — otherwise it's the
// one page that ignores the saved theme (the bug this seam fixed)
const catalog = createCatalog(config.componentRoots, () => sitemap.routes(),
  { headEnd: CATALOG_HEAD, bodyEnd: CATALOG_ASSETS });  // .md docs across grain+portfolio → /catalog
const accepts = createAccepts(config.componentRoots);           // harvest data-kind/data-accepts → AI manifest

const catalogPage = async (req: Request) => {
  const html = (await catalog.html()).replace(
    '<a class="cat-back" href="/">←&nbsp;&nbsp;Back</a>',
    '<a class="cat-back" href="/grain">←&nbsp;&nbsp;GRAIN design system</a>',
  ).replace(
    "<h1>Catalog</h1>",
    '<h2 class="cat-nav__title">Catalog</h2>',
  ).replace(
    /<main class="cat-main"[^>]*>/,
    (open) => `${open}<h1 class="cat-page-title">GRAIN component catalog</h1>`,
  ).replace(
    /<figure class="panel">[\s\S]*?<\/figure>/g,
    (panel) => panel.replaceAll("<h1", '<div role="presentation"').replaceAll("</h1>", "</div>"),
  ).replace(
    /<img (class="cv-photo" )?src="(\/assets\/figure-sample\.svg|\/media\/feed\/gdg-hau-ai-hack-nameplate\.jpg)"([^>]*?)>/g,
    // Give each catalog image its intrinsic size so the page does not shift as they load, and defer
    // the ones that have no loading hint yet.
    (_m, cls, src, rest) => {
      const size = src.endsWith(".svg") ? 'width="640" height="360"' : 'width="1600" height="1200"';
      const lazy = rest.includes("loading=") ? "" : ' loading="lazy" decoding="async"';
      return `<img ${cls ?? ""}src="${src}" ${size}${rest}${lazy}>`;
    },
  ).replace(
    "</style>",
    'pre, code { overflow-x: auto; max-width: 100%; }\n.cat-nav__title { font-size: var(--text-lg); margin: 0 0 var(--space-3); }\n.cat-page-title { font-size: var(--text-3xl); margin: 0 0 var(--space-6); }\n</style>',
  );
  const described = html.replace("</head>",
    '<meta name="description" content="Browse GRAIN components, their documented controls, live examples, and the actions available to people and AI."></head>');
  return finalizePage(req,
    new Response(described, { headers: { "Content-Type": "text/html; charset=utf-8" } }));
};
const referencePage = async (req: Request) => {
  const body = (await buildVocabReference(join(config.grainDir, "styles", "variables.css")))
    .replaceAll("<table>", '<div class="reference-table-scroll" tabindex="0" role="region" aria-label="Scrollable reference table"><table>')
    .replaceAll("</table>", "</table></div>");
  const page = shellPage({
    title: "Reference · Developer docs",
    description: "Generated reference: the AI vocabulary (actions, surface kinds, render ops), the one door's endpoints, and GRAIN's token slots — read from the real source, never hand-copied.",
    screen: "reference",
    section: ` data-section="docs"`,
    inject: PAGE_ASSETS,
    injectHead: PAGE_HEAD,
    board: `
      <h1 class="masthead">Generated, not hand-copied.</h1>
      <p class="byline"><span class="name">Reference</span></p>
      <hr class="rule">
      <p class="lede">Everything below is read from the real source at request time — the
        <a href="/grain/docs/ai-interface">AI vocabulary</a> contract and GRAIN's token slots.
        Change the source, this page changes with it.</p>
      <nav class="reference-context" aria-label="Project context">
        <span>New to the projects?</span>
        <a href="/bread">Meet the BREAD stack</a>
        <a href="/grain">Meet GRAIN</a>
      </nav>
      <p class="reference-scroll-hint">Some tables extend beyond the page width. Swipe to see the remaining columns, or focus a table and use the arrow keys.</p>
      ${body}
    `,
  });
  return finalizePage(req, new Response(await renderAppPage(page),
    { headers: { "Content-Type": "text/html; charset=utf-8" } }));
};
const notesIndexPage = async (req: Request) => finalizePage(req,
  new Response(await renderAppPage(await renderNotesFeedPage(PAGE_ASSETS, PAGE_HEAD)),
    { headers: { "Content-Type": "text/html; charset=utf-8" } }));
const deckPage = async (req: Request) => {
  const pathname = new URL(req.url).pathname.replace(/\/+$/, "");
  const response = await serveDecks(pathname);
  return response ? finalizePage(req, response) : new Response("Not found", { status: 404 });
};
const deckSlashRoutes = Object.fromEntries(deckRoutes.map((route) => [`${route}/`, deckPage]));
const builderPage = async (req: Request) => {
  const ask = new URL(req.url).searchParams.get("ask") ?? "";
  const view = buildBuilderView(ask);
  const raw = await Bun.file(join(config.pagesDir, "grain", "builder.html")).text();
  const [canvas, library] = await Promise.all([renderCanvas(view.blocks), renderLibrary()]);
  let html = await renderBuilderPage(raw, { ...view });
  html = html.replace("<!--canvas-->", () => canvas).replace("<!--library-->", () => library)
    .replace("<!--byline-->", () => madeWith());
  return finalizePage(req, new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8" } }));
};
const builderPreviewPage = async (req: Request) => {
  const ask = new URL(req.url).searchParams.get("ask") ?? "";
  const view = buildBuilderView(ask);
  const raw = await Bun.file(join(config.pagesDir, "grain", "builder", "preview.html")).text();
  const canvas = await renderCanvas(view.blocks);
  let html = await renderBuilderPage(raw, { isEmpty: view.blocks.length === 0 });
  html = html.replace("<!--canvas-->", () => canvas)
    .replace('data-surface="builder-preview-markup" hidden></pre>',
             () => `data-surface="builder-preview-markup" hidden>${markupPane(canvas)}</pre>`);
  html = openCatalogPane(html);
  return finalizePage(req, new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8" } }));
};

// drift guard: every verb a component references — whether DECLARED (data-accepts, the
// manifest surface) or WIRED (data-action, the actual trigger, e.g. chat.send on app-frame) —
// must be a real, allowed verb in the registry (CONVENTIONS §3: HTML literals are the one
// exception, validated server-side here so a stray/misspelled verb surfaces at startup).
for (const [kind, names] of Object.entries(accepts.byKind()))
  for (const n of names)
    if (!Object.hasOwn(ACTIONS, n))
      console.warn(`[accepts] component kind "${kind}" declares unknown action "${n}" (not in ACTIONS)`);
for (const n of accepts.actions())
  if (!Object.hasOwn(ACTIONS, n))
    console.warn(`[accepts] a component wires data-action="${n}" — not a verb in ACTIONS`);

// THEMING drift guard (CONVENTIONS §3 — no magic strings; validate the cross-layer theming
// vocabulary at boot, same idea as the action guard above). The flavors DEFINED in the theme CSS
// are the source of truth; warn if any page/component/control REFERENCES a flavor
// (data-theme / data-set-theme / data-themes) that has no `[data-theme="…"]` block — a typo, or a
// declared-but-unstyled theme, which would silently no-op. The FIRST entry of a data-themes list is
// the default (rendered by the bare :root, so it has no block, and is exempt).
async function checkThemingDrift(): Promise<void> {
  try {
    // flavors are DEFINED in variables.css :root + the themes/ reference files (@imported there).
    // Read from GRAIN's package dir (config.grainDir), not a cwd path, so this survives the split.
    const stylesDir = join(config.grainDir, "styles");
    let css = await Bun.file(join(stylesDir, "variables.css")).text();
    for await (const rel of new Bun.Glob("*.css").scan(join(stylesDir, "themes")))
      css += "\n" + await Bun.file(join(stylesDir, "themes", rel)).text();
    const defined = new Set([...css.matchAll(/\[data-theme="([^"]+)"\]/g)].map((m) => m[1]));
    const referenced = new Set<string>(), defaults = new Set<string>();
    for (const root of [config.pagesDir, ...config.componentRoots]) {
      for await (const rel of new Bun.Glob("**/*.html").scan(root)) {
        const txt = await Bun.file(join(root, rel)).text();
        for (const m of txt.matchAll(/data-(?:set-)?theme="([^"]+)"/g)) referenced.add(m[1]);
        for (const m of txt.matchAll(/data-themes="([^"]+)"/g)) {
          const parts = m[1].split(/\s+/).filter(Boolean);
          if (parts[0]) defaults.add(parts[0]);              // list[0] = the :root default (no block)
          for (const f of parts) referenced.add(f);
        }
      }
    }
    for (const f of referenced)
      if (!defined.has(f) && !defaults.has(f))
        console.warn(`[theming] flavor "${f}" is referenced but has no [data-theme="${f}"] block in grain/styles/variables.css`);
  } catch (e) { console.warn("[theming] drift guard skipped:", (e as Error).message); }
}
void checkThemingDrift();

// no-build CLIENT modules (ARCHITECTURE §19): the browser imports the real grain/ai vocabulary,
// transpiled on request, guarded client-safe. Substrate under the OPT-IN client-side door — the
// static export freezes this graph so /grain's demo runs with no backend (§19.3).
// Roots are cwd-independent (config.ts's rule): grain = the installed package dir, portfolio =
// this repo dir — the old "./grain" / "./tjakoen.github.io" cwd paths were monorepo-era and 404'd
// every /modules/* request in the standalone repo, freezing ZERO modules into the export.
const modules = makeModuleServer(bunRuntime, { roots: { grain: config.grainDir, portfolio: import.meta.dir } });

// --- GRAIN interaction layer: the single door (docs/AI-INTERFACE.md) ---
const stream = createStream();
const reasoner = makeStubReasoner({ failRate: Number(Bun.env.AI_FAIL_RATE ?? 0) });   // AI_FAIL_RATE=1 → rollback
// createInteractionLayer's contract REQUIRES archiveItem + renderSurface, but with the /loop demo
// retired nothing live crosses them: item.archive (the only verb that did) had no caller outside
// the loop board, and the surviving demo.run scenarios (/grain, /notes) drive their own surfaces
// and write to chat, never asking the layer to re-render a host surface. So both collapse to
// trivial stubs — the contract is satisfied, the graph carries no demo backend. (B3 mail-archive
// is a client-side DOM batch in desk-door.ts, not this server verb.)
const aiLayer = createInteractionLayer({
  reasoner, stream,
  archiveItem: async () => undefined,
  renderSurface: async () => "",
  logSink: createStreamLogSink(stream),   // record every door crossing to the interaction timeline (§5g)
});

// hot reload: watch every component root + the GRAIN mechanism stylesheet; pages refresh sitemap+catalog
if (config.hotReload) {
  for (const root of config.componentRoots)
    watchComponents(root, () => { refresh(); styles.refresh(); catalog.refresh(); accepts.refresh(); });
  watchComponents(join(config.grainDir, "ai"), () => { styles.refresh(); modules.refresh(); });   // ai.css (bundled) + client modules

  watchComponents(config.pagesDir, () => { sitemap.refresh(); catalog.refresh(); });

  // The compiled grounding corpus shares cold requests. Markdown edits invalidate it, including
  // publish-status changes, so a warm local server never answers from a note just made a draft.
  for (const [prefix, dir] of Object.entries(COLLECTION_DIRS)) {
    const affectsRecent = prefix === "/notes" || prefix === "/calendar";
    const affectsKnowledge = prefix === "/notes" || prefix.endsWith("/docs");
    if (!affectsRecent && !affectsKnowledge) continue;
    watch(dir, (_event, file) => {
      if (file && !String(file).endsWith(".md")) return;
      if (affectsKnowledge) invalidatePortfolioKnowledge();
      if (affectsRecent) invalidateRecentContent();
    });
  }
  watch(join(import.meta.dir, "ai", "facts.md"), invalidatePortfolioKnowledge);

  // The portfolio's OWN client modules (src/ai/*.ts served through /modules). watchComponents above
  // deliberately ignores anything that is not .html/.css/.md, so it cannot cover these, and the
  // module server caches every transpile: without this, editing a browser-side module leaves the
  // page running the previous one until someone restarts the server. It cost a debugging round on
  // 2026-08-14, and the failure is the bad kind — the code is right, the browser is running last
  // week's, and nothing says so. Dev only, like every watcher here.
  watch(import.meta.dir, { recursive: true }, (_event, file) => {
    const name = file ? String(file) : "";
    if (!name.endsWith(".ts") || name.endsWith(".test.ts")) return;
    modules.refresh();
  });
}

// per-prefix static (each concern owns its assets); strip the prefix, serve from the mapped dir.
const staticServers = Object.entries(config.assetDirs).map(([prefix, dir]) =>
  [prefix, makeStatic(bunRuntime, dir)] as const);

// The one containment check both binary short-circuits below lean on: a caller-supplied `rel` must
// resolve to a path inside `root`, never escape it through `../` or an absolute segment. Exported so
// the traversal guard — the security-relevant line in this file — is testable without booting the
// server. The `+ sep` on the prefix is what stops a sibling like `<root>-evil` reading as inside.
export function withinRoot(root: string, rel: string): boolean {
  const fp = resolve(normalize(join(root, rel)));
  return fp === root || fp.startsWith(root + sep);
}

// Binary static (fonts): Bun.file preserves bytes; makeStatic's text read would corrupt woff2.
const FONTS_ROOT = resolve(config.fontsDir);
async function serveFont(rel: string): Promise<Response> {
  if (!withinRoot(FONTS_ROOT, rel)) return new Response("Forbidden", { status: 403 });
  const fp = resolve(normalize(join(FONTS_ROOT, rel)));
  const file = Bun.file(fp);
  if (!(await file.exists())) return new Response("Not found", { status: 404 });
  return new Response(file, { headers: { "Content-Type": "font/woff2", "Cache-Control": "public, max-age=31536000, immutable" } });
}

// Binary media (the og-card.png social image): same reason as fonts — makeStatic reads as text and
// has no .png type, so it would mistype + corrupt the image. Bun.file preserves bytes and infers the
// type. The static EXPORT copies config.assetDirs verbatim (images byte-for-byte), so /media needs no
// export change; only the LIVE server needs this binary short-circuit (before the static loop).
const MEDIA_ROOT = resolve(join(fileURLToPath(import.meta.url), "..", "..", "content", "media"));
async function serveMedia(rel: string): Promise<Response> {
  if (!withinRoot(MEDIA_ROOT, rel)) return new Response("Forbidden", { status: 403 });
  const fp = resolve(normalize(join(MEDIA_ROOT, rel)));
  const file = Bun.file(fp);
  if (!(await file.exists())) return new Response("Not found", { status: 404 });
  return new Response(file, { headers: { "Cache-Control": "public, max-age=31536000, immutable" } });
}

// Binary Desk view art (grain's painted textures): the same reason again. The /assets static server
// reads as text, which would corrupt a WebP. Only this folder is short-circuited, so the icon sprite
// keeps its text path.
const DESK_ART_ROOT = resolve(join(config.grainDir, "assets", "desk-stage"));
async function serveDeskArt(rel: string): Promise<Response> {
  if (!withinRoot(DESK_ART_ROOT, rel)) return new Response("Forbidden", { status: 403 });
  const file = Bun.file(resolve(normalize(join(DESK_ART_ROOT, rel))));
  if (!(await file.exists())) return new Response("Not found", { status: 404 });
  return new Response(file, { headers: { "Cache-Control": "public, max-age=31536000, immutable" } });
}

// /analytics.json in dev: the boot snapshot, or 204 when none exists, so the page's own empty state is
// the only thing a visitor and the console see. The static export still has no file until a deploy.
function analyticsJsonReply(p: string): Response | null {
  if (p !== "/analytics.json") return null;
  if (analytics) return Response.json(analytics, { headers: { "Cache-Control": "no-store" } });
  return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
}

// Guarded so a test can import this module (for withinRoot, the traversal guard) without opening a
// port: the server boots only when this file is the entrypoint (bun src/server.ts), not on import.
if (import.meta.main) {
Bun.serve({
  port: config.port,
  // The desk holds an SSE connection open. Bun's 10 second default closes an idle stream, so the
  // browser reconnects every ten seconds and a push in the gap has no subscriber. Two minutes is
  // longer than any quiet spell between turns, and short enough for a dead client to be reaped.
  idleTimeout: 120,
  routes: {
    ...buildAiRoutes(stream, aiLayer),   // /intent, /stream, /ai/manifest
    "/components.css": async () =>
      new Response(await componentsCss(), { headers: { "Content-Type": "text/css" } }),
    "/proof.css": async () =>
      new Response((await Bun.file(PROOF_CSS).text()) + PROOF_CSS_OVERRIDES, { headers: { "Content-Type": "text/css" } }),
    // CRUMB's client + popover CSS, served straight from the package (never vendored) — the same
    // "host serves the layer's static asset" split as /proof.css. Injected into every app page
    // (PAGE_HEAD/PAGE_ASSETS) so the dock's Tour launcher works and tours resume across navigation.
    "/crumb-live.js": async () =>
      new Response(await Bun.file(CRUMB_LIVE).text(), { headers: { "Content-Type": "text/javascript; charset=utf-8" } }),
    "/crumb.css": async () =>
      new Response(await Bun.file(CRUMB_CSS).text(), { headers: { "Content-Type": "text/css" } }),
    "/catalog": catalogPage,
    "/catalog/": catalogPage,
    // /reference — the GENERATED developer-docs reference (DEV-DOCS.md step 5): the AI vocabulary
    // + token slots read from the real registries (grain/ai/vocab-reference.ts), never hand-copied.
    "/reference": referencePage,
    "/reference/": referencePage,
    // /notes — the portfolio-owned feed (content.ts renderNotesFeedPage): the /notes collection
    // opts OUT of MILL's own index serving (index: false, content.ts), so this route wins over
    // the MILL mount below (registered `routes` beat the `fetch` chain in Bun.serve). Individual
    // entries (/notes/:slug) still go through MILL untouched.
    "/notes": notesIndexPage,
    "/notes/": notesIndexPage,
    ...deckSlashRoutes,
    // /grain/builder — the page-builder demo: describe a page in plain English, block-set.ts decides the
    // closed set of BLOCKS on the SERVER, and the page renders the prompt, the composition as JSON,
    // and the composed page itself from that one result — a GET round trip, nothing client-side
    // decides structure. A dedicated route (not the generic pages-tree fallback further down) because
    // it needs this request's own `?ask=` query string; the sitemap still lists it automatically
    // (createSitemap walks view/pages/ on disk, not this route table) the same way it lists /about.
    //
    // The canvas is spliced in rather than bound, and that is not a shortcut: `render` takes the
    // component name as a RUNTIME string, which is the finding this whole feature rests on, and a
    // page template can only name a component literally. So the blocks are rendered here in a loop
    // (ai/canvas.ts) and dropped into the marker builder.html carries. Binding rendered HTML through
    // `data-field` would mean a binding that does not escape, which is a hole in the exact place
    // this design closes one.
    "/grain/builder": builderPage,
    "/grain/builder/": builderPage,
    // /grain/builder/preview — P5. The composed page on its own, with the workbench gone.
    //
    // The SAME canvas render as /grain/builder above, from the same `?ask=`, so the preview cannot drift
    // from the thing it previews. It is a real route rather than a frame, which was the owner's call
    // and which is what makes it an ordinary open tab, a shareable address and an exported page.
    //
    // What the address can and cannot carry is stated on the page rather than discovered: a prompt
    // fits in a query string and a whole edited composition does not, so opening this link directly
    // rebuilds from the prompt, and a page you edited after composing reaches the preview through
    // the workbench's own button, which hands the rendered canvas over in local storage.
    "/grain/builder/preview": builderPreviewPage,
    "/grain/builder/preview/": builderPreviewPage,
    // /kickstart — the short, shareable twin of /standards/kickstart (the new-project prompt).
    // Serves the SAME MILL-rendered page so the link is short to hand out, but finalizes it as if
    // the request were /standards/kickstart: enrichHead keys the canonical off the pathname, so this
    // points the short link's canonical at the standards home and the two never read as duplicate
    // content (the export's origin-rewrite then swaps in the deploy URL, same as every other page).
    "/kickstart": async (req: Request) => {
      const hit = await serveContent("/standards/kickstart");
      if (!hit) return new Response("Not found", { status: 404 });
      return finalizePage(new Request(new URL("/standards/kickstart", req.url), req), hit);
    },
    // /contact — the Contact tab lives at /mail; a guessed or printed /contact lands there. A rendered
    // redirect page, not a 301, so the static export freezes the same body.
    "/contact": async () => new Response(
      `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Contact</title>
<link rel="canonical" href="/mail"><meta http-equiv="refresh" content="0; url=/mail"><meta name="robots" content="noindex"></head>
<body><p>The contact page is at <a href="/mail">/mail</a>.</p></body></html>`,
      { headers: { "Content-Type": "text/html; charset=utf-8" } }),
    "/search.json": async () => {
      const titleOf = (p: string) => { const s = p === "/" ? "home" : p.replace(/^\//, ""); return s.charAt(0).toUpperCase() + s.slice(1); };
      // the sitemap lists routes alphabetically; substitute the notes/ block for the SAME
      // newest-first order the /notes index uses, so the explorer tree (which fills its
      // notes/ folder from this list, in this order) matches the page instead of the ABCs.
      const noteOrder = await listNoteRoutesByDate();
      let noteIdx = 0;
      const noteSet = new Set(noteOrder);
      const routes = sitemap.routes().map((r) => noteSet.has(r) ? noteOrder[noteIdx++]! : r);
      const pages = routes.map((p) => ({ title: titleOf(p), url: p }));
      const components = (await catalog.entries()).map((c) => ({ title: c.name, subtitle: c.layer, url: `/catalog#${c.slug}` }));
      return Response.json({ pages, components });
    },
    // the desk's grounding corpus: every note + layer doc + the facts block, compiled to chunks
    // with a df table (content.ts/ai). The browser model fetches this, never the repo. A data route
    // (§18) so the export freezes it alongside /search.json.
    "/knowledge.json": async () => Response.json(await buildPortfolioKnowledge()),
    // newest-first notes ({slug,title,route}) for the desk's "open the latest note" action.
    "/notes.json": async () => Response.json(await listPortfolioNotes()),
    "/recent.json": async () => Response.json(await listRecentNotes()),
    // Trailing-slash CANONICAL urls, not batch's sitemap.xml() as-is: this app is hosted on
    // GitHub Pages (dist/<route>/index.html), which serves a directory at its OWN url (e.g.
    // "/grain/") and 301-redirects the extensionless form ("/grain") to it. Listing the
    // redirecting form in the sitemap means every crawl/audit takes an avoidable extra hop —
    // so this route reuses sitemap.routes() (still the one source of truth) but formats each
    // non-root route with a trailing slash before writing the XML.
    "/sitemap.xml": (req: Request) => {
      const origin = new URL(req.url).origin;
      const escXml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;").replace(/'/g, "&apos;");
      const canonical = (p: string) => p === "/" ? "/" : `${p}/`;
      // /404 lives in the pages tree so it renders in the same shell as everything else, but it is
      // not a destination: it answers 404 and carries noindex, so listing it here would advertise a
      // dead URL as a live one. Excluded by name rather than by convention, because a second such
      // page should have to make the same decision out loud.
      const urls = sitemap.routes()
        .filter((p) => p !== "/404")
        .map((p) => `  <url><loc>${escXml(origin + canonical(p))}</loc></url>`).join("\n");
      const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
      return new Response(xml, { headers: { "Content-Type": "application/xml" } });
    },
    "/favicon.ico": () =>
      new Response(Bun.file(join(config.pagesDir, "..", "favicon.ico")), { headers: { "Content-Type": "image/x-icon" } }),
    "/robots.txt": (req: Request) =>
      new Response(`User-agent: *\nAllow: /\nSitemap: ${new URL(req.url).origin}/sitemap.xml\n`,
        { headers: { "Content-Type": "text/plain" } }),
    // /llms.txt — the AI-facing index (llmstxt.org): what this stack is + where the canonical docs
    // live. Same origin-from-request idiom as sitemap.xml so the export can rewrite the deploy URL in.
    "/llms.txt": (req: Request) =>
      new Response(renderLlms(portfolioLlmsDoc, new URL(req.url).origin),
        { headers: { "Content-Type": "text/plain; charset=utf-8" } }),
  },
  async fetch(req) {
    const p = new URL(req.url).pathname;
    if (p.startsWith("/fonts/")) return serveFont(p.slice("/fonts".length));   // binary: bytes preserved
    if (p.startsWith("/media/")) return serveMedia(p.slice("/media".length));  // binary: the og-card.png
    if (p.startsWith("/assets/desk-stage/")) return serveDeskArt(p.slice("/assets/desk-stage".length));  // binary: the Desk view's painted textures
    if (p.startsWith("/modules/")) return modules.serve(p);                    // client-safe TS → browser JS
    // --- Open Badges assertion: /badges/<cert-slug>.json → the .ob.json twin the generator wrote
    // next to the cert's .md. A DATA route (raw JSON, no shell), so a credential is verifiable by a
    // machine, not only readable as a page. Guarded to the badges dir; no traversal. ---
    // --- short share alias: /b/<id> → cert redirect page (carries the badge OG card) ---
    if (p.startsWith("/b/")) {
      const id = p.slice("/b/".length).replace(/\/$/, "");
      const certSlug = Object.hasOwn(SHORTLINKS, id) ? SHORTLINKS[id] : undefined;
      if (certSlug) return new Response(shortlinkPage(certSlug, new URL(req.url).origin),
        { headers: { "Content-Type": "text/html; charset=utf-8" } });
      return new Response("Not found", { status: 404 });
    }
    if (p.startsWith("/badges/") && p.endsWith(".json")) {
      const slug = p.slice("/badges/".length, -".json".length);
      if (/^[A-Za-z0-9._-]+$/.test(slug)) {
        const file = Bun.file(join(BADGES_DIR, `${slug}.ob.json`));
        if (await file.exists())
          return new Response(file, { headers: { "Content-Type": "application/ld+json; charset=utf-8" } });
      }
      return new Response("Not found", { status: 404 });
    }
    for (const [prefix, serve] of staticServers)
      if (p.startsWith(prefix + "/")) return serve(p.slice(prefix.length));    // strip prefix → mapped dir
    // --- PROOF mount: the plan board (/plans, /plans/plan/:id) — try before MILL/pages ---
    const fromProof = await proofRoutes(p);
    if (fromProof) return finalizePage(req, fixProofCardLinks(fromProof));
    // --- CRUMB mount: the guided-tour DATA (/crumb/tours.json, /crumb/tours/:id.json). Pure JSON
    // the client fetches to run a tour — NOT a page, so it skips finalizePage's HTML shell. ---
    const fromCrumb = await crumbRoutes(p);
    if (fromCrumb) return fromCrumb;
    // --- folded notes: an old note URL whose writing now lives inside another note. Before MILL,
    // because the .md is gone and MILL would answer this with a plain 404 (content.ts FOLDED_NOTES). ---
    const folded = p.endsWith("/") ? p.slice(0, -1) : p;
    if (FOLDED_NOTES[folded])
      return finalizePage(req, new Response(renderFoldedNotePage(folded, PAGE_ASSETS, PAGE_HEAD),
        { headers: { "Content-Type": "text/html; charset=utf-8" } }));
    // --- MILL mount: live content routes (/notes, /grain/docs, /batch/docs) ---
    const fromContent = await serveContent(p);
    if (fromContent) return finalizePage(req, fromContent);
    // --- a draft that has since been published: its old /drafts/<slug> link answers with the
    // published note's own Open Graph card and sends the reader on to /notes/<slug>. ---
    const draftSlug = folded.match(/^\/drafts\/([^/]+)$/)?.[1];
    if (draftSlug) {
      const notePath = `/notes/${draftSlug}`;
      const published = await serveContent(notePath);
      if (published?.status === 200) {
        const note = await finalizePage(new Request(new URL(notePath, req.url), req), published);
        return new Response(publishedDraftStub(await note.text(), notePath),
          { headers: { "Content-Type": "text/html; charset=utf-8" } });
      }
    }
    if (p === "/learn" || p === "/learn/") {
      const learn = await serveUnlisted("/learn");
      if (learn.status === 200) return finalizePage(req, learn);
    }
    // The owner's analytics page, reached by typing `analytics` in the terminal. Unlisted like /learn:
    // noindex, out of the sitemap and the explorer. It reads the same snapshot the status bar uses.
    if (p === "/analytics" || p === "/analytics/") {
      const page = await serveUnlisted("/analytics");
      if (page.status === 200) return finalizePage(req, page);
    }
    // In production the export writes this file; a dev run serves the snapshot it loaded at boot.
    const analyticsReply = analyticsJsonReply(p);
    if (analyticsReply) return analyticsReply;
    if (p.startsWith("/learn-map/")) return serveLearnMap(p, req);
    // --- the unlisted drafts: /drafts and /drafts/<slug>, for notes whose status is DRAFT ---
    const fromDrafts = await serveDrafts(p);
    if (fromDrafts) return finalizePage(req, fromDrafts);
    // --- the deck viewer: /decks/<file> renders a PDF this site serves INSIDE the shell, so a deck
    // is an ordinary page and therefore an ordinary open tab, instead of the browser's viewer
    // swallowing the window. Mounted after content so a collection route always wins. ---
    const fromDeck = await serveDecks(p);
    if (fromDeck) return finalizePage(req, fromDeck);
    // /cv — the "straight to download" twin of /resume: serve the exact same rendered résumé sheet
    // (single source, no markup fork) plus a tiny script that fires the browser print/save-as-PDF
    // dialog on load. The résumé's own @media print rules produce the clean white ATS sheet. Exported
    // via the pageRoutes allowlist in tools/export.ts, so the static /cv works the same on GitHub Pages.
    if (p === "/cv" || p === "/cv/") {
      const sheet = await servePage("/resume");
      if (sheet.status === 200) {
        const html = (await sheet.text()).replace(
          "</body>",
          `<script>addEventListener("load",function(){setTimeout(function(){try{window.print();}catch(e){}},350);});</script></body>`,
        );
        return finalizePage(new Request(new URL("/resume", req.url), req), new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8" } }));
      }
    }
    // the portfolio's own pages tree: "/" (home), "/grain"·"/batch" showcases, /about
    const page = await servePage(p);
    // An unknown URL used to end here as a bare text/plain "Not found": right status, no chrome, no
    // nav, no way home. view/pages/404.html is a real page in the same shell as every other one, so
    // a mistyped path or a stale inbound link lands somewhere a person can act from. The STATUS
    // stays 404, because a soft 404 that answers 200 is worse than the blank page it replaces: it
    // tells a crawler the page exists.
    if (page.status === 404) {
      const notFound = await servePage("/404");
      if (notFound.status === 200) {
        return finalizePage(req, new Response(await notFound.text(), { status: 404, headers: notFound.headers }));
      }
    }
    return finalizePage(req, page);
  },
  // Last-resort catch for an uncaught throw in a route or the fetch handler: log it server-side,
  // and never leak a stack to a visitor in prod. Dev keeps the stack inline for a fast diagnose.
  error(err: Error) {
    console.error("[server] unhandled request error:", err);
    const body = config.isDev ? `${err.stack ?? err.message}` : "Internal Server Error";
    return new Response(body, { status: 500, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  },
});

// Warm the plan dates once at boot, so the first visitor to /plans does not pay the git pass.
void cachedPlanDate(join(PLANS_DIR, "README.md")).catch(() => {});

console.log(`Running on http://localhost:${config.port} (${config.isDev ? "dev" : "prod"})`);
}
