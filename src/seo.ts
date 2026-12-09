// portfolio/seo.ts — per-page SEO/AEO head enrichment: canonical + Open Graph + Twitter Card +
// schema.org JSON-LD, derived (never hand-maintained) from each page's OWN <title> + meta description.
//
// ONE idempotent transform — enrichHead(html, pathname, origin) — injected before </head> on every
// full-document HTML response (server.ts). It reads the title/description the page already carries and
// DERIVES the machine-readable head from them + the request path, so a new page/note/doc is enriched
// automatically with nothing extra to author. Fragments (htmx partials, no </head>) pass through
// untouched, and a page that already carries a canonical is left alone (idempotent).
//
// Absolute URLs use the request origin; the static export rewrites the crawl origin to PUBLIC_ORIGIN
// (the deploy URL) via tools/export.ts transformPage — the same swap sitemap.xml/robots.txt/llms.txt
// take. The canonical form matches the sitemap EXACTLY (trailing slash on every non-root route) so a
// crawler and the audit see one canonical URL per page with no redirect hop.
import { escapeHtml } from "@tjakoen/mill/core/engine.ts";

// The site's stable public identity — the single place the owner's entity is described (schema.org
// Person) and the social card is named. `sameAs` are PUBLIC profile links: an entity-linking signal
// AI answer engines use to resolve "who is this". Add the LinkedIn URL alongside GitHub when known.
export const SITE = {
  name: "TJ's Desk",
  tagline: "AI-first interfaces on a no-build hypermedia stack.",
  origin: "https://portfolio.tjakoen.com",
  author: {
    name: "Tjakoen Stolk",
    jobTitle: "Engineering manager and part-time software-engineering teacher",
    sameAs: [
      "https://github.com/tjakoen",
      "https://www.linkedin.com/in/tjakoenstolk",
    ],
  },
  ogImage: "/media/og-card.png",
  ogImageAlt: "TJ's Desk — AI-first interfaces on a no-build hypermedia stack: BATCH, GRAIN, MILL.",
  ogImageW: 1200,
  ogImageH: 630,
};

