// scripts/theme-default.js — the portfolio's first-visit defaults. Loaded render-BLOCKING in <head>
// just before GRAIN's theme-boot.js, so the defaults it writes are what theme-boot paints with.
//
// A first-time visitor gets brioche in light mode. That is written into GRAIN's own storage keys
// once, behind a marker, rather than applied whenever nothing is saved: GRAIN treats the first
// flavor in data-themes as the bare default and clears its key when someone picks it, so a check
// for "nothing saved" would push brioche back onto a visitor who deliberately chose sourdough.
//
// The first visit used to open a light-or-dark question before anything else, then the welcome card on top of it. Two dialogs
// before any content is a poor welcome, so the question is gone and light stays the default: the walk's first card points at the
// light and dark toggle instead, and a visitor who changes it keeps that choice.
//
// The same first visit queues a short CRUMB walk that points at the light and dark toggle. It
// runs once, only where that toggle is on screen, never over a tour that is already running, and
// never under automation, so the end-to-end suite keeps its cold pages.
//
// The welcome tour declares no route on purpose. A visitor who arrives on a shared link to a note
// has to stay on that note, and a tour with a route sends CRUMB to that route
// before its first card. Every surface the walk points at lives in the shell, so it runs anywhere.
(() => {
  "use strict";
  var MARK = "site-defaults-applied";
  var TOUR = "site-welcome-tour";
  try {
    var store = window.localStorage;
    if (!store.getItem(MARK)) {
      if (!store.getItem("grain-theme")) store.setItem("grain-theme", "brioche");
      if (!store.getItem("grain-color-scheme")) store.setItem("grain-color-scheme", "light");
      store.setItem(MARK, "1");
    }
    if (store.getItem(TOUR) || navigator.webdriver) return;
    addEventListener("load", function () {
      try {
        if (!window.crumb || sessionStorage.getItem("crumb:active")) return;
        if (new URLSearchParams(location.search).has("crumb")) return;
        var toggle = document.querySelector('[data-surface="dark-mode"]');
        if (!toggle || !toggle.getClientRects().length) return;
        store.setItem(TOUR, "shown");
        window.crumb.start("welcome", { mode: "demo" });
      } catch { /* a missing tour must never break the page */ }
    });
  } catch { /* no storage (privacy mode): GRAIN's own defaults render, and no tour runs */ }
})();
