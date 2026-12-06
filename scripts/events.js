// portfolio/scripts/events.js: sends the site's usage events to the events Worker (workers/events).
//
// Cloudflare Web Analytics counts page loads and cannot take a custom event, so this is the small
// second channel: window.track(name, label) posts one JSON body with sendBeacon and forgets it. No
// cookie, no storage, no identifier. The Worker keeps the name, the label and the path, nothing else.
// While ENDPOINT is empty, or on a local host, track is a no-op, so a dev session never pollutes the
// numbers. Markup can opt in without script: data-track="name" or data-track="name:label" on any
// element counts its clicks.
(() => {
  "use strict";
  if (window.track) return;
  // Set this to the deployed Worker URL, for example https://portfolio-events.<account>.workers.dev/e
  const ENDPOINT = window.__EVENTS_ENDPOINT__ || "https://portfolio-events.tjakoen-s.workers.dev/e";
  const LOCAL = /^(localhost|127\.0\.0\.1|\[::1\]|.*\.localhost)$/.test(location.hostname);
  const NAME = /^[a-z][a-z0-9_]{1,31}$/;
  const from = new URLSearchParams(location.search).get("from") || "";

  const track = (name, label = "") => {
    if (!ENDPOINT || LOCAL || !NAME.test(name)) return false;
    const body = JSON.stringify({ e: name, l: String(label).slice(0, 64), p: location.pathname.slice(0, 128), f: from.slice(0, 64) });
    try { return navigator.sendBeacon(ENDPOINT, body); } catch { return false; }
  };
  window.track = track;

  document.addEventListener("click", (ev) => {
    const el = ev.target instanceof Element ? ev.target : null;
    if (!el) return;
    const tagged = el.closest("[data-track]");
    if (tagged) {
      const [name, ...rest] = (tagged.getAttribute("data-track") || "").split(":");
      track(name, rest.join(":"));
      return;
    }
    const a = el.closest("a[href]");
    if (!a) return;
    const href = a.getAttribute("href") || "";
    if (href.startsWith("mailto:")) return void track("mail_click");
    if (/\.pdf($|\?)/i.test(href)) return void track("resume_download", href.split("/").pop() || "");
    try {
      const u = new URL(a.href, location.href);
      if (u.origin !== location.origin) track("outbound", u.hostname);
    } catch { /* not a URL */ }
  }, { capture: true });
})();
