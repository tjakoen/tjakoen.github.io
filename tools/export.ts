// portfolio/tools/export.ts — freeze THIS app to a static dist/ for GitHub Pages / any static host.
import { join } from "node:path";
import { parsePort, waitForServer } from "./_server.ts";
//
// A thin consumer of the framework-generic exporter (batch/export), exactly parallel to
// portfolio/tools/audit.ts: this file owns everything app-specific — booting portfolio/server.ts,
// choosing which routes are exportable (§18's boundary: operable /intent+SSE surfaces excluded), naming the
// generated data routes the ⌘K palette + SEO infra need, and listing the asset mounts. The crawl +
// write + base-path rewrite engine lives in batch and knows none of it.
//
//   bun run export                              # → dist/, absolute paths (root host / custom domain)
//   PUBLIC_BASE_PATH=/repo bun run export       # → dist/ for user.github.io/<repo>/ (subpath host)
//   PUBLIC_ORIGIN=https://you.com bun run export # bake the real origin into sitemap.xml/robots.txt
//
// Serve it with any static file server, e.g.  `bunx serve dist`  or push dist/ to Pages.
// It is a PROJECTION of the running server (fetch, don't re-render — ARCHITECTURE §18), so the AI
// loop (/intent, /stream) is intentionally absent: a static copy has no backend. The /grain showcase
// still WORKS though: its page is flipped to the CLIENT-side door (§19.3) and the door's module
// graph is frozen into dist/modules — the demo runs the same vocabulary fully in-browser.
import { createSitemap } from "@tjakoen/batch/http/sitemap.ts";
import { exportSite, type AssetMount } from "@tjakoen/batch/export/export.ts";
import { rewriteOrigin } from "@tjakoen/batch/export/rewrite.ts";
import {
  listPortfolioContentRoutes, listPortfolioRawContentRoutes, listPortfolioDeckRoutes,
  listPortfolioDraftRoutes, listPortfolioDraftRawRoutes, listPublishedDraftRedirectRoutes, FOLDED_NOTES, COLLECTION_DIRS,
} from "../src/content.ts";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";

// Badge extras the crawler won't discover: the /b/<id> short aliases (a redirect page each) and the
// /badges/<slug>.json Open Badges assertions (data routes). Both are generator output, read off disk.
const BADGES_DIR = COLLECTION_DIRS["/badges"];
function badgeShortlinkRoutes(): string[] {
  const file = join(BADGES_DIR, "shortlinks.json");
  try { return Object.keys(JSON.parse(readFileSync(file, "utf8"))).map((id) => `/b/${id}`); }
  catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw new Error(`export: cannot read ${file}: ${(error as Error).message}`, { cause: error });
  }
}
function badgeObJsonRoutes(): string[] {
  try { return readdirSync(BADGES_DIR).filter((f) => f.endsWith(".ob.json")).map((f) => `/badges/${f.replace(/\.ob\.json$/, "")}.json`); }
  catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw new Error(`export: cannot read ${BADGES_DIR}: ${(error as Error).message}`, { cause: error });
  }
}
import { listPlanRoutes } from "../src/plans.ts";
import { findMissingComponents, missingReport } from "../src/component-refs.ts";
import { loadTours } from "@tjakoen/crumb/loader.ts";
import { fileURLToPath } from "node:url";
import { config } from "../src/config.ts";
import { analytics, hasCounts } from "../src/analytics.ts";

const PORT = parsePort(Bun.env.EXPORT_PORT, 3330, "EXPORT_PORT");
const BASE = `http://localhost:${PORT}`;
const DIST = Bun.env.EXPORT_DIST ?? "dist";

// Operable surfaces — behind the one door (/intent + SSE) — excluded from the crawl because a
// static copy has no backend to answer them (§18). `/dashboard` + `/home` are retired; never
// crawl them.
const OPERABLE = new Set<string>();

// Review surfaces — pages that exist to be WALKED through PANTRY and answered, never to be read by
// a visitor. They live in the page tree because a tour steps through routes the reviewed app
// serves, and PANTRY proxies that app; PANTRY's own /artifacts/raw is not an option, because it
// serves review files sandboxed and uninjected (probed, not assumed), so no card would ever open on
// one. The page tree is enumerated wholesale by `createSitemap`, so without this set a scratch
// proposal would ship to the live site the next time anyone exported.
// Dev-only review surfaces: served locally, never exported. The page tree is enumerated wholesale,
// so ANY new page under view/pages/ ships to the live site unless it is listed here.
// Empty right now — /review/grain-status was the one entry and it was deleted with its tour once the
// owner answered its card (plans/grain-token-debt.md G1).
const REVIEW_ONLY = new Set<string>([]);

