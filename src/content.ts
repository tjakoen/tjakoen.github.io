// portfolio/content.ts — piece 4: the portfolio's MILL wiring (consumer-owned).
//
// Collections flow through MILL's live content route (mill/serve.ts):
//   /notes       + /notes/:slug   ← portfolio/notes/*.md   (the portfolio's own content)
//   /grain/docs  + /grain/docs/:slug ← this repo's own docs/grain/  (option b, 2026-07-09)
//   /batch/docs  + /batch/docs/:slug ← this repo's own docs/batch/  (option b, 2026-07-09)
//
// Layer docs are now canonically homed HERE (docs/<layer>/) and resolved with dirSource
// (owner decision, plans/d4-docs-home-option-b.md): the portfolio is the physical home of
// the stack's explanatory docs; the layer repos keep a thin README pointer. Other consumers
// (pantry) resolve them out of THIS repo's package (./docs/* export), never each layer's.
//
// The chrome wraps every content page in the BREAD workspace shell (portfolio-frame);
// the injected renderPage composes that tag — and any escape-hatch <b-…> tags an author
// wrote in the Markdown — at request time.
import {
  createMillRoutes, dirSource, listMillRoutes, listMillRawRoutes,
  type ContentSource, type MillCollection, type MillRequestHandler, type PageChrome,
} from "@tjakoen/mill/serve.ts";
import { escapeHtml } from "@tjakoen/mill/core/engine.ts";
import { parseFrontmatter } from "@tjakoen/mill/core/frontmatter.ts";
import {
  externalLinkAttrs, type GrainAdapterOptions,
} from "@tjakoen/mill/adapters/grain/grain-adapter.ts";
import { servedDiagramRenderer } from "./diagrams.ts";
import { highlightedCodeBlock } from "./content-code.ts";
import { join, basename } from "node:path";
import { readdir, lstat } from "node:fs/promises";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { buildKnowledge, type KnowledgeSource } from "./ai/knowledge.ts";
import { createKnowledgeCache } from "./ai/knowledge-cache.ts";
import { SITE } from "./seo.ts";
import { readOptionalJson } from "./read-optional-json.ts";
import { FACTS_ROUTE, type Knowledge } from "./ai/retrieval.ts";
import { renderBadgeEntry } from "./badge-page.ts";
import { parsePhotos, type EventPhoto } from "./photos.ts";
import { renderPhotoGrid, renderGallery, renderVideoCard } from "./event-media.ts";
import { renderShareBlock, CONTENT_COPY_SCRIPT } from "./share.ts";
import { noteEntryFrom, sortNoteEntries, type NoteFeedEntry } from "./note-feed.ts";
import {
  isPublishedStatus, mdSlug, docsLink, draftSlugsIn, notesLinkWith,
  renderNoteEdited, renderNoteChangelog, renderArticleMeta, slugList,
} from "./note-metadata.ts";
import { NOTE_SERIES, readSeries, seriesMembersOf, type SeriesMember } from "./note-series.ts";
export { noteEntryFrom, sortNoteEntries, type NoteFeedEntry } from "./note-feed.ts";

export {
  isPublishedStatus, parseChangelog, renderNoteEdited, renderNoteChangelog, renderArticleMeta,
} from "./note-metadata.ts";
export { NOTE_SERIES, readSeries, seriesMembersOf, type SeriesMember } from "./note-series.ts";
// Re-exported so the renderers and parsers can move without every caller changing at once.
export { renderBadgeEntry, badgeMedallionSvg, BADGE_COURSE_NAMES } from "./badge-page.ts";
export { parsePhotos, type EventPhoto } from "./photos.ts";


const CONTENT_READ_BATCH = 8;

// A dirSource that ignores symlinked .md files. `standards/AGENTS.md` is a symlink to CLAUDE.md
// (the AGENTS.md tooling convention — an agent that opens the folder finds it), but dirSource
// harvests any *.md by filename, so the alias would render the SAME doc under two slugs
// (/standards/agents duplicating /standards/claude). This drops symlinked entries from the
// collection: the alias stays on disk for tools, the rendered index lists each doc once.
function realFilesSource(dir: string): ContentSource {
  const base = dirSource(dir);
  const aliasSlugs = async (): Promise<Set<string>> => {
    const out = new Set<string>();
    for (const f of await readdir(dir)) {
      if (!f.endsWith(".md")) continue;
      if ((await lstat(join(dir, f))).isSymbolicLink()) out.add(basename(f, ".md").toLowerCase());
    }
    return out;
  };
  return {
    list: async () => {
      const drop = await aliasSlugs();
      return (await base.list()).filter((slug) => !drop.has(slug));
    },
    read: async (slug) => ((await aliasSlugs()).has(slug.toLowerCase()) ? null : base.read(slug)),
  };
}

/**
 * A ContentSource that serves only the entries whose frontmatter says they are publishable. It
 * wraps the source rather than filtering at each caller because everything downstream, the feed,
 * the per-note route, the raw `.md` twin, the sitemap, the static export, the search tree, the
 * calendar and the desk's grounding corpus, reaches its entries through `source.list()` and
 * `source.read()`. Hiding a slug here hides it from all of them at once, and a consumer added
 * tomorrow inherits the gate without knowing it exists.
 *
 * `read()` returns null for a draft, which is the same answer MILL already gives for a slug that
 * is not there, so `/notes/<draft>` and `/notes/<draft>.md` both answer 404 rather than rendering.
 */
function publishedSource(base: ContentSource): ContentSource {
  const publishable = async (slug: string): Promise<boolean> => {
    const raw = await base.read(slug);
    return raw !== null && isPublishedStatus(parseFrontmatter(raw).data.status);
  };
  return {
    list: async () => {
      const slugs = await base.list();
      const keep: boolean[] = [];
      for (let offset = 0; offset < slugs.length; offset += CONTENT_READ_BATCH) {
        keep.push(...await Promise.all(slugs.slice(offset, offset + CONTENT_READ_BATCH).map(publishable)));
      }
      return slugs.filter((_, i) => keep[i] === true);
    },
    read: async (slug) => {
      const raw = await base.read(slug);
      return raw !== null && isPublishedStatus(parseFrontmatter(raw).data.status) ? raw : null;
    },
  };
}

/**
 * The other half of the same gate: a ContentSource that serves ONLY the explicit drafts. It feeds
 * the unlisted /drafts section below, which exists so an unfinished note can be pushed, deployed
 * and read on the real site without reaching any surface a visitor or a crawler enumerates.
 */
function draftsSource(base: ContentSource): ContentSource {
  const draft = async (slug: string): Promise<boolean> => {
    const raw = await base.read(slug);
    return raw !== null && !isPublishedStatus(parseFrontmatter(raw).data.status);
  };
  return {
    list: async () => {
      const slugs = await base.list();
      const keep = await Promise.all(slugs.map(draft));
      return slugs.filter((_, i) => keep[i] === true);
    },
    read: async (slug) => ((await draft(slug)) ? base.read(slug) : null),
  };
}

/** True for the two collections that render a note: the published feed and the unlisted drafts. */
const isNoteCollection = (prefix: string): boolean => prefix === "/notes" || prefix === DRAFTS_PREFIX;
const DRAFTS_PREFIX = "/drafts";

// ---- link resolution --------------------------------------------------------
// Docs cross-link each other as relative .md paths (./AI-INTERFACE.md,
// ../../batch/docs/ARCHITECTURE.md). Rewrite the ones we render; the rest
// (README/PHILOSOPHY/plan files) have no rendered page and ship as-authored —
// KNOWN GAP: the export's dead-link warning only sees root-absolute hrefs
// (batch/export/rewrite.ts extractRefs), so these relative leftovers are NOT
// caught by it; they 404 on the site until those docs get rendered pages. The rewriting itself
// lives in note-metadata.ts.
//
// A link to a note that is still a DRAFT goes to its unlisted /drafts/<slug> twin, which the export
// ships. A published note can then point at a follow-up before that one is ready, and neither the
// reader nor the export check meets a dead /notes/ address. The set is reread at most every two
// seconds, so flipping a status in the dev server takes effect without a restart.
let draftSlugsCache: { dir: string; at: number; slugs: Set<string> } | null = null;
export function draftNoteSlugs(dir = join(import.meta.dir, "..", "content", "notes")): Set<string> {
  const now = Date.now();
  if (draftSlugsCache && draftSlugsCache.dir === dir && now - draftSlugsCache.at < 2000) return draftSlugsCache.slugs;
  const files = readdirSync(dir).filter((file) => file.endsWith(".md"))
    .map((name) => ({ name, raw: readFileSync(join(dir, name), "utf8") }));
  const slugs = draftSlugsIn(files);
  draftSlugsCache = { dir, at: now, slugs };
  return slugs;
}

// Notes link to each other as bare siblings (why-i-teach.md) or note:slug (MILL's default).
const notesLink = notesLinkWith(() => draftNoteSlugs());

// ---- heading ids for deep-link answers (A1) -----------------------------------
// MILL's default grain-adapter now stamps the slug id on every level-2/3 heading it renders
// (upstreamed 2026-07-25, mill 0.2.0 / grain#2 — this used to be a portfolio-side block
// override). slugifyHeading (@tjakoen/mill/core/slug.ts) is THE one slug algorithm — the
// build-time corpus (ai/knowledge.ts) imports the same export, so a rendered page's real
// heading id and a retrieved chunk's recorded `anchor` can never drift apart. What stays
// portfolio-owned is the opt-in headingSurfaces flag: it adds data-surface="anchor:{slug}",
// and grain's spotlight resolves any travel target via [data-surface="…"]
// (dist/scripts/ai-dispatch.js), so a stamped heading becomes spotlightable with zero
// grain-side change — the desk answers "what does X say about Y" by traveling straight to
// the section, not just the page.
// Every collection wants that flag; only resolveLink differs per collection — written once
// here so a new collection can't forget to wire it in (see the `collections` array below).
// The same choke point carries the OFF-SITE LINK POLICY (MILL 0.2.2 `linkAttrs`): a link that
// leaves tjakoen.github.io opens in a new tab, so the reader keeps the page they were reading and
// the shell's own open-tabs strip stays meaningful. `externalLinkAttrs` decides what counts as
// external (absolute http(s), different host) so the answer is the layer's and not ten copies of a
// regex here; mailto: and in-page anchors are deliberately untouched.
function withHeadingAnchors(adapter: GrainAdapterOptions): GrainAdapterOptions {
  return {
    ...adapter,
    blockOverrides: { ...adapter.blockOverrides, code: highlightedCodeBlock },
    headingSurfaces: true,
    linkAttrs: externalLinkAttrs(SITE.origin),
  };
}