// The site moved from the GitHub Pages host to the custom domain. A source that still prints the old
// host in an href, src or content attribute is normalized at render, so a stale link in a note or a
// hand-written page cannot ship the old address. Only attributes are touched: literal text (a terminal
// transcript, a repo tree) stays as written.
export function rewriteLegacySiteLinks(html: string): string {
  return html.replace(
    /\b(href|src|content)=(["'])https?:\/\/tjakoen\.github\.io/gi,
    (_match, attr: string, quote: string) => `${attr}=${quote}${SITE.origin}`,
  );
}

// Canonical path: root stays "/", every other route gets a single trailing slash — identical to the
// sitemap (server.ts /sitemap.xml) so there is exactly one canonical URL per page.
//
// Lowercased, because routing is case-insensitive: /GRAIN, /Grain and /grain all serve the same page
// with a 200. Without this each variant claimed its own canonical and the set read as duplicates to
// a crawler. Nothing in the repo links a non-lowercase path today, so this closes a trap rather than
// a live bug, which is the cheapest moment to close one.
export function canonicalPath(pathname: string): string {
  if (!pathname || pathname === "/") return "/";
  return pathname.replace(/\/+$/, "").toLowerCase() + "/";
}

// A note ENTRY (/notes/<slug>/) is an article; the /notes/ feed and everything else is not.
const isArticle = (path: string) => /^\/notes\/[^/]+\/$/.test(path);

// Reverse escapeHtml (& < > ") back to plain text for JSON string values. &amp; decoded LAST.
const decode = (s: string) =>
  s.replace(/&quot;/g, '"').replace(/&gt;/g, ">").replace(/&lt;/g, "<").replace(/&amp;/g, "&");

// The page's own (already HTML-escaped, attribute-safe) title / description, or null.
function firstTitle(html: string): string | null {
  const m = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  return m ? m[1].trim() : null;
}
function metaDescription(html: string): string | null {
  const m = html.match(/<meta\s+name=["']description["']\s+content=["']([\s\S]*?)["']\s*\/?>/i);
  return m ? m[1].trim() : null;
}

// Serialize a JSON-LD object into a script tag, neutralizing `<` so no value can break out of </script>.
const ld = (obj: unknown) =>
  `<script type="application/ld+json">${JSON.stringify(obj).replace(/</g, "\\u003c")}</script>`;

// A Person node describing the site's author (reused by every graph; @id lets others reference it).
function personNode(origin: string) {
  return {
    "@type": "Person",
    "@id": `${origin}/#person`,
    name: SITE.author.name,
    jobTitle: SITE.author.jobTitle,
    url: `${origin}/`,
    sameAs: SITE.author.sameAs,
  };
}

// Breadcrumb trail from the canonical path: Home > seg > seg > (leaf = the page title).
function breadcrumb(origin: string, path: string, title: string) {
  const segs = path.split("/").filter(Boolean);
  const items = [{ name: "Home", url: `${origin}/` }];
  let acc = "";
  segs.forEach((seg, i) => {
    acc += `/${seg}`;
    const leaf = i === segs.length - 1;
    const name = leaf ? title : seg.replace(/[-_]/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
    items.push({ name, url: `${origin}${acc}/` });
  });
  return {
    "@type": "BreadcrumbList",
    itemListElement: items.map((it, i) => ({
      "@type": "ListItem", position: i + 1, name: it.name, item: it.url,
    })),
  };
}

// The JSON-LD graph for a page: WebSite+Person on home, BlogPosting on a note, else WebPage+breadcrumb.
function jsonLd(origin: string, path: string, url: string, title: string, desc: string | null, html = "", image = ""): string {
  const person = personNode(origin);
  const website = {
    "@type": "WebSite",
    "@id": `${origin}/#website`,
    name: SITE.name,
    url: `${origin}/`,
    description: SITE.tagline,
    inLanguage: "en",
    publisher: { "@id": person["@id"] },
  };

  if (path === "/") {
    return ld({ "@context": "https://schema.org", "@graph": [person, website] });
  }
  if (isArticle(path)) {
    // A note hands its own facts over as x- metas (see renderArticleMeta in content.ts).
    const meta = (n: string) => { const v = html.match(new RegExp(`<meta name="${n}" content="([^"]*)"`, "i"))?.[1]; return v ? decode(v) : ""; };
    const published = meta("x-note-published");
    const modified = meta("x-note-modified");
    const keywords = meta("x-note-keywords");
    // schema.org wants an ISO 8601 duration, so "~25 min" becomes PT25M; anything else is left out.
    const minutes = meta("x-note-reading-time").match(/(\d+)\s*min/i)?.[1];
    return ld({
      "@context": "https://schema.org",
      "@type": "BlogPosting",
      headline: title,
      ...(desc ? { description: desc } : {}),
      url,
      mainEntityOfPage: url,
      inLanguage: "en",
      image: image || `${origin}${SITE.ogImage}`,
      ...(published ? { datePublished: published } : {}),
      ...(modified ? { dateModified: modified } : {}),
      ...(keywords ? { keywords } : {}),
      ...(minutes ? { timeRequired: `PT${minutes}M` } : {}),
      author: { "@type": "Person", name: SITE.author.name, url: `${origin}/`, sameAs: SITE.author.sameAs },
      publisher: { "@type": "Person", name: SITE.author.name, url: `${origin}/` },
    });
  }
  return ld({
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        url,
        name: title,
        ...(desc ? { description: desc } : {}),
        inLanguage: "en",
        isPartOf: { "@id": website["@id"], "@type": "WebSite", name: SITE.name, url: `${origin}/` },
      },
      breadcrumb(origin, path, title),
    ],
  });
}

// Cloudflare Web Analytics — a cookieless beacon that counts page views without storing anything
// about the reader, so there is nothing to disclose in a banner. It rides the same head injection
// as everything above, which is why a new page is counted with nothing extra to author.
//
// The token is PUBLIC by design — it is readable in the page source of every site that uses it — so
// it lives here in the source rather than in a repo variable: hiding it would buy nothing and would
// only make what actually ships harder to see. CF_BEACON_TOKEN overrides it for a rotation or a
// local trial without a code edit.
//
// Honest limit worth knowing: this counts only readers who run JS and are not blocking the beacon,
// which for a developer audience is a real undercount. Read it as a trend, not a census.
export const CF_BEACON_TOKEN = "7bdae9b661934ea3a86792c0206d89f6";

// Production ONLY, so a `bun run dev` session never inflates the numbers. The static export spawns
// the server with NODE_ENV=production (tools/export.ts), so the deployed pages carry the beacon and
// a local run does not — the same switch config.ts reads for isDev, kept local here so the pure
// head transform needs no config import.
export function analyticsBeacon(
  token: string | undefined = Bun.env.CF_BEACON_TOKEN ?? CF_BEACON_TOKEN,
  isProd: boolean = (Bun.env.NODE_ENV ?? "development") === "production",
): string {
  const t = token?.trim();
  if (!t || !isProd) return "";
  // escapeHtml on the serialized JSON keeps an overridden token inside the attribute — it can add
  // markup neither by closing the quote (") nor by opening a tag (<).
  return `<script type="module" src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon="${escapeHtml(JSON.stringify({ token: t }))}"></script>`;
}

// Inject canonical + Open Graph + Twitter Card + JSON-LD + the analytics beacon before </head>.
// Idempotent; no-op on fragments (no </head>) and on any document that already carries a canonical.
// The four Redaction faces every shell page paints with. They are declared font-display: swap over a
// Times New Roman fallback, which is wider, so a face that arrives after the first paint re-wraps the hero
// and moves everything under it (0.10 to 0.13 on /grain in a warm-cache serial run). Preloading puts the
// request in the first flight, so the face is ready before first paint and nothing swaps.
export const FONT_PRELOADS = ["redaction-400", "redaction-35-400", "redaction-50-400", "redaction-70-400"].map(
  (f) => `<link rel="preload" as="font" type="font/woff2" href="/fonts/${f}.woff2" crossorigin>`,
);

export function enrichHead(html: string, pathname: string, origin: string): string {
  const at = html.indexOf("</head>");
  if (at === -1) return html;
  if (/<link[^>]+rel=["']canonical["']/i.test(html)) return html;

  const path = canonicalPath(pathname);
  const url = origin + path;
  // A page may supply its own share image with <meta name="x-og-image" content="/path.png"> (the badge
  // cert + class pages do, so a shared credential unfurls with its own badge card, not the site card).
  const pageImg = html.match(/<meta name="x-og-image" content="([^"]+)"/i)?.[1];
  const image = origin + (pageImg || SITE.ogImage);
  // A page that brings its own share image describes it too: the site-wide alt would describe the
  // stack under a badge card. Falls back to the page title, then to the site alt.
  const pageImgAlt = html.match(/<meta name="x-og-image-alt" content="([^"]+)"/i)?.[1];
  const imageAlt = pageImgAlt || (pageImg ? (firstTitle(html) ?? SITE.ogImageAlt) : SITE.ogImageAlt);
  const titleEsc = firstTitle(html);                       // already attribute-safe
  const descEsc = metaDescription(html);
  const socialDescEsc = html.match(/<meta name="x-social-description" content="([^"]+)"/i)?.[1] ?? descEsc;
  const titleAttr = titleEsc ?? escapeHtml(SITE.name);
  const titleText = titleEsc ? decode(titleEsc) : SITE.name;
  const descText = descEsc ? decode(descEsc) : null;
  const ogType = isArticle(path) ? "article" : "website";

  const tags = [
    ...FONT_PRELOADS,
    `<link rel="canonical" href="${url}">`,
    `<meta property="og:type" content="${ogType}">`,
    `<meta property="og:site_name" content="${escapeHtml(SITE.name)}">`,
    `<meta property="og:title" content="${titleAttr}">`,
    socialDescEsc ? `<meta property="og:description" content="${socialDescEsc}">` : "",
    `<meta property="og:url" content="${url}">`,
    `<meta property="og:image" content="${image}">`,
    `<meta property="og:image:width" content="${SITE.ogImageW}">`,
    `<meta property="og:image:height" content="${SITE.ogImageH}">`,
    `<meta property="og:image:alt" content="${imageAlt === SITE.ogImageAlt ? escapeHtml(SITE.ogImageAlt) : imageAlt}">`,
    `<meta name="twitter:card" content="summary_large_image">`,
    `<meta name="twitter:title" content="${titleAttr}">`,
    socialDescEsc ? `<meta name="twitter:description" content="${socialDescEsc}">` : "",
    `<meta name="twitter:image" content="${image}">`,
    jsonLd(origin, path, url, titleText, descText, html, image),
    analyticsBeacon(),
  ].filter(Boolean);

  return `${html.slice(0, at)}${tags.join("\n  ")}\n${html.slice(at)}`;
}
