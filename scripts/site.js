// portfolio/scripts/site.js — the portfolio's own site island (THE EDITOR chrome behaviors).
// Loaded render-BLOCKING in <head> (composition root) because the startup redirect must run
// before first paint; everything DOM-facing waits for DOMContentLoaded. Persona and product
// choices live HERE, not in grain: grain ships the mechanisms (app-window, status-bar,
// theme.js, ai-dispatch's data-ai-online), this file wires them to TJ's site.
(() => {
  "use strict";
  if (window.tjSite) return;   // idempotent
  window.tjSite = true;

  // ---- HTTPS guard (BEFORE anything else, and before first paint). GitHub Pages already answers
  // a plain http:// request for tjakoen.github.io with a 301, so on the deployed site this never
  // fires. It is here for the case the site is ever served from a host that does not redirect for
  // us, and it is a correctness guard rather than a security control: by the time this line runs
  // the page has already travelled over the wire in the clear, so the only thing it buys is that
  // every subsequent request goes out encrypted. Local development is exempt, otherwise the dev
  // server on port 3000 would bounce to an https origin that nothing is listening on.
  const insecure = location.protocol === "http:";
  const localHost = /^(localhost|127\.0\.0\.1|\[?::1\]?|.*\.local)$/i.test(location.hostname)
    || /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(location.hostname)
    || !location.hostname.includes(".");
  if (insecure && !localHost) {
    // Port 80 is the http default and must be dropped rather than carried over to the https URL.
    // Any other explicit port is kept, because a host that picked one is the only thing that knows
    // whether it also listens for TLS there.
    const target = location.port === "80" ? location.hostname : location.host;
    location.replace("https://" + target + location.pathname + location.search + location.hash);
    return;
  }

  const KEY = { startup: "tj.welcome-startup", lastPage: "tj.last-page", chat: "tj.chat", term: "tj.terminal" };
  const store = (() => { try { return window.localStorage; } catch { return null; } })();
  const get = (k) => { try { return store && store.getItem(k); } catch { return null; } };
  const put = (k, v) => { try { if (store) store.setItem(k, v); } catch { /* private mode */ } };
  const del = (k) => { try { if (store) store.removeItem(k); } catch { /* private mode */ } };
  const hasDeskCookie = () => document.cookie.split(";").some((cookie) => cookie.trim().startsWith("desk_session="));
  let rememberDesk = false;
  try {
    rememberDesk = hasDeskCookie() && sessionStorage.getItem("desk-consent") !== "deny" &&
      sessionStorage.getItem("desk-history-scope") !== "tab";
    sessionStorage.setItem("desk-history-scope", rememberDesk ? "device" : "tab");
  } catch { /* private mode */ }
  const deskStore = () => rememberDesk && hasDeskCookie() ? store : sessionStorage;
  const getDesk = (key) => { try { return deskStore()?.getItem(key) ?? null; } catch { return null; } };
  const putDesk = (key, value) => { try { deskStore()?.setItem(key, value); } catch { /* private mode */ } };
  let clearing = false;

  // ---- "clear everything" — the full local wipe behind the window Refresh (top-left) and the
  // `clearcache` terminal command. Clears ALL device-local state: localStorage (chat history, notes,
  // open tabs, the welcome setting), sessionStorage (the desk's per-visit arrival/warm flags), and —
  // the heavy one — the browser Cache API + IndexedDB, where WebLLM stores the downloaded model weights
  // (~350MB). So a wipe truly starts clean, model and all.
  async function wipeAll() {
    clearing = true;
    const failures = [];
    document.cookie = "desk_session=; Path=/; SameSite=Lax; Max-Age=0";
    try { window.localStorage?.clear(); } catch { failures.push("local storage"); }
    try { window.sessionStorage?.clear(); } catch { failures.push("session storage"); }
    // WebLLM caches weights in the Cache API (grain webllm.ts); clearing every cache reclaims it.
    try { if (window.caches) { const ks = await caches.keys(); await Promise.all(ks.map((k) => caches.delete(k))); } } catch { failures.push("browser caches"); }
    // Belt-and-suspenders: some MLC builds keep config/wasm in IndexedDB too.
    try {
      if (window.indexedDB && indexedDB.databases) {
        const dbs = await indexedDB.databases();
        const deleted = await Promise.all(dbs.filter((db) => db.name).map((db) => new Promise((resolve) => {
          const request = indexedDB.deleteDatabase(db.name);
          request.onsuccess = () => resolve(true);
          request.onerror = request.onblocked = () => resolve(false);
        })));
        if (deleted.includes(false)) failures.push("browser databases");
      }
    } catch { failures.push("browser databases"); }
    return failures;
  }
  // are-you-sure → wipe → reload. The question is asked in a native <dialog>, not window.confirm:
  // embedded browsers (an app's preview pane, some in-app webviews) suppress window.confirm, so it
  // returns false on its own and the button looks dead. Exposed on window so desk-commands.js's
  // `clearcache` runs the exact same flow. Resolves false on cancel (nothing touched).
  const CLEAR_TITLE = "Start this site fresh?";
  const CLEAR_MSG = "This clears everything the site saved on this device: your chat history, notes, open tabs, theme and welcome setting, and the downloaded AI model. The page then reloads as if it were your first visit, welcome tour included.";
  function askClear() {
    if (typeof HTMLDialogElement !== "function") return Promise.resolve(window.confirm(CLEAR_TITLE + " " + CLEAR_MSG));
    return new Promise((resolve) => {
      // Built from the CRUMB card's own markup and GRAIN's buttons, so the question reads as the
      // same family as the tour cards rather than a one-off box.
      const dlg = document.createElement("dialog");
      dlg.className = "crumb-pop clear-dialog";
      dlg.setAttribute("aria-labelledby", "clear-dialog-title");
      dlg.innerHTML =
        '<form method="dialog" class="clear-dialog__form">' +
        '<div class="crumb-pop__head"><span id="clear-dialog-title" class="crumb-pop__title"></span>' +
        '<button class="crumb-pop__x" value="cancel" aria-label="Cancel">&times;</button></div>' +
        '<div class="crumb-pop__body"><p class="crumb-pop__say"></p></div>' +
        '<div class="crumb-pop__foot"><button class="btn" data-variant="soft" value="cancel" autofocus>Cancel</button>' +
        '<button class="btn" value="clear">Clear and reload</button></div></form>';
      dlg.querySelector(".crumb-pop__title").textContent = CLEAR_TITLE;
      dlg.querySelector(".crumb-pop__say").textContent = CLEAR_MSG;
      dlg.addEventListener("close", () => { resolve(dlg.returnValue === "clear"); dlg.remove(); });
      dlg.addEventListener("click", (ev) => { if (ev.target === dlg) dlg.close("cancel"); });   // backdrop click
      document.body.appendChild(dlg);
      dlg.showModal();
    });
  }
  async function clearEverything() {
    if (!(await askClear())) return false;
    const failures = await wipeAll();
    if (failures.length) {
      clearing = false;
      window.alert(`Reset was incomplete. Could not clear ${failures.join(", ")}. Close other tabs for this site and try again.`);
      return false;
    }
    location.reload();
    return true;
  }
  window.tjClearCache = clearEverything;

  // ---- close every open SSE stream before a hard navigation (BEFORE ai-dispatch.js runs).
  // This site does full-document navigations (no client router), so grain/scripts/ai-dispatch.js's
  // `/stream` EventSource is still connected the instant the browser tears the page down; Chrome
  // aborts that open chunked response mid-flight and logs `net::ERR_INCOMPLETE_CHUNKED_ENCODING`
  // on every navigation — harmless, but it drowns out real console errors. ai-dispatch.js doesn't
  // expose its EventSource instance for a host to close, so wrap the constructor here (site.js runs
  // synchronously in <head>, ahead of ai-dispatch's deferred module script in the body) and close
  // every tracked stream on the way out.
  if (typeof window.EventSource === "function") {
    const NativeEventSource = window.EventSource;
    const liveStreams = new Set();
    window.EventSource = class extends NativeEventSource {
      constructor(...args) {
        super(...args);
        liveStreams.add(this);
        this.addEventListener("error", () => { if (this.readyState === this.CLOSED) liveStreams.delete(this); });
      }
    };
    const closeAllStreams = () => { for (const es of liveStreams) es.close(); liveStreams.clear(); };
    window.addEventListener("pagehide", closeAllStreams);
    window.addEventListener("beforeunload", closeAllStreams);
  }

  // ---- refresh redirect (BEFORE paint): the welcome checkbox fires on every actual REFRESH
  // (F5 / reload), on ANY page — not just "/", and not just the first one this session.
  // CHECKED: refreshing anywhere always re-opens Welcome ("show welcome page on refresh").
  // UNCHECKED (the default): refreshing "/" specifically reopens wherever you last were
  // (a stale/forgotten Welcome tab is more useful jumping forward than sitting blank);
  // refreshing anywhere ELSE is untouched — you're already exactly where you meant to be.
  // A plain NAVIGATE (the pinned Welcome tab, a tab-close fallback, the logo, any link) is
  // NEVER affected by the checkbox — that's an intentional visit, not a refresh, and must not
  // bounce the visitor straight back out. Navigation Timing tells reload from navigate; falls
  // open (treat as navigate) if the API is unavailable.
  const path = location.pathname.replace(/\/+$/, "") || "/";
  const last = get(KEY.lastPage);
  const isReload = (() => {
    try { return performance.getEntriesByType("navigation")[0]?.type === "reload"; } catch { return false; }
  })();
  if (isReload) {
    if (get(KEY.startup) === "on" && path !== "/") { location.replace("/"); return; }
    if (path === "/" && get(KEY.startup) !== "on" && last && last !== "/") { location.replace(last); return; }
  }

  document.addEventListener("DOMContentLoaded", () => {
    // ---- remember the open page (the "reopen where you left off" cache)
    if (path !== "/") put(KEY.lastPage, path);

    // ---- remember the sidebar panel's mode (Chat / Catalog / Notepad) across pages. shell.js owns
    // the switch and does not persist it. This only SAVES the mode: the inline script after the
    // sidebar markup (portfolio-frame.html) restores it before first paint, so a page change never
    // shows Chat for a frame first.
    const MODE_KEY = "portfolio:aside-mode";
    const modeTabs = document.querySelectorAll(".assistant__modes [data-shell-mode]");
    for (const b of modeTabs) b.addEventListener("click", () => {
      try { if (store) store.setItem(MODE_KEY, b.dataset.shellMode === "browse" ? "chat" : b.dataset.shellMode); } catch { /* private mode */ }
    });

    // ---- mobile: the open-tabs strip (grain/scripts/tabs.js) scrolls horizontally with no
    // memory of position; with enough open tabs the active one can render off-screen on load,
    // clipped with no visible cue it's just a scroll away. rAF, not immediate: tabs.js's own
    // render() (also deferred) must land first so `aria-current="page"` actually exists yet.
    // scrollLeft, NOT scrollIntoView, and the reason is not style. scrollIntoView also sets the
    // document's sequential focus navigation starting point to the element it scrolls to, so this
    // one line moved the start of the tab order into the tab strip on every page load. The skip
    // link and the whole window-bar nav sat before it and became unreachable by keyboard: present
    // in the DOM, focusable by script, never reached by Tab. Found on 2026-08-19 while checking
    // that a newly added skip link actually worked, which it did not, for this reason.
    requestAnimationFrame(() => {
      const active = document.querySelector('.tab-bar[data-open-tabs] [aria-current="page"]');
      const strip = active?.closest("[data-open-tabs]");
      if (!active || !strip) return;
      const tab = active.getBoundingClientRect();
      const rail = strip.getBoundingClientRect();
      if (tab.left < rail.left) strip.scrollLeft += tab.left - rail.left;
      else if (tab.right > rail.right) strip.scrollLeft += tab.right - rail.right;
    });

    // ---- the window nav: back / refresh / forward (VS Code-style, our hover color)
    document.querySelector("[data-window-back]")?.addEventListener("click", () => history.back());
    // The window Refresh is the "start clean" control: it wipes ALL local state (incl. the cached AI
    // model) after an are-you-sure, not a plain reload. (A plain reload is still one F5 / Cmd-R away.)
    document.querySelector("[data-window-refresh]")?.addEventListener("click", () => { void clearEverything(); });
    document.querySelector("[data-window-forward]")?.addEventListener("click", () => history.forward());

    // ---- the breadcrumb = the open page's path, as links where it stays in the status bar:
    // every segment navigates to its level (the site name goes home); only the last — the page
    // you're on — stays plain text. Same paths as the explorer tree: one vocabulary.
    const crumb = document.querySelector("[data-breadcrumb]");
    const parts = path === "/" ? ["welcome"] : path.split("/").filter(Boolean);
    if (path === "/" || parts[0] === "legal") {
      const search = document.querySelector(".window-bar__search");
      const searchLabel = search?.querySelector(".window-bar__search-label");
      if (searchLabel) {
        searchLabel.textContent = ["portfolio.tjakoen.com", ...parts].join(" / ");
        search.setAttribute("aria-label", `${searchLabel.textContent}, search the site`);
      }
      if (crumb) crumb.hidden = true;
    } else if (crumb) {
      crumb.replaceChildren();
      const seg = (text, href) => {
        if (crumb.childNodes.length) crumb.appendChild(document.createTextNode(" / "));
        if (!href) return void crumb.appendChild(document.createTextNode(text));
        const a = document.createElement("a"); a.href = href; a.textContent = text;
        crumb.appendChild(a);
      };
      seg("portfolio.tjakoen.com", "/");
      parts.forEach((p, i) => seg(p, i < parts.length - 1 ? "/" + parts.slice(0, i + 1).join("/") : null));
    }

    // ---- the EXPLORER (the file-tree rail) + the APP DOCK below it: mark the open file (and
    // unfold its ancestors — folders ship collapsed) in the tree, and the active app in the dock.
    // The dock uses a PREFIX match for Notes (so /notes/anything keeps it lit — Notes claims a
    // real page + its subpages) and an EXACT match for the rest (Calendar/Mail/About are single
    // pages, no subtree to claim). [data-tree-fill] boxes (if a future folder adds one) still fill
    // from the ⌘K corpus — each added entry is a plain <a>, the tree stays hypermedia.
    const tree = document.querySelector(".file-tree");
    const dock = document.querySelector(".app-dock");
    if (tree || dock) {
      const normed = (h) => (h || "").replace(/\/+$/, "") || "/";
      const markCurrent = () => {
        if (tree) {
          for (const a of tree.querySelectorAll("a.file-tree__file")) {
            if (normed(a.getAttribute("href")) !== path) continue;
            a.setAttribute("aria-current", "page");
            for (let d = a.closest("details"); d; d = d.parentElement && d.parentElement.closest("details"))
              d.setAttribute("open", "");
          }
        }
        if (dock) {
          for (const a of dock.querySelectorAll(".app-dock__item")) {
            const raw = a.getAttribute("href");
            if (raw === null) { a.removeAttribute("aria-current"); continue; }  // an ACTION (the Tour launcher, no href) is never a "current page" — else normed(null)→"/" falsely matches home
            const href = normed(raw);
            const isMatch = href === "/notes"
              ? (path === href || path.startsWith(href + "/"))   // Notes claims its subpages too
              : path === href;                                   // everything else is exact-only
            if (isMatch) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
          }
        }
      };
      markCurrent();
      const fills = tree ? [...tree.querySelectorAll("[data-tree-fill]")] : [];
      if (fills.length) fetch("/search.json").then((r) => r.json()).then(({ pages = [] }) => {
        for (const box of fills) {
          const prefix = normed(box.getAttribute("data-tree-fill"));
          for (const p of pages) {
            const url = normed(p.url);
            if (!url.startsWith(prefix + "/") || box.querySelector(`a[href="${url}"]`)) continue;
            const a = document.createElement("a");
            a.className = "file-tree__file";
            a.href = url;
            a.textContent = url.slice(prefix.length + 1) + ".md";   // the REAL source file's name
            box.appendChild(a);
          }
        }
        markCurrent();
        window.grain?.tabs?.refresh();   // labels may resolve now
      }).catch(() => { /* corpus unreachable → the static tree still navigates */ });
    }

    // ---- the welcome checkbox (functional): checked = "/" always opens Welcome;
    // unchecked (default, unset reads as unchecked) = reopen where you left off.
    const startup = document.querySelector("[data-startup-checkbox]");
    if (startup) {
      startup.checked = get(KEY.startup) === "on";
      startup.addEventListener("change", () => put(KEY.startup, startup.checked ? "on" : "off"));
    }

    // ---- "Dark mode defaults to system": checked = follow the OS. grain/theme.js treats an UNSET
    // grain-color-scheme as `auto` (the OS wins, no forced-override flash), so "defaults to system"
    // IS the auto/unset state. Checked ⇒ setScheme("auto") clears the key; unchecked ⇒ pin the
    // scheme that's showing right now so the OS stops driving it. Drive it through grain's own
    // setScheme (falls back to raw storage if theme.js hasn't attached yet).
    const schemeAuto = document.querySelector("[data-scheme-auto-checkbox]");
    if (schemeAuto) {
      const SCHEME_KEY = "grain-color-scheme";
      const theme = window.grain && window.grain.theme;
      const prefersDark = () => { try { return matchMedia("(prefers-color-scheme: dark)").matches; } catch { return false; } };
      const isAuto = () => theme ? theme.scheme() === "auto" : get(SCHEME_KEY) == null;
      // reflect the LIVE scheme, not just the initial one: the ◐ light/dark toggle (and setScheme from
      // anywhere) forces an explicit scheme, which must un-tick "defaults to system". Without this the
      // box went stale — it stayed ticked while the ◐ button had already pinned a scheme, so it read as
      // broken. grain/theme.js writes data-color-scheme on <html>, so observe THAT as the source of truth.
      const syncBox = () => { schemeAuto.checked = isAuto(); };
      syncBox();
      new MutationObserver(syncBox).observe(document.documentElement, { attributes: true, attributeFilter: ["data-color-scheme"] });
      addEventListener("storage", (e) => { if (e.key === SCHEME_KEY) syncBox(); });   // another tab changed it
      schemeAuto.addEventListener("change", () => {
        if (schemeAuto.checked) {
          if (theme) theme.setScheme("auto"); else del(SCHEME_KEY);
        } else {
          const cur = theme ? theme.scheme() : (get(SCHEME_KEY) || "auto");
          const eff = cur === "auto" ? (prefersDark() ? "dark" : "light") : cur;   // pin what's on screen now
          if (theme) theme.setScheme(eff); else put(SCHEME_KEY, eff);
        }
      });
    }

    // ---- the color scheme button cycles day, night, and system. GRAIN's own
    // [data-toggle-scheme] only flips light and dark, which left following the device reachable
    // only from a checkbox at the foot of the welcome page. A person's click is caught here in the
    // capture phase, before theme.js's delegated listener sees it. A scripted .click() (the desk
    // driving the same button) is not trusted input and falls through to GRAIN's plain toggle, so
    // "switch to dark" from the assistant keeps meaning exactly that.
    const SCHEME_ORDER = ["light", "dark", "auto"];
    const SCHEME_FACE = {
      light: "day",
      dark: "night",
      auto: "system",
    };
    const schemeNow = () => (window.grain && window.grain.theme ? window.grain.theme.scheme() : get("grain-color-scheme") || "auto");
    const paintSchemeButtons = () => {
      const cur = schemeNow();
      const next = SCHEME_ORDER[(SCHEME_ORDER.indexOf(cur) + 1) % SCHEME_ORDER.length];
      for (const btn of document.querySelectorAll("[data-scheme-cycle]")) {
        btn.dataset.schemeFace = cur;
        const label = btn.querySelector("[data-scheme-name]");
        if (label) label.textContent = SCHEME_FACE[cur];
        btn.title = `Color scheme: ${SCHEME_FACE[cur]}. Click for ${SCHEME_FACE[next]}.`;
        btn.setAttribute("aria-label", `Color scheme: ${SCHEME_FACE[cur]}`);
      }
    };
    document.addEventListener("click", (ev) => {
      const btn = ev.target.closest && ev.target.closest("[data-scheme-cycle]");
      if (!btn || !ev.isTrusted || !(window.grain && window.grain.theme)) return;
      ev.stopPropagation();
      const cur = schemeNow();
      window.grain.theme.setScheme(SCHEME_ORDER[(SCHEME_ORDER.indexOf(cur) + 1) % SCHEME_ORDER.length]);
    }, { capture: true });
    paintSchemeButtons();
    new MutationObserver(paintSchemeButtons).observe(document.documentElement, { attributes: true, attributeFilter: ["data-color-scheme"] });

    // ---- offline degradation: if the door never came up (body[data-ai-online="false"], set
    // by ai-dispatch by OUTCOME), the chat composer disables honestly instead of pretending.
    const composer = document.querySelectorAll(".assistant__composer input, .assistant__composer button");
    const applyPresence = () => {
      const off = document.body.dataset.aiOnline === "false";
      for (const el of composer) {
        el.disabled = off;
        if (off && el.matches("input")) el.placeholder = "The desk is offline";
      }
      // A failed client import cannot mount Browse. Keep the static navigation notice available.
      // The server door can reconnect, so its composer follows the current presence state instead.
      if (off && document.body.dataset.aiTransport === "client") document.body.dataset.desk = "offline";
    };
    new MutationObserver(applyPresence).observe(document.body, { attributes: true, attributeFilter: ["data-ai-online"] });
    applyPresence();

    // ---- persistent chat + terminal across navigation (this is an MPA: each page is a fresh
    // document, so the desk's conversation and its narration would reset on every nav. Restore
    // both from the tab unless the visitor chose to remember the Desk, and save on change — capped so they can't grow unbounded).
    // A `replace` RenderOp swaps a surface NODE (outerHTML), so bind the observer to a STABLE
    // ancestor and re-query the surface each time — otherwise persistence orphans after the first run.
    const flushers = [];                           // synchronous "save NOW" for each persisted surface
    const persist = (ancestorSel, surface, key, cap) => {
      const root = document.querySelector(ancestorSel);
      if (!root) return null;
      const cur = () => root.querySelector(`[data-surface="${surface}"]`);
      const el0 = cur();
      if (!el0) return null;
      const saved = getDesk(key);
      // the frame restores before first paint (portfolio-frame.html) and marks data-restored
      if (saved != null && !el0.hasAttribute("data-restored")) el0.innerHTML = saved;
      // the actual write — shared by the debounced saver AND the flush-on-exit below.
      const flush = () => {
        const el = cur();
        if (!el || clearing) return;
        while (el.children.length > cap) el.removeChild(el.firstElementChild);
        const copy = el.cloneNode(true);
        copy.querySelectorAll("[data-consent-notice], [data-download-choice]").forEach((notice) => notice.remove());
        putDesk(key, copy.innerHTML);
      };
      flushers.push(flush);
      let t = null;
      const save = () => { clearTimeout(t); t = setTimeout(flush, 400); };   // debounce: stream ops mutate rapidly
      new MutationObserver(save).observe(root, { childList: true, subtree: true, characterData: true });
      return el0;
    };
    const chatLog = persist(".app-shell__aside", "chat-log", KEY.chat, 40);
    persist(".app-shell__console", "console", KEY.term, 60);
    // FLUSH before the page tears down: the debounced save is often mid-wait when the desk (or the
    // user) navigates — and typing/streaming keeps resetting it — so without this the chat + terminal
    // vanish on every navigation. pagehide fires on real nav; visibilitychange covers bfcache/mobile.
    const flushAll = () => { for (const f of flushers) f(); };
    window.addEventListener("desk:remember", () => {
      if (!hasDeskCookie()) return;
      rememberDesk = true;
      try { sessionStorage.setItem("desk-history-scope", "device"); } catch { /* private mode */ }
      flushAll();
    });
    window.addEventListener("pagehide", flushAll);
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") flushAll(); });

    // ---- chat: keep the log pinned to the NEWEST message (stick-to-bottom, but yield the moment the
    // visitor scrolls up to read history). Without this a streamed reply lands below the fold and the
    // chat reads as "not scrolling". Runs on load (restored conversation) and on every new bubble/token.
    if (chatLog) {
      const nearBottom = () => chatLog.scrollHeight - chatLog.scrollTop - chatLog.clientHeight < 64;
      let stick = true;
      chatLog.addEventListener("scroll", () => { stick = nearBottom(); });
      new MutationObserver(() => { if (stick) chatLog.scrollTop = chatLog.scrollHeight; })
        .observe(chatLog, { childList: true, subtree: true, characterData: true });
      chatLog.scrollTop = chatLog.scrollHeight;   // land on the newest message on load
    }

    // ---- terminal: once the AI ACTS (grain sets data-acting on the shell during a run), keep the
    // console OPEN so its narration STAYS visible like the chat, instead of collapsing back to the
    // "Terminal ▸" bar and hiding what just happened. grain's own console-open persistence then
    // carries that open state across navigations.
    const actShell = document.querySelector(".app-shell");
    if (actShell) {
      new MutationObserver(() => {
        if (actShell.getAttribute("data-acting") === "true") actShell.setAttribute("data-console-open", "");
      }).observe(actShell, { attributes: true, attributeFilter: ["data-acting"] });
    }

    // ---- the desk greets in the chat (typed). Shared by first load (no stored conversation) and
    // "New chat" (below), which clears the log first. Once greeted it's persisted, so return visits
    // restore it instead of re-greeting.
    const greet = () => {
      if (!chatLog) return;
      const msg = document.createElement("div");
      msg.className = "chat-message"; msg.setAttribute("data-role", "ai"); msg.setAttribute("data-grade", "grain");
      msg.innerHTML = `<span class="chat-message__who">Desk</span><span class="chat-message__body"></span>`;
      chatLog.appendChild(msg);                    // a real .chat-message → the empty-state hides
      const body = msg.querySelector(".chat-message__body");
      // Honest onboarding: only capabilities that actually work (ai/actions.ts's deterministic
      // router + the grounded chat) — no hype, matches VOICE (no dashes in prose).
      const hello = "Hi, I'm the desk. Ask me about TJ, the BREAD stack, or this site, and I'll answer here and think out loud in the terminal. I can also take you somewhere or open the latest note, just ask.";
      let i = 0;
      const tick = () => {                         // lightweight typewriter (the "type" flourish)
        body.textContent = hello.slice(0, ++i);
        if (i < hello.length) setTimeout(tick, 18);
      };
      tick();
    };
    if (chatLog && getDesk(KEY.chat) == null) greet();

    // ---- suggestion chips: seed a per-page starter set; the desk then REPLACES them with contextual
    // follow-ups after each answer (desk-reasoner). A click routes through the SAME one door as the
    // composer (set the input's value, fire the existing Send). The row stays visible all conversation.
    const SUGGEST = {
      // "/" (the welcome hero) is handled by the TRY_THIS operate-the-site rail below, not a topical
      // Q&A row — so it carries no entry here (plan: desk-hero-demo P2a).
      "/bread":    ["Why four layers?", "What is PANTRY?", "Is this stack live?"],
      "/grain":    ["What does 'grain' mean?", "How does the one door work?", "Watch the AI act"],
      "/batch":    ["What is the substrate?", "Why no build step?", "What runs this site?"],
      "/mill":     ["What does MILL do?", "How are the notes rendered?", "Show me a note"],
      "/proof":    ["What is a plan board?", "How does PROOF track work?", "Why plans as files?"],
      "/pantry":   ["What does PANTRY compose?", "How does the app boot?", "What is the composition root?"],
      "/notes":    ["Take me to the flagship note", "How does TJ use AI?", "Why teach with AI?"],
      "/about":    ["How do I reach TJ?", "What's TJ's background?", "Is there a résumé?"],
      "/calendar": ["What's on the calendar?", "How is this site built?", "Who is TJ?"],
      "/mail":     ["How do I reach TJ?", "What is this inbox?", "Who is TJ?"],
    };
    const mkChip = (q) => {
      const b = document.createElement("button");
      b.type = "button"; b.className = "suggest-chip"; b.setAttribute("data-suggest-ask", "");
      b.textContent = q;                                // textContent: never inject markup
      return b;
    };
    const pickSuggest = () => {
      if (SUGGEST[path]) return SUGGEST[path];          // exact, else longest matching prefix
      let best = null;
      for (const key in SUGGEST) {
        if (key !== "/" && path.startsWith(key) && (!best || key.length > best.length)) best = key;
      }
      return best ? SUGGEST[best] : null;
    };
    // The starter chip set: the always-pinned "What can I do here?", the two headline ACTIONS
    // (summarize / open the latest note — both routed deterministically by the desk), then a topical
    // page suggestion. The desk swaps these for contextual follow-ups after each answer (but keeps the
    // pin first). These strings must match the desk's action router (ai/actions.ts).
    const PINNED_CHIP = "What can I do here?";
    // Welcome hero "try this" rail (plan: desk-hero-demo P2a): operate-the-site IMPERATIVES, not
    // generic Q&A. Every one routes deterministically through the desk's action router (ai/actions.ts)
    // so a click makes the desk ACT — filter, archive, draft, deep-link, theme, tour — instead of
    // returning a canned answer. The phrasings are chosen to match routeAction exactly (law #2: the
    // chips are code-authored, the router does the recognizing); keep them in sync with ai/actions.ts.
    const TRY_THIS = [
      "Watch me work",                                // the flagship showcase: the desk pilots the real site
      "Show me the notes about teaching",             // B2 notes-filter
      "Archive everything from BREAD CI",             // B3 mail-archive
      "Tell TJ I want to talk about GRAIN",           // B1 contact field.set
      "Where does TJ talk about teaching with AI?",   // A1 deep-link + A3 citation
      "Make it dark",                                 // A4 theme
      "Take the tour",                                // A2 / CRUMB
    ];
    const setDefaultChips = () => {
      const chips = document.querySelector("[data-suggest-chips]");
      if (!chips) return;
      // The welcome hero shows the operate-the-site rail — one clear set, every chip acts (owner
      // decision). Every OTHER page keeps the pinned "what can I do" + the two headline actions
      // (summarize / open the latest note) + a topical page suggestion.
      const full = path === "/"
        ? TRY_THIS
        : [PINNED_CHIP, "Watch me work", "Summarize this page", ...(pickSuggest() || []).slice(0, 1)];
      chips.replaceChildren(...full.map(mkChip));
    };
    setDefaultChips();

    // Delegate the chip click on the STABLE suggest ROW, not the chips container: the desk replaces
    // that container after each answer (contextual follow-ups), so a listener bound to it would die
    // with the first swap. The row itself is never replaced.
    const suggestRow = document.querySelector(".assistant__suggest");
    if (suggestRow) {
      suggestRow.addEventListener("click", (ev) => {
        const chip = ev.target.closest("[data-suggest-ask]");
        if (!chip) return;
        const input = document.querySelector('[data-surface="chat-input"]');
        const send = document.querySelector('.assistant__composer [data-action="chat.send"][data-from]');
        if (!input || !send) return;
        input.value = chip.textContent;                 // reuse the one door: same path as typing + Send
        send.click();
      });
    }

    // The server demo records engagement on send. The client door records warmth only after
    // the selected model actually loads, so a navigation command cannot trigger a later download.
    const clientDesk = document.body.dataset.aiTransport === "client";
    const markWarm = () => { try { sessionStorage.setItem("desk-warm", "1"); } catch { /* private mode */ } };
    if (!clientDesk) {
      document.addEventListener("click", (ev) => {
        if (ev.target.closest?.('[data-action="chat.send"]')) markWarm();
      });
      document.addEventListener("keydown", (ev) => {
        if (ev.key === "Enter" && ev.target.matches?.('[data-surface="chat-input"]')) markWarm();
      });
    }

    // ---- deep-link autostart: the welcome "Watch me work" card links to "/grain#watch". On arrival,
    // kick the demo through the SAME one door a chip/typed message uses, once the desk door is up. The
    // hash is stripped first so a plain reload doesn't re-trigger. The welcome hero's own desk is
    // collapsed by design (you go to /grain to use it), so this is how that visible card launches it.
    if (location.hash === "#watch") {
      try { history.replaceState(null, "", location.pathname + location.search); } catch { /* no-op */ }
      if (!clientDesk) markWarm();
      let tries = 0;
      const iv = setInterval(() => {
        const door = window.grain && window.grain.door;
        if (door && typeof door.submit === "function") {
          clearInterval(iv);
          if (document.body.dataset.deskMode === "browse") {
            const shell = document.querySelector(".app-shell");
            shell?.removeAttribute("data-aside-hidden");
            shell?.setAttribute("data-aside-open", "true");
            return;
          }
          door.submit("chat.send", "chat-log", { text: "watch me work" });
        } else if (++tries > 80) clearInterval(iv);   // ~16s ceiling, then give up quietly
      }, 200);
    }

    // ---- New chat: clear the conversation + the desk's in-memory turns, re-greet, and restore this
    // page's starter chips. The model itself stays loaded (deskReset only forgets the turns).
    const newChatBtn = document.querySelector("[data-desk-newchat]");
    if (newChatBtn) {
      newChatBtn.addEventListener("click", () => {
        if (chatLog) chatLog.innerHTML = '<p class="assistant__empty">Ask the desk about TJ — or anything on this site. It answers here, and narrates its work in the terminal below.</p>';
        try { deskStore()?.removeItem(KEY.chat); } catch { /* private mode */ }
        if (typeof window.deskReset === "function") window.deskReset();
        greet();                                        // fresh greeting (also re-persists a clean log)
        setDefaultChips();                              // swap the follow-ups back to page starters
      });
    }

    // ---- mobile bottom sheet: grain's scrim handler only closes the RAIL drawer, so a scrim tap
    // (or Escape) wouldn't lower the assistant sheet. Wire those here. The grab bar (.assistant__head)
    // and the FAB (focus-chat) already open/close it through grain's shell.js.
    const shell = document.querySelector(".app-shell");
    if (shell) {
      const closeSheet = () => shell.removeAttribute("data-aside-open");
      const asideToggle = shell.querySelector('[data-shell="aside-toggle"]');
      shell.querySelector(".assistant__close")?.addEventListener("click", (ev) => {
        ev.stopPropagation();
        // on a phone the sheet is opened by attribute, so close it the same way; elsewhere grain's toggle owns it
        const phone = getComputedStyle(document.querySelector(".mobile-nav") || document.body).display === "grid";
        if (phone && shell.hasAttribute("data-aside-open")) closeSheet();
        else asideToggle?.click();
        asideToggle?.focus();
      });
      shell.querySelector(".app-shell__scrim")?.addEventListener("click", closeSheet);
      document.addEventListener("keydown", (ev) => {
        if (ev.key === "Escape" && shell.hasAttribute("data-aside-open")) closeSheet();
      });

      // ---- the phone's bottom nav: Menu slides the rail in or out, and Browse raises or lowers the
      // Browse sheet. Each closes the other first, so only one drawer is ever open. Grain's own
      // Browse tab already opens the sheet in that mode, so Browse presses it rather than repeating it.
      const mobileNav = document.querySelector(".mobile-nav");
      if (mobileNav) {
        for (const link of document.querySelectorAll(".mobile-menu__item")) {
          const href = link.getAttribute("href");
          if (href === "/" ? location.pathname === "/" : location.pathname.startsWith(href)) link.setAttribute("aria-current", "page");
        }
        const railButton = mobileNav.querySelector("[data-mobile-rail]");
        const browseButton = mobileNav.querySelector("[data-mobile-browse]");
        const browseTab = shell.querySelector('[data-shell-mode="browse"]');
        const sync = () => {
          railButton?.setAttribute("aria-expanded", String(shell.getAttribute("data-rail-open") === "true"));
          browseButton?.setAttribute("aria-expanded", String(shell.hasAttribute("data-aside-open")));
        };
        railButton?.addEventListener("click", () => {
          shell.removeAttribute("data-aside-open");
          if (shell.getAttribute("data-rail-open") === "true") shell.removeAttribute("data-rail-open");
          else shell.setAttribute("data-rail-open", "true");
          sync();
        });
        browseButton?.addEventListener("click", () => {
          shell.removeAttribute("data-rail-open");
          if (shell.hasAttribute("data-aside-open")) shell.removeAttribute("data-aside-open");
          else browseTab?.click();
          sync();
        });
        new MutationObserver(sync).observe(shell, { attributeFilter: ["data-aside-open", "data-rail-open"] });
        // Either drawer closes from a visible button too (the Menu head's Close, the Browse sheet's
        // close), and Escape closes the rail the way it already closes the sheet.
        shell.querySelector("[data-mobile-close]")?.addEventListener("click", () => {
          shell.removeAttribute("data-rail-open");
          railButton?.focus();
        });
        document.addEventListener("keydown", (ev) => {
          if (ev.key === "Escape" && shell.getAttribute("data-rail-open") === "true") {
            shell.removeAttribute("data-rail-open");
            railButton?.focus();
          }
        });

        // The third slot: Tour on a top-level page, Back on a page inside a section. The target is
        // the nearest ancestor path the site links to somewhere in the chrome (so /notes/x goes to
        // /notes and /grain/docs/x to /grain/docs), falling back to the first segment. Its label is
        // that link's own text. When the visitor arrived from that very page, Back steps through
        // history instead, so the list comes back where they left it.
        const back = mobileNav.querySelector("[data-mobile-back]");
        const segs = location.pathname.replace(/\/+$/, "").split("/").filter(Boolean);
        if (back && segs.length > 1) {
          const linkFor = (href) => [...document.querySelectorAll(".app-dock__item[href], .mobile-menu__item[href], .app-shell__rail a[href]")]
            .find((a) => a.getAttribute("href").replace(/\/+$/, "") === href);
          let target = "/" + segs[0];
          for (let n = segs.length - 1; n >= 1; n--) {
            const ancestor = "/" + segs.slice(0, n).join("/");
            const found = linkFor(ancestor);
            if (found) { target = ancestor; break; }
          }
          // the dock or Menu's own name for the section when it has one ("Notes"), else the path
          // segment itself, so a file-tree entry such as index.html never becomes the label
          const named = [...document.querySelectorAll(".app-dock__item[href], .mobile-menu__item[href]")]
            .find((a) => a.getAttribute("href").replace(/\/+$/, "") === target);
          const name = ((named?.querySelector(".app-dock__label") || named?.querySelector(":scope > span"))?.textContent || target.split("/").pop().replace(/-/g, " "))
            .trim().toLowerCase();
          back.setAttribute("href", target);
          back.setAttribute("aria-label", `Back to ${name}`);
          const label = back.querySelector("[data-mobile-back-label]");
          if (label) label.textContent = `Back to ${name}`;
          back.addEventListener("click", (ev) => {
            let from = null;
            try { from = document.referrer ? new URL(document.referrer) : null; } catch { /* bad referrer */ }
            if (from && from.origin === location.origin && from.pathname.replace(/\/+$/, "") === target && history.length > 1) {
              ev.preventDefault();
              history.back();
            }
          });
          back.hidden = false;
          const tour = mobileNav.querySelector("[data-crumb-start]");
          if (tour) tour.hidden = true;
        }
        // Tour closes whichever drawer is open before CRUMB starts, so the first card lights the
        // page and the bar rather than a drawer. Capture phase runs ahead of CRUMB's own listener.
        mobileNav.querySelector("[data-crumb-start]")?.addEventListener("click", () => {
          shell.removeAttribute("data-rail-open");
          shell.removeAttribute("data-aside-open");
        }, { capture: true });
      }

      const viewportToggle = shell.querySelector('[data-shell="viewport-toggle"]');
      const terminalToggle = shell.querySelector(".status-bar__terminal");
      if (terminalToggle) {
        const syncTerminal = () => {
          terminalToggle.setAttribute("aria-expanded", String(shell.hasAttribute("data-console-open")));
        };
        syncTerminal();
        new MutationObserver(syncTerminal).observe(shell, { attributeFilter: ["data-console-open"] });
      }

      if (viewportToggle) {
        const viewportLabel = viewportToggle.querySelector("[data-viewport-label]");
        // On a tablet the nav is collapsed, so the page gets the width, and it opens again on
        // desktop, whether the width changed or the preview toggle did. It only follows the width
        // until the visitor uses the collapse button, which grain remembers under its own key.
        const collapseOnTablet = () => {
          let chosen = null;
          try { chosen = localStorage.getItem("grain.shell.rail-collapsed"); } catch { /* private mode */ }
          if (chosen !== null) return;
          // A page that arrives with the rail collapsed on purpose (the /learn map) opts out of following the width.
          if (shell.hasAttribute("data-rail-arrival")) return;
          const tablet = viewportToggle.dataset.viewportName === "tablet";
          if ((shell.getAttribute("data-rail-collapsed") === "true") !== tablet)
            shell.setAttribute("data-rail-collapsed", tablet ? "true" : "false");
        };
        const updateViewportLabel = () => {
          const width = document.body.getBoundingClientRect().width;
          const device = width <= 768 ? "mobile" : width <= 1100 ? "tablet" : "desktop";
          viewportToggle.dataset.viewportName = device;
          if (viewportLabel) viewportLabel.textContent = device;
          viewportToggle.title = `${device} preview. Click to cycle width.`;
          viewportToggle.setAttribute("aria-label", `${device}, cycle preview width`);
          collapseOnTablet();
        };
        updateViewportLabel();
        // remember the preview width for the next page in this tab (restored inline in the frame)
        new MutationObserver(() => {
          try {
            const v = document.body.getAttribute("data-viewport");
            if (v) sessionStorage.setItem("portfolio:viewport", v); else sessionStorage.removeItem("portfolio:viewport");
          } catch { /* private mode */ }
        }).observe(document.body, { attributeFilter: ["data-viewport"] });
        new ResizeObserver(updateViewportLabel).observe(document.body);
        new MutationObserver(updateViewportLabel).observe(document.body, { attributeFilter: ["data-viewport"] });
        viewportToggle.addEventListener("click", () => {
          // Let Grain start its preview cycle from the current width on a tablet.
          if (!document.body.hasAttribute("data-viewport") && viewportToggle.dataset.viewportName === "tablet") {
            document.body.setAttribute("data-viewport", "tablet");
          }
        }, { capture: true });
        let windowWidth = window.innerWidth;
        window.addEventListener("resize", () => {
          if (window.innerWidth === windowWidth) return;
          windowWidth = window.innerWidth;
          if (!document.body.hasAttribute("data-viewport")) return;
          document.body.removeAttribute("data-viewport");
          shell.removeAttribute("data-rail-open");
          closeSheet();
        });
      }

      // ---- a lit surface inside a closed drawer opens that drawer. On a narrow layout the dock
      // lives in the rail and the chat input in the aside sheet, both closed, so a tour step or the
      // desk lighting either one would put the lamp on something off screen. The spotlight marks
      // whatever it lights with .ai-spotlit, so watching for that class covers CRUMB and the desk
      // alike without either one knowing about drawers. A drawer opened this way closes again when
      // the lamp moves outside it or goes out, so the page is left the way the visitor had it.
      const narrow = () => matchMedia("(max-width: 768px)").matches || document.body.getBoundingClientRect().width <= 768;
      let autoOpened = null;   // "rail" | "aside" | null
      const closeAuto = () => {
        if (autoOpened === "rail") shell.removeAttribute("data-rail-open");
        if (autoOpened === "aside") closeSheet();
        autoOpened = null;
      };
      const reveal = (el) => {
        const drawer = el.closest(".app-shell__rail") ? "rail" : el.closest(".app-shell__aside") ? "aside" : null;
        if (autoOpened && autoOpened !== drawer) closeAuto();
        if (!drawer || !narrow()) return;
        const open = drawer === "rail" ? shell.getAttribute("data-rail-open") === "true" : shell.hasAttribute("data-aside-open");
        if (open) return;
        if (drawer === "rail") shell.setAttribute("data-rail-open", "true");
        else shell.setAttribute("data-aside-open", "");
        autoOpened = drawer;
        // the drawer slides in; once it lands, bring the surface into view and let the lamp follow
        setTimeout(() => { el.scrollIntoView({ block: "center" }); window.dispatchEvent(new Event("resize")); }, 320);
      };
      new MutationObserver((records) => {
        for (const r of records) {
          const was = (r.oldValue || "").includes("ai-spotlit");
          const is = r.target.classList.contains("ai-spotlit");
          if (is && !was) return reveal(r.target);
        }
        if (autoOpened && !document.querySelector(".ai-spotlit")) closeAuto();
      }).observe(document.body, { subtree: true, attributes: true, attributeFilter: ["class"], attributeOldValue: true });
    }

    // ---- the toast favicon follows the theme. A browser renders a favicon in isolation, so it
    // cannot read the page's custom properties itself. Instead the icon is redrawn from the live
    // tokens whenever the flavor or the colour scheme changes: the crust takes the accent, the
    // crumb takes the raised paper, and the prompt takes the ink.
    const root = document.documentElement;
    const tok = (name, fallback) => getComputedStyle(root).getPropertyValue(name).trim() || fallback;
    const paintFavicon = () => {
      const svg = toastSvg(tok("--color-accent", "#854F0B"), tok("--paper-2", "#FAC775"), tok("--ink", "#633806"));
      let link = document.querySelector('link[rel="icon"]');
      if (!link) {
        link = document.createElement("link");
        link.rel = "icon"; link.type = "image/svg+xml";
        document.head.appendChild(link);
      }
      link.href = "data:image/svg+xml," + encodeURIComponent(svg);
    };
    paintFavicon();
    new MutationObserver(paintFavicon).observe(root, { attributes: true, attributeFilter: ["data-theme", "data-color-scheme"] });
    matchMedia("(prefers-color-scheme: dark)").addEventListener("change", paintFavicon);
  });

  // The A5 toast slice, drawn as a ten-by-ten grid of round dots so it shares the Braille look of the
  // homepage baguette while staying coarse enough to read at 16 pixels: c is crust, m is crumb, and
  // i is the ink of the prompt on the crumb.
  function toastSvg(crust, crumb, ink) {
    const grid = ["..cccccc..", ".cmmmmmmc.", "cmmmmmmmmc", "cmmmmmmmmc", ".cmimmmmc.", ".cmmimmmc.", ".cmimmmmc.", ".cmmmiiic.", ".cmmmmmmc.", ".cccccccc."];
    const fill = { c: crust, m: crumb, i: ink };
    let dots = "";
    grid.forEach((row, y) => [...row].forEach((k, x) => {
      if (fill[k]) dots += `<circle cx="${x * 3.2 + 1.6}" cy="${y * 3.2 + 1.6}" r="1.45" fill="${fill[k]}"/>`;
    }));
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">${dots}</svg>`;
  }
})();