// ---- the BREAD-shell chrome ---------------------------------------------------
// Mirrors the hand-written portfolio pages (pages/mill/index.html): same head, same
// app-shell + portfolio-frame skeleton, so content pages ARE portfolio pages.
function shellChrome(inject: string, injectHead = ""): PageChrome {
  return ({ kind, title, description, body, collection, slug, frontmatter }) => {
    const screen = collection.prefix.split("/")[1] ?? "notes";   // /notes → notes, /grain/docs → grain
    // /calendar EVENT pages (Apps-v2 Pass C) get the standard post template: a photo grid on top,
    // the MILL-rendered body below. The photos come off the entry's own frontmatter (flat "src | WxH
    // | alt" strings); the same .feed-photos markup the feed cards use, so an event page and its feed
    // card read identically.
    const photoGrid = kind === "entry" && collection.prefix === "/calendar" && frontmatter
      ? renderPhotoGrid(parsePhotos(frontmatter.photos)) : "";
    // …the deck, if the entry hangs off one (`deck:`): a quiet attachment row directly under the
    // hero, because for a talk the deck is often the thing a reader came for.
    const deck = kind === "entry" && frontmatter
      ? renderDeckAttachment(frontmatter.deck) : "";
    // …the video, if there is one (`video:`), a poster still linking out to the platform it lives
    // on. It sits DOWN with the gallery, not under the hero: a full-width poster at the top reads
    // as the subject of the page and shouts over the prose the page is actually made of.
    const videoCard = kind === "entry" && collection.prefix === "/calendar" && frontmatter
      ? renderVideoCard(frontmatter.video) : "";
    // …and the rest of the day's photos (`gallery:`), a quieter grid below the body, so the strip on
    // top stays the four that carry the post.
    const gallery = kind === "entry" && collection.prefix === "/calendar" && frontmatter
      ? renderGallery(parsePhotos(frontmatter.gallery)) : "";
    // …and, below the body, the ready-to-post share block (opt-in via the entry's `social:` key). Notes
    // carry it too, because a note that started life as a social post keeps that post beside it.
    const shareBlock = kind === "entry" && (collection.prefix === "/calendar" || isNoteCollection(collection.prefix)) && frontmatter && slug
      ? renderShareBlock(frontmatter.social, `${SITE.origin}${collection.prefix}/${slug}`, frontmatter.socialImage, frontmatter.socialImageAlt, frontmatter.socialImageSize) : "";
    // A published note carries a Share button beside Rendered and Source. It opens a dialog holding
    // the note's canonical address and a copy button, and reuses the copy script the share block has.
    // A draft gets none: its own banner asks the reader not to pass it on.
    const shareDialog = kind === "entry" && collection.prefix === "/notes" && slug
      ? renderShareDialog(title, `${SITE.origin}/notes/${slug}`) : "";
    // The facts JSON-LD needs that the rendered head does not carry (dates, tags, the reading time),
    // handed to seo.ts as x- metas the way a note's share image already is.
    const articleHead = kind === "entry" && collection.prefix === "/notes" && frontmatter
      ? renderArticleMeta(frontmatter) : "";
    // The raw Markdown is the same note without the page chrome, so a reader or an assistant that
    // wants only the words can find it from the head.
    const markdownHead = kind === "entry" && collection.prefix === "/notes" && slug
      ? `<link rel="alternate" type="text/markdown" href="${escapeHtml(`/notes/${slug}.md`)}">` : "";
    const copyScript = shareBlock || shareDialog || body.includes(" data-copy-template") ? CONTENT_COPY_SCRIPT : "";
    // /badges entry pages: a badge-CLASS page (roster of recipients) or a per-recipient CERT page.
    // The template (art + issuer + verification + roster/share) sits above the MILL-rendered body.
    const badgeCard = kind === "entry" && collection.prefix === "/badges" && frontmatter && slug
      ? renderBadgeEntry(frontmatter, slug) : "";
    // Badge pages carry their OWN share card (enrichHead reads x-og-image), so a shared credential
    // unfurls with its badge on LinkedIn rather than the site card. The class slug names the image:
    // a cert points at its badgeClass, a class page at its own slug.
    const ogClass = collection.prefix === "/badges" && frontmatter
      ? (frontmatter.type === "cert" ? String(frontmatter.badgeClass || "") : frontmatter.type === "badge-class" ? slug : frontmatter.type === "badge-design" ? String(frontmatter.ogClass || "") : "")
      : "";
    const badgeHead = ogClass ? `<meta name="x-og-image" content="/media/badges/og-${escapeHtml(ogClass)}.png">` : "";
    // A note may name its own share card with an image key (a /media path), plus imageAlt for its
    // description, so a shared post unfurls with its own picture instead of the site card.
    const noteImg = isNoteCollection(collection.prefix) && frontmatter && typeof frontmatter.image === "string" && frontmatter.image.startsWith("/media/") ? frontmatter.image : "";
    const noteHead = noteImg ? `<meta name="x-og-image" content="${escapeHtml(noteImg)}">${frontmatter?.imageAlt ? `<meta name="x-og-image-alt" content="${escapeHtml(String(frontmatter.imageAlt))}">` : ""}` : "";
    const subtitle = kind === "entry" && isNoteCollection(collection.prefix) && typeof frontmatter?.subtitle === "string"
      ? frontmatter.subtitle.trim() : "";
    const socialHead = subtitle ? `<meta name="x-social-description" content="${escapeHtml(subtitle)}">` : "";
    // THE EDITOR section (rail active + tab group): notes → its own; layer docs live under BREAD.
    const sectionName = isNoteCollection(collection.prefix) ? "notes" : "bread";
    const section = ` data-section="${sectionName}"`;
    // the honest-source toggle: an entry page links straight to its own raw .md (MILL's
    // honest-source route) — "the site is its own source tree" made clickable.
    const isCalendarEntry = kind === "entry" && collection.prefix === "/calendar";
    const sourceToggle = kind === "entry" && slug
      ? `<nav class="content-source" aria-label="${isCalendarEntry ? "Event page navigation" : "View"}">
      <a class="tab" aria-current="page" href="${escapeHtml(`${collection.prefix}/${slug}`)}">Rendered</a>
      <a class="tab" href="${escapeHtml(`${collection.prefix}/${slug}.md`)}">Source</a>${collection.prefix === "/notes" ? '\n      <button class="tab content-source__bionic" type="button" data-bionic-toggle aria-pressed="false" title="Bold the start of each word" hidden>Bionic</button>' : ""}${shareDialog ? '\n      <button class="tab content-source__share" type="button" data-note-share hidden>Share</button>' : ""}${isCalendarEntry ? '\n      <a class="tab" href="/calendar">Calendar feed</a>' : ""}
      </nav>`
      : "";
    // NOTE: the /notes index's "See what's new" AI trigger (data-ai-run demo.run) used to render
    // here, above the body. It now lives INSIDE renderNotesFeedPage's toolbar (grouped with New/Top
    // + search), so shellChrome no longer emits it — the notes feed owns its own top bar.
    // …the summary + contents block, for a note with enough sections to be worth navigating. It is
    // spliced INTO the body after the note head rather than emitted before it, because it belongs
    // under the masthead and above the first section, not above the title.
    const contents = kind === "entry" && isNoteCollection(collection.prefix) && frontmatter
      ? renderNoteContents(body, frontmatter) + (slug ? renderNoteTalk(slug) : "") : "";
    // A note may open with its own start button. That call to action belongs directly under the
    // subtitle, above the generated contents block, not below it.
    const leadingStart = body.match(/<p class="nest-start"(?: hidden)?>[\s\S]*?<\/p>/)?.[0] ?? "";
    // …and the people and sources the note names (`people:` and `sources:`), at the very end, each
    // linking to its entry on /people or its card on /reading rather than straight off the site.
    const credits = kind === "entry" && isNoteCollection(collection.prefix) && frontmatter
      ? renderNoteCredits(frontmatter) : "";
    // …and a way onward. A note used to end at its footer with nothing but the dock to leave by.
    const whereNext = kind === "entry" && collection.prefix === "/notes" && slug ? renderNoteNext(slug) : "";
    // …and, for a note in a series, the way to the one before it and the one after it.
    const noteSeries = kind === "entry" && isNoteCollection(collection.prefix) && frontmatter && slug ? readSeries(frontmatter) : null;
    const seriesNav = noteSeries
      ? renderSeriesNav(noteSeries.id, slug!, seriesMembersOf(noteSeries.id, allSeriesNotes(), collection.prefix === DRAFTS_PREFIX))
      : "";
    // A draft says so at the top of its own page, and its index says what the section is, because a
    // link to either can be forwarded to someone who has no idea the note is unfinished.
    const draftFlag = collection.prefix !== DRAFTS_PREFIX ? ""
      : kind === "entry"
        ? `<p class="draft-flag" role="note"><strong>Draft.</strong> This note is unfinished and unlisted. It can change or disappear, so please do not share it yet. <a href="${DRAFTS_PREFIX}">All drafts</a></p>`
        : `<p class="draft-flag" role="note"><strong>Drafts.</strong> Unfinished notes, deployed so they can be read on the real site. Nothing here is listed in the feed, the search, the sitemap or the desk's answers. The repository is public, so unlisted is not the same as private.</p>`;
    // …and, for a note that changed in a way a returning reader should know about, the day it was
    // edited under the masthead and the list of what changed at the foot (`updated:`, `changelog:`).
    const noteEntry = kind === "entry" && isNoteCollection(collection.prefix) && frontmatter;
    const edited = noteEntry ? renderNoteEdited(frontmatter) : "";
    const changelog = noteEntry ? renderNoteChangelog(frontmatter) : "";
    let readable = body;
    if (contents) {
      if (leadingStart) readable = readable.replace(leadingStart, "");
      readable = readable.replace("</header>", `</header>${edited}${leadingStart}${contents}`);
    } else if (edited) {
      readable = readable.replace("</header>", `</header>${edited}`);
    }
    // A badge page's own template already states the title, the skill and the recipient, so MILL's
    // entry header underneath it would be the same words a second time at h1 size. Drop that header
    // (the rest of the body still renders) — badge pages only.
    if (kind === "entry" && collection.prefix === "/badges")
      readable = readable.replace(/<header[\s\S]*?<\/header>/, "");
    // Standards already carry their reader-facing title as the first Markdown h1. Keep that as
    // the page's one h1 instead of repeating it beneath MILL's generated filename masthead.
    if (kind === "entry" && collection.prefix === "/standards")
      readable = readable.replace(/<header[\s\S]*?<\/header>/, "");
    return shellPage({
      title, description, screen, section, inject, injectHead: `${injectHead}${badgeHead}${noteHead}${socialHead}${markdownHead}${articleHead}`,
      board: `${draftFlag}${sourceToggle}${badgeCard}${photoGrid}${deck}${readable}${changelog}${credits}${seriesNav}${whereNext}${videoCard}${gallery}${shareBlock}${shareDialog}${copyScript}`,
    });
  };
}

/** The app-shell skeleton every content page is: head, portfolio-frame, one `.board`. Extracted so
 *  a page that is NOT a MILL entry can be the same page (the deck viewer below is the first), and
 *  so there is exactly one copy of this markup to keep in step with `pages/mill/index.html`. */
export function shellPage(input: {
  title: string; description?: string; screen: string; section: string;
  board: string; inject: string; injectHead: string;
}): string {
  const { title, description, screen, section, board, inject, injectHead } = input;
  return `<!DOCTYPE html>
<html lang="en" data-themes="sourdough baguette brioche">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(title)}</title>
  ${description ? `<meta name="description" content="${escapeHtml(description)}">` : ""}
  ${injectHead}
</head>
<body data-screen="${escapeHtml(screen)}" class="app-window-backdrop">
  <div class="app-shell app-window"${section} data-rail-collapsed="false" data-surface="screen">
    <portfolio-frame />
    <main class="app-shell__main" id="main-content">
      <div class="board">${board}</div>
    </main>
  </div>
${inject}</body>
</html>`;
}

/**
 * Where every served collection's Markdown lives on disk, keyed by its route prefix. The
 * collection definitions below take their directories from here, so a folder cannot be served
 * without appearing in this map.
 *
 * It is exported because tools have to walk exactly the content MILL serves, and no more.
 * tools/diagram-cache-gate.ts is the first: it fails the build on a mermaid fence that has no
 * committed SVG, and a fence in a file outside every one of these folders is not a risk. Restating
 * the list inside the tool would let the two drift, and the direction of that drift is a new
 * collection served without a gate over it.
 */
export const COLLECTION_DIRS = {
  "/notes": join(import.meta.dir, "..", "content", "notes"),
  "/grain/docs": join(import.meta.dir, "..", "docs/grain"),
  "/batch/docs": join(import.meta.dir, "..", "docs/batch"),
  "/mill/docs": join(import.meta.dir, "..", "docs/mill"),
  "/proof/docs": join(import.meta.dir, "..", "docs/proof"),
  "/crumb/docs": join(import.meta.dir, "..", "docs/crumb"),
  "/pantry/docs": join(import.meta.dir, "..", "docs/pantry"),
  "/standards": join(import.meta.dir, "..", "standards"),
  "/legal": join(import.meta.dir, "..", "content", "legal"),
  "/calendar": join(import.meta.dir, "..", "content", "events"),
  "/badges": join(import.meta.dir, "..", "content", "badges"),
} as const;

const legalFiles = new Map([
  ["license", "LICENSE"],
  ["notice", "NOTICE"],
]);
const legalDocs = dirSource(COLLECTION_DIRS["/legal"]);
const legalSource: ContentSource = {
  list: async () => [...legalFiles.keys(), ...await legalDocs.list()],
  read: async (slug) => {
    const filename = legalFiles.get(slug);
    if (!filename) return legalDocs.read(slug);
    const text = await Bun.file(join(import.meta.dir, "..", filename)).text();
    // Preserve the punctuation, spacing and line breaks of the repository text.
    return `---\ntitle: ${filename}\n---\n\n~~~text\n${text.trimEnd()}\n~~~\n`;
  },
};

