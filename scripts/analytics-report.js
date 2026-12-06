// portfolio/scripts/analytics-report.js: turns the published /analytics.json snapshot into the numbers
// the /analytics page draws. Pure, so a test can run it without a browser. Served at /site/.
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
const day = (iso) => Date.parse(iso + "T00:00:00Z");

export function buildReport(data, today = new Date().toISOString().slice(0, 10)) {
  const rows = Array.isArray(data.events) ? data.events : [];
  const t0 = day(today);
  const by = new Map();
  for (const r of rows) {
    let e = by.get(r.name);
    if (!e) by.set(r.name, (e = { name: r.name, total: 0, last7: 0, days: new Array(30).fill(0), labels: new Map() }));
    e.total += r.n;
    const age = Math.round((t0 - day(r.day)) / 86_400_000);
    if (age >= 0 && age < 7) e.last7 += r.n;
    if (age >= 0 && age < 30) e.days[29 - age] += r.n;
    if (r.label) e.labels.set(r.label, (e.labels.get(r.label) ?? 0) + r.n);
  }
  const total = (name) => by.get(name)?.total ?? 0;
  const pages = Object.entries(data.paths ?? {}).map(([path, n]) => ({ path, n })).sort((a, b) => b.n - a.n);
  const notes = pages.filter((p) => p.path.startsWith("/notes/") && p.path !== "/notes/");

  const features = [...by.values()].sort((a, b) => b.total - a.total).map((e) => {
    const [title, hint] = TITLES[e.name] ?? [e.name.replaceAll("_", " "), null];
    const top = [...e.labels.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([l, n]) => `${l} ${n}`).join(", ");
    return { name: e.name, title, detail: top || hint || "", days: e.days, last7: e.last7, total: e.total };
  });

  // The path to a message: Contact page views, then a reason picked, then a message started.
  const contactViews = data.paths?.["/mail/"] ?? 0;
  const steps = [["Opened Contact", contactViews], ["Picked a reason", total("contact_reason")], ["Started a message", total("contact_send")]];
  const max = Math.max(1, ...steps.map((s) => s[1]));
  const funnel = steps.map(([label, n]) => ({ label, n, pct: (n / max) * 100 }));

  const srcMap = new Map();
  for (const r of rows) if (r.from) srcMap.set(r.from, (srcMap.get(r.from) ?? 0) + r.n);
  const sources = [...srcMap.entries()].sort((a, b) => b[1] - a[1]).map(([from, n]) => ({ from, n }));

  return {
    asOf: data.pulledAt ?? "unknown",
    hasEvents: rows.length > 0,
    cards: [
      [data.visits ?? 0, "visits, all time"],
      [pages.reduce((s, p) => s + p.n, 0), "page views, all time"],
      [total("ant_open"), "ant game opens"],
      [total("quest_open"), "Learn quests opened"],
      [total("resume_download") + total("mail_click") + total("contact_send"), "contact actions"],
    ],
    funnel,
    features,
    top: pages.slice(0, 10),
    bottom: notes.length > 6 ? notes.slice(-6).reverse() : [],
    sources,
  };
}
