// portfolio/analytics.test.ts — the status-bar view counts baked in at build time.
import { test, expect, describe } from "bun:test";
import { writeFileSync } from "node:fs";
import { injectViews, viewsLabel, formatCount, shortDate, hasCounts, load, parseAnalytics, type AnalyticsData } from "./analytics.ts";

const DATA: AnalyticsData = {
  visits: 1204,
  paths: { "/": 900, "/notes/ten-times-zero/": 412, "/about/": 3 },
  pulledAt: "2026-08-11",
};

// the frame's span, exactly as portfolio-frame.html ships it
const SPAN = `<span class="status-bar__views" data-views></span>`;
const bar = (extra = "") =>
  `<footer class="status-bar"><span class="status-bar__spacer"></span>${SPAN}${extra}</footer>`;

describe("formatCount", () => {
  test("thousands separators, no k-rounding", () => {
    expect(formatCount(0)).toBe("0");
    expect(formatCount(42)).toBe("42");
    expect(formatCount(1204)).toBe("1,204");
    expect(formatCount(1234567)).toBe("1,234,567");
  });
});

describe("shortDate", () => {
  test("an ISO day becomes a compact day + month", () => {
    expect(shortDate("2026-08-11")).toBe("11 Aug");
    expect(shortDate("2026-01-01")).toBe("1 Jan");
    expect(shortDate("2026-12-31")).toBe("31 Dec");
  });

  // parsed by hand precisely so the rendered day cannot shift west of Greenwich
  test("the day is taken literally, never shifted by a timezone", () => {
    expect(shortDate("2026-03-01")).toBe("1 Mar");
  });

  test("junk or missing yields nothing, so the suffix is simply dropped", () => {
    expect(shortDate(undefined)).toBe("");
    expect(shortDate("")).toBe("");
    expect(shortDate("11 Aug 2026")).toBe("");
    expect(shortDate("2026-13-01")).toBe("");
  });
});

describe("viewsLabel", () => {
  test("a page with its own count → the site total, the page's views, and the snapshot date", () => {
    expect(viewsLabel("/notes/ten-times-zero", DATA)).toBe("1,204 visits · 412 views here · as of 11 Aug");
  });

  test("the path is canonicalized, so /x, /x/ and /x// are the same page", () => {
    const want = "1,204 visits · 412 views here · as of 11 Aug";
    expect(viewsLabel("/notes/ten-times-zero/", DATA)).toBe(want);
    expect(viewsLabel("/notes/ten-times-zero//", DATA)).toBe(want);
  });

  test("root canonicalizes to / and keeps its own count", () => {
    expect(viewsLabel("/", DATA)).toBe("1,204 visits · 900 views here · as of 11 Aug");
  });

  test("a page with no entry yet → the site total ALONE, never '0 views here'", () => {
    const label = viewsLabel("/notes/brand-new", DATA);
    expect(label).toBe("1,204 visits · as of 11 Aug");
    expect(label).not.toContain("0 views");
  });

  // "since last deploy" would claim the counts reset each build; they are cumulative
  test("the date is worded as a snapshot, not as a period the counts cover", () => {
    const label = viewsLabel("/", DATA);
    expect(label).toContain("as of");
    expect(label).not.toContain("since");
  });

  test("an unusable pulledAt drops the suffix rather than rendering junk", () => {
    const noDate: AnalyticsData = { visits: 5, paths: { "/": 2 }, pulledAt: "" };
    expect(viewsLabel("/", noDate)).toBe("5 visits · 2 views here");
  });

  test("no data at all → empty, so the span collapses", () => {
    expect(viewsLabel("/", null)).toBe("");
  });

  // a count of one is the NORMAL case on a young page, not an edge case
  test("a count of one reads singular on both halves", () => {
    const one: AnalyticsData = { visits: 1, paths: { "/grain/": 1 }, pulledAt: "2026-08-11" };
    expect(viewsLabel("/grain", one)).toBe("1 visit · 1 view here · as of 11 Aug");
  });

  test("two stays plural", () => {
    const two: AnalyticsData = { visits: 2, paths: { "/grain/": 2 }, pulledAt: "2026-08-11" };
    expect(viewsLabel("/grain", two)).toBe("2 visits · 2 views here · as of 11 Aug");
  });
});

