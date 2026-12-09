// portfolio/analytics.ts — the view counts that ride in the status bar.
//
// The site is a STATIC export on GitHub Pages: there is no server to ask at page load, so the
// numbers cannot be live. They are pulled ONCE at build time (tools/analytics-pull.ts queries
// Cloudflare's GraphQL API) into .cache/analytics.json, and baked into every page here.
//
// ONE idempotent transform — injectViews(html, pathname) — fills the empty [data-views] span the
// frame ships (portfolio-frame.html), exactly parallel to seo.ts enrichHead: one lever in
// finalizePage covers static pages, MILL notes, docs, plans and the catalog, so a new page carries
// its count with nothing extra to author.
//
// Missing data is a NO-OP, never a zero: a local run has no .cache/analytics.json, and a page that
// has not been visited yet has no entry. Both leave the span empty, and an empty span collapses.
// That is deliberate — "0 views" on a note published an hour ago is worse than no number at all.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { canonicalPath } from "./seo.ts";
import { dayLabel } from "./day.ts";

const HERE = join(fileURLToPath(import.meta.url), "..");

// What tools/analytics-pull.ts writes. `paths` is keyed by CANONICAL path (trailing slash), which
// is the same key seo.ts derives, so the two agree on what "a page" is.
export type AnalyticsData = {
  visits: number;                      // site-wide, Cloudflare's "visits" (entries from elsewhere)
  paths: Record<string, number>;       // canonical path → page views
  pulledAt: string;                    // ISO date the pull ran, for the docs/debugging
  events?: EventRow[];                 // custom usage events from the events Worker, when it is deployed
};

// One grouped row of usage events: how many times `name` fired with this label on this path from this
// ?from tag on this day. The Worker (workers/events) writes the points, tools/analytics-pull.ts
// groups them by day, and the /analytics page sums them however the question needs.
export type EventRow = { name: string; label: string; path: string; from: string; day: string; n: number };

const DAY = /^\d{4}-\d{2}-\d{2}$/;

// A row that does not fit the shape is dropped, never repaired: a half-read event table is worse than a
// shorter one.
export function parseEventRows(value: unknown): EventRow[] {
  if (!Array.isArray(value)) return [];
  const out: EventRow[] = [];
  for (const r of value) {
    if (typeof r !== "object" || r === null) continue;
    const { name, label, path, from, day, n } = r as Record<string, unknown>;
    if (typeof name !== "string" || typeof day !== "string" || !DAY.test(day)) continue;
    if (typeof label !== "string" || typeof path !== "string" || typeof from !== "string") continue;
    if (typeof n !== "number" || !Number.isFinite(n) || n <= 0) continue;
    out.push({ name, label, path, from, day, n });
  }
  return out;
}

export type EventSummary = {
  name: string;
  total: number;
  last7: number;
  labels: { label: string; n: number }[];   // most used first
  sources: { from: string; n: number }[];   // the ?from tags, most used first
  days: number[];                           // the last 30 days, oldest first, for a sparkline
};

const topN = (m: Map<string, number>, key: "label" | "from", cap = 8) =>
  [...m.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, cap).map(([k, n]) => ({ [key]: k, n }));

// Fold the grouped rows into one summary per event name, busiest first. `today` is a parameter so the
// 7 and 30 day windows are testable.
export function summarizeEvents(rows: EventRow[], today: string = new Date().toISOString().slice(0, 10)): EventSummary[] {
  const t0 = Date.parse(today + "T00:00:00Z");
  const by = new Map<string, EventSummary & { _l: Map<string, number>; _f: Map<string, number> }>();
  for (const r of rows) {
    let e = by.get(r.name);
    if (!e) { e = { name: r.name, total: 0, last7: 0, labels: [], sources: [], days: Array.from({ length: 30 }, () => 0), _l: new Map(), _f: new Map() }; by.set(r.name, e); }
    e.total += r.n;
    const age = Math.round((t0 - Date.parse(r.day + "T00:00:00Z")) / 86_400_000);
    if (age >= 0 && age < 7) e.last7 += r.n;
    if (age >= 0 && age < 30) e.days[29 - age] += r.n;
    if (r.label) e._l.set(r.label, (e._l.get(r.label) ?? 0) + r.n);
    if (r.from) e._f.set(r.from, (e._f.get(r.from) ?? 0) + r.n);
  }
  return [...by.values()]
    .map(({ _l, _f, ...e }) => ({ ...e, labels: topN(_l, "label") as EventSummary["labels"], sources: topN(_f, "from") as EventSummary["sources"] }))
    .sort((a, b) => b.total - a.total || a.name.localeCompare(b.name));
}