// The collections — module-level so the routes AND the route list derive from
// one definition (a new note or doc automatically reaches the sitemap and the export).
const collections: MillCollection[] = [
  {
    prefix: "/notes",
    title: "Notes",
    description: "Long-form notes — how this stack got built, how I teach, and what broke along the way.",
    // The only collection with a publish gate over it, because notes are the only content that
    // carries a `status` field (the layer docs, the standards and the calendar posts do not).
    source: publishedSource(dirSource(COLLECTION_DIRS["/notes"])),
    adapter: withHeadingAnchors({ resolveLink: notesLink }),
    indexVariant: "log",
    itemSurfacePrefix: "note",
    // The portfolio owns the /notes INDEX as a Reddit-style feed (renderNotesFeedPage, below) —
    // a route override MILL has no hook for (the one gap: a proposed grain follow-up is an
    // `indexRenderer` hook on MillCollection). MILL still renders each entry (/notes/:slug)
    // untouched; only the listing itself is opted out here.
    index: false,
  },
  {
    prefix: "/grain/docs",
    title: "GRAIN docs",
    description: "The GRAIN design system's own docs, canonically homed here (option b) and rendered through MILL.",
    source: dirSource(COLLECTION_DIRS["/grain/docs"]),
    adapter: withHeadingAnchors({ resolveLink: docsLink("/grain/docs") }),
  },
  {
    prefix: "/batch/docs",
    title: "BATCH docs",
    description: "The BATCH substrate's own docs, canonically homed here (option b) and rendered through MILL.",
    source: dirSource(COLLECTION_DIRS["/batch/docs"]),
    adapter: withHeadingAnchors({ resolveLink: docsLink("/batch/docs") }),
  },
  {
    prefix: "/mill/docs",
    title: "MILL docs",
    description: "MILL's own docs, canonically homed here (option b) and rendered through MILL.",
    source: dirSource(COLLECTION_DIRS["/mill/docs"]),
    adapter: withHeadingAnchors({ resolveLink: docsLink("/mill/docs") }),
  },
  {
    prefix: "/proof/docs",
    title: "PROOF docs",
    description: "PROOF's own docs, canonically homed here (option b) and rendered through MILL.",
    source: dirSource(COLLECTION_DIRS["/proof/docs"]),
    adapter: withHeadingAnchors({ resolveLink: docsLink("/proof/docs") }),
  },
  {
    prefix: "/crumb/docs",
    title: "CRUMB docs",
    description: "CRUMB's own docs, canonically homed here (option b) and rendered through MILL.",
    source: dirSource(COLLECTION_DIRS["/crumb/docs"]),
    adapter: withHeadingAnchors({ resolveLink: docsLink("/crumb/docs") }),
  },
  {
    prefix: "/pantry/docs",
    title: "PANTRY docs",
    description: "PANTRY's own docs, canonically homed here (option b) and rendered through MILL.",
    source: dirSource(COLLECTION_DIRS["/pantry/docs"]),
    adapter: withHeadingAnchors({ resolveLink: docsLink("/pantry/docs") }),
  },
  {
    // The canonical home of the cross-repo standards. Since 2026-07-09 the standards source lives
    // HERE (standards/), the same option-b move used for the layer docs: every repo's CLAUDE.md
    // points at https://tjakoen.github.io/standards, and THIS collection is what makes that URL real.
    // PANTRY resolves the same files out of this repo's package (./standards/* export).
    prefix: "/standards",
    title: "Standards",
    description: "The cross-repo standards — how I build with an AI, how anything under my byline reads, and how a repo is set up. Canonically homed here and rendered through MILL.",
    source: realFilesSource(COLLECTION_DIRS["/standards"]),
    adapter: withHeadingAnchors({ resolveLink: docsLink("/standards") }),
  },
  {
    // The /calendar social feed's EVENTS (Apps-v2 Pass C): hackathons coached, talks given, student
    // highlights — full posts authored as events/*.md. Like /notes, the portfolio OWNS the /calendar
    // index (pages/calendar.html, the feed), so this collection opts OUT of MILL's own index serving
    // (index: false); MILL still renders each entry at /calendar/<slug>, and shellChrome gives those
    // entry pages the photo-grid-on-top post template from their frontmatter.
    prefix: "/calendar",
    title: "Feed",
    description: "The desk's feed: hackathons coached, talks given, and student projects worth showing, alongside what shipped.",
    source: dirSource(COLLECTION_DIRS["/calendar"]),
    adapter: withHeadingAnchors({ resolveLink: eventsLink }),
    index: false,
  },
  {
    // The course BADGES: two per course section (prelim and midterm), earned from the activities a
    // student completed in the HAU course platform. Like /calendar this opts OUT of MILL's own index
    // (the /badges hub is a hand page); MILL renders each entry. Two entry shapes, both driven off
    // frontmatter in shellChrome: a badge-CLASS page (type: badge-class) lists every recipient, and a
    // per-recipient CERT page (type: cert) is the verifiable URL a student shares. The individual cert
    // routes are kept OUT of the sitemap and /search.json at the server (link-only discovery), so this
    // collection is the issuer surface, not something a crawler enumerates a roster of names from.
    prefix: "/badges",
    title: "Badges",
    description: "Course badges issued by Tjakoen Stolk, instructor at Holy Angel University: what each one attests, and a verifiable credential for each recipient.",
    source: dirSource(COLLECTION_DIRS["/badges"]),
    adapter: withHeadingAnchors({ resolveLink: badgesLink }),
    index: false,
  },
  {
    prefix: "/legal",
    title: "Project information",
    description: "The repository license, copyright notice, and AI usage policy.",
    source: legalSource,
    adapter: withHeadingAnchors({}),
  },
];

/**
 * The unlisted drafts section. Deliberately NOT a member of `collections`: everything that
 * enumerates content (the sitemap, /search.json, the feed, the calendar merge, the desk's grounding
 * corpus, llms.txt) walks that array, so a draft stays out of all of them by never being in it.
 * The pages are served, exported and marked noindex, and the only door in is a typed address or
 * the terminal's unlisted `drafts` command.
 */
const draftCollections: MillCollection[] = [
  {
    prefix: DRAFTS_PREFIX,
    title: "Drafts",
    description: "Unfinished notes, unlisted. They can change or disappear.",
    source: draftsSource(dirSource(COLLECTION_DIRS["/notes"])),
    adapter: withHeadingAnchors({ resolveLink: notesLink }),
    indexVariant: "log",
    itemSurfacePrefix: "draft",
  },
];

export function createPortfolioDraftRoutes(
  compose?: (html: string) => Promise<string>,
  inject = "",
  injectHead = "",
): MillRequestHandler {
  return createMillRoutes({
    compose,
    chrome: shellChrome(inject, `${injectHead}<meta name="robots" content="noindex, nofollow">`),
    collections: draftCollections,
    diagrams: servedDiagramRenderer(),
  });
}

/** The draft pages and their index, for the static export only. Never hand this to the sitemap. */
export async function listPortfolioDraftRoutes(): Promise<string[]> {
  const routes = await listMillRoutes(draftCollections);
  if (!routes.includes(DRAFTS_PREFIX)) routes.push(DRAFTS_PREFIX);
  return routes;
}
/**
 * A draft's address outlives the draft. Once a note is published its /drafts/<slug> URL stops
 * resolving as a draft, but that URL may already be out in the world as a shared link with an Open
 * Graph card behind it. So every published note keeps a /drafts/<slug> route that serves a stub
 * carrying the published note's own card and sending the reader on to it (server.ts). Listed here
 * so the static export freezes those stubs too.
 */
export async function listPublishedDraftRedirectRoutes(): Promise<string[]> {
  const routes = await listMillRoutes(collections);
  return routes
    .filter((r) => /^\/notes\/[^/]+$/.test(r))
    .map((r) => DRAFTS_PREFIX + r.slice("/notes".length));
}
/** Each draft's raw `.md` twin, so the Source tab on a draft works on the deployed site too. */
export function listPortfolioDraftRawRoutes(): Promise<string[]> {
  return listMillRawRoutes(draftCollections);
}

/**
 * Every served collection paired with the folder it reads. Tools that must walk exactly what MILL
 * serves take the REAL ContentSource from here rather than rebuilding one, which matters for
 * /standards: realFilesSource drops the symlinked AGENTS.md alias, and a tool that rebuilt the
 * source with plain dirSource would walk that alias as a second document.
 */
export function collectionSources(): { prefix: string; dir: string; source: ContentSource }[] {
  return collections.map((c) => ({
    prefix: c.prefix,
    dir: COLLECTION_DIRS[c.prefix as keyof typeof COLLECTION_DIRS],
    source: c.source,
  }));
}

/**
 * The portfolio's content routes, ready to mount at the composition root:
 *   const serveContent = createPortfolioContentRoutes(renderPage, GLOBAL_ASSETS);
 *   …in fetch(): const hit = await serveContent(pathname); if (hit) return hit;
 */
export function createPortfolioContentRoutes(
  compose?: (html: string) => Promise<string>,
  inject = "",
  injectHead = "",
): MillRequestHandler {
  // The diagram renderer is shared by every collection and reads only the committed cache — see
  // src/diagrams.ts for why nothing here launches a browser, and tools/diagram-cache-gate.ts for
  // what stops an uncached fence reaching the site as raw source.
  return createMillRoutes({
    compose,
    chrome: shellChrome(inject, injectHead),
    collections,
    diagrams: servedDiagramRenderer(),
  });
}

// ---- the deck viewer: a PDF that stays inside the site ------------------------------------
// A link straight to a .pdf hands the tab to the browser's viewer, and the shell is gone: no rail,
// no open tabs, no way back except the back button. `/decks/<file>` renders the same document
// inside the app shell (GRAIN's doc-frame molecule), so it is an ordinary page, which makes it an
// ordinary open tab, which is the whole ask. Same origin only: the file is one this site serves.
const DECKS_DIR = join(import.meta.dir, "..", "content", "media", "decks");

/** Deck slug → the page title shown in the tab and the frame's caption. Kept beside the files
 *  rather than parsed out of the PDF: a title is editorial, and pdf metadata is usually wrong. */
const DECK_TITLES: Record<string, string> = {
  "engineering-ai-for-social-impact": "Engineering AI for Social Impact",
  "from-code-to-career": "From Code to Career",
  "gdg-hau-ai-hack-ideation": "Beyond Limits: the ideation workshop",
  "reality-check-ai-ethics": "Re: AI-lity Check",
};

const deckTitle = (slug: string): string =>
  DECK_TITLES[slug] ?? slug.split("-").map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");

/** Every deck route and its index, so the sitemap and static export carry the viewer pages too. A
 *  page that only exists on the dev server is a 404 on Pages, which is exactly the bug this shape invites. */
export async function listPortfolioDeckRoutes(): Promise<string[]> {
  try {
    const files = await readdir(DECKS_DIR);
    return ["/decks", ...files.filter((f) => f.endsWith(".pdf")).map((f) => `/decks/${basename(f, ".pdf")}`)];
  } catch { return []; }                                   // no decks dir ⇒ no routes, not a crash
}