// EVERY exported page is flipped to the CLIENT-SIDE door on the static copy (§19.3): the static
// host has no backend, so ai-dispatch (loaded on every page via PAGE_ASSETS) must NOT open a
// server `/stream` — on GitHub Pages that request 404s, and each page logs a stream error + goes
// "offline". The loopback client door runs the same vocabulary in-browser, so the desk stays online
// and quiet everywhere. The live dev server keeps the server door (no marker); only the frozen copy
// carries it. Safe to stamp unconditionally across every page.
// The desk door (ai/desk-door.js) is the portfolio's OWN client door — data-ai-door selects it over
// grain's default. Freezing it as an entry crawls its static graph (desk-reasoner, webllm-loader,
// prompt, retrieval); the WebLLM CDN import inside grain's webllm.js is a runtime string (not
// followed, so esm.run never enters the export).
// The desk door URL-imports several grain modules via `import(new URL(...))` — a dynamic, computed
// specifier the static crawler CANNOT follow, so each must be frozen as its OWN entry or it 404s on
// the deployed site (the door's dynamic import then throws and the desk never comes online). These
// are: client-door + manifest-dom + the model transport (webllm.js probe/loader, model-chat.js
// streaming). Their static graphs (e.g. model.js) come along via the crawl of these entries. Keep
// this list in sync with the `import(new URL("../../grain/ai/*.js"))` calls in ai/desk-door.ts.
// /grain/builder's own island (ai/builder-canvas.js) is an entry for a different reason: it is reached by
// a plain <script type="module"> in builder.html, and this crawler follows href/src for PAGES and
// module imports only from the entries below, so a page's own script tag does not seed the module
// graph. Without it the frozen /grain/builder ships the island's URL and 404s on it, which is precisely
// the failure that phase exists to fix. Its static graph (composition, block-set, field-matcher,
// builder-page, canvas-dom) comes along with the crawl.
const MODULE_ENTRIES = [
  "/modules/grain/ai/client-door.js",
  "/modules/grain/ai/manifest-dom.js",
  "/modules/grain/ai/webllm.js",
  "/modules/grain/ai/model-chat.js",
  "/modules/portfolio/ai/desk-door.js",
  "/modules/portfolio/ai/builder-canvas.js",
  "/modules/portfolio/ai/preview-view.js",
  "/modules/portfolio/ai/xray-panel.js",   // x-ray v2: every page tags it, and it imports capabilities.ts + actions.ts
];

// Generated routes that a href/src crawler won't discover: the ⌘K palette's index, the desk's
// grounding corpus (knowledge/notes), the SEO infra, and PROOF's stylesheet (/proof.css — every
// /plans page links it, so now that /plans exports (Phase 2) it must travel too, or the frozen
// board ships unstyled).
const DATA_ROUTES = ["/components.css", "/proof.css", "/crumb.css", "/crumb-live.js", "/learn-map/diagram.css", "/search.json", "/knowledge.json", "/notes.json", "/recent.json", "/sitemap.xml", "/robots.txt", "/llms.txt"];

// CRUMB's tour DATA: the guided-tour client (crumb-live.js, injected on every page) fetches
// /crumb/tours/<id>.json at run time, so a static export must freeze those JSON blobs or the dock's
// Tour launcher 404s on Pages. Enumerated from the same tours/ folder the server mounts, so a new
// tour exports automatically (parallel to listPlanRoutes for PROOF). The manifest (/crumb/tours.json)
// travels too — a future launcher lists from it.
const CRUMB_TOURS_DIR = fileURLToPath(new URL("../content/tours", import.meta.url));
async function crumbTourRoutes(): Promise<string[]> {
  const { tours } = await loadTours(CRUMB_TOURS_DIR);
  return ["/crumb/tours.json", ...tours.map(({ tour }) => `/crumb/tours/${tour.id}.json`)];
}

// Every content entry's raw `.md` twin (MILL's honest-source route) — a data route (literal
// bytes, no chrome), never a page: freezing it here (not `pages`) keeps the export honest and
// lets the entry chrome's Rendered/Source toggle resolve under the export's dead-link check.
async function dataRoutes(): Promise<string[]> {
  return [...DATA_ROUTES, ...await listPortfolioRawContentRoutes(), ...await listPortfolioDraftRawRoutes(), ...await crumbTourRoutes(), ...badgeObJsonRoutes()];
}


