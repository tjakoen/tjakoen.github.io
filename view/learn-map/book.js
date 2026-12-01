/* The quest book (plans/quest-map.md, "The lesson book is a quest book"; docs/mockups/quest-map/index.html, section 4).
   A modal over the map, drawn as an open book. The LEFT page is the note itself, fetched from its own page. The RIGHT page is
   the Guide, a pixel wizard standing for the author, with the spoken transcript as dialogue. While a line plays, the phrase it is about lights up
   on the left page, and a rune glows in the margin when a concept is taught.

   There is no audio. The transcript is the voice: each line is timed from its words, the phrase it is about lights up on the left page, and
   the next line follows (plans/harbor-curriculum.md, "The voice").

   This is a classic script that loads after the map's own, so it reads the map's globals (QUESTS, PROG, REG, P, spr, persist, noteHref). Progress is the
   reader's own, kept in this browser, and the lesson book writes the same save the map reads. */
(function () {
  const RUNE_KEY = 'learn.runes.v1';
  const OBJECTIVE_KEY = 'learn.objectives.v1';
  const RUNES = ['0110110|1001001|1000001|0100010|0010100|0001000|0001000', '0001000|0011100|0101010|1001001|0001000|0001000|0001000', '1111111|1000001|1011101|1010101|1011101|1000001|1111111', '0100010|0100010|0111110|0000100|0001000|0010000|0100000', '1001001|0101010|0011100|1111111|0011100|0101010|1001001', '0011100|0100010|1000001|1000001|1000001|0100010|0011100', '1110000|0010000|0011100|0000100|0000111|0000001|0000001', '0001000|0001000|1111111|0001000|0001000|1111111|0001000'];
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const read = (k) => { try { return JSON.parse(localStorage.getItem(k) || '{}'); } catch { return {}; } };
  const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode: progress is simply not kept */ } };
  /* One shape for both sides of a comparison: straight quotes, single spaces, no non-breaking spaces. */
  const squash = (s) => s.replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/ /g, ' ').replace(/\s+/g, ' ');
  const h = (tag, cls, html) => { const n = document.createElement(tag); if (cls) n.className = cls; if (html != null) n.innerHTML = html; return n; };
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  /* ---------- pixel art: the Guide and the runes, whole pixels like the rest of the map ---------- */
  function drawGuide(cv) {
    const c = (k, f) => (typeof P !== 'undefined' && P[k]) || f;
    const s = spr(); const robe = c('castle', '#6a5aa8'), robe2 = c('castle2', '#51438a'), out = c('outline', '#2b1d12');
    s.rect(-4, 3, 8, 8, robe); s.rect(-4, 3, 2, 8, robe2); s.rect(-3, -3, 6, 6, '#e8bf94'); s.rect(-3, 2, 6, 3, '#d9d3c4'); s.rect(-3, -4, 6, 2, robe); s.rect(-2, -8, 4, 4, robe);
    s.set(0, -9, c('amber', '#f5b83d')); s.set(-1, -6, c('glow', '#ffe08a')); s.set(-2, -1, '#2b1d12'); s.set(1, -1, '#2b1d12'); s.rect(-4, -2, 1, 4, out); s.rect(3, -2, 1, 4, out); s.rect(-4, -3, 8, 1, out);
    s.rect(-3, 11, 2, 1, out); s.rect(1, 11, 2, 1, out); s.rect(6, -2, 1, 13, c('trunk', '#7a4d2b')); s.set(6, -3, c('glow', '#ffe08a')); s.outline(out);
    const ctx = cv.getContext('2d'); ctx.imageSmoothingEnabled = false; ctx.clearRect(0, 0, cv.width, cv.height); const sc = cv.width / 24;
    s.blit((x, y, col) => { ctx.fillStyle = col; ctx.fillRect(Math.round((x + 11) * sc), Math.round((y + 10) * sc), Math.ceil(sc), Math.ceil(sc)); }, 0, 0);
  }
  function drawRune(cv, i, col) {
    const ctx = cv.getContext('2d'); ctx.imageSmoothingEnabled = false; ctx.clearRect(0, 0, cv.width, cv.height); const w = cv.width / 7, hh = cv.height / 7;
    RUNES[Math.abs(i) % 8].split('|').forEach((row, y) => [...row].forEach((ch, x) => { if (ch === '1') { ctx.fillStyle = col; ctx.fillRect(Math.round(x * w), Math.round(y * hh), Math.ceil(w), Math.ceil(hh)); } }));
  }
  const runeIndex = (id) => [...id].reduce((a, ch) => a + ch.charCodeAt(0), 0) % 8;
  const inkColor = () => getComputedStyle(document.documentElement).getPropertyValue('--ink').trim() || '#2b2b2b';

  /* ---------- the note on the left page: found, kept as it is, and lit one quote at a time ---------- */
  const noteCache = {};
  async function loadNote(slug) {
    if (noteCache[slug]) return noteCache[slug];
    const q = QUESTS.find((x) => x.id === slug), base = q && !q.draft ? '/notes/' : '/drafts/';
    const html = await (await fetch(base + slug)).text();
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const art = doc.querySelector('article.note');
    if (!art) throw new Error('no article');
    const box = h('div', 'bk__text');
    const title = art.querySelector('h1');
    if (title) box.append(h('h3', '', esc(title.textContent.trim())));
    let past = false;
    for (const el of art.children) {
      if (!past) { if (el.matches('aside.note-contents')) past = true; continue; }
      if (el.matches('.draft-flag, script, style, .note-progress, nav, footer')) continue;
      box.append(document.importNode(el, true));
    }
    box.querySelectorAll('a').forEach((a) => { a.target = '_blank'; a.rel = 'noopener'; });
    box.querySelectorAll('[id]').forEach((n) => { if (!/^H[23]$/.test(n.tagName) && !n.closest('svg')) n.removeAttribute('id'); });
    return (noteCache[slug] = box);
  }

  function setNoteBionic(box, on) {
    if (!on) {
      box.querySelectorAll('.bk__lead').forEach((el) => el.replaceWith(...el.childNodes));
      box.normalize();
      return;
    }
    const prose = document.createTreeWalker(box, NodeFilter.SHOW_TEXT, {
      acceptNode: (node) => {
        const el = node.parentElement;
        const excluded = el.closest('h1, h2, h3, h4, h5, h6, svg, figure, pre, code, kbd, math, strong, b, [aria-hidden="true"]');
        return node.nodeValue.trim() && !excluded && el.closest('p, li, blockquote, td, th, dd')
          ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
      },
    });
    const words = [];
    while (prose.nextNode()) words.push(prose.currentNode);
    for (const node of words) {
      const template = document.createElement('template');
      template.innerHTML = readingText(node.nodeValue);
      node.replaceWith(template.content);
    }
  }

  let marks = [], headingHl = null, figHl = null, root = null;
  function sectionNodes(id) {
    const box = ui.noteBody; if (!box) return [];
    const first = box.querySelector('h2[id]');
    if (id === 'intro') { const out = []; for (const c of box.children) { if (c === first) break; if (/^(P|UL|OL|BLOCKQUOTE)$/.test(c.tagName)) out.push(c); } return out; }
    const hd = box.querySelector('[id="' + CSS.escape(id) + '"]'); if (!hd) return [];
    const out = []; for (let s = hd.nextElementSibling; s && !/^H[12]$/.test(s.tagName); s = s.nextElementSibling) out.push(s); return out;
  }
  function clearMarks() {
    for (const m of marks) { const p = m.parentNode; if (!p) continue; while (m.firstChild) p.insertBefore(m.firstChild, m); p.removeChild(m); p.normalize(); }
    marks = []; if (headingHl) { headingHl.classList.remove('hl'); headingHl = null; }
    if (figHl) { figHl.classList.remove('hl-fig'); figHl.removeAttribute('aria-current'); figHl.querySelector('.bk__fig-frame')?.remove(); figHl = null; }
    ui.noteBody?.querySelectorAll('canvas.margin-rune').forEach((c) => c.remove());
  }
  /* A figure is found by its accessible name: the aria-label of an inline SVG or of a figure element, the same name tools/lesson-data.ts checks. */
  function figureIn(sectionId, name) {
    const want = squash(name).toLowerCase(); if (!want) return null;
    for (const n of sectionNodes(sectionId)) for (const el of [n, ...n.querySelectorAll('svg[aria-label], figure[aria-label], [role="img"][aria-label]')]) {
      const label = el.getAttribute && el.getAttribute('aria-label'); if (label && squash(label).toLowerCase().includes(want)) return el.closest('figure') || el;
    }
    return null;
  }
  /* Lights a figure: an outline, scrolled into view, and aria-current for a screen reader. The motion is skipped under reduced motion. */
  function lightFigure(sectionId, name) {
    clearMarks(); const fig = figureIn(sectionId, name);
    if (!fig) { const hd = sectionId === 'intro' ? null : ui.noteBody?.querySelector('[id="' + CSS.escape(sectionId) + '"]'); if (hd) { headingHl = hd; hd.classList.add('hl'); scrollNote(hd); } return false; }
    fig.classList.add('hl-fig'); fig.setAttribute('aria-current', 'true'); figHl = fig;
    if (fig instanceof SVGSVGElement && fig.hasAttribute('viewBox')) {
      const { x, y, width, height } = fig.viewBox.baseVal;
      const frame = document.createElementNS(fig.namespaceURI, 'rect');
      frame.classList.add('bk__fig-frame');
      for (const [attr, value] of Object.entries({ x, y, width, height })) frame.setAttribute(attr, value);
      frame.setAttribute('aria-hidden', 'true');
      fig.append(frame);
    }
    scrollNote(fig); return true;
  }
  function scrollNote(target) {
    const sc = ui.note, bounds = target.getBoundingClientRect();
    const top = bounds.top - sc.getBoundingClientRect().top + sc.scrollTop - Math.max(10, (sc.clientHeight - bounds.height) / 2);
    sc.scrollTo({ top: Math.max(0, top), behavior: reduced() ? 'auto' : 'smooth' });
  }
  /* Lights the quote inside its section. If the quote is gone the heading is lit instead, which is still addressable (plans/quest-lessons.md, rule 7). */
  function light(sectionId, quote, figure) {
    if (figure) return lightFigure(sectionId, figure);
    clearMarks();
    const nodes = sectionNodes(sectionId), want = squash(quote); let norm = ''; const map = [];
    for (const rootEl of nodes) {
      const w = document.createTreeWalker(rootEl, NodeFilter.SHOW_TEXT);
      for (let t = w.nextNode(); t; t = w.nextNode()) {
        const text = t.nodeValue;
        for (let i = 0; i < text.length; i++) { let ch = text[i];
          if (/\s| /.test(ch)) { if (norm.endsWith(' ') || norm === '') continue; ch = ' '; } else if (/[‘’]/.test(ch)) ch = "'"; else if (/[“”]/.test(ch)) ch = '"';
          norm += ch; map.push([t, i]); }
      }
      if (!norm.endsWith(' ')) { norm += ' '; map.push(null); }
    }
    const at = norm.indexOf(want); let target = null;
    if (at >= 0) {
      const spans = new Map();
      for (let k = at; k < at + want.length; k++) { const m = map[k]; if (!m) continue; const [node, off] = m, r = spans.get(node); if (r) r[1] = off + 1; else spans.set(node, [off, off + 1]); }
      for (const [node, [a, b]] of [...spans].reverse()) { const range = document.createRange(); range.setStart(node, a); range.setEnd(node, b); const mk = document.createElement('mark'); mk.className = 'hl'; range.surroundContents(mk); marks.push(mk); }
      target = marks.at(-1);
    } else { const hd = sectionId === 'intro' ? null : ui.noteBody?.querySelector('[id="' + CSS.escape(sectionId) + '"]'); if (hd) { headingHl = hd; hd.classList.add('hl'); target = hd; } }
    if (target) scrollNote(target);
    return at >= 0;
  }
  function marginRune(runeId) {
    const m = marks[0]; if (!m || !runeId) return; const p = m.closest('p,li,blockquote'); if (!p) return;
    p.style.position = 'relative'; const cv = h('canvas', 'margin-rune'); cv.width = 7; cv.height = 7; drawRune(cv, runeIndex(runeId), inkColor()); p.prepend(cv);
  }

  /* ---------- the pace: the transcript is the voice, so each line is timed from its words ---------- */
  let token = 0, timer = 0, typer = 0, lineStart = 0;
  const beatMs = (text) => Math.max(2200, text.split(/\s+/).length * 380) / S.speed;
  function speak(ms, done) { const mine = ++token; clearTimeout(timer); timer = setTimeout(() => { if (mine === token) done(); }, ms); }
  function stopVoice() { token++; clearTimeout(timer); clearInterval(typer); }

  /* ---------- the book ---------- */
  const S = { ended: false, lesson: null, stop: 0, beat: 0, playing: false, speed: 1, tab: 'book', solo: false, quest: null };
  const ui = {};
  const stopOf = () => S.lesson.stops[S.stop], beatOf = () => stopOf().beats[S.beat];
  /* A quest's stop j is its j-th stop. A lesson cut in two parts lists each stop's lesson and place on the quest (ls), so the second part counts on from the first. */
  const questOf = (i) => { const s = S.lesson.stops[i], qq = QUESTS.find((x) => x.id === s.note), k = qq && qq.ls ? qq.ls.findIndex((x) => x[0] === S.lesson.id && x[1] === i) : -1;
    return { id: s.note, local: k >= 0 ? k : S.lesson.stops.slice(0, i).filter((x) => x.note === s.note).length }; };
  const doneStop = (i) => { const q = questOf(i); return !!PROG[q.id]?.has(q.local); };
  /* A lesson can carry more than one quest, so the quest's first chapter is not always chapter 1. */
  function questStart() {
    const q = questOf(S.stop);
    for (let i = 0; i < S.lesson.stops.length; i++) { const at = questOf(i); if (at.id === q.id && at.local === 0) return i; }
    return S.stop;
  }
  const objectiveKey = () => `${S.lesson.id}:${S.stop}`;
  let covered = new Set(), rewardQueue = [], resumeAfterReward = null;
  const objectivesDone = () => covered.size === stopOf().beats.length;
  const sizes = [0.875, 1, 1.125, 1.25, 1.5, 1.75, 2];
  let size = 1;
  function readingText(text) {
    return text.split(/(\p{L}[\p{L}\p{M}'’-]*)/u).map((part, i) => {
      if (i % 2 === 0) return esc(part);
      const letters = Array.from(part.matchAll(/\P{M}\p{M}*/gu), (match) => match[0]);
      const mid = letters.length <= 3 ? 1 : Math.ceil(letters.length / 2);
      return `<b class="bk__lead">${esc(letters.slice(0, mid).join(''))}</b>${esc(letters.slice(mid).join(''))}`;
    }).join('');
  }

  function setFull(full) {
    root.classList.toggle('bk--full', full);
    const button = root.querySelector('[data-expand]');
    button.setAttribute('aria-pressed', String(full));
    button.title = full ? 'Exit full screen' : 'Full screen';
    button.setAttribute('aria-label', button.title);
  }

  const icon = (path) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>`;

  function build() {
    root = h('div', 'bk'); root.hidden = true; root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-label', 'Quest book');
    root.innerHTML = `<div class="bk__shade"></div><div class="bk__sheet tome">
      <div class="bk__bar"><div class="bk__crumb"></div>
        <div class="bk__tools" role="group" aria-label="Reading controls">
          <button data-size="-1" aria-label="Decrease text size" title="Decrease text size">${icon('M3 18 8 6l5 12M5 13h6m4 0h6')}</button><output aria-live="polite">100%</output>
          <button data-size="1" aria-label="Increase text size" title="Increase text size">${icon('M3 18 8 6l5 12M5 13h6m4 0h6m-3-3v6')}</button>
          <button data-bionic aria-label="Bionic" title="Bionic reading" aria-pressed="false"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5h14M5 12h14M5 19h14"/><path d="M5 5h5M5 12h5M5 19h5" stroke-width="4"/></svg></button>
          <button data-expand aria-label="Full screen" title="Full screen" aria-pressed="false">${icon('M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5')}${icon('M4 9h5V4m6 0v5h5M4 15h5v5m6 0v-5h5')}</button>
          <button class="bk__x" aria-label="Back to map" title="Back to map">${icon('m6 6 12 12M18 6 6 18')}</button></div>
        <div class="bk__pg"><button data-page="note">Note</button><button data-page="guide">Lesson</button></div></div>
      <div class="tb bk__tabs" role="tablist" aria-label="Questbook pages"><span id="bk-tab-book" data-tab="book" role="tab" aria-controls="bk-current">Guide</span><span id="bk-tab-script" data-tab="script" role="tab" aria-controls="bk-extra">Script</span><span id="bk-tab-runes" data-tab="runes" role="tab" aria-controls="bk-extra">Runes</span><span id="bk-tab-pack" data-tab="pack" role="tab" aria-controls="bk-extra">Pack</span></div>
      <div class="leaf bk__leafnote"><div class="bk__note" tabindex="0" role="region" aria-label="Lesson note"></div></div>
      <div class="leaf bk__leafguide"><div class="bk__guide" id="bk-current" role="tabpanel" aria-labelledby="bk-tab-book"></div><div class="bk__alt" id="bk-extra" role="tabpanel" hidden></div>
        <div class="controls bk__ctl"><details class="bk__objectives"><summary>Objectives <small></small></summary><ol></ol></details><div class="bk__finish" hidden><p role="status"></p><div class="bk__finish-actions"><button data-do="review">Scroll to Trial</button><button class="primary" data-do="marktrial">Mark trial done</button></div></div><div class="bk__prog"><div class="ribbonbar" aria-hidden="true"><i></i><u></u></div><div class="stops"><span class="bk__dots"></span></div></div>
          <div class="row"><div class="bk__transport"><button data-do="firststop" aria-label="First chapter of this quest" title="Back to this quest's first chapter">Ch 1</button> <button data-do="prevstop" aria-label="Previous chapter" title="Previous chapter">\u23ee</button> <button data-do="prev" aria-label="Previous line" title="Previous line">\u25c0</button> <button data-do="play" class="primary">\u25b6 Play</button> <button data-do="replay" aria-label="Replay this chapter" hidden>\u21bb Replay</button> <button data-do="next" aria-label="Next line" title="Next line">\u25b6\u25b6</button> <button data-do="nextstop" aria-label="Next chapter" title="Next chapter">\u23ed</button> <button data-do="speed" aria-label="Playback speed: 1×">1×</button></div><span class="bk__time"></span></div>
          </div></div>
      <div class="toast bk__toast" hidden></div></div>
      <dialog class="bk__reward" aria-labelledby="bk-rune-heading"><div class="bk__reward-card"><canvas width="7" height="7" aria-hidden="true"></canvas><h3 id="bk-rune-heading">Rune earned</h3><strong></strong><div class="bk__reward-block"><span>What it means</span><p class="bk__reward-means"></p></div><div class="bk__reward-block"><span>From the note</span><blockquote></blockquote></div><p class="bk__reward-where"></p><small class="bk__reward-xp"></small><button type="button" autofocus>Continue</button></div></dialog>`;
    document.body.append(root);
    ['note', 'guide'].forEach((k) => (ui[k] = root.querySelector('.bk__' + k)));
    ui.crumb = root.querySelector('.bk__crumb'); ui.alt = root.querySelector('.bk__alt'); ui.sheet = root.querySelector('.bk__sheet'); ui.ctl = root.querySelector('.bk__ctl'); ui.toast = root.querySelector('.bk__toast');
    ui.finish = root.querySelector('.bk__finish');
    ui.objectives = root.querySelector('.bk__objectives');
    ui.reward = root.querySelector('.bk__reward');
    ui.reward.addEventListener('click', dismissReward);
    ui.reward.addEventListener('cancel', (e) => { e.preventDefault(); dismissReward(); });
    ui.fill = root.querySelector('.ribbonbar i'); ui.flag = root.querySelector('.ribbonbar u'); ui.dots = root.querySelector('.bk__dots'); ui.time = root.querySelector('.bk__time'); ui.playBtn = root.querySelector('[data-do="play"]'); ui.firstBtn = root.querySelector('[data-do="firststop"]'); ui.replayBtn = root.querySelector('[data-do="replay"]');
    root.querySelector('.bk__x').addEventListener('click', close); root.querySelector('.bk__shade').addEventListener('click', close);
    const smaller = root.querySelector('[data-size="-1"]'), larger = root.querySelector('[data-size="1"]');
    function zoom(delta) {
      size = Math.max(0, Math.min(sizes.length - 1, size + delta));
      root.style.setProperty('--bk-scale', sizes[size]);
      root.querySelector('output').textContent = Math.round(sizes[size] * 100) + '%';
      smaller.disabled = size === 0; larger.disabled = size === sizes.length - 1;
    }
    smaller.addEventListener('click', () => zoom(-1)); larger.addEventListener('click', () => zoom(1));
    const bionic = root.querySelector('[data-bionic]');
    bionic.addEventListener('click', () => {
      const on = root.classList.toggle('bk--bionic');
      bionic.setAttribute('aria-pressed', String(on));
      if (!ui.noteBody) return;
      clearMarks(); setNoteBionic(ui.noteBody, on);
      if (!S.solo && !S.ended && S.lesson) {
        const beat = beatOf(); light(beat.section, beat.quote, beat.figure); markRunes(beat);
      }
    });
    const expand = root.querySelector('[data-expand]');
    expand.addEventListener('click', () => {
      const full = !root.classList.contains('bk--full');
      setFull(full);
      if (full) root.requestFullscreen?.().catch(() => {});
      else if (document.fullscreenElement === root) document.exitFullscreen().catch(() => {});
    });
    document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement) setFull(false); });
    root.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); if (!ui.reward.open) close(); } });
    root.querySelector('.bk__tabs').addEventListener('click', (e) => { const t = e.target.closest('[data-tab]'); if (t && !loading) setTab(t.dataset.tab); });
    root.querySelector('.bk__tabs').addEventListener('keydown', (e) => {
      const tabs = [...root.querySelectorAll('[data-tab]')], i = tabs.indexOf(e.target);
      const next = { ArrowLeft: (i + tabs.length - 1) % tabs.length, ArrowRight: (i + 1) % tabs.length, Home: 0, End: tabs.length - 1, Enter: i, ' ': i }[e.key];
      if (next === undefined || i < 0 || loading) return;
      e.preventDefault(); setTab(tabs[next].dataset.tab); tabs[next].focus();
    });
    root.querySelector('.bk__pg').addEventListener('click', (e) => {
      const b = e.target.closest('[data-page]'); if (!b) return;
      root.dataset.page = b.dataset.page;
      if (b.dataset.page === 'note') {
        const target = figHl || marks[0] || headingHl;
        if (target) scrollNote(target);
      } else if (S.tab === 'script') revealScriptLine();
    });
    root.querySelector('.bk__ctl').addEventListener('click', (e) => { const b = e.target.closest('[data-do]'); if (!b || loading) return; const a = b.dataset.do;
      if (a === 'replay') { resetEnd(); S.beat = 0; showBeat(); toggle(); } else if (a === 'play') toggle(); else if (a === 'next') step(1); else if (a === 'prev') step(-1); else if (a === 'nextstop') gotoStop(S.stop + 1); else if (a === 'prevstop') gotoStop(S.stop - 1); else if (a === 'firststop') gotoStop(questStart());
      else if (a === 'review') {
        if (objectivesDone()) focusTrial();
        else { ui.objectives.open = true; ui.objectives.querySelector('summary').focus(); }
      }
      else if (a === 'marktrial' && objectivesDone()) {
        const checkbox = ui.guide.querySelector('.bk__trial input');
        if (!checkbox.checked) checkbox.click();
        ui.playBtn.focus();
      }
      else if (a === 'speed') {
        const progress = S.playing ? Math.min(1, (performance.now() - lineStart) / beatMs(beatOf().text)) : 0;
        const speeds = [1, 1.25, 1.5, 2, 0.75];
        S.speed = speeds[(speeds.indexOf(S.speed) + 1) % speeds.length]; updateSpeed();
        if (S.playing) say(progress);
      } });
    root.dataset.page = 'note';
  }

  function updateSpeed() {
    const button = root.querySelector('[data-do="speed"]');
    button.textContent = `${S.speed}×`;
    button.setAttribute('aria-label', `Playback speed: ${button.textContent}`);
  }
  function setTab(t) {
    S.tab = t;
    root.querySelectorAll('[data-tab]').forEach((x) => {
      const selected = x.dataset.tab === t;
      x.toggleAttribute('data-on', selected); x.setAttribute('aria-selected', String(selected)); x.tabIndex = selected ? 0 : -1;
    });
    const book = t === 'book';
    ui.guide.hidden = !book; ui.alt.hidden = book; ui.ctl.hidden = S.solo;
    if (!book) {
      ui.alt.setAttribute('aria-labelledby', `bk-tab-${t}`);
      ui.alt.scrollTop = 0; renderAlt(t);
      if (t === 'script') revealScriptLine();
    }
  }
  function revealScriptLine() { ui.alt.querySelector('[aria-current]')?.scrollIntoView({ block: 'center' }); }
  function renderTrial() {
    const trial = ui.guide.querySelector('.bk__trial');
    trial.innerHTML = `<h4>Trial</h4><span>${readingText(stopOf().trial)}</span>
      <label><input type="checkbox" ${doneStop(S.stop) ? 'checked' : ''}> Mark trial done · +100 XP</label>`;
    trial.querySelector('input').addEventListener('change', (e) => {
      const q = questOf(S.stop), set = PROG[q.id]; if (!set) return;
      if (e.target.checked) { set.add(q.local); toast('+100 XP · Trial done'); } else set.delete(q.local);
      persist(); renderDots();
      if (S.ended) renderChapterFinish();
    });
  }
  function focusTrial() {
    setTab('book');
    const trial = ui.guide.querySelector('.bk__trial');
    trial.scrollIntoView({ block: 'nearest' });
    trial.querySelector('input').focus({ preventScroll: true });
  }
  function renderObjectives() {
    const beats = stopOf().beats;
    ui.objectives.querySelector('summary small').textContent = `${covered.size} of ${beats.length}`;
    const list = ui.objectives.querySelector('ol'), scroll = list.scrollTop;
    list.innerHTML = beats.map((beat, i) => {
      const done = covered.has(i);
      return `<li><span role="img" aria-label="${done ? 'Covered' : 'Not covered'}">${done ? '✓' : '○'}</span><span>${readingText(beat.quote || beat.figure || `Line ${i + 1}`)}</span></li>`;
    }).join('');
    list.scrollTop = scroll;
  }
  function coverBeat() {
    if (covered.has(S.beat)) return;
    covered.add(S.beat);
    const progress = read(OBJECTIVE_KEY);
    progress[objectiveKey()] = [...covered];
    write(OBJECTIVE_KEY, progress);
    renderObjectives();
  }
  function renderAlt(t) {
    const L = S.lesson; if (!L) { ui.alt.innerHTML = ''; return; }
    const have = read(RUNE_KEY);
    if (t === 'script') {
      ui.alt.innerHTML = `<h4>Chapter ${S.stop + 1} · Script</h4><ol class="bk__script">${stopOf().beats.map((beat) => `<li>${readingText(beat.text)}</li>`).join('')}</ol>`;
      markScriptLine();
    } else if (t === 'runes') {
      ui.alt.innerHTML = '<div class="mini"><h3>Runes</h3><div class="runes"></div><small>A rune is one idea from a chapter, collected the first time its line plays. Open one to read it again.</small></div>';
      const grid = ui.alt.querySelector('.runes');
      L.stops.forEach((stop, i) => stop.runes.forEach((r) => {
        const got = have[`${L.id}:${r.id}`];
        const b = h('button', 'rn' + (got ? '' : ' off'), `<canvas width="7" height="7" aria-hidden="true"></canvas><div>${esc(r.id.replace(/-/g, ' '))}<small>${got ? esc(r.quote) : `not learned yet · chapter ${i + 1}`}</small></div>`);
        b.type = 'button';
        b.setAttribute('aria-label', `${got ? 'Rune' : 'Rune not learned yet'}: ${r.id.replace(/-/g, ' ')}`);
        if (!got) b.disabled = true;
        drawRune(b.querySelector('canvas'), runeIndex(r.id), inkColor());
        b.addEventListener('click', () => showRune(r, i));
        grid.append(b);
      }));
    }
    else if (t === 'pack') ui.alt.innerHTML = '<div class="mini"><h3>Pack · sources</h3>' + (L.external ? `<div class="pack"><div></div><div><a href="${esc(L.external)}" target="_blank" rel="noopener">Claude Academy</a><small>external · opens in a new tab · do these first</small></div></div>` : '') + [...new Set(L.stops.map((s) => s.note))].map((n) => { const q = QUESTS.find((x) => x.id === n); return `<div class="pack"><div></div><div><a href="${noteHref(q || { id: n })}" target="_blank" rel="noopener">${esc(q ? q.title : n)}</a><small>note · ${q && q.draft ? 'draft' : 'published'}</small></div></div>`; }).join('') + '</div>';
  }
  function markScriptLine() {
    if (S.tab !== 'script') return;
    const previous = ui.alt.querySelector('[aria-current]');
    const line = ui.alt.querySelectorAll('.bk__script li')[S.beat];
    if (previous === line) return;
    previous?.removeAttribute('aria-current');
    line?.setAttribute('aria-current', 'step');
    if (previous && line) {
      const panelBounds = ui.alt.getBoundingClientRect(), previousBounds = previous.getBoundingClientRect();
      if (previousBounds.top < panelBounds.bottom && previousBounds.bottom > panelBounds.top) line.scrollIntoView({ block: 'nearest' });
    }
  }

  function toast(msg) { ui.toast.textContent = msg; ui.toast.hidden = false; clearTimeout(toast._t); toast._t = setTimeout(() => (ui.toast.hidden = true), 2600); }

  function say(progress = 0) {
    const b = beatOf(), ms = beatMs(b.text);
    lineStart = performance.now() - ms * progress;
    typeOut(b.text, ms);
    speak(ms * (1 - progress), () => { if (S.playing) advanceBeat(); });
  }
  function typeOut(text, ms) {
    clearInterval(typer); const el = ui.guide.querySelector('.say'); if (!el) return;
    if (reduced() || !S.playing) { el.innerHTML = readingText(text); return; }
    const chars = Array.from(text), duration = ms * 0.75;
    function render() {
      const count = Math.min(chars.length, Math.floor((performance.now() - lineStart) / duration * chars.length));
      el.innerHTML = readingText(chars.slice(0, count).join(''));
      if (count === chars.length) clearInterval(typer);
    }
    typer = setInterval(render, 32);
    render();
  }
  function markRunes(b) {
    for (const r of runesFor(b)) marginRune(r.id);
  }
  function runesFor(beat) {
    return stopOf().runes.filter((r) => r.section === beat.section && beat.quote && squash(beat.quote).includes(squash(r.quote).slice(0, 24)));
  }
  function advanceBeat() {
    stopVoice();
    coverBeat();
    const beat = beatOf(), have = read(RUNE_KEY);
    const fresh = runesFor(beat).filter((rune) => !have[`${S.lesson.id}:${rune.id}`]);
    const next = () => {
      if (S.beat >= stopOf().beats.length - 1) { endStop(); return; }
      S.beat++; showBeat(); if (S.playing) say();
    };
    if (!fresh.length) { next(); return; }
    for (const rune of fresh) have[`${S.lesson.id}:${rune.id}`] = 1;
    write(RUNE_KEY, have);
    if (S.tab === 'runes') renderAlt('runes');
    ui.guide.querySelector('.say').innerHTML = readingText(beat.text);
    rewardQueue = fresh; resumeAfterReward = next; showReward();
  }
  function beatForRune(stop, rune) {
    return stop.beats.find((beat) => beat.section === rune.section && beat.quote && squash(beat.quote).includes(squash(rune.quote).slice(0, 24)));
  }
  function showRune(rune, chapterIndex, earned = true) {
    const stop = S.lesson.stops[chapterIndex] || stopOf();
    const card = ui.reward.firstElementChild, beat = beatForRune(stop, rune);
    drawRune(card.querySelector('canvas'), runeIndex(rune.id), inkColor());
    card.querySelector('h3').textContent = earned ? 'Rune earned' : 'Rune not learned yet';
    card.querySelector('strong').textContent = rune.id.replace(/-/g, ' ');
    card.querySelector('.bk__reward-means').textContent = rune.means || beat?.text || rune.quote;
    card.querySelector('blockquote').textContent = rune.quote;
    card.querySelector('.bk__reward-where').textContent = `Chapter ${chapterIndex + 1} · ${stop.title}`;
    card.querySelector('.bk__reward-xp').textContent = earned ? '+25 XP' : 'Play its line to collect it';
    card.dataset.earned = String(earned);
    ui.reward.showModal();
  }
  function showReward() {
    const rune = rewardQueue.shift();
    showRune(rune, S.stop, true);
  }
  function dismissReward() {
    if (!ui.reward.open) return;
    ui.reward.close();
    if (rewardQueue.length) { showReward(); return; }
    const next = resumeAfterReward; resumeAfterReward = null;
    next?.();
  }

  function showBeat() {
    const s = stopOf(), b = beatOf(); light(b.section, b.quote, b.figure); markRunes(b);
    if (!S.playing) typeOut(b.text, 0);
    markScriptLine();
    const total = s.beats.length, pct = Math.round((S.beat + 1) / total * 100); ui.fill.style.width = pct + '%'; ui.flag.style.left = 'calc(' + pct + '% - ' + Math.round(pct / 10) + 'px)';
    ui.time.textContent = '· line ' + (S.beat + 1) + ' of ' + total; ui.playBtn.textContent = S.playing ? '❚❚ Pause' : '▶ Play';
  }

  function renderStop() {
    const s = stopOf(), q = questOf(S.stop), qq = QUESTS.find((x) => x.id === q.id), r = qq ? REG[qq.region - 1] : null;
    ui.crumb.textContent = (r ? r.name + ' · ' : '') + (qq ? 'Quest ' + qq.order + ' · ' : '') + 'Stop ' + (S.stop + 1) + ' of ' + S.lesson.stops.length + ' · ' + s.title;
    ui.guide.innerHTML = `<div class="dlg"><canvas width="24" height="24" aria-hidden="true"></canvas><div><h4>Chapter ${S.stop + 1} · The Guide speaks</h4><div class="plate">Tjakoen, the Guide</div><div class="say"></div></div></div>
      <section class="bk__takeaways"><h4>Chapter takeaways</h4><ul>${s.digest.map((point) => `<li>${readingText(point)}</li>`).join('')}</ul></section>
      <section class="trial bk__trial"></section>`;
    const saved = read(OBJECTIVE_KEY)[objectiveKey()];
    covered = new Set(Array.isArray(saved) ? saved.filter((i) => Number.isInteger(i) && i >= 0 && i < s.beats.length) : []);
    ui.objectives.open = false;
    renderObjectives(); renderTrial();
    drawGuide(ui.guide.querySelector('canvas'));
    ui.firstBtn.disabled = S.stop === questStart();
    renderDots(); showBeat(); if (S.tab !== 'book') renderAlt(S.tab);
  }
  function renderDots() { ui.dots.innerHTML = S.lesson.stops.map((_, i) => `<i ${doneStop(i) ? 'data-d' : ''} ${i === S.stop ? 'data-now' : ''}></i>`).join(''); }

  let navigation = 0;
  async function mountNote(slug, request) {
    clearMarks(); ui.noteBody = null;
    ui.note.innerHTML = '<p class="sub">Opening the note…</p>';
    try {
      const note = await loadNote(slug);
      if (request !== navigation) return;
      const box = note.cloneNode(true);
      if (root.classList.contains('bk--bionic')) setNoteBionic(box, true);
      ui.note.replaceChildren(box); ui.noteBody = box; ui.note.scrollTop = 0;
    }
    catch {
      if (request !== navigation) return;
      ui.note.innerHTML = `<p>The note could not be opened here. <a href="${noteHref(QUESTS.find((x) => x.id === slug) || { id: slug })}" target="_blank" rel="noopener">Open it on its own.</a></p>`;
    }
  }
  async function gotoStop(i, play = false) {
    if (!S.lesson || i < 0 || i >= S.lesson.stops.length) return;
    const request = ++navigation;
    stopVoice(); S.playing = false; resetEnd(); const prev = S.lesson.stops[S.stop]?.note, next = S.lesson.stops[i].note; S.stop = i; S.beat = 0;
    if (prev !== next || !ui.noteBody) {
      setLoading(true); await mountNote(next, request);
      if (request !== navigation) return;
    }
    S.playing = play; renderStop(); setLoading(false);
    if (S.playing) say();
  }
  function step(d) {
    if (d > 0) { if (!S.ended) advanceBeat(); return; }
    stopVoice(); if (S.ended) resetEnd();
    if (d < 0 && S.beat === 0) { if (S.stop > 0) gotoStop(S.stop - 1); else if (S.playing) say(); return; }
    S.beat += d; showBeat(); if (S.playing) say();
  }
  /* The end of a chapter: the bar is full, so the main button becomes the way on. */
  const lastStop = () => S.stop === S.lesson.stops.length - 1;
  function renderChapterFinish() {
    const objectives = objectivesDone(), done = objectives && doneStop(S.stop);
    ui.finish.hidden = false;
    ui.finish.querySelector('p').textContent = done ? 'Chapter complete.' :
      objectives ? 'Objectives complete. Do the trial and mark it done before moving on.' :
        'Some objectives are still open. Finish those lines, then do the trial.';
    const review = ui.finish.querySelector('[data-do="review"]');
    review.textContent = objectives ? 'Scroll to Trial' : 'Show objectives';
    review.hidden = done;
    ui.finish.querySelector('[data-do="marktrial"]').hidden = !objectives || done;
    ui.playBtn.classList.toggle('primary', done);
    ui.playBtn.classList.toggle('is-next', done);
  }
  function endStop() {
    stopVoice(); S.playing = false; S.ended = true; clearMarks();
    ui.playBtn.textContent = lastStop() ? '\u26fa Finish and rest' : 'Next chapter \u25b6'; ui.replayBtn.hidden = false;
    ui.guide.querySelector('.say').innerHTML = readingText(lastStop() ? "That's the last chapter." : "That's the chapter.");
    renderChapterFinish();
    if (objectivesDone() && !doneStop(S.stop)) {
      ui.objectives.open = false;
      setTab('book');
      ui.guide.querySelector('.bk__trial').scrollIntoView({ block: 'nearest' });
    }
    ui.fill.style.width = '100%'; ui.flag.style.left = 'calc(100% - 10px)';
  }
  function resetEnd() { S.ended = false; ui.playBtn.classList.remove('is-next'); ui.playBtn.classList.add('primary'); ui.replayBtn.hidden = true; ui.finish.hidden = true; }
  function toggle() {
    if (S.ended) { if (lastStop()) { close(true); return; } gotoStop(S.stop + 1, true); return; }
    if (S.playing) { S.playing = false; stopVoice(); ui.playBtn.textContent = '▶ Play'; typeOut(beatOf().text, 0); return; }
    S.playing = true; ui.playBtn.textContent = '❚❚ Pause'; say();
  }

  /* ---------- open and close ---------- */
  let opener = null, background = [], loading = false;
  function setLoading(on) {
    loading = on;
    ui.ctl.setAttribute('aria-disabled', String(on));
    ui.alt.inert = on;
    ui.guide.inert = on;
    root.querySelector('.bk__tabs').setAttribute('aria-disabled', String(on));
    ui.sheet.setAttribute('aria-busy', String(on));
  }
  async function open(opts) {
    if (!root) build();
    if (!root.hidden) return;
    opener = opts.opener || document.activeElement;
    root.hidden = false; document.body.style.overflow = 'hidden';
    root.querySelector('.bk__x').focus();
    background = Array.from(document.body.children).filter((el) => el instanceof HTMLElement && el !== root && !el.inert && !el.matches('script,style'));
    background.forEach((el) => { el.inert = true; });
    const request = ++navigation;
    setLoading(true);
    S.solo = !!opts.solo; root.classList.toggle('bk--solo', S.solo); setTab('book'); S.playing = false; S.speed = 1; updateSpeed(); resetEnd();
    root.dataset.page = 'note';
    ui.guide.textContent = ''; ui.crumb.textContent = ''; ui.note.textContent = '';
    S.lesson = null;
    if (S.solo) {
      ui.crumb.textContent = (QUESTS.find((x) => x.id === opts.quest) || {}).title || '';
      await mountNote(opts.quest, request);
      if (request === navigation) setLoading(false);
      return;
    }
    try {
      const response = await fetch('lessons/' + encodeURIComponent(opts.lesson) + '.json');
      if (!response.ok) throw new Error('Lesson request failed');
      const lesson = await response.json();
      if (!Array.isArray(lesson?.stops) || !lesson.stops.length
        || !lesson.stops.every((stop) => typeof stop?.note === 'string' && Array.isArray(stop.beats) && stop.beats.length)) {
        throw new Error('Lesson has no usable stops');
      }
      if (request !== navigation) return;
      S.lesson = lesson;
    } catch {
      if (request === navigation) {
        close();
        toast('This lesson could not be loaded. Try opening it again.');
      }
      return;
    }
    S.stop = Math.min(opts.stop || 0, S.lesson.stops.length - 1); S.beat = 0; ui.noteBody = null;
    await mountNote(S.lesson.stops[S.stop].note, request);
    if (request !== navigation) return;
    renderStop(); setLoading(false);
    if (document.activeElement === root.querySelector('.bk__x')) {
      if (ui.playBtn.getClientRects().length) ui.playBtn.focus(); else ui.note.focus();
    }
  }
  function close(rest) {
    if (!root || root.hidden) return;
    navigation++;
    rewardQueue = []; resumeAfterReward = null; if (ui.reward.open) ui.reward.close();
    const at = S.lesson && !S.solo ? questOf(S.stop) : null;
    const exit = document.fullscreenElement === root ? document.exitFullscreen() : null;
    stopVoice(); S.playing = false; clearMarks(); setFull(false); root.hidden = true; document.body.style.overflow = ''; persist();
    background.forEach((el) => { el.inert = false; });
    background = [];
    if (typeof onBookClosed === 'function') onBookClosed(rest === true, at);
    const action = opener?.dataset.act;
    const button = opener?.isConnected ? opener : action && document.querySelector(`#panel button[data-act="${CSS.escape(action)}"]`);
    if (exit) exit.then(() => button?.focus(), () => button?.focus());
    else button?.focus();
  }
  window.Book = { open, close };
})();