describe("injectViews", () => {
  test("fills the frame's empty span", () => {
    expect(injectViews(bar(), "/about", DATA))
      .toContain(`data-views>1,204 visits · 3 views here · as of 11 Aug</span>`);
  });

  test("no data → the document is returned byte-identical", () => {
    const html = bar();
    expect(injectViews(html, "/about", null)).toBe(html);
  });

  test("no-op on a document without the span (a fragment, a raw .md response)", () => {
    const frag = `<div class="console__feed">acting…</div>`;
    expect(injectViews(frag, "/ui/stream", DATA)).toBe(frag);
  });

  test("idempotent — a filled span is not filled again", () => {
    const once = injectViews(bar(), "/about", DATA);
    expect(injectViews(once, "/about", DATA)).toBe(once);
    expect((once.match(/data-views/g) ?? []).length).toBe(1);
  });

  test("only the views span is touched — the rest of the bar is untouched", () => {
    const extra = `<a class="status-bar__contact" href="/mail">Contact</a>`;
    expect(injectViews(bar(extra), "/about", DATA)).toContain(extra);
  });
});

describe("parseAnalytics", () => {
  test("the pulled shape passes", () => {
    expect(parseAnalytics(DATA)).toEqual(DATA);
  });

  test("a snapshot from a JSON file or a fetch is the same value, not a class", () => {
    expect(parseAnalytics(JSON.parse(JSON.stringify(DATA)))).toEqual(DATA);
  });

  test("no visits, no paths, a null, an array or a string is rejected", () => {
    expect(parseAnalytics(null)).toBeNull();
    expect(parseAnalytics(undefined)).toBeNull();
    expect(parseAnalytics({ paths: {} })).toBeNull();
    expect(parseAnalytics({ visits: 5 })).toBeNull();
    expect(parseAnalytics({ visits: "5", paths: {} })).toBeNull();
    expect(parseAnalytics({ visits: 5, paths: null })).toBeNull();
    expect(parseAnalytics({ visits: 5, paths: [] })).toBeNull();
    expect(parseAnalytics("not data")).toBeNull();
  });
});

describe("hasCounts", () => {
  test("a real snapshot has visits or paths", () => {
    expect(hasCounts({ visits: 1204, paths: {}, pulledAt: "2026-11-08" })).toBe(true);
    expect(hasCounts({ visits: 0, paths: { "/": 1 }, pulledAt: "2026-11-08" })).toBe(true);
  });

  test("nothing at all is not a snapshot, so no reader renders 0 visits", () => {
    expect(hasCounts(null)).toBe(false);
    expect(hasCounts({ visits: 0, paths: {}, pulledAt: "2026-11-08" })).toBe(false);
  });
});

describe("load", () => {
  test("a missing file is absent data, not a crash (the local case)", () => {
    expect(load("/tmp/definitely-not-here-analytics.json")).toBeNull();
  });

  test("a malformed file is absent data, not a crash — numbers never cost a deploy", () => {
    const p = "/tmp/analytics-malformed.json";
    writeFileSync(p, "{ not json");
    expect(load(p)).toBeNull();
  });

  test("a partial file (no paths) is rejected rather than half-rendered", () => {
    const p = "/tmp/analytics-partial.json";
    writeFileSync(p, JSON.stringify({ visits: 5 }));
    expect(load(p)).toBeNull();
  });

  test("a well-formed file round-trips", () => {
    const p = "/tmp/analytics-good.json";
    writeFileSync(p, JSON.stringify(DATA));
    expect(load(p)).toEqual(DATA);
  });

  test("a file of zeros is treated as no data, so the bar collapses instead of claiming 0 visits", () => {
    const p = "/tmp/analytics-zeros.json";
    writeFileSync(p, JSON.stringify({ visits: 0, paths: {}, pulledAt: "2026-11-08" }));
    expect(load(p)).toBeNull();
  });
});

import { parseEventRows, summarizeEvents } from "./analytics.ts";
describe("usage events", () => {
  const rows = parseEventRows([
    { name: "ant_open", label: "", path: "/", from: "", day: "2026-12-06", n: 3 },
    { name: "ant_open", label: "", path: "/notes/x", from: "linkedin", day: "2026-11-20", n: 2 },
    { name: "contact_reason", label: "hiring", path: "/mail", from: "", day: "2026-12-05", n: 4 },
    { name: "bad", day: "nope", n: 1 },
    { name: "zero", label: "", path: "", from: "", day: "2026-12-01", n: 0 },
  ]);
  test("parseEventRows drops malformed and empty rows", () => expect(rows).toHaveLength(3));
  test("summarizeEvents totals, windows and ranks", () => {
    const [first, second] = summarizeEvents(rows, "2026-12-06");
    expect(first).toMatchObject({ name: "ant_open", total: 5, last7: 3 });
    expect(first.days[29]).toBe(3);
    expect(first.sources).toEqual([{ from: "linkedin", n: 2 }]);
    expect(second).toMatchObject({ name: "contact_reason", total: 4, labels: [{ label: "hiring", n: 4 }] });
  });
});
