// workers/events/src/index.ts: the one endpoint the site sends usage events to.
//
// Cloudflare Web Analytics counts page loads and nothing else, and its beacon takes no custom events.
// This Worker fills that gap. The site posts a tiny JSON body with navigator.sendBeacon, the Worker
// checks it and writes one data point to a Workers Analytics Engine dataset, and tools/analytics-pull.ts
// reads the totals back through the SQL API at deploy time. Nothing identifies a visitor: no cookie,
// no IP, no user agent is stored, only the event name, a short label and the page it happened on.
//
//   POST /e   body: {"e":"ant_open","l":"optional label","p":"/notes/x","f":"optional ?from tag"}
//   GET  /    200, so a deploy can be checked by hand
//
// Deploy notes live in README.md beside this file.

// The two Cloudflare types this file needs, declared here so the repo does not take a workers-types
// dependency for sixty lines.
export interface AnalyticsEngineDataset {
  writeDataPoint(point: { blobs?: string[]; doubles?: number[]; indexes?: string[] }): void;
}
export interface Env {
  EVENTS: AnalyticsEngineDataset;
  /** Comma separated list of origins allowed to post, for example https://portfolio.tjakoen.com. */
  ALLOWED_ORIGINS: string;
}

export type EventRow = { name: string; label: string; path: string; from: string };

const NAME = /^[a-z][a-z0-9_]{1,31}$/;
const MAX_LABEL = 64;
const MAX_PATH = 128;
const MAX_BODY = 1024;

// One shape check for everything the Worker will store. A body that does not match is dropped, never
// repaired: a malformed event is a bug in the site or a stranger poking the endpoint, and neither is
// worth a data point.
export function parseEvent(raw: unknown): EventRow | null {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return null;
  const o = raw as Record<string, unknown>;
  if (typeof o.e !== "string" || !NAME.test(o.e)) return null;
  const text = (v: unknown, max: number): string | null => {
    if (v === undefined || v === null) return "";
    if (typeof v !== "string") return null;
    return v.length <= max ? v : null;
  };
  const label = text(o.l, MAX_LABEL);
  const path = text(o.p, MAX_PATH);
  const from = text(o.f, MAX_LABEL);
  if (label === null || path === null || from === null) return null;
  if (path && !path.startsWith("/")) return null;
  return { name: o.e, label, path, from };
}

export function allowedOrigin(origin: string | null, list: string): string | null {
  if (!origin) return null;
  const ok = list.split(",").map((s) => s.trim()).filter(Boolean);
  return ok.includes(origin) ? origin : null;
}

const cors = (origin: string): HeadersInit => ({
  "Access-Control-Allow-Origin": origin,
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Access-Control-Max-Age": "86400",
  Vary: "Origin",
});

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    if (req.method === "GET" && url.pathname === "/") return new Response("ok", { status: 200 });
    if (url.pathname !== "/e") return new Response("not found", { status: 404 });

    // sendBeacon with a text body is a "simple" request, so most posts skip the preflight, but a
    // browser may still send one and the answer has to carry the allowed origin.
    const origin = allowedOrigin(req.headers.get("Origin"), env.ALLOWED_ORIGINS);
    if (req.method === "OPTIONS") return origin ? new Response(null, { status: 204, headers: cors(origin) }) : new Response(null, { status: 403 });
    if (req.method !== "POST") return new Response("method not allowed", { status: 405 });
    if (!origin) return new Response(null, { status: 403 });

    const text = await req.text();
    if (text.length > MAX_BODY) return new Response(null, { status: 413, headers: cors(origin) });
    let body: unknown;
    try { body = JSON.parse(text); } catch { return new Response(null, { status: 400, headers: cors(origin) }); }
    const row = parseEvent(body);
    if (!row) return new Response(null, { status: 400, headers: cors(origin) });

    env.EVENTS.writeDataPoint({ blobs: [row.name, row.label, row.path, row.from], doubles: [1], indexes: [row.name] });
    return new Response(null, { status: 204, headers: cors(origin) });
  },
};