// The exportable allowlist: every page route the app serves (the portfolio's one pages tree —
// "/", "/grain", "/batch", "/mill", /about) + MILL's content routes (/notes, /grain/docs,
// /batch/docs — content pages MUST export, §18) + PROOF's plan routes (/plans, /plans/plan/:id)
// + /catalog + /reference, minus the operable surfaces. Derived from the same route lists the
// server's sitemap uses, so new pages/notes/plans export automatically.
async function pageRoutes(): Promise<string[]> {
  const pages = createSitemap(config.pagesDir).routes();
  const content = await listPortfolioContentRoutes();                    // MILL collections, enumerated
  const decks = await listPortfolioDeckRoutes();                         // the in-shell deck viewer pages
  const plans = await listPlanRoutes();                                  // PROOF's board, enumerated
  // "/cv" is not a page file — it's the auto-print résumé twin the server synthesizes from /resume
  // (server.ts fetch), so add it explicitly or the dead-link walk flags the About/résumé download link.
  // "/kickstart" is the short share-link twin of the MILL page /standards/kickstart (server.ts
  // serves the same rendered body); it is not a page file, so add it explicitly to freeze dist/kickstart/.
  // A folded note's old URL is served as a stub page (content.ts FOLDED_NOTES), not a 301, so it
  // has to be frozen like any other page or the old link dead-ends on Pages. Its own `noindex` keeps
  // it out of search; it stays out of the sitemap for the same reason, which is why it is added here
  // rather than travelling in with `content`.
  const folded = Object.keys(FOLDED_NOTES);
  // The unlisted drafts travel the same way and for the same reason: frozen so they can be read on
  // the deployed site, noindex on the page, and absent from the sitemap because they never enter it.
  const drafts = await listPortfolioDraftRoutes();
  // A published note's old draft address stays alive as a stub with the note's own card, so a draft
  // link shared before publishing unfurls as the published note and lands on it (server.ts).
  const publishedDrafts = await listPublishedDraftRedirectRoutes();
  // "/analytics" is the owner's analytics page: unlisted like /learn, frozen here by name and left out of the sitemap.
  // "/learn" is the learning map. Its page lives in view/unlisted, outside the pages tree, so it is listed
  // in the sitemap by hand (server.ts) and frozen here by name. The map files go out through assetMounts
  // below and keep their own noindex header.
  const all = new Set([...pages, ...content, ...decks, ...plans, ...folded, ...drafts, ...publishedDrafts, ...badgeShortlinkRoutes(), "/catalog", "/reference", "/cv", "/kickstart", "/contact", "/learn", "/analytics"]);
  return [...all].filter((r) => !OPERABLE.has(r) && !REVIEW_ONLY.has(r)).toSorted();
}

// Asset mounts copied verbatim: everything the config serves statically + the fonts dir.
function assetMounts(): AssetMount[] {
  return [
    ...Object.entries(config.assetDirs).map(([prefix, dir]) => ({ prefix, dir })),
    { prefix: "/fonts", dir: config.fontsDir },
    { prefix: "/learn-map", dir: join(import.meta.dir, "..", "view", "learn-map") },
  ];
}

// Preflight BEFORE the crawl, because the failure this guards against is silent on the other side of
// it. An unknown component tag does not throw: the renderer walks only known tags, leaves the rest
// alone, and the page ships with the control missing. The crawl would then freeze that hollow page,
// the dead-link walk would pass it, and the first person to notice would be a visitor. Measured on
// 2026-08-13 against the published grain, which predates the form atoms. See src/component-refs.ts.
const missingComponents = await findMissingComponents(
  [config.pagesDir, join(import.meta.dir, "..", "view", "components")],
  config.componentRoots,
);
if (missingComponents.length) {
  console.error(missingReport(missingComponents));
  console.error(`\n[export] FAILED before starting the server — nothing was written to ${DIST}/`);
  process.exit(1);
}
console.log(`[export] preflight: every component the templates reference resolves`);