/** The deck index and viewer route handler, mounted beside the content routes at the composition root. */
export function createPortfolioDeckRoutes(
  compose?: (html: string) => Promise<string>,
  inject = "",
  injectHead = "",
): MillRequestHandler {
  return async (pathname: string): Promise<Response | null> => {
    if (pathname === "/decks") {
      const files = await readdir(DECKS_DIR).catch(() => []);
      const items = await Promise.all(files.filter((f) => f.endsWith(".pdf")).map(async (file) => {
        const slug = basename(file, ".pdf");
        const href = `/decks/${slug}`;
        const title = deckTitle(slug);
        const size = Bun.file(join(DECKS_DIR, file)).size / 1_000_000;
        return `<li><a href="${escapeHtml(href)}">${escapeHtml(title)}</a><span>${size.toFixed(1)} MB · PDF</span></li>`;
      }));
      const board = `<h1>Talks and decks</h1><p>Presentation decks from selected talks and workshops.</p><ul class="deck-index__list">${items.join("\n")}</ul>`;
      const html = shellPage({
        title: "Talks and decks",
        description: "Presentation decks from selected talks and workshops.",
        screen: "calendar", section: ` data-section="bread"`, board, inject, injectHead,
      });
      const composed = compose ? await compose(html) : html;
      return new Response(composed, { headers: { "content-type": "text/html; charset=utf-8" } });
    }
    const match = /^\/decks\/([a-z0-9-]+)$/i.exec(pathname);
    if (!match) return null;
    const slug = match[1]!;
    const file = Bun.file(join(DECKS_DIR, `${slug}.pdf`));
    if (!(await file.exists())) return null;               // unknown deck ⇒ the 404 page, not a shell
    const src = `/media/decks/${slug}.pdf`;
    const title = deckTitle(slug);
    const size = `${(file.size / 1_000_000).toFixed(1)} MB`;
    // The escape link is NOT redundant with the <object> fallback: iOS Safari neither renders a
    // multi-page PDF inline nor triggers that fallback, so the direct link stays visible for
    // everyone (doc-frame.md says the same thing, in the component that owns the markup).
    const board = `<h1 class="deck-page__title">${escapeHtml(title)}</h1>
<figure class="doc-frame">
  <object class="doc-frame__object" data="${escapeHtml(src)}" type="application/pdf"
          aria-label="${escapeHtml(`${title}, rendered in the page`)}">
    <p class="doc-frame__fallback">This browser cannot display the deck inline. <a href="${escapeHtml(src)}">Open the PDF directly.</a></p>
  </object>
  <figcaption class="doc-frame__escape">
    <a href="${escapeHtml(src)}">Open the PDF directly</a>
    <span>${escapeHtml(size)}</span>
  </figcaption>
</figure>`;
    const html = shellPage({
      title: `${title} · the deck`,
      description: `${title}, the deck, readable here on the site.`,
      screen: "calendar", section: ` data-section="bread"`, board, inject, injectHead,
    });
    const composed = compose ? await compose(html) : html;
    return new Response(composed, { headers: { "content-type": "text/html; charset=utf-8" } });
  };
}

/** Every content route (index + entries per collection) — content pages are exportable
 *  by definition (§18), so the sitemap and the export allowlist both feed from this. */
export async function listPortfolioContentRoutes(): Promise<string[]> {
  const routes = await listMillRoutes(collections);
  // /notes is opted OUT of MILL's own index serving (index: false, above) — the portfolio
  // serves that route itself (renderNotesFeedPage, mounted at server.ts). Re-append it so the
  // sitemap, /search.json's page list, and the export allowlist still carry the route.
  if (!routes.includes("/notes")) routes.push("/notes");
  return routes;
}

/** Every entry's raw `.md` twin — a DATA route (literal bytes, no chrome), so a caller feeds
 *  this into an export's `dataRoutes`, never `pages` (§18: content pages must export). */
export function listPortfolioRawContentRoutes(): Promise<string[]> {
  return listMillRawRoutes(collections);
}

// ---- folded notes ------------------------------------------------------------
// When one note is consolidated into another the file goes away, but the URL does not: it is
// live, indexed, and linked from wherever it was shared. So a folded note keeps its route as a
// stub that names where the writing went. Deliberately a rendered PAGE with a canonical + a
// meta refresh, NOT a 301: the static export freezes response BODIES, so a redirect the crawler
// followed would write the destination's full text at both URLs and hand search engines two
// copies of the same note. Add a line here when a note is folded; the export allowlist reads
// this map, so the stub travels to Pages automatically.
export const FOLDED_NOTES: Record<string, { to: string; title: string }> = {
  "/notes/where-were-we": {
    to: "/notes/one-loop-every-repo",
    title: "I Was Shipping Faster Than I Could Understand It",
  },
  "/notes/native-partial-updates": {
    to: "/notes/the-browser-grew-up",
    title: "The Browser Grew Up While I Was Busy With Frameworks",
  },
};

/**
 * The stub served at a published note's old draft address. It is built from the published note's
 * own finished page: the title, description, canonical and every Open Graph and Twitter tag are
 * lifted from that head, so a link preview of the draft URL shows the published note's card and
 * og:url names the published address. The body is one line, and a zero-second refresh moves a
 * real reader on. A page rather than a 301 for the reason FOLDED_NOTES gives: the export freezes
 * bodies, and only a served page carries tags a link-preview crawler can read.
 */
