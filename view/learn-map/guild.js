/* The adventurer's guild card (plans/quest-map.md, docs/mockups/quest-map/index.html, sections 3 and 8).
   A small HUD at the top right shows the adventurer, the level and the XP bar. It opens the guild card: the character, the XP, the region badges,
   and the save and load controls. A level-up banner announces a new level. A badge page shows one finished region, with the runes collected there
   as its skills and a pointer to the reader's own roadmap page as the evidence.

   Everything is the reader's own and stays in this browser. A save is a small file or a short code, and a badge link carries the same code after the
   # so it never reaches a server. It is self-reported: it shows what the holder says they finished and is not a signed credential.

   This is a classic script that loads after the map's own and the book's, so it reads their globals (QUESTS, REG, PROG, persist, refreshProgress,
   placeYou, renderPanel, draw). The book writes the progress and rune keys that XP is counted from. */
(function () {
  const GUILD_KEY = 'learn.guild.v1', RUNE_KEY = 'learn.runes.v1', OBJECTIVE_KEY = 'learn.objectives.v1', EARNED_KEY = 'learn.earned.v1';
  const XP_TRIAL = 100, XP_RUNE = 25;
  const LEVELS = [{ n: 1, name: 'Newcomer', at: 0 }, { n: 2, name: 'Apprentice', at: 200 }, { n: 3, name: 'Journeyman', at: 600 }, { n: 4, name: 'Adept', at: 1200 }, { n: 5, name: 'Master', at: 2400 }];
  const HUES = ['#4e9a52', '#2f7d33', '#8a8a8a', '#b8442f', '#6b5ca5', '#d79a2b'];
  const OUT = '#2b1d12', GLOW = '#fff2b0';

  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const read = (k) => { try { return JSON.parse(localStorage.getItem(k) || '{}') || {}; } catch { return {}; } };
  const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage may be blocked */ } };
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const h = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };

  /* ---------- the guild's own state: a name, a seed for the face, a pointer to the evidence ---------- */
  const randSeed = () => Array.from({ length: 6 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 32)]).join('');
  let G = read(GUILD_KEY);
  if (!G.seed) { G.seed = randSeed(); G.since = new Date().toISOString().slice(0, 7); write(GUILD_KEY, G); }
  // oxlint-disable-next-line no-control-regex -- stripping control characters from a typed name is the point of this pattern
  const cleanName = (s) => String(s || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 24);
  const cleanUrl = (s) => { s = String(s || '').trim().slice(0, 300); try { const u = new URL(s); return /^https?:$/.test(u.protocol) ? u.href : ''; } catch { return ''; } };

  /* ---------- counting: XP is the trials ticked and the runes collected, nothing else ---------- */
  function stateNow() {
    const progress = {}; QUESTS.forEach((q) => { if (PROG[q.id] && PROG[q.id].size) progress[q.id] = [...PROG[q.id]].sort((a, b) => a - b); });
    return { progress, runes: read(RUNE_KEY) };
  }
  const xpOf = (st) => Object.values(st.progress).reduce((n, a) => n + a.length, 0) * XP_TRIAL + Object.keys(st.runes).length * XP_RUNE;
  const levelOf = (xp) => LEVELS.reduce((cur, l) => (xp >= l.at ? l : cur), LEVELS[0]);
  const nextOf = (lv) => LEVELS.find((l) => l.n === lv.n + 1) || null;
  const regionQuests = (n) => QUESTS.filter((q) => q.region === n);
  const regionDone = (n, st) => { const qs = regionQuests(n); return qs.length > 0 && qs.every((q) => (st.progress[q.id] || []).length >= q.stops.length); };
  const badgeRegions = () => REG.filter((r) => regionQuests(r.n).length);

  /* ---------- the pixels: a character drawn from a seed, and a medallion drawn from a hue ---------- */
  function rng(str) { let a = 0; for (let i = 0; i < str.length; i++) a = (Math.imul(a, 31) + str.charCodeAt(i)) | 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function drawHero(cv, seed) {
    const R = rng(String(seed)), pick = (a) => a[Math.floor(R() * a.length)], ctx = cv.getContext('2d'), s = cv.width / 24;
    const skin = pick(['#f1c8a0', '#d9a273', '#a87048', '#6f4a2f']), hair = pick(['#2b1d12', '#7a4a1e', '#d79a2b', '#b8442f', '#3a5aa5']), cloak = pick(['#6b5ca5', '#b8442f', '#2f7d33', '#2f6fa5']), hat = R() < 0.5;
    const r = (x, y, w, hh, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round((x + 12) * s), Math.round((y + 10) * s), Math.ceil(w * s), Math.ceil(hh * s)); };
    ctx.imageSmoothingEnabled = false; ctx.clearRect(0, 0, cv.width, cv.height);
    r(-4, 2, 8, 9, cloak); r(-3, -3, 6, 5, skin); r(-3, -4, 6, 2, hair);
    if (hat) { r(-5, -5, 10, 1, cloak); r(-3, -8, 6, 3, cloak); r(0, -9, 1, 1, '#d79a2b'); } else { r(-4, -3, 1, 4, hair); r(3, -3, 1, 4, hair); }
    r(-2, -1, 1, 1, OUT); r(1, -1, 1, 1, OUT); r(-1, 1, 2, 1, '#a34a3a'); r(-6, 3, 2, 6, cloak); r(4, 3, 2, 6, cloak); r(-3, 11, 2, 2, OUT); r(1, 11, 2, 2, OUT);
    r(7, 0, 1, 11, '#d79a2b'); r(7, -1, 1, 1, GLOW);
  }
  function drawMedal(cv, hue, on) {
    const ctx = cv.getContext('2d'); ctx.imageSmoothingEnabled = false; const s = cv.width / 16; ctx.clearRect(0, 0, cv.width, cv.height);
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const d = Math.hypot(x - 7.5, y - 7.5); let c = null;
      if (d < 7.6) c = d >= 6 ? OUT : (on ? hue : '#9a948a');
      if (on && d < 6 && (Math.abs(x - 7.5) + Math.abs(y - 7.5) < 3.2)) c = GLOW;
      if (c) { ctx.fillStyle = c; ctx.fillRect(Math.floor(x * s), Math.floor(y * s), Math.ceil(s), Math.ceil(s)); }
    }
  }

  /* ---------- a save is a file or a code, and loading one is checked field by field ---------- */
  const b64 = (str) => btoa(String.fromCharCode(...new TextEncoder().encode(str))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const unb64 = (c) => new TextDecoder().decode(Uint8Array.from(atob(c.replace(/-/g, '+').replace(/_/g, '/')), (ch) => ch.charCodeAt(0)));
  const isRecord = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
  function bundle() { const st = stateNow(); return { v: 2, name: G.name || '', seed: G.seed, since: G.since || '', evidence: G.evidence || '', progress: st.progress, runes: st.runes, objectives: read(OBJECTIVE_KEY), earned: read(EARNED_KEY) }; }
  function parseBundle(text) {
    let o; try { o = JSON.parse(text); } catch { return null; }
    if (!o || ![1, 2].includes(o.v) || !isRecord(o.progress) || !isRecord(o.runes)
      || (o.v === 2 && !isRecord(o.objectives))) return null;
    const progress = {}; QUESTS.forEach((q) => { const a = o.progress[q.id]; if (Array.isArray(a)) { const ok = [...new Set(a.filter((i) => Number.isInteger(i) && i >= 0 && i < q.stops.length))]; if (ok.length) progress[q.id] = ok.sort((x, y) => x - y); } });
    const runes = {}; Object.keys(o.runes).slice(0, 200).forEach((k) => { if (/^[a-z0-9-]{1,80}:[a-z0-9-]{1,80}$/.test(k)) runes[k] = 1; });
    const seed = /^[A-Z0-9]{3,12}$/.test(String(o.seed || '')) ? o.seed : randSeed(), since = /^\d{4}-\d{2}$/.test(String(o.since || '')) ? o.since : '';
    const objectives = o.v === 2 ? Object.fromEntries(Object.entries(o.objectives)
      .filter(([key, beats]) => /^[a-z0-9-]+:\d+$/.test(key) && Array.isArray(beats))
      .map(([key, beats]) => [key, [...new Set(beats.filter((i) => Number.isSafeInteger(i) && i >= 0))]])) : null;
    const earned = {}; if (isRecord(o.earned)) Object.entries(o.earned).forEach(([k, v]) => { if (/^\d{1,2}$/.test(k) && /^\d{4}-\d{2}$/.test(String(v))) earned[k] = v; });
    return { v: o.v, name: cleanName(o.name), seed, since, evidence: cleanUrl(o.evidence), progress, runes, objectives, earned };
  }
  const codeOf = (bd) => b64(JSON.stringify(bd));
  const bundleFromCode = (code) => { try { return parseBundle(unb64(String(code).trim())); } catch { return null; } };
  function applyBundle(bd) {
    QUESTS.forEach((q) => { PROG[q.id] = new Set(bd.progress[q.id] || []); });
    persist(); write(RUNE_KEY, bd.runes);
    if (bd.objectives !== null) write(OBJECTIVE_KEY, bd.objectives);
    write(EARNED_KEY, bd.earned || {});
    G = { name: bd.name, seed: bd.seed, since: bd.since, evidence: bd.evidence, lv: levelOf(xpOf(bd)).n }; write(GUILD_KEY, G);
    refreshProgress(); placeYou(); renderPanel(); draw(); refreshHud();
    window.Book?.refreshSavedProgress();
    /* a loaded save arrives already finished, so its badges are sealed rather than celebrated */
    const st = stateNow(); const fresh = {}; badgeRegions().forEach((r) => { if (regionDone(r.n, st)) fresh[r.n] = 1; }); seal = fresh; sealBadges(fresh);
  }
  const download = (name, text) => { const a = h('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' })); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); };

  /* ---------- the HUD ---------- */
  const css = h('style'); css.textContent = `
.gh { position:absolute; right:52px; top:0; display:flex; align-items:center; gap:.5rem; height:42px; padding:0 .6rem 0 .35rem; background:var(--q-panel); color:var(--q-ink); border:3px solid var(--q-ink); box-shadow:3px 3px 0 var(--q-ink); cursor:pointer; font:700 .7rem ui-monospace,monospace; }
.gh canvas { width:30px; height:30px; image-rendering:pixelated; background:var(--q-ground2); border:2px solid var(--q-ink); }
.gh .gh__t { display:grid; gap:3px; min-width:84px; padding-bottom:4px; text-align:left; } .gh .xpbar { height:8px; }
.gh .gh__lv { white-space:nowrap; }
.xpbar { height:12px; border:2px solid var(--q-ink); background:var(--q-paper); } .xpbar i { display:block; height:100%; width:0; background:repeating-linear-gradient(90deg,var(--q-accent) 0 6px,color-mix(in srgb,var(--q-accent) 65%,var(--q-panel)) 6px 8px); }
.gc { position:fixed; inset:0; z-index:110; display:grid; place-items:center; padding:12px; } .gc[hidden] { display:none; }
.gc__shade { position:absolute; inset:0; background:rgba(20,12,6,.62); }
.gc__box { position:relative; width:min(560px,100%); max-height:92vh; overflow:auto; background:var(--q-paper); color:var(--q-ink); border:3px solid var(--q-ink); box-shadow:6px 6px 0 rgba(0,0,0,.4); padding:1rem; display:grid; gap:.8rem; font:.82rem/1.5 Georgia,serif; }
.gc__box h3 { margin:0; font-size:1.15rem; } .gc__box small { color:var(--q-muted); font:.68rem ui-monospace,monospace; }
.gc__head { display:flex; gap:.9rem; align-items:center; } .gc__head canvas { width:84px; height:84px; image-rendering:pixelated; border:3px solid var(--q-ink); background:var(--q-ground2); flex:0 0 auto; }
.gc__x { position:absolute; right:.6rem; top:.5rem; font:700 1rem ui-monospace,monospace; border:2px solid var(--q-ink); background:var(--q-panel); color:var(--q-ink); cursor:pointer; padding:0 .45rem; }
.gc__row { display:flex; gap:.4rem; flex-wrap:wrap; align-items:center; }
.gc button, .gc input, .gc textarea { font:.72rem ui-monospace,monospace; color:var(--q-ink); border:2px solid var(--q-ink); background:var(--q-panel); padding:.25rem .5rem; } .gc button { cursor:pointer; } .gc button.primary { background:var(--q-accent); color:var(--q-accent-ink); }
.gc input[type=text], .gc input[type=url], .gc textarea { width:100%; box-sizing:border-box; } .gc__row input[type=text], .gc__row input[type=url] { flex:1 1 0; width:auto; min-width:0; }
.gc label { display:grid; gap:.2rem; font:700 .66rem ui-monospace,monospace; letter-spacing:.06em; text-transform:uppercase; color:var(--q-roof); }
.gc__badges { display:grid; grid-template-columns:repeat(auto-fill,minmax(64px,1fr)); gap:.5rem; } .gc__badges button { display:grid; gap:.2rem; justify-items:center; padding:.3rem; font-size:.62rem; text-align:center; }
.gc__badges canvas { width:44px; height:44px; image-rendering:pixelated; } .gc__badges .off { opacity:.55; }
.gc__note { border:2px dashed var(--q-muted); padding:.4rem .6rem; font-size:.78rem; }
.gc__skills { display:flex; gap:.35rem; flex-wrap:wrap; } .gc__skills span { border:2px solid var(--q-line); padding:.1rem .5rem; font:.7rem ui-monospace,monospace; }
.gc__box--badge { width:min(880px,100%); }
.gc__bdg { display:grid; grid-template-columns:minmax(0,290px) minmax(0,1fr); gap:1rem 1.5rem; min-width:0; } .gc__bnote { grid-column:1 / -1; }
.gc__bleft, .gc__bright { display:grid; gap:.8rem; align-content:start; min-width:0; } .gc__bright { padding-left:1.3rem; border-left:2px dashed var(--q-line); }
.gc__badge.gc__bhead { align-items:center; } .gc__bhead h3 { font-size:1.3rem; line-height:1.2; }
.gc__stats { margin:0; display:grid; border:2px solid var(--q-ink); background:var(--q-panel); } .gc__stats > div { display:grid; grid-template-columns:4.6rem minmax(0,1fr); gap:.5rem; align-items:baseline; padding:.35rem .6rem; } .gc__stats > div + div { border-top:2px solid var(--q-line); }
.gc__stats dt { font:700 .6rem ui-monospace,monospace; letter-spacing:.12em; text-transform:uppercase; color:var(--q-roof); } .gc__stats dd { margin:0; font:700 .9rem ui-monospace,monospace; } .gc__stats dd span { font:.7rem ui-monospace,monospace; color:var(--q-muted); font-weight:400; } .gc__stats dd .gc__steps { color:inherit; font:inherit; font-size:.82rem; }
.gc__sec { display:grid; gap:.25rem; } .gc__sec h4, .gc__bright > h4 { margin:0; font:700 .66rem ui-monospace,monospace; letter-spacing:.12em; text-transform:uppercase; color:var(--q-roof); } .gc__sec p { margin:0; } .gc__sub { font:.7rem/1.4 ui-monospace,monospace; color:var(--q-muted); }
.gc__rgroup { display:grid; gap:.35rem; } .gc__rgroup + .gc__rgroup { margin-top:.5rem; } .gc__rgroup h5 { margin:0; font:700 .74rem Georgia,serif; display:flex; justify-content:space-between; gap:.5rem; border-bottom:2px solid var(--q-line); padding-bottom:.15rem; } .gc__rgroup h5 small { font:.62rem ui-monospace,monospace; color:var(--q-muted); }
.gc__rtiles { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:.4rem; }
.gc__rune { display:grid; grid-template-columns:34px minmax(0,1fr); gap:.45rem; align-items:center; text-align:left; padding:.25rem .4rem .25rem .25rem; min-height:44px; border:2px solid var(--q-ink); background:var(--q-panel); box-shadow:2px 2px 0 var(--q-ink); cursor:pointer; } .gc__rune canvas { width:34px; height:34px; image-rendering:pixelated; border:2px solid var(--q-ink); background:var(--q-paper); } .gc__rune span { font:700 .68rem/1.25 ui-monospace,monospace; text-transform:capitalize; overflow-wrap:anywhere; }
.gc__rune:hover, .gc__rune:focus-visible { background:color-mix(in srgb,var(--q-accent) 18%,var(--q-panel)); } .gc__rune[aria-expanded=true] { background:var(--q-accent); color:var(--q-accent-ink); box-shadow:none; transform:translate(2px,2px); } .gc__rune[aria-expanded=true] canvas { background:var(--q-paper); }
.gc__runedetail { display:grid; grid-template-columns:auto minmax(0,1fr); gap:.8rem; padding:.7rem .85rem; border:3px solid var(--q-ink); background:var(--q-panel); box-shadow:4px 4px 0 var(--q-ink); } .gc__runedetail[hidden] { display:none; } .gc__runedetail > canvas { width:64px; height:64px; image-rendering:pixelated; border:3px solid var(--q-ink); background:var(--q-paper); } .gc__runedetail > div { display:grid; gap:.3rem; min-width:0; } .gc__runedetail .gc__rname { font-size:1.1rem; text-transform:capitalize; } .gc__runedetail blockquote { margin:0; font:italic 1.02rem/1.45 Georgia,serif; } .gc__runedetail p { margin:0; font-size:.78rem; } .gc__said { color:var(--q-ink); }
.gc__badge { display:flex; gap:1rem; align-items:flex-start; }
@media (max-width:700px) { .gc__bdg { grid-template-columns:minmax(0,1fr); } .gc__bright { padding-left:0; border-left:0; border-top:2px dashed var(--q-line); padding-top:.8rem; } .gc__runedetail { grid-template-columns:minmax(0,1fr); } .gc__rtiles { grid-template-columns:minmax(0,1fr); } }
/* the badge-earned overlay: bigger than a rune's, with the medal as the thing you look at */
.gc__won { position:fixed; inset:0; z-index:70; display:grid; place-items:center; padding:1rem; }
.gc__won-shade { position:absolute; inset:0; background:color-mix(in srgb,var(--q-ink) 72%,transparent); }
.gc__won-card { position:relative; width:min(100%,44rem); display:grid; grid-template-columns:auto minmax(0,1fr); gap:clamp(.9rem,3vw,1.6rem); align-items:center; padding:clamp(1rem,4vw,1.8rem); background:var(--q-paper); color:var(--q-ink); border:3px solid var(--q-accent); box-shadow:6px 6px 0 var(--q-ink); font:.86rem/1.55 Georgia,serif; text-align:left; }
.gc__won-card small { color:var(--q-muted); font:.68rem ui-monospace,monospace; letter-spacing:.08em; text-transform:uppercase; }
.gc__won-card h3 { margin:.15rem 0 .5rem; font-size:1.35rem; }
.gc__won-card p { margin:0 0 .5rem; }
.gc__won-medal { display:grid; justify-items:center; gap:.35rem; }
.gc__won-medal canvas { width:clamp(96px,18vw,148px); height:auto; image-rendering:pixelated; border:3px solid var(--q-ink); background:var(--q-paper); }
.gc__won-medal span { font:700 .6rem ui-monospace,monospace; letter-spacing:.14em; text-transform:uppercase; color:var(--q-accent); }
.gc__won-card button { font:.72rem ui-monospace,monospace; border:2px solid var(--q-ink); background:var(--q-panel); color:var(--q-ink); padding:.35rem .7rem; min-height:40px; cursor:pointer; }
.gc__won-card button.primary { background:var(--q-accent); color:var(--q-accent-ink); }
@media (max-width:640px) { .gc__won-card { grid-template-columns:minmax(0,1fr); justify-items:center; text-align:center; } }
@media (prefers-reduced-motion:no-preference) { .gc__won-card { animation:wonin .45s cubic-bezier(.2,.9,.3,1) both; } @keyframes wonin { from { transform:translateY(18px) scale(.96); opacity:0; } to { transform:none; opacity:1; } } }
/* Above the questbook (z-index 100): the lessons are where trials get ticked, so that is where a level is won. */
.lvl { position:fixed; left:50%; top:14px; transform:translateX(-50%); z-index:120; display:flex; gap:.7rem; align-items:center; padding:.55rem 1.1rem; background:var(--q-accent); color:var(--q-accent-ink); border:3px solid var(--q-ink); box-shadow:4px 4px 0 var(--q-ink); font:700 .85rem ui-monospace,monospace; letter-spacing:.06em; text-transform:uppercase; animation:lvlpop .5s steps(5) 1; }
.lvl[hidden] { display:none; } @keyframes lvlpop { from { transform:translate(-50%,-40px); } to { transform:translate(-50%,0); } }
@media (prefers-reduced-motion: reduce) { .lvl { animation:none; } }
@media (max-width:860px) { .gh { right:auto; left:50px; } }
`;
  document.head.append(css);

  const hud = h('button', 'gh', '<canvas width="24" height="24" aria-hidden="true"></canvas><span class="gh__t"><span class="gh__lv"></span><span class="xpbar"><i></i></span></span>');
  hud.type = 'button'; hud.setAttribute('aria-haspopup', 'dialog'); hud.title = 'Your guild card';
  const banner = h('div', 'lvl'); banner.hidden = true; banner.setAttribute('role', 'status'); banner.setAttribute('aria-live', 'polite');
  (document.querySelector('.topright') || document.body).prepend(hud); document.body.append(banner);

  function refreshHud() {
    const xp = xpOf(stateNow()), lv = levelOf(xp), nx = nextOf(lv), pct = nx ? Math.round((xp - lv.at) / (nx.at - lv.at) * 100) : 100;
    hud.querySelector('.gh__lv').textContent = 'Lv ' + lv.n + ' · ' + lv.name; hud.querySelector('.xpbar i').style.width = pct + '%';
    hud.setAttribute('aria-label', 'Lv ' + lv.n + ' \u00b7 ' + lv.name + ', ' + xp + ' XP. Open the guild card of ' + (G.name || 'your adventurer'));
    drawHero(hud.querySelector('canvas'), G.name || G.seed);
    return { xp, lv };
  }

  /* ---------- the level-up banner ---------- */
  let bannerT = 0;
  function levelUp(from, to) {
    banner.innerHTML = '<span aria-hidden="true">★</span>Level up · ' + esc(from.name) + ' → ' + esc(to.name) + '<span aria-hidden="true">★</span>';
    banner.hidden = false; clearTimeout(bannerT); bannerT = setTimeout(() => { banner.hidden = true; }, reduced() ? 6000 : 4200);
  }
  function tick() {
    if (document.hidden) return;
    const { xp, lv } = refreshHud(); const had = G.lv || lv.n;
    if (lv.n > had) levelUp(LEVELS[had - 1] || LEVELS[0], lv);
    if (lv.n !== G.lv && (lv.n > (G.lv || 0))) { G.lv = lv.n; write(GUILD_KEY, G); }
    checkBadges();
    return xp;
  }

  /* ---------- dialogs ---------- */
  let dlg = null, opener = null, inerted = [];
  const focusable = () => [...dlg.querySelectorAll('a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])')].filter((n) => !n.hidden && n.getClientRects().length > 0);
  function openDialog(inner, label, trigger = document.activeElement) {
    closeDialog(); opener = trigger; dlg = h('div', 'gc'); dlg.setAttribute('role', 'dialog'); dlg.setAttribute('aria-modal', 'true'); dlg.setAttribute('aria-label', label);
    dlg.innerHTML = '<div class="gc__shade"></div><div class="gc__box"><button class="gc__x" aria-label="Close">×</button>' + inner + '</div>';
    dlg.querySelector('.gc__shade').addEventListener('click', closeDialog); dlg.querySelector('.gc__x').addEventListener('click', closeDialog);
    document.body.append(dlg);
    // A modal has to hold focus and keep the map underneath out of reach. The map is the dialog's
    // sibling, so inert on every other body child is the whole trap, and it is undone on close.
    inerted = Array.from(document.body.children).filter((n) => n !== dlg && !n.inert).map((n) => { n.inert = true; return n; });
    dlg.addEventListener('keydown', (e) => {
      if (e.key !== 'Tab') return;
      const items = focusable(); if (!items.length) return;
      const first = items[0], last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });
    dlg.querySelector('.gc__x').focus(); return dlg;
  }
  function closeDialog() { if (!dlg) return; dlg.remove(); dlg = null; inerted.forEach((n) => { n.inert = false; }); inerted = []; if (opener && opener.focus) opener.focus(); opener = null; }
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && dlg) { e.stopPropagation(); closeDialog(); } }, true);

  const medalCanvas = (n, on) => { const c = h('canvas'); c.width = c.height = 64; drawMedal(c, HUES[(n - 1) % HUES.length], on); return c; };

  function badgeMeaning(r, bd) {
    const st = { progress: bd.progress, runes: bd.runes }, qs = regionQuests(r.n);
    const stops = qs.reduce((n, q) => n + q.stops.length, 0), done = qs.reduce((n, q) => n + (st.progress[q.id] || []).length, 0);
    const first = qs[0], last = qs.at(-1);
    return { stops, done, earned: regionDone(r.n, st), qs,
      means: r.means || `The ${esc(r.name)} stretch of the path.`,
      takes: `Every stop and its trial in the ${qs.length} ${esc(r.name)} quest${qs.length === 1 ? '' : 's'}${first && last && first !== last ? `, from ${esc(first.short)} to ${esc(last.short)}` : ''}.` };
  }
  /* Steps are the Guide's lines, not the chapters: a line you have heard is a step you have taken. The
     lesson files carry the beat counts, so this reads them once per lesson and keeps them. */
  const stepCache = new Map();
  function lessonOf(id) {
    if (!stepCache.has(id)) stepCache.set(id, fetch('lessons/' + encodeURIComponent(id) + '.json').then((r) => (r.ok ? r.json() : null)).catch(() => null));
    return stepCache.get(id);
  }
  async function stepsFor(r, bd) {
    const covered = bd.objectives;
    let total = 0, done = 0;
    for (const q of regionQuests(r.n)) {
      const pairs = q.ls || q.stops.map((_, i) => [q.lesson, (q.li || [])[i]]);
      for (const [lesson, at] of pairs) {
        if (!lesson || at == null) continue;
        const data = await lessonOf(lesson); if (!data) continue;
        const stop = data.stops?.[at]; if (!stop) continue;
        total += stop.beats.length;
        done += (covered[`${lesson}:${at}`] || []).filter((i) => i < stop.beats.length).length;
      }
    }
    return { total, done };
  }
  function fillSteps(node, r, bd) {
    if (!node) return;
    if (bd.objectives === null) {
      node.textContent = 'Step progress is unavailable for this older badge.';
      return;
    }
    stepsFor(r, bd).then(({ total, done }) => {
      if (!node.isConnected) return;
      node.textContent = total ? `${done} of ${total} steps read` : 'no steps recorded yet';
    });
  }
  function badgeBody(bd, r, foreign, canGoBack) {
    const qs = regionQuests(r.n), m = badgeMeaning(r, bd), earned = m.earned;
    const who = bd.name ? esc(bd.name) : 'This adventurer', when = earned && bd.earned?.[r.n] ? esc(monthLabel(bd.earned[r.n])) : '';
    const evidence = bd.evidence ? '<a href="' + esc(bd.evidence) + '" target="_blank" rel="noopener noreferrer">' + esc(bd.evidence) + '</a>' : (foreign ? 'The holder has not linked a roadmap page.' : 'Add the link to your roadmap page on your guild card. Claude Academy badges belong on that page too.');
    return `<div class="gc__bdg">
      <div class="gc__bleft">
        <div class="gc__badge gc__bhead"><canvas width="64" height="64" aria-hidden="true"></canvas><div style="display:grid;gap:.25rem"><h3>Walks the ${esc(r.name)}</h3>
          <small>${earned ? 'Earned' : 'Not earned yet'} · ${who}${when ? ' · ' + when : ''}</small></div></div>
        <dl class="gc__stats">
          <div><dt>Stops</dt><dd>${m.done} of ${m.stops} <span>stops finished</span></dd></div>
          <div><dt>Lines</dt><dd><span class="gc__steps">counting steps…</span></dd></div>
          <div><dt>Runes</dt><dd><span class="gc__rcount">…</span> <span>runes collected</span></dd></div>
        </dl>
        <section class="gc__sec"><h4>What it means</h4><p>${m.means}</p></section>
        <section class="gc__sec"><h4>What it takes</h4><p>${m.takes}${qs[0] ? ` <a href="/learn#quest=${esc(qs[0].id)}" target="_blank" rel="noopener">See the quests</a>` : ''}</p></section>
        <section class="gc__sec"><h4>Evidence</h4><p>${evidence}</p></section>
        <div class="gc__row">${canGoBack ? '<button data-do="back">Back to guild card</button>' : ''}<button class="primary" data-do="copylink">Copy badge link</button><span class="gc__sub" data-linkmsg role="status" aria-live="polite"></span></div>
      </div>
      <section class="gc__bright"><h4>What they learned</h4>
        <p class="gc__sub">Each rune is one idea they collected. Pick one to read it in the Guide's words.</p>
        <div class="gc__runedetail" data-runedetail id="gc-rune-detail" hidden role="region" aria-live="polite"></div>
        <div data-learned><span class="gc__sub">Reading the runes…</span></div>
      </section>
      <div class="gc__note gc__bnote">Issued by the Learn path on portfolio.tjakoen.com. Self-reported. This page rebuilds from the holder's save link and is not a signed credential. The evidence is the roadmap page, so judge the work there.</div></div>`;
  }
  /* The runes the holder collected in this region, drawn as the glyphs the book uses and grouped by quest. Each says what it is, in the
     Guide's own words, and where it was taught. They come from the lesson files, so this waits for those. */
  async function fillLearned(root, r, bd) {
    const groups = [], seen = new Set();
    for (const q of regionQuests(r.n)) {
      const pairs = q.ls || q.stops.map((_, i) => [q.lesson, (q.li || [])[i]]), items = [];
      for (const [i, [lesson, at]] of pairs.entries()) {
        const data = lesson && at != null ? await lessonOf(lesson) : null, stop = data?.stops?.[at];
        for (const rune of stop?.runes || []) {
          const key = `${lesson}:${rune.id}`; if (seen.has(key)) continue; seen.add(key);
          const beat = (stop.beats || []).find((x) => x.section === rune.section && x.quote && String(x.quote).replace(/\s+/g, ' ').includes(String(rune.quote || '').replace(/\s+/g, ' ').slice(0, 24)));
          items.push({ key, id: rune.id, quote: rune.quote || '', said: rune.means || beat?.text || '', where: q.stops[i] || stop.title || '', quest: q, index: i, have: !!bd.runes[key] });
        }
      }
      if (items.length) groups.push({ q, items });
    }
    if (!root.isConnected) return;
    const all = groups.flatMap((g) => g.items), got = all.filter((x) => x.have), host = root.querySelector('[data-learned]'), detail = root.querySelector('[data-runedetail]');
    root.querySelector('.gc__rcount').textContent = all.length ? `${got.length} of ${all.length}` : String(got.length);
    if (!got.length) { host.innerHTML = '<span class="gc__sub">No runes collected yet.</span>'; return; }
    const ink = getComputedStyle(root).getPropertyValue('--q-ink').trim() || '#2b1d12', glyph = (cv, id) => window.Book?.drawRune?.(cv, window.Book.runeIndex(id), ink);
    host.innerHTML = groups.filter((g) => g.items.some((x) => x.have)).map((g) => {
      const mine = g.items.filter((x) => x.have);
      return `<div class="gc__rgroup"><h5>${esc(g.q.short || g.q.title)} <small>${mine.length} of ${g.items.length}</small></h5><div class="gc__rtiles">${mine.map((x) => `<button type="button" class="gc__rune" data-rune="${all.indexOf(x)}" aria-expanded="false" aria-controls="gc-rune-detail"><canvas width="21" height="21" aria-hidden="true"></canvas><span>${esc(x.id.replace(/-/g, ' '))}</span></button>`).join('')}</div></div>`;
    }).join('');
    host.querySelectorAll('[data-rune]').forEach((b) => glyph(b.querySelector('canvas'), all[+b.dataset.rune].id));
    host.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-rune]'); if (!btn) return;
      const x = all[+btn.dataset.rune], open = btn.getAttribute('aria-expanded') === 'true';
      host.querySelectorAll('[data-rune]').forEach((b) => b.setAttribute('aria-expanded', 'false'));
      if (open) { detail.hidden = true; return; }
      btn.setAttribute('aria-expanded', 'true');
      detail.innerHTML = `<canvas width="42" height="42" aria-hidden="true"></canvas><div><small>Rune</small><strong class="gc__rname">${esc(x.id.replace(/-/g, ' '))}</strong>
        <blockquote>${esc(x.quote || 'This rune has no quote recorded.')}</blockquote>${x.said ? `<p class="gc__said"><em>In the Guide's words:</em> ${esc(x.said)}</p>` : ''}
        <p>Taught in <strong>${esc(x.where)}</strong> · ${esc(x.quest.short || x.quest.title)}. <a href="/learn#stop=${esc(x.quest.id)}.${x.index + 1}" target="_blank" rel="noopener">Open that stop</a></p></div>`;
      glyph(detail.querySelector('canvas'), x.id);
      detail.hidden = false; detail.scrollIntoView({ block: 'nearest' });
    });
  }
  /* ---------- a badge, when it is earned ---------- */
  const BADGE_KEY = 'learn.badges.v1';
  const badgeSeal = () => { try { const v = JSON.parse(localStorage.getItem(BADGE_KEY) || 'null'); return v && typeof v === 'object' ? v : null; } catch { return null; } };
  const sealBadges = (map) => { try { localStorage.setItem(BADGE_KEY, JSON.stringify(map)); } catch { /* private mode */ } };
  let seal = badgeSeal();
  if (!seal) { seal = {}; const st = stateNow(); badgeRegions().forEach((r) => { if (regionDone(r.n, st)) seal[r.n] = 1; }); sealBadges(seal); }
  const bookOpen = () => !!document.querySelector('.bk:not([hidden])');
  let wonOpen = false;

  function celebrateBadge(r) {
    const bd = bundle(), m = badgeMeaning(r, bd), st = stateNow();
    const lessons = new Set(m.qs.flatMap((q) => (q.ls ? q.ls.map((x) => x[0]) : [q.lesson])).filter(Boolean));
    const runes = Object.keys(st.runes).filter((k) => lessons.has(k.split(':')[0])).length;
    wonOpen = true;
    const won = h('div', 'gc__won');
    won.innerHTML = `<div class="gc__won-shade"></div><div class="gc__won-card" role="dialog" aria-modal="true" aria-labelledby="gc-won-h">
      <div class="gc__won-medal"><canvas width="64" height="64" aria-hidden="true"></canvas><span>Badge earned</span></div>
      <div><small>Region finished</small><h3 id="gc-won-h">Walks the ${esc(r.name)}</h3>
        <p><strong>What it means.</strong> ${m.means}</p>
        <p><strong>What you did.</strong> <span class="gc__steps">counting steps…</span> · ${m.done} of ${m.stops} stops finished.</p>
        <p><strong>What you carry.</strong> ${runes ? `${runes} rune${runes === 1 ? '' : 's'} collected on the way, one for each idea this badge stands for.` : 'No runes collected yet on the way. They collect as you play each line of a stop.'}</p>
        <div class="gc__row"><button type="button" data-do="view">View badge</button><button type="button" class="primary" data-do="continue">Continue</button></div></div></div>`;
    document.body.append(won);
    drawMedal(won.querySelector('canvas'), HUES[(r.n - 1) % HUES.length], true);
    fillSteps(won.querySelector('.gc__steps'), r, bd);
    const close = () => { won.remove(); wonOpen = false; };
    won.querySelector('.gc__won-shade').addEventListener('click', close);
    won.querySelector('[data-do=continue]').addEventListener('click', close);
    won.querySelector('[data-do=view]').addEventListener('click', () => { close(); openBadge(r, bundle(), false, true); });
    won.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } });
    won.querySelector('[data-do=continue]').focus();
  }
  function checkBadges() {
    if (wonOpen || bookOpen()) return;
    const st = stateNow();
    for (const r of badgeRegions()) {
      if (seal[r.n] || !regionDone(r.n, st)) continue;
      seal[r.n] = 1; sealBadges(seal);
      const earnedAt = read(EARNED_KEY); earnedAt[r.n] = new Date().toISOString().slice(0, 7); write(EARNED_KEY, earnedAt);
      celebrateBadge(r); return;
    }
  }

  /* ---------- the short badge link ----------
     A badge page shows one region, so its link carries only that: the name, the evidence link, the month it was earned, and for each quest
     the holder has touched its finished stops, the lines read and the runes. Quests, lessons and runes are named by a short hash of their
     own ids, never by their place in a list, so reordering the path or adding a quest leaves old links reading correctly; anything a link
     names that the path no longer has is left out. The last two bytes are a checksum, which catches a link that a chat app cut or changed.
     It does not stop anyone writing a link by hand: a static site holds no secret to sign with, and the page says it is self-reported. */
  const BADGE_LINK_VERSION = 4;
  const ints = { w: () => { const b = []; return { b, int(n) { while (n >= 128) { b.push((n % 128) | 128); n = Math.floor(n / 128); } b.push(n); }, str(t) { const u = new TextEncoder().encode(t); this.int(u.length); b.push(...u); } }; } };
  const reader = (bytes) => { let i = 0; const need = () => { if (i >= bytes.length) throw new Error('short'); }; return { int() { let n = 0, m = 1; for (;;) { need(); const c = bytes[i++]; n += (c & 127) * m; if (c < 128) return n; m *= 128; if (m > 2 ** 42) throw new Error('long'); } }, str() { const len = this.int(); if (i + len > bytes.length) throw new Error('short'); const t = new TextDecoder().decode(Uint8Array.from(bytes.slice(i, i + len))); i += len; return t; }, done: () => i === bytes.length }; };
  const checksum = (bytes) => { let a = 1, b = 0; for (const x of bytes) { a = (a + x) % 251; b = (b + a) % 251; } return a * 251 + b; };
  const hash16 = (text) => { let a = 0x811c9dc5; for (const ch of String(text)) { a ^= ch.charCodeAt(0); a = Math.imul(a, 0x01000193); } return (a >>> 0) % 65521; };
  const toB64 = (bytes) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const fromB64 = (c) => Array.from(atob(c.replace(/-/g, '+').replace(/_/g, '/')), (ch) => ch.charCodeAt(0));
  const maskParts = (flags) => { const out = []; for (let at = 0; at < flags.length; at += 28) { let n = 0; flags.slice(at, at + 28).forEach((on, k) => { if (on) n += 2 ** k; }); out.push(n); } return out; };
  const flagsFrom = (reads, length) => { const flags = []; for (let at = 0; at < length; at += 28) { const n = reads(); for (let k = 0; k < 28 && at + k < length; k++) flags.push(Math.floor(n / 2 ** k) % 2 === 1); } return flags; };
  const monthLabel = (ym) => { const [y, m] = String(ym).split('-').map(Number); return ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][m - 1] + ' ' + y; };
  const monthNumber = (ym) => { const m = /^(\d{4})-(\d{2})$/.exec(ym || ''); return m ? (+m[1] - 2000) * 12 + (+m[2] - 1) + 1 : 0; };
  const monthText = (n) => n > 0 ? `${2000 + Math.floor((n - 1) / 12)}-${String(((n - 1) % 12) + 1).padStart(2, '0')}` : '';
  /* a quest's lines, in order, as { lesson, at, lines } so a count can be written for each */
  async function questSteps(q) {
    const out = [];
    for (const [lesson, at] of (q.ls || q.stops.map((_, i) => [q.lesson, (q.li || [])[i]]))) {
      const data = lesson && at != null ? await lessonOf(lesson) : null;
      out.push({ lesson, at, lines: data?.stops?.[at]?.beats?.length || 0, runes: data && lesson ? (data.stops || []).flatMap((st) => (st.runes || []).map((x) => x.id)) : [] });
    }
    return out;
  }
  async function shortBadgeCode(r, bd) {
    const w = ints.w(), quests = regionQuests(r.n);
    w.int(BADGE_LINK_VERSION); w.int(r.n); w.int(monthNumber(bd.earned?.[r.n])); w.str(bd.name || ''); w.str(bd.evidence || '');
    const touched = [];
    for (const q of quests) {
      const steps = await questSteps(q), read = steps.map((x) => (x.lesson && x.at != null ? Math.min((bd.objectives?.[`${x.lesson}:${x.at}`] || []).filter((i) => i < x.lines).length, x.lines) : 0));
      if ((bd.progress[q.id] || []).length || read.some((c) => c > 0)) touched.push({ q, read });
    }
    w.int(touched.length);
    for (const { q, read } of touched) {
      w.int(hash16(q.id)); w.int(q.stops.length);
      maskParts(q.stops.map((_, i) => (bd.progress[q.id] || []).includes(i))).forEach((n) => w.int(n));
      read.forEach((c) => w.int(c));
    }
    const lessons = new Map();
    for (const q of quests) for (const x of await questSteps(q)) if (x.lesson && !lessons.has(x.lesson)) lessons.set(x.lesson, x.runes);
    const got = [...lessons].map(([id, runes]) => [id, runes.filter((rune) => bd.runes[`${id}:${rune}`])]).filter(([, list]) => list.length);
    w.int(got.length);
    got.forEach(([id, list]) => { w.int(hash16(id)); w.int(list.length); list.forEach((rune) => w.int(hash16(rune))); });
    const sum = checksum(w.b); w.b.push(sum >> 8, sum & 255);
    return toB64(w.b);
  }
  /* { why: 'damaged' } for a link that was cut or changed, { why: 'newer' } for one from a later format, otherwise { r, bd } */
  async function badgeFromShort(code) {
    let bytes; try { bytes = fromB64(code); } catch { return { why: 'damaged' }; }
    if (bytes.length < 8 || checksum(bytes.slice(0, -2)) !== (bytes[bytes.length - 2] << 8 | bytes[bytes.length - 1])) return { why: 'damaged' };
    try {
      const rd = reader(bytes.slice(0, -2)), version = rd.int();
      if (version > BADGE_LINK_VERSION) return { why: 'newer' };
      if (version !== BADGE_LINK_VERSION) return { why: 'damaged' };
      const n = rd.int(), r = REG.find((x) => x.n === n), quests = regionQuests(n); if (!r || !quests.length) return { why: 'damaged' };
      const earned = monthText(rd.int()), name = cleanName(rd.str()), evidence = cleanUrl(rd.str());
      const progress = {}, objectives = {}, runes = {};
      for (let k = rd.int(); k > 0; k--) {
        const id = rd.int(), count = rd.int(), q = quests.find((x) => hash16(x.id) === id);
        const flags = flagsFrom(() => rd.int(), count), steps = q ? await questSteps(q) : [];
        const counts = Array.from({ length: count }, () => rd.int());
        if (!q || q.stops.length !== count) continue;                  // the quest changed shape: leave its old numbers out
        const got = flags.map((on, i) => (on ? i : -1)).filter((i) => i >= 0); if (got.length) progress[q.id] = got;
        steps.forEach((x, i) => { const c = counts[i] || 0; if (x.lesson && x.at != null && c > 0) objectives[`${x.lesson}:${x.at}`] = Array.from({ length: Math.min(c, x.lines) }, (_, j) => j); });
      }
      const lessons = new Map();
      for (const q of quests) for (const x of await questSteps(q)) if (x.lesson && !lessons.has(hash16(x.lesson))) lessons.set(hash16(x.lesson), { id: x.lesson, runes: x.runes });
      for (let k = rd.int(); k > 0; k--) {
        const lesson = lessons.get(rd.int()), count = rd.int();
        for (let j = 0; j < count; j++) { const h = rd.int(); const id = lesson?.runes.find((rune) => hash16(rune) === h); if (lesson && id) runes[`${lesson.id}:${id}`] = 1; }
      }
      return rd.done() ? { r, bd: { name, evidence, since: '', seed: 'BADGE', progress, runes, objectives, earned: earned ? { [n]: earned } : {} } } : { why: 'damaged' };
    } catch { return { why: 'damaged' }; }
  }

  function openBadge(r, bd, foreign, backTo = null, notice = '') {
    const back = backTo !== null;
    const d = openDialog(badgeBody(bd, r, foreign, back) + (notice ? `<div class="gc__note" role="status">${esc(notice)}</div>` : ''), 'Badge: Walks the ' + r.name);
    drawMedal(d.querySelector('.gc__badge canvas'), HUES[(r.n - 1) % HUES.length], regionDone(r.n, { progress: bd.progress, runes: bd.runes }));
    fillSteps(d.querySelector('.gc__steps'), r, bd);
    d.querySelector('.gc__box').classList.add('gc__box--badge');
    fillLearned(d, r, bd);
    /* The link is built as the page opens, so the click can copy at once: a browser only lets a copy follow a click directly. */
    /* Someone else's badge already came from a link, so that same address is the one to share. Your own is built from your save. */
    const linkReady = foreign ? Promise.resolve(location.origin + '/learn' + location.hash) : shortBadgeCode(r, bd).then((code) => location.origin + '/learn#b=' + code);
    let link = ''; linkReady.then((l) => { link = l; });
    d.querySelector('[data-do=copylink]')?.addEventListener('click', async (e) => { const btn = e.target; copy(link || await linkReady, btn, 'Link copied', (t) => { const m = d.querySelector('[data-linkmsg]'); if (m) m.textContent = t; }); });
    if (!back) return;
    /* opened from the guild card, so the close button and Escape return to the card rather than
       dropping the reader out to the map */
    const toCard = () => { removeEventListener('keydown', onEsc, true); openCard(backTo); };
    const onEsc = (e) => { if (e.key === 'Escape') toCard(); };
    addEventListener('keydown', onEsc, true);
    d.querySelector('[data-do=back]').addEventListener('click', toCard);
    const cross = d.querySelector('.gc__x'), fresh = cross.cloneNode(true);
    cross.replaceWith(fresh); fresh.addEventListener('click', toCard);
  }
  function copy(text, btn, msg, say) {
    const done = () => { const old = btn.textContent; btn.textContent = msg; setTimeout(() => { btn.textContent = old; }, 1600); say?.(msg + '.'); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, () => window.prompt('Copy this', text)); else window.prompt('Copy this', text);
  }

  const restored = () => { const x = xpOf(stateNow()); return 'Progress restored: ' + levelOf(x).name + ', ' + x + ' XP.'; };
  function openCard(trigger = document.activeElement, notice = '') {
    const { xp, lv } = refreshHud(), nx = nextOf(lv), st = stateNow(), pct = nx ? Math.round((xp - lv.at) / (nx.at - lv.at) * 100) : 100;
    const d = openDialog(`<div class="gc__head"><canvas width="24" height="24" aria-hidden="true"></canvas><div style="display:grid;gap:.15rem"><h3>${esc(G.name || 'Unnamed adventurer')}</h3><div>${esc(lv.name)} · Lv ${lv.n}</div><small>${G.since ? 'Member since ' + esc(G.since) + ' · ' : ''}seed ${esc(G.seed)}</small></div></div>
      <div><small>Experience</small><div class="xpbar" role="img" aria-label="${pct} percent of the way to the next level"><i style="width:${pct}%"></i></div><strong>${xp} XP${nx ? ' · ' + (nx.at - xp) + ' to ' + esc(nx.name) : ' · top level'}</strong></div>
      <div><small>Region badges</small><div class="gc__badges"></div></div>
      <label>Adventurer name<span class="gc__row"><input type="text" data-f="name" maxlength="24" value="${esc(G.name || '')}" placeholder="Name my adventurer" aria-label="Adventurer name"><button data-do="name">Name</button></span></label>
      <label>Link to your roadmap page (the evidence)<span class="gc__row"><input type="url" data-f="evidence" value="${esc(G.evidence || '')}" placeholder="https://you.github.io/roadmap" aria-label="Roadmap page link"><button data-do="evidence">Save link</button></span></label>
      <div class="gc__row"><button class="primary" data-do="savefile">Save file</button><button data-do="savecode">Copy save code</button><button data-do="loadfile">Load file</button><input type="file" accept="application/json,.json" hidden data-f="file"></div>
      <label>Load a save code<span class="gc__row"><input type="text" data-f="code" placeholder="Paste a save code" aria-label="Save code"><button data-do="loadcode">Load</button></span></label>
      <div class="gc__note" data-msg role="status" aria-live="polite">${esc(notice) || 'Progress is saved in this browser. The file or code moves it to another device. It is self-reported and not a signed credential.'}</div>`, 'Guild card', trigger);
    drawHero(d.querySelector('.gc__head canvas'), G.name || G.seed);
    const row = d.querySelector('.gc__badges'), msg = d.querySelector('[data-msg]'), say = (t) => { msg.textContent = t; };
    badgeRegions().forEach((r) => { const on = regionDone(r.n, st), b = h('button', on ? '' : 'off'); b.type = 'button'; b.append(medalCanvas(r.n, on)); b.append(h('span', '', esc(r.name))); b.setAttribute('aria-label', r.name + ' badge, ' + (on ? 'earned' : 'not earned yet')); b.addEventListener('click', () => openBadge(r, bundle(), false, trigger)); row.append(b); });
    const slug = () => (G.name || G.seed).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'adventurer';
    d.addEventListener('click', (e) => {
      const a = e.target.closest('[data-do]')?.dataset.do; if (!a) return;
      if (a === 'name') { G.name = cleanName(d.querySelector('[data-f=name]').value); write(GUILD_KEY, G); refreshHud(); closeDialog(); openCard(trigger); }
      else if (a === 'evidence') { const raw = d.querySelector('[data-f=evidence]').value.trim(), u = cleanUrl(raw); if (raw && !u) { say('That is not a web address. Use one that starts with https://.'); return; } G.evidence = u; write(GUILD_KEY, G); say(u ? 'Evidence link saved.' : 'Evidence link cleared.'); }
      else if (a === 'savefile') { download('grain-quest-' + slug() + '.json', JSON.stringify(bundle(), null, 2)); say('Save file downloaded.'); }
      else if (a === 'savecode') copy(codeOf(bundle()), e.target, 'Save code copied', say);
      else if (a === 'loadfile') d.querySelector('[data-f=file]').click();
      else if (a === 'loadcode') { const bd = bundleFromCode(d.querySelector('[data-f=code]').value); if (!bd) { say('That code did not load. Check that you pasted all of it.'); return; } applyBundle(bd); closeDialog(); openCard(trigger, restored()); }
    });
    /* Enter in a field does what its button beside it does, so a typed name or pasted code does not need a second trip to the mouse. */
    d.addEventListener('keydown', (e) => {
      const field = e.key === 'Enter' && !e.isComposing && e.target.matches?.('input[data-f]') ? e.target.dataset.f : '';
      const action = { name: 'name', evidence: 'evidence', code: 'loadcode' }[field]; if (!action) return;
      e.preventDefault(); d.querySelector(`[data-do=${action}]`).click();
    });
    d.querySelector('[data-f=file]').addEventListener('change', (e) => {
      const f = e.target.files[0]; if (!f) return; if (f.size > 200000) { say('That file is too large to be a save.'); return; }
      f.text().then((t) => { const bd = parseBundle(t); if (!bd) { say('That file did not load. It is not a save from this path.'); return; } applyBundle(bd); closeDialog(); openCard(trigger, restored()); }, () => say('That file could not be read.'));
    });
  }
  hud.addEventListener('click', () => openCard(hud));

  /* a badge link: #badge=<region>.<code> shows that holder's badge page from the code alone, and never touches this browser's own progress */
  async function applyHash() {
    const short = /^#b=([A-Za-z0-9_-]+)$/.exec(location.hash);
    if (short) {
      const got = await badgeFromShort(short[1]);
      if (got.bd) { openBadge(got.r, got.bd, true); return; }
      const text = got.why === 'newer' ? 'This link was made by a newer version of the path than this page. Reload to get the latest, or ask the holder for a fresh link.' : 'The link looks cut off or changed on the way, often by a chat app. Ask the holder to copy it again from their guild card.';
      openDialog(`<div class="gc__badge"><div style="display:grid;gap:.5rem"><h3>This badge link did not open</h3><p style="margin:0">${text}</p></div></div>`, 'Badge link problem');
      return;
    }
    const m = /^#badge=(\d{1,2})\.([A-Za-z0-9_-]+)$/.exec(location.hash); if (!m) return;
    const r = REG.find((x) => x.n === +m[1]), bd = bundleFromCode(m[2]); if (r && bd) openBadge(r, bd, true);
  }
  addEventListener('hashchange', applyHash);

  /* The name of a region that this quest has just finished and whose badge has not been awarded yet, so the book can say so while it is open. */
  const finishedRegion = (questId) => { const st = stateNow(); const r = badgeRegions().find((x) => !seal[x.n] && regionQuests(x.n).some((q) => q.id === questId) && regionDone(x.n, st)); return r ? r.name : ''; };
  window.Guild = { finishedRegion, xp: () => xpOf(stateNow()), level: () => levelOf(xpOf(stateNow())), bundle, codeOf, bundleFromCode, parseBundle, applyBundle, shortBadgeCode, badgeFromShort, open: openCard, LEVELS };
  if (!G.lv) { G.lv = levelOf(xpOf(stateNow())).n; write(GUILD_KEY, G); }
  refreshHud(); setInterval(tick, 700);
  (window.qmReady || Promise.resolve()).then(applyHash);
})();