export const ANALYTICS_CACHE = join(HERE, "..", ".cache", "analytics.json");

// One shape check, shared by the file on disk and the snapshot published by the last deploy. A
// partial object is rejected rather than half-rendered: `paths` present but not a map would throw on
// every page, and a missing `visits` would print "undefined visits" in the bar.
export function parseAnalytics(value: unknown): AnalyticsData | null {
  const data = value as AnalyticsData | null;
  if (typeof data?.visits !== "number") return null;
  if (typeof data?.paths !== "object" || data.paths === null || Array.isArray(data.paths)) return null;
  // Events are optional and independent of the counts: a bad block is dropped, the counts still stand.
  if (data.events !== undefined) data.events = parseEventRows(data.events);
  return data;
}

// A snapshot with no counts at all is not data. "0 visits" on a site that has been read is worse than
// no number, and a zero snapshot published as a fallback would show that claim until the next
// successful pull replaced it. One rule, used by every reader and writer of the snapshot.
export function hasCounts(data: AnalyticsData | null): boolean {
  return data !== null && (data.visits > 0 || Object.keys(data.paths).length > 0);
}

// Read the pulled counts, or null when there are none. Read ONCE at module load: the export crawls
// hundreds of pages off one booted server, and re-reading the file per page would be pure waste.
// A malformed or partial file is treated as absent rather than crashing the build — the numbers are
// a nicety, and losing them must never cost a deploy.
export function load(path = ANALYTICS_CACHE): AnalyticsData | null {
  try {
    // sync on purpose: this is a module-load constant, not a per-request read
    const data = parseAnalytics(JSON.parse(readFileSync(path, "utf8")));
    return hasCounts(data) ? data : null;
  } catch {
    return null;
  }
}

export const analytics: AnalyticsData | null = load();

// 1204 → "1,204". Thousands separators only; no "1.2k" rounding, because a rounded count reads as
// a claim about precision the beacon cannot support at that scale anyway.
export function formatCount(n: number): string {
  return n.toLocaleString("en-US");
}

// The status-bar text for one page: the site total, then this page's own views when it has any.
// Returns "" when there is no data at all, so the caller can leave the span empty.
// "1 visit" not "1 visits" — a count of one is common on a young page, so the singular is the
// normal case here rather than an edge case worth skipping.
const plural = (n: number, one: string, many: string) => `${formatCount(n)} ${n === 1 ? one : many}`;

// "2026-08-11" → "11 Aug". The parse and the month table live in src/day.ts, so this bar and the
// mail list cannot disagree about a month; the formats stay their own (mail is month-first), because
// they are different rules. Unparseable input yields "" and the suffix is simply dropped.
export const shortDate = (iso: string | undefined): string => dayLabel(iso);

// The counts are a SNAPSHOT taken when the site was last built, so the bar says "as of <date>".
// Not "since last deploy": these are cumulative since the beacon went live and do not reset on a
// deploy, so that phrasing would claim something false. The date is the honest version of the same
// reassurance — it tells a reader who just visited why their own view is not in the number yet.
export function viewsLabel(pathname: string, data: AnalyticsData | null = analytics): string {
  if (!data) return "";
  const here = data.paths[canonicalPath(pathname)];
  const site = plural(data.visits, "visit", "visits");
  const counts = here === undefined ? site : `${site} · ${plural(here, "view", "views")} here`;
  const asOf = shortDate(data.pulledAt);
  return asOf ? `${counts} · as of ${asOf}` : counts;
}

// Fill the frame's empty [data-views] span. Idempotent (a filled span is left alone) and a no-op on
// any document that does not carry the span — fragments, the raw-Markdown responses, anything that
// is not a framed page.
export function injectViews(
  html: string,
  pathname: string,
  data: AnalyticsData | null = analytics,
): string {
  const label = viewsLabel(pathname, data);
  if (!label) return html;
  return html.replace(
    /<span class="status-bar__views" data-views><\/span>/,
    `<span class="status-bar__views" data-views>${label}</span>`,
  );
}