export function publishedDraftStub(noteHtml: string, notePath: string): string {
  const head = noteHtml.match(/<head[^>]*>([\s\S]*?)<\/head>/i)?.[1] ?? "";
  const keep = [
    ...(head.match(/<title>[\s\S]*?<\/title>/i) ?? []),
    ...(head.match(/<meta\s+(?:name|property)="(?:description|og:[^"]+|twitter:[^"]+)"[^>]*>/gi) ?? []),
    ...(head.match(/<link\s+rel="canonical"[^>]*>/i) ?? []),
  ];
  const dest = `${notePath}/`;
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  ${keep.join("\n  ")}
  <meta name="robots" content="noindex, follow">
  <meta http-equiv="refresh" content="0; url=${dest}">
</head>
<body><p>This draft has been published. <a href="${dest}">Read the published note</a>.</p></body>
</html>`;
}

/** The stub page served at a folded note's old URL. Plain, short, and honest about what happened:
 *  a reader who followed an old link should understand it in one sentence and land in one click. */
export function renderFoldedNotePage(from: string, inject = "", injectHead = ""): string {
  const moved = FOLDED_NOTES[from]!;
  // Trailing slash on the canonical and the refresh target, matching the sitemap's own convention
  // (see server.ts /sitemap.xml): GitHub Pages serves dist/<route>/index.html at the directory URL
  // and 301-redirects the extensionless form to it. Pointing a stub at the extensionless form would
  // spend a second redirect hop on a page whose entire job is one hop. enrichHead leaves an existing
  // canonical alone, which is what this page needs — it points at the DESTINATION, not at itself.
  const dest = `${moved.to}/`;
  return `<!DOCTYPE html>
<html lang="en" data-themes="sourdough baguette brioche">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>This note moved · ${new URL(SITE.origin).host}</title>
  <meta name="description" content="This note was folded into a longer one. It now lives at ${dest}.">
  <meta name="robots" content="noindex, follow">
  <link rel="canonical" href="${dest}">
  <meta http-equiv="refresh" content="3; url=${dest}">
${injectHead}</head>
<body data-screen="note-moved" class="app-window-backdrop">
  <div class="app-shell app-window" data-section="notes" data-rail-collapsed="false" data-surface="screen">
    <portfolio-frame />
    <main class="app-shell__main" id="main-content">
      <div class="board">
        <h1 class="masthead">This note was folded into a longer one.</h1>
        <p class="byline"><span class="name">Notes</span> · this one moved</p>
        <hr class="rule">
        <p class="lede">It said one part of a bigger argument, so it now lives inside that argument
          instead of beside it. Nothing was thrown away. You are on your way to
          <a href="${dest}">${moved.title}</a>, or you can
          <a href="${dest}">go there now</a>.</p>
        <p><a href="/notes">All notes</a></p>
      </div>
    </main>
  </div>
${inject}</body>
</html>`;
}

// ---- the desk's build-time knowledge corpus (ai/knowledge.ts) -----------------
// The local browser model is grounded on the SITE'S OWN CONTENT: every note + the layer docs, plus
// a hand-authored facts block. /standards is skipped (internal), and the PLAN/FEATURES/CONTENT docs
// are simply not collections here, so they never enter the corpus. Served frozen as /knowledge.json
// (§18 data route) so the export freezes it and the model fetches it, never the repo.
export async function listKnowledgeSources(): Promise<KnowledgeSource[]> {
  const out: KnowledgeSource[] = [];
  // Grounding is an explicit allowlist. Adding another public collection must not silently
  // place its records in chat context; badges, events and internal standards are not sources.
  for (const col of collections.filter((c) => c.prefix === "/notes" || c.prefix.endsWith("/docs"))) {
    const slugs = await col.source.list();
    for (let offset = 0; offset < slugs.length; offset += CONTENT_READ_BATCH) {
      const batch = await Promise.all(slugs.slice(offset, offset + CONTENT_READ_BATCH).map(async (slug) => {
        const raw = await col.source.read(slug);
        if (raw === null) return null;
        const { data, body } = parseFrontmatter(raw);
        return {
          route: `${col.prefix}/${slug}`,
          title: typeof data.title === "string" ? data.title : slug,
          markdown: body,
          anchored: true,
        } satisfies KnowledgeSource;
      }));
      for (const source of batch) if (source) out.push(source);
    }
  }
  // the hand-authored grounding (bio, "What is BREAD?", how the site is built) — covers the chips.
  // Not `anchored`: facts.md has no rendered page, so there is no DOM id for a chunk to point at.
  const factsRaw = await Bun.file(join(import.meta.dir, "ai", "facts.md")).text();
  const facts = parseFrontmatter(factsRaw);
  out.push({
    route: FACTS_ROUTE,
    title: typeof facts.data.title === "string" ? facts.data.title : "About",
    markdown: facts.body,
  });
  return out;
}

const portfolioKnowledge = createKnowledgeCache(async () => buildKnowledge(await listKnowledgeSources()));

/** Share corpus construction across cold requests and reuse it until authored content changes. */
export const buildPortfolioKnowledge = (): Promise<Knowledge> => portfolioKnowledge.load();

/** Development watchers call this after note, layer-doc or facts edits; exports build once. */
export const invalidatePortfolioKnowledge = (): void => portfolioKnowledge.invalidate();

// Every note's frontmatter, newest-first (undated last, then by slug) — the SAME order MILL's
// own /notes index uses (mill/serve.ts's byDateDesc). Shared so every OTHER consumer that lists
// notes (the Welcome "Recent" feed, the explorer tree via /search.json, and the /notes feed
// itself) matches it, rather than each re-deriving its own order or falling back to alphabetical
// route order.
//
// Widened (Pass 1 — Notes feed) to carry the full frontmatter the feed cards need: `score` is
// the real reading-minutes number parsed from `readingTime` (the "vote" glyph — a tooltip on the
// card says so, it is never a popularity count), and `sections` is a real count of `## ` headings
// in the note's own body (the feed's "N sections" link, standing in for a comment count).
// Memoized. The note corpus is read and parsed from disk in here, and one page render asks for it
// two or three times over (the Recent feed, the calendar merge, the sitemap allowlist). The files do
// not change under a running server — the static export freezes them, and dev `--hot` reloads this
// whole module on edit, which resets the cache — so the first call's promise is the answer for the
// rest of the process. Every caller treats the result as read-only (filter/map/spread, never an
// in-place sort), which is what makes one shared array safe to hand out; keep it that way.
let sortedNoteEntriesP: Promise<NoteFeedEntry[]> | null = null;
function sortedNoteEntries(): Promise<NoteFeedEntry[]> {
  if (sortedNoteEntriesP) return sortedNoteEntriesP;
  const pending = computeSortedNoteEntries().catch((error: unknown) => {
    if (sortedNoteEntriesP === pending) sortedNoteEntriesP = null;
    throw error;
  });
  return (sortedNoteEntriesP = pending);
}
async function computeSortedNoteEntries(): Promise<NoteFeedEntry[]> {
  const notes = collections[0]!;                     // the "/notes" collection above
  const entries: NoteFeedEntry[] = [];
  for (const slug of await notes.source.list()) {
    const raw = await notes.source.read(slug);
    if (raw !== null) entries.push(noteEntryFrom(slug, raw));
  }
  return sortNoteEntries(entries);
}

/** The /notes index, server-composed as a Reddit-style feed (Pass 1 — Notes: a route override,
 *  not a MILL fork — the /notes collection opts out of MILL's own index serving above). Cards
 *  carry `data-surface="note:<slug>"` (the reasoner's travel target, notes-demo.e2e.ts) and are
 *  wrapped with the SAME `shellChrome` every MILL content page uses (`kind: "index"`), so
 *  `data-screen/data-section="notes"` and the "See what's new" AI trigger come for free. The
 *  New/Top sort + tag filter are a small inline island that only reorders/hides the `<li>` nodes
 *  already in the page (no fetch, no new data route); with no JS the list stays newest-first and
 *  the controls stay hidden. "Top" sorts by `score` — real reading minutes parsed from each
 *  note's own `readingTime` frontmatter, never a vote count (the vote glyph says so via its
 *  `title`). "N sections" is a real count of `## ` headings in the note's body, standing in for
 *  a comment count and linking straight into the entry. */
// ---- series: one card for a run of short notes, and a way through them --------------------------
// A note joins a series with two frontmatter keys:
//
//   series: harbor
//   seriesOrder: 3
//
// The feed shows the whole series as ONE card in the All tab (no filter, no search), so twelve short
// notes do not bury the rest of the feed, and shows each note on its own everywhere else, including
// the Learning to build tab. Every note in a series also carries previous and next links. Notes keep
// their own addresses, so no link to one moves. The series is declared here, in the feed's own code,
// and never derived from the quest map: the map consumes notes, it does not shape them.
let seriesCache: (SeriesMember & { series: string })[] | null = null;
function allSeriesNotes(): (SeriesMember & { series: string })[] {
  if (seriesCache) return seriesCache;
  const out: (SeriesMember & { series: string })[] = [];
  for (const file of readdirSync(NOTES_DIR)) {
    if (!file.endsWith(".md")) continue;
    const { data } = parseFrontmatter(readFileSync(join(NOTES_DIR, file), "utf8"));
    const series = readSeries(data);
    if (!series) continue;
    const slug = file.slice(0, -3);
    out.push({
      slug, series: series.id, order: series.order, published: isPublishedStatus(data.status),
      title: typeof data.title === "string" ? data.title : slug,
      minutes: Number(String(data.readingTime ?? "").match(/\d+/)?.[0] ?? 0),
      date: typeof data.date === "string" ? data.date : "",
      audience: Array.isArray(data.audience) ? data.audience.map(String) : typeof data.audience === "string" ? [data.audience] : [],
      tags: Array.isArray(data.tags) ? data.tags.map(String) : [],
    });
  }
  return (seriesCache = out);
}

const seriesHref = (m: SeriesMember) => `${m.published ? "/notes" : DRAFTS_PREFIX}/${m.slug}`;

/** The previous and next links at the foot of a note that belongs to a series. */
export function renderSeriesNav(id: string, slug: string, members: SeriesMember[]): string {
  const meta = NOTE_SERIES[id];
  const at = members.findIndex((m) => m.slug === slug);
  if (!meta || at < 0 || members.length < 2) return "";
  const link = (m: SeriesMember | undefined, label: string, dir: string) => m
    ? `<a class="series-nav__link" data-dir="${dir}" href="${escapeHtml(seriesHref(m))}" rel="${dir}"><span class="series-nav__label">${label}</span><span class="series-nav__title">${escapeHtml(m.title)}</span></a>`
    : `<span class="series-nav__link series-nav__link--end" data-dir="${dir}"></span>`;
  return `<nav class="series-nav" aria-label="${escapeHtml(meta.title)}"><p class="series-nav__where">${escapeHtml(meta.title)}, note ${at + 1} of ${members.length}</p><div class="series-nav__links">${link(members[at - 1], "← Previous", "prev")}${link(members[at + 1], "Next →", "next")}</div></nav>`;
}

/** The feed's collapsed card for a series. Hidden until the feed's island is live and the reader
 *  is looking at the unfiltered All tab, so with no JS every note simply shows on its own. */
export function renderSeriesCard(id: string, members: SeriesMember[]): string {
  const meta = NOTE_SERIES[id];
  if (!meta || members.length < 2) return "";
  const minutes = members.reduce((n, m) => n + m.minutes, 0);
  const newest = members.reduce((d, m) => (m.date > d ? m.date : d), "");
  const tags = [...new Set(members.flatMap((m) => m.tags))];
  const audience = [...new Set(members.flatMap((m) => m.audience))];
  const list = members.map((m) => `<li><a href="${escapeHtml(seriesHref(m))}">${escapeHtml(m.title)}</a></li>`).join("");
  return `<li class="note-card note-card--series" data-surface="series:${escapeHtml(id)}" data-series-card="${escapeHtml(id)}" hidden data-date="${escapeHtml(newest)}" data-score="${minutes}" data-tags="${escapeHtml(tags.join(" "))}" data-audience="${escapeHtml(audience.join(" "))}" data-level="intro">
        <div class="note-card__vote" title="${minutes} minutes in all"><span class="note-card__score">${minutes}</span><span class="note-card__unit">min</span><span class="visually-hidden"> minutes in all</span></div>
        <div class="note-card__main">
          <p class="note-card__byline"><span class="note-card__level" data-level="intro">Start here</span> · A series of ${members.length} short notes</p>
          <h2 class="note-card__title"><a href="${escapeHtml(seriesHref(members[0]!))}">${escapeHtml(meta.title)}</a></h2>
          <p class="note-card__summary">${escapeHtml(meta.blurb)}</p>
          <details class="note-series__list"><summary>All ${members.length} notes, in order</summary><ol>${list}</ol></details>
        </div>
      </li>`;
}

/** The flagship note, PINNED to the top of the /notes feed (owner ask 2026-07-17). Pinned in the
 *  FEED only: sortedNoteEntries stays date-ordered so the Welcome "Recent" list and the sidebar
 *  tree keep showing genuinely-recent notes first. */
export const FLAGSHIP_NOTE_SLUG = "ten-times-zero";

/** The three reader groups a note is written for, set by each note's \`audience\` frontmatter.
 *  They render as the tabs at the top of /notes, with All first and checked by default. */
export const NOTE_AUDIENCES: ReadonlyArray<{ id: string; label: string }> = [
  { id: "build", label: "How I build" },
  { id: "lead", label: "How I lead" },
  { id: "learn", label: "Learning to build" },
];

/** The AI roadmap tab: the notes in the order the learning map walks them: stage by stage, each note numbered as the map
 *  numbers it ("Quest 8 of 21"). It is read from the same two files the map is built from, so the two
 *  cannot drift: content/quests/regions.json names the stages and content/quests/index.json holds the
 *  quests in order. Only published notes are listed (a quest still marked as a draft is not public),
 *  and the numbers keep counting the drafts so a note has the same number here as on the map. */
export function learnPathSection(entries: NoteFeedEntry[]): { html: string; count: number } {
  type Region = { n: number; name: string };
  type Quest = { id: string; region: number; level?: string };
  // A missing file means no learning map yet and renders an empty tab. A corrupt one throws with its path.
  const dir = join(import.meta.dir, "..", "content", "quests");
  const regions = readOptionalJson<{ regions: Region[] }>(join(dir, "regions.json"))?.regions;
  const quests = readOptionalJson<{ quests: Quest[] }>(join(dir, "index.json"))?.quests;
  if (!regions || !quests) return { html: "", count: 0 };
  const bySlug = new Map(entries.map((e) => [e.slug, e]));
  const ordered = regions.flatMap((r) => quests.filter((q) => q.region === r.n).map((q) => ({ q, r })));
  let count = 0;
  const jumps: string[] = [];
  const stages = regions.map((r) => {
    const here = ordered.map((o, i) => ({ ...o, no: i + 1 })).filter((o) => o.r.n === r.n && bySlug.has(o.q.id));
    if (!here.length) return "";
    count += here.length;
    const minutes = here.reduce((t, o) => t + (bySlug.get(o.q.id)!.score || 0), 0);
    const stageLevel = here.every(({ q }) => q.level === "intro") ? "Intro" : here.every(({ q }) => q.level === "deep") ? "Deep dive" : "Mixed";
    jumps.push(`<a class="learn-jump__link" href="#learn-stage-${r.n}" data-learn-jump aria-label="Stage ${r.n}, ${escapeHtml(r.name)}, ${stageLevel}, ${here.length} note${here.length === 1 ? "" : "s"}"><small>Stage ${r.n}</small><strong>${escapeHtml(r.name)}</strong><small>${stageLevel === "Deep dive" ? "Deep" : stageLevel} · ${here.length} note${here.length === 1 ? "" : "s"}</small></a>`);
    const cards = here.map(({ q, no }) => {
      const e = bySlug.get(q.id)!, slug = escapeHtml(e.slug);
      const level = q.level === "intro" ? "Intro" : q.level === "deep" ? "Deep dive" : q.level ? "Intermediate" : "";
      return `<li class="learn-card" data-learn-card>
        <div class="note-card__vote" title="${e.score} minute read"><span class="note-card__score">${e.score}</span><span class="note-card__unit">min</span><span class="visually-hidden"> minute read</span></div>
        <div class="note-card__main">
          <p class="note-card__byline">Quest ${no} of ${ordered.length}${level ? ` · ${level}` : ""}</p>
          <h3 class="note-card__title"><a href="/notes/${slug}">${escapeHtml(e.title)}</a></h3>
          <p class="note-card__summary">${escapeHtml(e.summary || e.subtitle)}</p>
        </div>
      </li>`;
    }).join("\n");
    return `<section class="learn-stage" id="learn-stage-${r.n}" data-learn-stage>
      <h2 class="learn-stage__h">Stage ${r.n} · ${escapeHtml(r.name)} <span class="learn-stage__sub">${stageLevel} · ${here.length} note${here.length === 1 ? "" : "s"} · about ${minutes} min</span></h2>
      <ul class="learn-stage__list">
${cards}
      </ul>
    </section>`;
  }).filter(Boolean);
  if (!count) return { html: "", count: 0 };
  return {
    count,
    html: `<div class="learn-path" data-learn-path hidden>
    <a class="learn-quest" href="/learn">
      <svg class="learn-quest__icon" viewBox="0 0 9 8" width="45" height="40" shape-rendering="crispEdges" aria-hidden="true"><path fill="currentColor" d="M8 0h1v1H8zM7 1h1v1H7zM6 2h1v1H6zM5 3h1v1H5zM3 3h1v1H3zM4 4h1v1H4zM5 5h1v1H5zM3 5h1v1H3zM2 6h1v1H2zM1 7h1v1H1z"/></svg>
      <span class="learn-quest__text"><strong>Learn AI with me</strong><small>Open the quest map and walk this path as an adventure</small></span>
      <span class="learn-quest__go" aria-hidden="true">&#9654;</span>
    </a>
    <p class="learn-path__lede">The notes in reading order, grouped into stages from the way in to the deep ones. The number on each note is its place on the learning path. Pick the stage that fits where you are.</p>
    <nav class="learn-jump" aria-label="Jump to a stage"><p class="learn-jump__label">Jump to a stage</p><div class="learn-jump__grid">${jumps.join("")}</div></nav>
    ${stages.join("\n")}
    </div>`,
  };
}

export async function renderNotesFeedPage(inject = "", injectHead = ""): Promise<string> {
  const notes = collections[0]!;                     // the "/notes" collection above
  const dated = await sortedNoteEntries();
  // float the flagship to the front (date order preserved for everything after it)
  const entries = [
    ...dated.filter((e) => e.slug === FLAGSHIP_NOTE_SLUG),
    ...dated.filter((e) => e.slug !== FLAGSHIP_NOTE_SLUG),
  ];

  // the union of every note's tags, in first-seen (newest-first) order — from the DATE-ordered list
  // so the tag chips keep their newest-first order regardless of the pin. Stable across renders.
  const allTags: string[] = [];
  for (const e of dated) for (const t of e.tags) if (!allTags.includes(t)) allTags.push(t);
  // Reduce the chip pile: show a handful up front, tuck the rest behind a "+N more" toggle (all
  // checkboxes stay in the DOM either way, so a ?tag= deep link can still check an overflow tag and
  // the island reveals the rest when it does).
  const CHIP_HEAD = 12;
  // Published notes per tag, shown on the chip so a reader sees how deep a topic goes.
  const tagCount = (t: string) => entries.filter((e) => e.tags.includes(t)).length;
  const chipHtml = (t: string) => {
    const tag = escapeHtml(t);
    return `<label class="chip notes-tag"><input type="checkbox" value="${tag}"><span>#${tag}</span><span class="notes-tag__n">(${tagCount(t)})</span></label>`;
  };
  const headChips = allTags.slice(0, CHIP_HEAD).map(chipHtml).join("");
  const restTags = allTags.slice(CHIP_HEAD);
  const restChips = restTags.length
    ? `<span class="notes-tags__rest" data-tags-rest hidden>${restTags.map(chipHtml).join("")}</span>` +
      `<button type="button" class="notes-tags__more" data-tags-more aria-expanded="false">+${restTags.length} more</button>`
    : "";

  // A series with two or more published notes gets one collapsed card, placed where its newest note is.
  const allSeries = allSeriesNotes();
  const seriesSeen = new Set<string>();
  const cardRows = entries.flatMap((e) => {
    const slug = escapeHtml(e.slug);
    const date = escapeHtml(e.date);
    const time = e.date ? `<time datetime="${date}">${date}</time>` : "";
    const byline = `Tjakoen Stolk · the desk${time ? ` · ${time}` : ""}`;
    const summary = escapeHtml(e.summary || e.subtitle);
    const tags = e.tags.map((t) => `<span class="note-card__tag">#${escapeHtml(t)}</span>`).join("");
    const dataTags = escapeHtml(e.tags.join(" "));
    const pinned = e.slug === FLAGSHIP_NOTE_SLUG;
    const levelTag = e.level === "intro" ? `<span class="note-card__level" data-level="intro">Start here</span> · `
      : e.level === "deep" ? `<span class="note-card__level" data-level="deep">Deep dive</span> · ` : "";
    const pinTag = pinned ? `<span class="note-card__pin">📌 Pinned</span> · ` : "";
    const members = e.series ? seriesMembersOf(e.series, allSeries, false) : [];
    const inSeries = members.length >= 2;
    const seriesCard = inSeries && !seriesSeen.has(e.series) ? renderSeriesCard(e.series, members) : "";
    if (inSeries) seriesSeen.add(e.series);
    const card = `<li class="note-card${pinned ? " note-card--pinned" : ""}" data-surface="note:${slug}"${pinned ? " data-pinned" : ""}${inSeries ? ` data-series="${escapeHtml(e.series)}"` : ""} data-date="${date}" data-score="${e.score}" data-tags="${dataTags}" data-audience="${escapeHtml(e.audience.join(" "))}" data-level="${e.level}">
        <div class="note-card__vote" title="${e.score} minute read"><span class="note-card__score">${e.score}</span><span class="note-card__unit">min</span><span class="visually-hidden"> minute read</span></div>
        <div class="note-card__main">
          <p class="note-card__byline">${pinTag}${levelTag}${byline}</p>
          <h2 class="note-card__title"><a href="/notes/${slug}">${escapeHtml(e.title)}</a></h2>
          <p class="note-card__summary">${summary}</p>
          <p class="note-card__foot"><span class="note__tags">${tags}</span>
            <a class="note-card__sections" href="/notes/${slug}">${e.sections} sections</a></p>
        </div>
      </li>`;
    return seriesCard ? [seriesCard, card] : [card];
  });
  const paths = `<li class="notes-paths">
      <nav aria-label="Explore the work behind the notes">
        <span class="notes-paths__label">Explore the work</span>
        <a href="/bread">The stack</a>
        <a href="/teaching">Teaching</a>
        <a href="/talks">Talks</a>
      </nav>
    </li>`;
  // Keep the flagship note first. The three paths sit after it, where they can lead into the
  // projects and teaching without pushing the first piece of writing below another toolbar.
  const cards = [cardRows[0], paths, ...cardRows.slice(1)].filter(Boolean).join("\n");

  // The inline island: pure DOM reorder/hide over the cards already in the page (no fetch, no
  // new data route). Guarded so a missing form/list (or no JS at all) leaves the newest-first
  // list visible and the controls hidden, per the brief's no-JS requirement.
  const island = `<script>
    (function () {
      var form = document.querySelector("[data-feed-controls]");
      var list = document.querySelector(".note-feed");
      if (!form || !list) return;
      var cards = Array.prototype.slice.call(list.querySelectorAll(".note-card"));
      var paths = list.querySelector(".notes-paths");
      var newest = cards.slice();   // New = the original newest-first DOM order (pinned already first)
      var search = form.querySelector("[data-notes-search]");
      var tagFilters = form.querySelector("[data-tag-filters]");
      var rest = form.querySelector("[data-tags-rest]");
      var moreBtn = form.querySelector("[data-tags-more]");
      var empty = list.parentNode.querySelector("[data-feed-empty]");
      var pathEl = list.parentNode.querySelector("[data-learn-path]");
      // A stage link scrolls its stage into view. It is a script rather than a bare #anchor so the
      // address does not change and the notes page, which scrolls inside the desk's main pane, moves
      // the right container; reduced motion jumps instead of gliding.
      if (pathEl) pathEl.addEventListener("click", function (ev) {
        var a = ev.target.closest ? ev.target.closest("[data-learn-jump]") : null;
        if (!a) return;
        var stage = pathEl.querySelector(a.getAttribute("href"));
        if (!stage) return;
        ev.preventDefault();
        var calm = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        stage.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "start" });
        stage.setAttribute("tabindex", "-1"); stage.focus({ preventScroll: true });
      });
      var sortBox = form.querySelector(".notes-sort");

      // the flagship stays pinned to the top in BOTH New and Top — float any data-pinned card to
      // the front after whatever sort ran, so "Top" (by score) can't bury it.
      function floatPinned(arr) {
        var pinned = arr.filter(function (c) { return c.hasAttribute("data-pinned"); });
        var rst = arr.filter(function (c) { return !c.hasAttribute("data-pinned"); });
        return pinned.concat(rst);
      }

      function sortCards() {
        var checked = form.querySelector('input[name="sort"]:checked');
        var mode = checked ? checked.value : "new";
        var ordered = mode === "top"
          ? newest.slice().sort(function (a, b) {
              return Number(b.getAttribute("data-score")) - Number(a.getAttribute("data-score"));
            })
          : newest;
        var arranged = floatPinned(ordered);
        arranged.forEach(function (card) { list.appendChild(card); });
        // Sorting moves note cards as a group. Keep the work links after the pinned flagship,
        // rather than letting them become the first row after a visitor changes the sort.
        var pinned = arranged.find(function (card) { return card.hasAttribute("data-pinned"); });
        if (paths && pinned) pinned.after(paths);
      }

      // one filter pass over BOTH controls: the checked tag chips (a card must carry one) AND the
      // free-text search (matched against the card's own text). Either empty means "don't constrain".
      function applyFilters() {
        var aud = form.querySelector('input[name="audience"]:checked');
        var audience = aud ? aud.value : "";
        var lvl = form.querySelector('input[name="level"]:checked');
        var level = lvl ? lvl.value : "";
        var boxes = Array.prototype.slice.call(form.querySelectorAll('input[type="checkbox"]:checked:not([name="level"])'));
        var wanted = boxes.map(function (b) { return b.value; });
        var q = (search && search.value || "").trim().toLowerCase();
        // A series shows as ONE card in the unfiltered All tab, and as its own notes everywhere else.
        var collapsed = audience === "" && level === "" && wanted.length === 0 && q === "";
        // The AI roadmap tab swaps the feed for the path: the stages in reading order. Sorting and the tag
        // filters make no sense there (the order is the point), so they step aside, and the search
        // box still narrows the notes it lists.
        var inPath = audience === "path";
        if (pathEl) {
          pathEl.hidden = !inPath;
          Array.prototype.forEach.call(pathEl.querySelectorAll("[data-learn-card]"), function (c) {
            c.hidden = !(q === "" || (c.textContent || "").toLowerCase().indexOf(q) !== -1);
          });
          Array.prototype.forEach.call(pathEl.querySelectorAll("[data-learn-stage]"), function (st) {
            st.hidden = !st.querySelector("[data-learn-card]:not([hidden])");
          });
        }
        if (paths) paths.hidden = inPath;
        if (sortBox) sortBox.hidden = inPath;
        if (tagFilters) tagFilters.hidden = inPath;
        cards.forEach(function (card) {
          if (card.hasAttribute("data-series-card")) { card.hidden = !collapsed; return; }
          if (collapsed && card.hasAttribute("data-series")) { card.hidden = true; return; }
          var tags = (card.getAttribute("data-tags") || "").split(" ");
          var tagOk = wanted.length === 0 || wanted.some(function (t) { return tags.indexOf(t) !== -1; });
          var textOk = q === "" || (card.textContent || "").toLowerCase().indexOf(q) !== -1;
          var audOk = audience === "" || (card.getAttribute("data-audience") || "").split(" ").indexOf(audience) !== -1;
          var levelOk = level === "" || card.getAttribute("data-level") === level;
          card.hidden = !(tagOk && textOk && audOk && levelOk);
        });
        if (empty && !(wanted.length === 0 && q === "" && audience === "" && level === "")) empty.hidden = true;
        recountTags(audience);
        var clearBtn = form.querySelector("[data-tags-clear]");
        if (clearBtn) clearBtn.hidden = form.querySelectorAll('input[type="checkbox"]:checked').length === 0;
      }

      // The tag row follows the open tab: each count is the notes in that tab carrying the tag,
      // and a tag with none there is hidden (unless it is checked, so a reader can still uncheck it).
      function recountTags(audience) {
        var inTab = cards.filter(function (card) {
          if (card.hasAttribute("data-series-card")) return false;
          return audience === "" || (card.getAttribute("data-audience") || "").split(" ").indexOf(audience) !== -1;
        });
        Array.prototype.forEach.call(form.querySelectorAll(".notes-tag"), function (chip) {
          var box = chip.querySelector("input");
          var n = inTab.filter(function (card) {
            return box.name === "level" ? card.getAttribute("data-level") === box.value
              : (card.getAttribute("data-tags") || "").split(" ").indexOf(box.value) !== -1;
          }).length;
          var out = chip.querySelector(".notes-tag__n");
          if (out) out.textContent = "(" + n + ")";
          chip.hidden = n === 0 && !box.checked;
        });
      }

      // Mirror the current tag filter into the URL so a filtered view is shareable (replaceState,
      // not push — filtering isn't navigation). Search text stays out of the URL. Empty tag set
      // drops the query entirely.
      function syncUrl() {
        var boxes = Array.prototype.slice.call(form.querySelectorAll('input[type="checkbox"]:checked:not([name="level"])'));
        var wanted = boxes.map(function (b) { return b.value; });
        var aud = form.querySelector('input[name="audience"]:checked');
        var params = [];
        if (aud && aud.value) params.push("for=" + aud.value);
        var lvl = form.querySelector('input[name="level"]:checked');
        if (lvl && lvl.value) params.push("level=" + lvl.value);
        if (wanted.length) params.push("tag=" + wanted.join(","));
        var url = location.pathname + (params.length ? "?" + params.join("&") : "") + location.hash;
        try { history.replaceState(null, "", url); } catch { /* file:// — leave the URL be */ }
      }

      function revealRest(open) {
        if (!rest || !moreBtn) return;
        rest.hidden = !open;
        moreBtn.setAttribute("aria-expanded", open ? "true" : "false");
        moreBtn.textContent = open ? "fewer" : "+" + rest.querySelectorAll(".chip").length + " more";
      }
      var clearTags = form.querySelector("[data-tags-clear]");
      if (clearTags) clearTags.addEventListener("click", function () {
        Array.prototype.forEach.call(form.querySelectorAll('input[type="checkbox"]:checked'), function (b) { b.checked = false; });
        applyFilters(); syncUrl();
      });
      if (moreBtn) moreBtn.addEventListener("click", function () { revealRest(rest.hidden); });

      // Honor a ?tag= deep link on boot: check every chip that matches (comma list ok) and filter.
      // A requested tag with no chip has no notes yet — surface the empty state, naming the tag(s),
      // and leave the full list visible (an unknown tag filters nothing). A matched tag in the
      // collapsed overflow reveals it, so the checked chip is visible.
      function applyQueryTags() {
        var forParam = new URLSearchParams(location.search).get("for");
        var audBox = forParam && form.querySelector('input[name="audience"][value="' + forParam.replace(/[^a-z]/g, "") + '"]');
        if (audBox) { audBox.checked = true; applyFilters(); }
        var levelParam = new URLSearchParams(location.search).get("level");
        var levelBox = levelParam && form.querySelector('input[name="level"][value="' + levelParam.replace(/[^a-z]/g, "") + '"]');
        if (levelBox) { levelBox.checked = true; applyFilters(); }
        var q = new URLSearchParams(location.search).get("tag");
        if (!q) return;
        if (tagFilters) tagFilters.open = true;
        var requested = q.split(",").map(function (t) { return t.trim(); }).filter(Boolean);
        var unknown = [], hitRest = false;
        requested.forEach(function (t) {
          var box = form.querySelector('input[type="checkbox"][value="' + (window.CSS && CSS.escape ? CSS.escape(t) : t) + '"]');
          if (box) { box.checked = true; if (rest && rest.contains(box)) hitRest = true; }
          else if (unknown.indexOf(t) === -1) unknown.push(t);
        });
        if (hitRest) revealRest(true);
        applyFilters();
        if (empty && unknown.length) {
          var label = unknown.map(function (t) { return '"' + t + '"'; }).join(", ");
          empty.textContent = "No notes tagged " + label + " yet. They are being written.";
          empty.hidden = false;
        }
      }

      form.addEventListener("change", function (ev) {
        var target = ev.target;
        if (!target) return;
        if (target.name === "sort") sortCards();
        else if (target.type === "checkbox" || target.name === "audience" || target.name === "level") { applyFilters(); syncUrl(); }
      });
      if (search) search.addEventListener("input", function () { applyFilters(); });

      applyQueryTags();
      applyFilters();   // settles the series cards for the tab the page opened on
      // Keep the familiar chip row on desktop. On phones, the disclosure stays closed until a
      // reader asks for it, so the first essay is not buried under the filter controls.
      if (tagFilters && window.matchMedia && window.matchMedia("(min-width: 40.001rem)").matches) tagFilters.open = true;
      recountTags((form.querySelector('input[name="audience"]:checked') || {}).value || "");
      form.hidden = false;   // reveal the controls only once the island is live
    })();
  </script>`;

  const learnPath = learnPathSection(entries);
  const deskTrigger = `<button class="btn notes-toolbar__ai" data-variant="soft" data-ai-run data-action="demo.run" data-target="screen" type="button">▷ See what's new</button>`;
  const body = `<h1 class="masthead">Notes</h1>
    <form class="notes-toolbar" data-feed-controls hidden>
      <div class="notes-audience" role="radiogroup" aria-label="Show notes for">
        <label class="notes-audience__tab"><input type="radio" name="audience" value="" checked><span>All</span><span class="notes-audience__n">${entries.length}</span></label>
        ${learnPath.count ? `<label class="notes-audience__tab"><input type="radio" name="audience" value="path"><span>AI roadmap</span><span class="notes-audience__n">${learnPath.count}</span></label>` : ""}
        ${NOTE_AUDIENCES.map((a) => `<label class="notes-audience__tab"><input type="radio" name="audience" value="${a.id}"><span>${a.label}</span><span class="notes-audience__n">${entries.filter((e) => e.audience.includes(a.id)).length}</span></label>`).join("\n        ")}
      </div>
      <div class="notes-toolbar__bar">
        <input class="notes-search" type="search" placeholder="Search notes" aria-label="Search notes"
               autocomplete="off" data-notes-search>
        <div class="notes-toolbar__actions">
          <div class="chips notes-sort" role="radiogroup" aria-label="Sort">
            <label class="chip"><input type="radio" name="sort" value="new" checked> New</label>
            <label class="chip"><input type="radio" name="sort" value="top"> Longest</label>
          </div>
          ${deskTrigger}
        </div>
      </div>
      <details class="notes-tag-filters" data-tag-filters>
        <summary>Filter by tag</summary>
        <div class="chips notes-tags" aria-label="Filter by tag"><label class="chip notes-tag notes-tag--level"><input type="checkbox" name="level" value="intro"><span>Start here</span><span class="notes-tag__n">(${entries.filter((e) => e.level === "intro").length})</span></label>${headChips}${restChips}<button type="button" class="notes-tags__clear" data-tags-clear hidden>× clear</button></div>
      </details>
    </form>
    <p class="feed-empty" data-feed-empty hidden></p>
    <ul class="note-feed">
${cards}
    </ul>
    ${learnPath.html}
    ${island}`;

  return shellChrome(inject, injectHead)({
    kind: "index",
    title: notes.title,
    description: notes.description ?? "",
    body,
    collection: notes,
    slug: undefined,
  });
}

/** The welcome page's "Recent" feed: the newest dated things, notes AND calendar events, newest
 *  first — server-composed live data (the export freezes it, §18). It says "Recent", so a talk
 *  given last week belongs in it as much as a note published last week; /calendar is the full
 *  version of the same merge. Shape matches the <welcome-recent> component's bindings. */
export interface RecentNote { title: string; href: string; path: string; kindLabel: string; }
export function invalidateRecentContent(): void {
  sortedNoteEntriesP = null;
  eventCalendarEventsP = null;
}
export async function listRecentNotes(limit = 4): Promise<RecentNote[]> {
  const notes = (await sortedNoteEntries()).filter((e) => e.date).map((e) => ({
    date: e.date, title: e.title, href: `/notes/${e.slug}`, path: `notes/${e.slug}.md`, kindLabel: "Note",
  }));
  const events = (await listEventCalendarEvents()).map((e) => ({
    date: e.date, title: e.title, href: e.link, path: `calendar/${e.id.replace(/^event-/, "")}.md`, kindLabel: kindLabel(e.kind),
  }));
  return [...notes, ...events]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, limit)
    .map(({ title, href, path, kindLabel }) => ({ title, href, path, kindLabel }));
}

