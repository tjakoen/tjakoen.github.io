// portfolio/scripts/analytics-report.js: turns the published /analytics.json snapshot into the numbers
// and the plain-words findings the /analytics page draws. Pure, so a test can run it without a browser.
// Served at /site/.
const TITLES = {
  ant_open: ["Ant game opened", "people who started the Nest"],
  quest_open: ["Learn quest opened", null],
  quest_stop: ["Learn stop finished", null],
  map_zoom: ["Learn map zoomed", "once per visit"],
  resume_download: ["Résumé downloaded", null],
  mail_click: ["Email link clicked", null],
  contact_reason: ["Reason picked on Contact", null],
  contact_send: ["Message started on Contact", "opens the visitor's mail app"],
  outbound: ["Outbound link clicked", null],
};
const DAY_MS = 86_400_000;
const day = (iso) => Date.parse(iso + "T00:00:00Z");
const iso = (ms) => new Date(ms).toISOString().slice(0, 10);
const pct = (a, b) => (b > 0 ? Math.round((a / b) * 100) : null);
// Change against the week before, or null when there was nothing before to compare with.
const delta = (now, before) => (before > 0 ? Math.round(((now - before) / before) * 100) : null);

export function buildReport(data, today = new Date().toISOString().slice(0, 10)) {
  const rows = Array.isArray(data.events) ? data.events : [];
  const t0 = day(today);
  const by = new Map();
  const daily = Array.from({ length: 30 }, () => 0);
  for (const r of rows) {
    let e = by.get(r.name);
    if (!e) by.set(r.name, (e = { name: r.name, total: 0, last7: 0, prev7: 0, days: Array.from({ length: 30 }, () => 0), labels: new Map() }));
    e.total += r.n;
    const age = Math.round((t0 - day(r.day)) / DAY_MS);
    if (age >= 0 && age < 7) e.last7 += r.n;
    else if (age >= 7 && age < 14) e.prev7 += r.n;
    if (age >= 0 && age < 30) { e.days[29 - age] += r.n; daily[29 - age] += r.n; }
    if (r.label) e.labels.set(r.label, (e.labels.get(r.label) ?? 0) + r.n);
  }
  const get = (name) => by.get(name) ?? { total: 0, last7: 0, prev7: 0 };
  const pages = Object.entries(data.paths ?? {}).map(([path, n]) => ({ path, n })).sort((a, b) => b.n - a.n);
  const notes = pages.filter((p) => p.path.startsWith("/notes/") && p.path !== "/notes/");

  const features = [...by.values()].sort((a, b) => b.last7 - a.last7 || b.total - a.total).map((e) => {
    const [title, hint] = TITLES[e.name] ?? [e.name.replaceAll("_", " "), null];
    const top = [...e.labels.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([l, n]) => `${l} (${n})`).join(", ");
    return { name: e.name, title, detail: top || hint || "", days: e.days, last7: e.last7, total: e.total, change: delta(e.last7, e.prev7) };
  });

  const contactViews = data.paths?.["/mail/"] ?? 0;
  const reason = get("contact_reason").total, send = get("contact_send").total;
  const steps = [["Opened Contact", contactViews, null], ["Picked a reason", reason, pct(reason, contactViews)], ["Started a message", send, pct(send, reason)]];
  const max = Math.max(1, ...steps.map((s) => s[1]));
  const funnel = steps.map(([label, n, rate]) => ({ label, n, rate, pct: (n / max) * 100 }));

  const srcMap = new Map();
  for (const r of rows) if (r.from) srcMap.set(r.from, (srcMap.get(r.from) ?? 0) + r.n);
  const sources = [...srcMap.entries()].sort((a, b) => b[1] - a[1]).map(([from, n]) => ({ from, n }));

  const week = (key) => [...by.values()].reduce((s, e) => s + e[key], 0);
  const contactActions = (k) => get("resume_download")[k] + get("mail_click")[k] + get("contact_send")[k];
  const card = (label, value, now, before, sub) => ({ label, value, change: now === undefined ? null : delta(now, before), sub });

  // Findings in plain words, each one something a person could act on.
  const insights = [];
  if (pages[0]) insights.push({ kind: "good", text: `${pages[0].path} is the most read page, with ${pages[0].n.toLocaleString("en-US")} views.` });
  if (notes.length > 6) {
    const low = notes.filter((p) => p.n < 10);
    if (low.length) insights.push({ kind: "warn", text: `${low.length} of ${notes.length} notes have under 10 views. The weakest is ${low.at(-1).path}.` });
  }
  if (contactViews >= 20 && funnel[1].rate !== null && funnel[1].rate < 10) insights.push({ kind: "warn", text: `Only ${funnel[1].rate}% of people who open Contact pick a reason. The letters may not be inviting a reply.` });
  if (funnel[1].rate !== null && funnel[1].rate >= 10) insights.push({ kind: "good", text: `${funnel[1].rate}% of people who open Contact pick a reason.` });
  for (const f of features) if (f.last7 === 0 && f.total > 0) insights.push({ kind: "warn", text: `${f.title} has gone quiet: ${f.total} all time, none in the last 7 days.` });
  const rising = features.filter((f) => f.change !== null && f.change >= 50 && f.last7 >= 3)[0];
  if (rising) insights.push({ kind: "good", text: `${rising.title} is up ${rising.change}% on the week before.` });
  if (sources[0]) insights.push({ kind: "info", text: `The ?from=${sources[0].from} links brought the most events (${sources[0].n}).` });
  if (rows.length === 0) insights.push({ kind: "info", text: "No usage events yet. Page views are live, but the ant game, Learn and the contact steps appear once the events Worker has taken some traffic." });

  return {
    asOf: data.pulledAt ?? "unknown",
    hasEvents: rows.length > 0,
    cards: [
      card("Visits", (data.visits ?? 0).toLocaleString("en-US"), undefined, 0, "all time"),
      card("Page views", pages.reduce((s, p) => s + p.n, 0).toLocaleString("en-US"), undefined, 0, "all time"),
      card("Events", String(week("last7")), week("last7"), week("prev7"), "last 7 days"),
      card("Ant game opens", String(get("ant_open").last7), get("ant_open").last7, get("ant_open").prev7, "last 7 days"),
      card("Learn quests opened", String(get("quest_open").last7), get("quest_open").last7, get("quest_open").prev7, "last 7 days"),
      card("Contact actions", String(contactActions("last7")), contactActions("last7"), contactActions("prev7"), "last 7 days"),
    ],
    trend: { days: daily, from: iso(t0 - 29 * DAY_MS), to: today },
    funnel,
    features,
    insights,
    top: pages.slice(0, 10),
    bottom: notes.length > 6 ? notes.slice(-6).reverse() : [],
    sources,
  };
}