console.log(`[export] starting server on ${PORT}…`);
const server = Bun.spawn(["bun", join(import.meta.dir, "..", "src", "server.ts")], {
  env: { ...process.env, PORT: String(PORT), NODE_ENV: "production" },
  stdout: "ignore", stderr: "pipe",
});
try {
  try {
    // 30s, not the helper's 15: a cold boot on a loaded machine measured 8.75s, which left the wake-up
    // one CPU spike from a failure that looked like a crash.
    await waitForServer(BASE, 30_000);
  } catch (error) {
    // The child's reason used to be discarded, so a boot failure read as "server didn't come up".
    // Kill it first (so the pipe closes), then print its last lines and rethrow the timeout.
    server.kill();
    const log = await new Response(server.stderr).text().catch(() => "");
    const tail = log.trim().split("\n").slice(-10).join("\n");
    if (tail) console.error(`[export] the server failed to start:\n${tail}`);
    throw error;
  }
  const pages = await pageRoutes();
  console.log(`[export] pages: ${pages.join(", ")}`);

  const report = await exportSite({
    baseURL: BASE,
    distDir: DIST,
    pages,
    dataRoutes: await dataRoutes(),
    assets: assetMounts(),
    moduleEntries: MODULE_ENTRIES,
    transformPage: (route, html) => {
      // client transport + the portfolio's OWN door (desk-door selects the WebLLM path over grain's default)
      let out = html.replace(/<body\b/, '<body data-ai-transport="client" data-ai-door="/modules/portfolio/ai/desk-door.js"');
      // The SEO head (seo.ts) emits ABSOLUTE canonical/OG/JSON-LD URLs at the crawl origin; swap it
      // for the deploy origin, the same rewrite sitemap.xml/robots.txt/llms.txt take (batch/export
      // only origin-rewrites .xml/.txt data routes, not pages — so pages do it here). No-op without
      // PUBLIC_ORIGIN, exactly like those endpoints.
      out = rewriteOrigin(out, BASE, Bun.env.PUBLIC_ORIGIN);
      return out;
    },
    basePath: Bun.env.PUBLIC_BASE_PATH,
    publicOrigin: Bun.env.PUBLIC_ORIGIN,
    log: (m) => console.log(m),
  });

  // Publish the snapshot the counts were baked from. The NEXT deploy reads it back when its own pull
  // fails and .cache is empty (tools/analytics-pull.ts), so a slow Cloudflare call costs freshness
  // rather than the numbers. Written only when data exists: a local export with no cache must leave
  // no file behind, or its absence would turn into an empty snapshot the next build trusted.
  if (analytics && hasCounts(analytics)) {
    writeFileSync(join(DIST, "analytics.json"), `${JSON.stringify(analytics, null, 2)}\n`);
    console.log(`[export] analytics.json published, as of ${analytics.pulledAt}`);
  }

  // GitHub Pages serves ONE file for an unknown URL, and it looks for `404.html` at the deploy
  // root. Every other route freezes as `<route>/index.html`, so without this copy the site would
  // ship a real 404 page that Pages never reaches, and a visitor with a stale link would still get
  // GitHub's default. The route version stays too: it is what the dead-link walk and any direct
  // link to /404 resolve against.
  const notFound = Bun.file(join(DIST, "404", "index.html"));
  if (await notFound.exists()) {
    await Bun.write(join(DIST, "404.html"), await notFound.text());
    console.log("[export] 404.html written at the root, which is the only one GitHub Pages serves");
  } else {
    console.error("[export] no dist/404/index.html: the 404 page did not export, so Pages will fall back to its own");
    process.exitCode = 1;
  }

  const failed = report.pages.filter((p) => !p.ok);
  // Browsers ask for /favicon.ico whatever the page declares. Copied as bytes: a data route is text.
  await Bun.write(join(DIST, "favicon.ico"), Bun.file(join(config.pagesDir, "..", "favicon.ico")));

  console.log(`\n[export] wrote ${report.distDir}`);
  console.log(`[export] serve it with e.g.  bunx serve ${DIST}   (or push to GitHub Pages)`);
  console.log(`[export] note: opening dist/index.html via file:// renders UNSTYLED — the asset paths are root-absolute (/styles/…), so it needs a server.`);
  if (!report.basePath && !Bun.env.PUBLIC_ORIGIN)
    console.log(`[export] note: absolute paths assume a ROOT host. For user.github.io/<repo>/ set PUBLIC_BASE_PATH=/<repo>.`);
  if (failed.length) {
    console.error(`[export] ${failed.length} route(s) failed: ${failed.map((p) => `${p.route} (${p.error})`).join(", ")}`);
    process.exitCode = 1;
  }
} finally {
  server.kill();
}