/** The welcome page's feed walkthrough: the single newest calendar event, as a one-item array so
 *  the card binds with the same each= every other data-bound card uses. One item, because the card
 *  is a door to /calendar rather than a second feed; no events means no card, which is the right
 *  empty state. */
export interface LatestEvent { title: string; href: string; kindLabel: string; dateLabel: string; }
export async function listLatestEvents(limit = 1): Promise<LatestEvent[]> {
  // listEventCalendarEvents returns the collection in the source's own order, so sort here rather
  // than trusting it: "latest" is the whole point of this card.
  const events = [...await listEventCalendarEvents()].sort((a, b) => b.date.localeCompare(a.date));
  return events.slice(0, limit).map((e) => ({
    title: e.title,
    href: `/calendar#${e.domId}`,     // the feed, scrolled to this post — not the post's own page
    kindLabel: e.kindLabel,
    dateLabel: e.dateLabel,
  }));
}

/** One post in the /calendar social feed (Apps-v2 Pass C): a real dated thing, never an invented
 *  event. `server.ts` (buildCalendarEvents) merges three sources into one `calendarEvents` array —
 *  note publish dates (here), the hand-authored `data/desk-feed.json` "shipped" posts, and the
 *  MILL-authored events collection (`events/*.md`, listEventCalendarEvents) — passed through
 *  `renderAppPage`. `domId` is the precomputed `#evt-<id>` anchor the feed-card molecule binds to
 *  `id` and the calendar island scroll-highlights on a chip click; `dateLabel`/`tagsLabel`/
 *  `kindLabel`/`locationLabel` are precomputed display strings, and `photos`/`links` are the only
 *  nested arrays the feed card binds via nested `each=`. */

export interface CalendarEventLink { href: string; label: string; }
export interface CalendarEvent {
  id: string;
  domId: string;
  date: string;
  dateLabel: string;
  kind: string;               // "note" | "shipped" | "hackathon" | "talk" | "student-highlight" | …
  kindLabel: string;          // display label for the kind ("Note", "Hackathon", …)
  title: string;
  body: string;
  tags: string[];
  tagsLabel: string;          // ", "-joined display string
  tagsAttr: string;           // space-joined, for a data-tags attribute
  locationLabel: string;      // "" when the event has no place
  photos: EventPhoto[];       // images-first feed card; [] renders no strip (:empty hides it)
  links: CalendarEventLink[]; // related links row; [] renders nothing
  link: string;               // the card's own title target
  icon: string;
}

// The kind → display-label map. An unknown kind falls back to a title-cased version of its own id,
// so a new event kind renders sanely without a code change (the label is just prettier when listed).
const KIND_LABELS: Record<string, string> = {
  note: "Note", shipped: "Shipped", hackathon: "Hackathon", talk: "Talk",
  "student-highlight": "Student highlight",
};
export const kindLabel = (kind: string): string =>
  KIND_LABELS[kind] ?? kind.split("-").map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");

// What survives of the threshold is a floor of two sections, because a contents list of one item is
// not a list. The two decisions are independent now: a note with a summary gets the summary, and a
// note with something to jump between gets the jump links.
//
// Collapsed on purpose. build-the-floor opens on a confession, and thirteen links between the
// subtitle and that first line would kill the entrance. The summary is what a reader needs in order
// to decide whether to commit; the section list is what they need only once they have.
//
// The progress rule is a SIBLING of the aside rather than a child of it, because sticky is bounded
// by its parent's box: nested inside the short aside it would unstick a screen later and read as
// broken. Both are injected after `</header>`, so both are children of the full-height board.
//
// The rule also carries the current section's name, and that is not decoration. Marking the current
// item inside the contents list was the obvious design and it is unobservable here: reading the
// list means scrolling back to the top, which makes the first section current again. The sticky
// rule is the only part of this still on screen once somebody is actually reading, so it is the
// only place a "you are here" can be seen.
const CONTENTS_MIN_SECTIONS = 2;

const stripTags = (html: string) => html.replace(/<[^>]*>/g, "");
/** Every note has a talk version (standards/NOTE-STANDARD.md, "Every note has a talk"). The link sits right under the
 * summary and contents block. In the Learn questbook this same block is copied onto the left page, where a click on
 * data-note-talk switches to the Talk tab instead of leaving the book. A note whose talk is not written yet shows nothing. */
function renderNoteTalk(slug: string): string {
  if (!/^[a-z0-9-]+$/.test(slug)) return "";
  const deck = join(import.meta.dir, "..", "view", "pages", "talks", `${slug}.html`);
  if (!existsSync(deck)) return "";
  const html = readFileSync(deck, "utf8");
  const slides = (html.match(/class="presentation__slide"/g) ?? []).length;
  const minutes = html.match(/data-minutes="(\d+)"/)?.[1];
  const facts = [slides ? `${slides} slides` : "", minutes ? `about ${minutes} minutes` : ""].filter(Boolean).join(", ");
  return `\n<aside class="note-talk" data-note-talk aria-label="Talk version">
  <p class="note-talk__text"><strong>Short on time? This note is also a talk.</strong> ${facts ? `${escapeHtml(facts)[0]!.toUpperCase()}${escapeHtml(facts).slice(1)}, ` : ""}the same ideas with the figures bigger.</p>
  <a class="note-talk__go" href="/talks/${slug}" data-note-talk-link>Open the talk</a>
</aside>`;
}

function renderNoteContents(body: string, frontmatter: Record<string, unknown> | undefined): string {
  const heads = [...body.matchAll(/<h2 id="([^"]+)"[^>]*>([\s\S]*?)<\/h2>/g)]
    .map((m) => ({ id: m[1] ?? "", label: stripTags(m[2] ?? "").trim() }))
    .filter((h) => h.id && h.label);

  const summary = typeof frontmatter?.summary === "string" ? frontmatter.summary.trim() : "";
  const reading = typeof frontmatter?.readingTime === "string" ? frontmatter.readingTime.trim() : "";
  // Nothing to say and nowhere to go: emit no block at all rather than an empty frame.
  if (!summary && heads.length < CONTENTS_MIN_SECTIONS) return "";

  const meta = [`${heads.length} sections`, reading].filter(Boolean).join(" \u00b7 ");
  // Labelled TL;DR so a reader, and an assistant reading the rendered text, finds the short answer first.
  const lede = summary ? `<p class="note-contents__summary"><strong class="note-contents__label">TL;DR</strong> ${escapeHtml(summary)}</p>` : "";
  const items = heads
    .map((h) => `<li><a href="#${escapeHtml(h.id)}">${escapeHtml(h.label)}</a></li>`)
    .join("");

  return `<div class="note-progress" data-note-progress><span class="note-progress__fill" aria-hidden="true"></span><span class="note-progress__where" data-note-where hidden></span></div>
<aside class="note-contents" data-note-contents aria-label="Summary and contents">
  ${lede}
  ${heads.length < CONTENTS_MIN_SECTIONS ? "" : `<details class="note-contents__more">
    <summary class="note-contents__toggle">Contents <span class="note-contents__meta">${escapeHtml(meta)}</span></summary>
    <ol class="note-contents__list">${items}</ol>
  </details>`}
</aside>`;
}

function renderDeckAttachment(raw: unknown): string {
  if (typeof raw !== "string" || !raw.trim()) return "";
  const [title = "", kind = "", href = "", meta = ""] = raw.split("|").map((x) => x.trim());
  if (!title || !href) return "";
  const metaLine = meta ? `<span class="attachment__meta">${escapeHtml(meta)}</span>` : "";
  return `<a class="attachment event-deck" href="${escapeHtml(href)}">
  <span class="attachment__kind">${escapeHtml(kind || "Deck")}</span>
  <span class="attachment__body">
    <span class="attachment__title">${escapeHtml(title)}</span>
    ${metaLine}
  </span>
  <span class="attachment__action">Open →</span>
</a>`;
}

// Events cross-link like notes (note:slug → /notes/slug); everything else (absolute site links)
// passes through untouched.
function eventsLink(href: string): string {
  return href.startsWith("note:") ? "/notes/" + href.slice(5) : href;
}

function badgesLink(href: string): string {
  const local = href.match(/^(?:\.\/)?([A-Za-z0-9._-]+)\.md$/);
  if (local) return `/badges/${mdSlug(local[1])}`;
  return href;
}

/** Note publish dates as calendar events — every note WITH a real date (undated notes have
 *  nothing to place on a calendar, so they're excluded here; they still appear in /notes). */
export async function listNoteCalendarEvents(): Promise<CalendarEvent[]> {
  const entries = await sortedNoteEntries();
  return entries.filter((e) => e.date).map((e) => ({
    id: `note-${e.slug}`,
    domId: `evt-note-${e.slug}`,
    date: e.date,
    dateLabel: e.date,
    kind: "note",
    kindLabel: KIND_LABELS.note!,
    title: e.title,
    body: e.summary || e.subtitle,
    tags: e.tags,
    tagsLabel: e.tags.join(", "),
    tagsAttr: e.tags.join(" "),
    locationLabel: "",
    photos: [],
    links: [],
    link: `/notes/${e.slug}`,
    icon: "📝",
  }));
}

/** The /calendar social-feed EVENTS collection (Apps-v2 Pass C): MILL-authored posts under
 *  events/*.md, surfaced on the feed as calendar events (kind from frontmatter, link → the event's
 *  own MILL page /calendar/<slug>). Reads frontmatter only (title/date/kind/location/tags/summary +
 *  the flat photo strings), same idiom as sortedNoteEntries. Newest-first; undated events are
 *  dropped (nothing to place on a calendar). */
let eventCalendarEventsP: Promise<CalendarEvent[]> | null = null;
export function listEventCalendarEvents(): Promise<CalendarEvent[]> {
  if (eventCalendarEventsP) return eventCalendarEventsP;
  const pending = computeEventCalendarEvents().catch((error: unknown) => {
    if (eventCalendarEventsP === pending) eventCalendarEventsP = null;
    throw error;
  });
  return (eventCalendarEventsP = pending);
}
async function computeEventCalendarEvents(): Promise<CalendarEvent[]> {
  const events = collections.find((c) => c.prefix === "/calendar");
  if (!events) return [];
  const out: CalendarEvent[] = [];
  for (const slug of await events.source.list()) {
    const raw = await events.source.read(slug);
    if (raw === null) continue;
    const { data: fm } = parseFrontmatter(raw);
    const date = typeof fm.date === "string" ? fm.date : "";
    if (!date) continue;
    const kind = typeof fm.kind === "string" ? fm.kind : "post";
    const tags = Array.isArray(fm.tags) ? fm.tags.filter((t): t is string => typeof t === "string") : [];
    out.push({
      id: `event-${slug}`,
      domId: `evt-event-${slug}`,
      date,
      dateLabel: date,
      kind,
      kindLabel: kindLabel(kind),
      title: typeof fm.title === "string" ? fm.title : slug,
      body: typeof fm.summary === "string" ? fm.summary : "",
      tags,
      tagsLabel: tags.join(", "),
      tagsAttr: tags.join(" "),
      locationLabel: typeof fm.location === "string" ? fm.location : "",
      photos: parsePhotos(fm.photos),
      links: [],
      link: `/calendar/${slug}`,
      icon: "🗓️",
    });
  }
  return out;
}

/** Every note's route in newest-first order — for any consumer that lists ALL notes and must
 *  match the /notes index's order (currently: /search.json, feeding the explorer tree's
 *  notes/ entries so the sidebar menu reflects the same date order as the page itself). */
export async function listNoteRoutesByDate(): Promise<string[]> {
  return (await sortedNoteEntries()).map((e) => `/notes/${e.slug}`);
}

/** Newest-first notes ({slug,title,route,tags}) for the desk's "open the latest note" action AND
 *  (B2, 2026-07-24) notes filtering — served frozen as /notes.json (a §18 data route) so the browser
 *  model can pick the newest with a real title, never the sitemap's slug-cased fallback, and match a
 *  visitor's topic against the REAL tag set instead of guessing one (notes-tags.ts, law #2). */
export async function listPortfolioNotes(): Promise<Array<{ slug: string; title: string; route: string; tags: string[] }>> {
  return (await sortedNoteEntries()).map((e) => ({ slug: e.slug, title: e.title, route: `/notes/${e.slug}`, tags: e.tags }));
}

// ---- people and sources at the end of a note -------------------------------------------------
// /people and /reading are hand-written pages, and they stay the one home of each name and title.
// A note lists slugs in its frontmatter; the name, the role and the title are read off those pages,
// so a person renamed on /people is renamed under every note at once. content.test.ts fails a note
// that lists a slug neither page carries.
const PAGES_DIR = join(import.meta.dir, "..", "view", "pages");

export type CreditEntry = { id: string; label: string; detail: string };

let peopleCache: Map<string, CreditEntry> | null = null;
export function peopleEntries(): Map<string, CreditEntry> {
  if (peopleCache) return peopleCache;
  const out = new Map<string, CreditEntry>();
  const html = readFileSync(join(PAGES_DIR, "people.html"), "utf8");
  const re = /<li class="post" id="([a-z0-9-]+)">[\s\S]*?class="post__name"[^>]*>([^<]+)<\/a><span class="post__handle">([^<]*)<\/span>/g;
  for (const m of html.matchAll(re)) out.set(m[1], { id: m[1], label: m[2], detail: m[3] });
  return (peopleCache = out);
}

let readingCache: Map<string, CreditEntry> | null = null;
export function readingEntries(): Map<string, CreditEntry> {
  if (readingCache) return readingCache;
  const out = new Map<string, CreditEntry>();
  const html = readFileSync(join(PAGES_DIR, "reading.html"), "utf8");
  const re = /<article class="book-card" id="([a-z0-9-]+)"[^>]*>\s*<p class="book-card__meta">([\s\S]*?)<\/p>\s*<h3 class="book-card__title">([^<]+)<\/h3>/g;
  for (const m of html.matchAll(re)) out.set(m[1], { id: m[1], label: m[3], detail: m[2].replace(/<[^>]+>/g, "") });
  return (readingCache = out);
}

/** The "Where to next" block that closes a note: the next older published note (the oldest wraps
 *  to the newest, so no note is a dead end), the full list, and contact. Same markup as the block
 *  on the static pages in view/pages, so one stylesheet and one test cover both. Read
 *  synchronously because shellChrome is synchronous, and cached because the corpus does not change
 *  under a running server (dev --hot reloads this module, which resets it). */
const NOTES_DIR = join(import.meta.dir, "..", "content", "notes");
let datedNotesCache: { slug: string; title: string; date: string }[] | null = null;
function datedNotes(): { slug: string; title: string; date: string }[] {
  if (datedNotesCache) return datedNotesCache;
  const out: { slug: string; title: string; date: string }[] = [];
  for (const file of readdirSync(NOTES_DIR)) {
    if (!file.endsWith(".md")) continue;
    const { data } = parseFrontmatter(readFileSync(join(NOTES_DIR, file), "utf8"));
    if (!isPublishedStatus(data.status) || typeof data.date !== "string" || !data.date) continue;
    const slug = file.slice(0, -3);
    out.push({ slug, title: typeof data.title === "string" ? data.title : slug, date: data.date });
  }
  out.sort((a, b) => b.date.localeCompare(a.date) || a.slug.localeCompare(b.slug));
  return (datedNotesCache = out);
}
export function renderNoteNext(slug: string): string {
  const notes = datedNotes();
  const at = notes.findIndex((n) => n.slug === slug);
  const next = notes.length > 1 ? notes[(at + 1) % notes.length] : undefined;
  const card = (href: string, title: string, body: string) =>
    `<a class="card" data-pad="sm" href="${escapeHtml(href)}"><h3 class="card__title">${escapeHtml(title)} →</h3><p class="card__body">${escapeHtml(body)}</p></a>`;
  const nextCard = next && next.slug !== slug
    ? card(`/notes/${next.slug}`, next.title, at >= 0 && at === notes.length - 1 ? "The newest note, since this was the oldest one." : "The note I wrote before this one.")
    : "";
  return `<nav class="where-next" aria-label="Where to next"><hr class="rule" style="margin:3rem 0 1.5rem"><h2 class="section-head"><span>Where to next</span></h2><div class="card-grid">${nextCard}${card("/notes", "All notes", "Every note on the desk, newest first, with a tag filter.")}${card("/about#contact", "Contact", "A question, a correction, or a talk. I read everything.")}</div></nav>`;
}

// ---- the share dialog ---------------------------------------------------------------------
/** The Share dialog: the note's address and a copy button, in the same card markup as the clear
 *  dialog in site.js. Opened by the Share tab, which stays hidden until this script runs, so a
 *  reader without JavaScript never sees a button that does nothing. */
function renderShareDialog(title: string, href: string): string {
  // Held in a <template> and only made a live dialog on click, the way site.js builds its clear
  // dialog: a .crumb-pop sitting in every note page would be a second match for CRUMB's own card.
  return `<template data-note-share-template><dialog class="crumb-pop clear-dialog note-share" data-share data-note-share-dialog aria-labelledby="note-share-title">
  <form method="dialog" class="clear-dialog__form">
  <div class="crumb-pop__head"><span id="note-share-title" class="crumb-pop__title">Share this note</span>
  <button class="crumb-pop__x" value="" aria-label="Close">&times;</button></div>
  <div class="crumb-pop__body"><p class="crumb-pop__say">${escapeHtml(title)}</p>
  <p class="note-share__link" data-share-text>${escapeHtml(href)}</p></div>
  <div class="crumb-pop__foot"><button class="btn" type="button" data-share-copy aria-live="polite" autofocus>Copy link</button>
  <button class="btn" data-variant="soft" value="">Done</button></div></form></dialog></template>
<script>(function(){var b=document.querySelector('[data-note-share]'),t=document.querySelector('[data-note-share-template]');if(!b||!t||typeof HTMLDialogElement!=='function')return;b.hidden=false;b.addEventListener('click',function(){var d=t.content.firstElementChild.cloneNode(true);document.body.appendChild(d);d.addEventListener('close',function(){d.remove();});window.dispatchEvent(new CustomEvent('note-share:open',{detail:d}));d.showModal();});})();</script>`;
}

function renderNoteCredits(frontmatter: Record<string, unknown>): string {
  const people = slugList(frontmatter.people);
  const sources = slugList(frontmatter.sources);
  if (!people.length && !sources.length) return "";
  const list = (ids: string[], entries: Map<string, CreditEntry>, base: string) => ids
    .map((id) => entries.get(id))
    .filter((e): e is CreditEntry => Boolean(e))
    .map((e) => `<li><a href="${base}#${escapeHtml(e.id)}">${escapeHtml(e.label)}</a>${e.detail ? `<span class="note-credits__detail">${escapeHtml(e.detail)}</span>` : ""}</li>`)
    .join("");
  const peopleHtml = people.length ? `<h2 class="note-credits__head">People in this note</h2><ul class="note-credits__list">${list(people, peopleEntries(), "/people")}</ul>` : "";
  const sourcesHtml = sources.length ? `<h2 class="note-credits__head">Sources</h2><ul class="note-credits__list">${list(sources, readingEntries(), "/reading")}</ul>` : "";
  return `<aside class="note-credits" aria-label="People and sources in this note">${peopleHtml}${sourcesHtml}<p class="note-credits__more">Everyone the notes name is on <a href="/people">People</a>, and the works are on <a href="/reading">Reading</a>.</p></aside>`;
}
