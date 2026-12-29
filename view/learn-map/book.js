/* The quest book (plans/quest-map.md, "The lesson book is a quest book"; docs/mockups/quest-map/index.html, section 4).
   A modal over the map, drawn as an open book. The LEFT page is the note itself, fetched from its own page. The RIGHT page is
   the Guide, a pixel wizard standing for the author, with the spoken transcript as dialogue. While a line plays, the phrase it is about lights up
   on the left page, and a rune glows in the margin when a concept is taught.

   The transcript is the voice. Where the author has recorded a line (view/learn-map/audio/<lesson>/takes.json, written by
   tools/lesson-recorder.ts) the recording is the clock: the text types out to the playback position, pause and speed act on the
   audio, and the next line follows when it ends. A line with no recording is timed from its words instead. In both cases the phrase
   it is about lights up on the left page (plans/harbor-curriculum.md, "The voice").

   This is a classic script that loads after the map's own, so it reads the map's globals (QUESTS, PROG, REG, P, spr, persist, noteHref). Progress is the
   reader's own, kept in this browser, and the lesson book writes the same save the map reads. */
(function () {
  /* The default is a little faster than the recording, because lines read slightly slow at 1×. */
  const DEFAULT_SPEED = 1.15;
  /* A second of quiet between one recorded line and the next, and the text runs this many seconds of speech ahead of the voice and
     is complete shortly before the line ends, so the reader's eye is never waiting for the words. */
  const BEAT_PAUSE_MS = 1000, TEXT_LEAD_S = 0.6, TEXT_EARLY_S = 0.2;
  const RUNE_KEY = 'learn.runes.v1';
  const OBJECTIVE_KEY = 'learn.objectives.v1';
  const RUNES = ['0110110|1001001|1000001|0100010|0010100|0001000|0001000', '0001000|0011100|0101010|1001001|0001000|0001000|0001000', '1111111|1000001|1011101|1010101|1011101|1000001|1111111', '0100010|0100010|0111110|0000100|0001000|0010000|0100000', '1001001|0101010|0011100|1111111|0011100|0101010|1001001', '0011100|0100010|1000001|1000001|1000001|0100010|0011100', '1110000|0010000|0011100|0000100|0000111|0000001|0000001', '0001000|0001000|1111111|0001000|0001000|1111111|0001000'];
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const read = (k) => { try { return JSON.parse(localStorage.getItem(k) || '{}'); } catch { return {}; } };
  const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode: progress is simply not kept */ } };
  /* One shape for both sides of a comparison: straight quotes, single spaces, no non-breaking spaces. */
  const squash = (s) => s.replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/ /g, ' ').replace(/\s+/g, ' ');
  const h = (tag, cls, html) => { const n = document.createElement(tag); if (cls) n.className = cls; if (html != null) n.innerHTML = html; return n; };
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* ---------- pixel art: the Guide and the runes, whole pixels like the rest of the map ---------- */
  /* The Guide is the wizard when Tjakoen's own recording plays, and a robot in the same hat and robe when the AI voice plays. */
  function drawGuide(cv, robot = false) {
    const c = (k, f) => (typeof P !== 'undefined' && P[k]) || f;
    const s = spr(); const robe = c('castle', '#6a5aa8'), robe2 = c('castle2', '#51438a'), out = c('outline', '#2b1d12');
    s.rect(-4, 3, 8, 8, robe); s.rect(-4, 3, 2, 8, robe2);
    if (robot) {
      s.rect(-3, -3, 6, 6, '#aab8c6'); s.rect(-3, -3, 6, 1, '#c9d4de'); s.rect(-3, -2, 6, 2, '#1d2b3a'); s.set(-2, -2, '#5fe0ff'); s.set(1, -2, '#5fe0ff');
      for (let x = -2; x <= 1; x++) s.set(x, 2, x % 2 ? '#5b6b7b' : '#1d2b3a'); s.rect(-4, -1, 1, 2, '#7d8fa1'); s.rect(3, -1, 1, 2, '#7d8fa1');
    } else { s.rect(-3, -3, 6, 6, '#e8bf94'); s.rect(-3, 2, 6, 3, '#d9d3c4'); }
    s.rect(-3, -4, 6, 2, robe); s.rect(-2, -8, 4, 4, robe);
    s.set(0, -9, c('amber', '#f5b83d')); s.set(-1, -6, c('glow', '#ffe08a')); if (!robot) { s.set(-2, -1, '#2b1d12'); s.set(1, -1, '#2b1d12'); } s.rect(-4, -2, 1, 4, out); s.rect(3, -2, 1, 4, out); s.rect(-4, -3, 8, 1, out);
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
    if (talk.view === 'talk') { talkFollow(); return true; }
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
  /* ---------- reading credit: a line also counts when its place in the note has been on screen long enough to read ---------- */
  /* The note's text with whitespace collapsed, and where each character came from, so a quote can be found without lighting it. */
  function quoteMap(sectionId) {
    let norm = ''; const map = [];
    for (const rootEl of sectionNodes(sectionId)) {
      const w = document.createTreeWalker(rootEl, NodeFilter.SHOW_TEXT);
      for (let t = w.nextNode(); t; t = w.nextNode()) {
        const text = t.nodeValue;
        for (let i = 0; i < text.length; i++) {
          let ch = text[i];
          if (/\s|\u00a0/.test(ch)) { if (norm.endsWith(' ') || norm === '') continue; ch = ' '; } else if (/[\u2018\u2019]/.test(ch)) ch = "'"; else if (/[\u201c\u201d]/.test(ch)) ch = '"';
          norm += ch; map.push([t, i]);
        }
      }
      if (!norm.endsWith(' ')) { norm += ' '; map.push(null); }
    }
    return { norm, map };
  }
  /* The element a line points at: the block holding its quote, its figure, or failing both its heading. */
  function anchorOf(beat) {
    const heading = () => (beat.section === 'intro' ? sectionNodes('intro')[0] : ui.noteBody?.querySelector('[id="' + CSS.escape(beat.section) + '"]'));
    if (beat.figure) return figureIn(beat.section, beat.figure) || heading();
    if (beat.quote) {
      const { norm, map } = quoteMap(beat.section), at = norm.indexOf(squash(beat.quote));
      const hit = at >= 0 ? map.slice(at).find(Boolean) : null;
      const block = hit?.[0].parentElement?.closest('p, li, blockquote, figcaption, h2, h3, td');
      if (block) return block;
    }
    return heading();
  }
  const readMs = (beat) => (beat.figure ? 2000 : Math.min(3000, Math.max(1200, squash(beat.quote || '').split(' ').length * 180)));
  /* The reader's own scrolling, as opposed to the note being scrolled to light a line: those never fire these. */
  const SCROLL_INPUTS = ['wheel', 'touchmove', 'pointerdown', 'keydown'];
  let reading = null, scrollStart = null; const dwelling = new Map();
  function stopWatching() {
    reading?.disconnect(); reading = null; dwelling.forEach(clearTimeout); dwelling.clear();
    if (scrollStart) { for (const type of SCROLL_INPUTS) ui.note?.removeEventListener(type, scrollStart); scrollStart = null; }
  }
  /* The note on screen runs through every stop of this lesson that is cut from it, so reading on past the end of one stop is reading the next. */
  function watchReading() {
    stopWatching();
    if (!ui.noteBody || !ui.note || !S.lesson) return;
    const note = stopOf().note, anchors = new Map();
    S.lesson.stops.forEach((stop, si) => {
      if (stop.note !== note) return;
      const done = savedCovered(si);
      stop.beats.forEach((beat, bi) => {
        if (done.has(bi)) return;
        const el = anchorOf(beat); if (!el) return;
        if (!anchors.has(el)) anchors.set(el, []);
        anchors.get(el).push({ si, bi, beat });
      });
    });
    if (!anchors.size) return;
    const begin = () => {
      // A line counts once its block has been mostly on screen, or filled much of the panel when it is a tall one, for the line's reading time.
      // The last blocks of a note can never reach the middle of the panel, so the whole panel is the reading area.
      reading = new IntersectionObserver((entries) => {
        for (const entry of entries) for (const { si, bi, beat } of anchors.get(entry.target) || []) {
          const key = `${si}:${bi}`;
          const shown = entry.intersectionRatio >= 0.5 || (entry.rootBounds && entry.intersectionRect.height >= entry.rootBounds.height * 0.45);
          if (shown) { if (!dwelling.has(key)) dwelling.set(key, setTimeout(() => { dwelling.delete(key); readBeat(si, bi); }, readMs(beat))); }
          else { clearTimeout(dwelling.get(key)); dwelling.delete(key); }
        }
      }, { root: ui.note, threshold: [0, 0.25, 0.5, 0.75, 1] });
      anchors.forEach((_, el) => reading.observe(el));
    };
    // With the guide open, what is on screen at the start is the guide's to read out, and the guide scrolls the note itself to light a
    // line. Counting begins when the reader scrolls or presses a key in the note. Reading the note on its own counts from the start.
    if (S.reader) begin();
    else {
      scrollStart = () => { for (const type of SCROLL_INPUTS) ui.note.removeEventListener(type, scrollStart); scrollStart = null; begin(); };
      for (const type of SCROLL_INPUTS) ui.note.addEventListener(type, scrollStart, { passive: true });
    }
  }
  function readBeat(si, bi) {
    if (!S.lesson || root.hidden) return;
    const stop = S.lesson.stops[si], was = doneStop(si), fresh = coverAt(si, bi), justDone = !was && doneStop(si);
    awardRunes(stop.beats[bi], si);
    if (!fresh) return;
    if (si === S.stop) {
      const onTrial = document.activeElement?.closest?.('.bk__trial') && document.activeElement.matches('input');
      renderTrial(); renderReadActions(); renderDots(); renderReadCount();
      if (onTrial) ui.guide.querySelector('.bk__trial input')?.focus({ preventScroll: true });   // a re-render must not drop focus, or Escape stops closing the book
      if (objectivesDone() && !S.playing && !S.ended && !justDone) toast('Every line of this stop is covered.');
    } else if (savedCovered(si).size === stop.beats.length && !justDone) {
      toast(`Every line of stop ${questOf(si).local + 1} is covered.`);
    }
  }
  function marginRune(runeId) {
    const m = marks[0]; if (!m || !runeId) return; const p = m.closest('p,li,blockquote'); if (!p) return;
    p.style.position = 'relative'; const cv = h('canvas', 'margin-rune'); cv.width = 7; cv.height = 7; drawRune(cv, runeIndex(runeId), inkColor()); p.prepend(cv);
  }

  /* ---------- the pace: the transcript is the voice, so each line is timed from its words ---------- */
  let token = 0, timer = 0, typer = 0, lineStart = 0;
  const beatMs = (text) => Math.max(2200, text.split(/\s+/).length * 380) / S.speed;
  const newVoice = () => { const a = new Audio(); a.preload = 'auto'; a.preservesPitch = true; return a; };
  let voice = newVoice(), ahead = newVoice();
  let clipLoaded = '', aheadKey = '';
  const clipUrl = (clip) => `audio/${encodeURIComponent(S.lesson.id)}/${clip.file}`;
  /* While a line plays, load the next line's recording into the spare element so the next line can start the moment this one ends. */
  function preloadNext() {
    const key = `${S.stop}-${S.beat + 1}`, clip = takeOf(key);
    if (!clip || aheadKey === key) return;
    ahead.src = clipUrl(clip); ahead.load(); aheadKey = key;
  }
  const clipKey = () => `${S.stop}-${S.beat}`;
  /* The recording a line plays. Tjakoen's own take is the default; with the AI voice chosen, a line that has an AI read plays that instead. A take marked synthetic is the AI voice, and so is the alternate in its ai field. */
  const takeOf = (key) => {
    const t = S.takes?.[key];
    if (!t) return null;
    return S.ai && t.ai && !t.synthetic ? { ...t.ai, synthetic: true, alt: true } : t;
  };
  const clipOf = () => takeOf(clipKey());
  const clipLive = () => !!clipOf() && clipLoaded === clipKey();
  function speak(ms, done) { const mine = ++token; clearTimeout(timer); timer = setTimeout(() => { if (mine === token) done(); }, ms); }
  function pauseVoice() { token++; clearTimeout(timer); clearInterval(typer); voice.pause(); }
  function stopVoice() { pauseVoice(); clipLoaded = ''; }
  /* Play this line's recording. A recording that will not load or play falls back to the timed voice for that line. */
  function playClip(clip) {
    const key = clipKey(), mine = ++token;
    if (clipLoaded !== key) {
      if (aheadKey === key) { voice.onended = voice.onerror = null; voice.pause(); [voice, ahead] = [ahead, voice]; aheadKey = ''; }
      else voice.src = clipUrl(clip);
      voice.currentTime = 0; clipLoaded = key;
    }
    voice.muted = S.muted; voice.playbackRate = S.speed;
    preloadNext();
    const fail = () => { if (mine !== token) return; if (clip.alt) delete S.takes[key].ai; else delete S.takes[key]; clipLoaded = ''; if (S.playing) say(); };
    voice.onended = () => { if (mine === token && S.playing) speak(BEAT_PAUSE_MS, () => { if (S.playing) advanceBeat(); }); };
    voice.onerror = fail;
    voice.play().catch(fail);
  }

  /* ---------- the book ---------- */
  const S = { muted: (() => { try { return localStorage.getItem('learn.muted.v1') === '1'; } catch { return false; } })(), ended: false, lesson: null, stop: 0, beat: 0, playing: false, speed: DEFAULT_SPEED, tab: 'book', solo: false, reader: false };
  /* The line buttons are skip icons (a bar and a triangle), so the step reads as "next line" and not as a second play button. */
  const skipPaths = { prev: 'M7 5v14M19 5L9 12l10 7z', next: 'M17 5v14M5 5l10 7-10 7z' };
  /* The voice can be muted without stopping it: the recording keeps running as the clock, so the text still types and the next line still follows. */
  const MUTE_KEY = 'learn.muted.v1', VOICE_KEY = 'learn.voice.v1';
  S.ai = (() => { try { return localStorage.getItem(VOICE_KEY) === 'ai'; } catch { return false; } })();
  const soundIcon = (muted) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9v6h4l5 4V5L7 9H3z"/>${muted ? '<path d="M16 9l5 6M21 9l-5 6" fill="none"/>' : '<path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11" fill="none"/>'}</svg>`;
  const skipIcon = (key) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${skipPaths[key]}"/></svg>`;
  const ui = {};
  const stopOf = () => S.lesson.stops[S.stop], beatOf = () => stopOf().beats[S.beat];
  /* A quest's stop j is its j-th stop. A lesson cut in two parts lists each stop's lesson and place on the quest (ls), so the second part counts on from the first. */
  const questOf = (i) => { const s = S.lesson.stops[i], qq = QUESTS.find((x) => x.id === s.note), k = qq && qq.ls ? qq.ls.findIndex((x) => x[0] === S.lesson.id && x[1] === i) : -1;
    return { id: s.note, local: k >= 0 ? k : S.lesson.stops.slice(0, i).filter((x) => x.note === s.note).length }; };
  const doneStop = (i) => { const q = questOf(i); return !!PROG[q.id]?.has(q.local); };
  const objectiveKey = () => `${S.lesson.id}:${S.stop}`;
  let covered = new Set(), rewardReturn = null;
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
    button.title = full ? 'Restore questbook' : 'Expand questbook';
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
          <button data-bionic aria-label="Bionic" title="Bionic reading" aria-pressed="false"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg></button>
          <button data-expand aria-label="Expand questbook" title="Expand questbook" aria-pressed="false">${icon('M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5')}${icon('M4 9h5V4m6 0v5h5M4 15h5v5m6 0v-5h5')}</button>
          <button class="bk__x" aria-label="Back to map" title="Back to map">${icon('m6 6 12 12M18 6 6 18')}</button></div>
        <div class="bk__pg"><button data-page="note">Note</button><button data-page="guide">Lesson</button></div></div>
      <div class="tb bk__tabs" role="tablist" aria-label="Questbook pages"><span id="bk-tab-book" data-tab="book" role="tab" aria-controls="bk-current">Guide</span><span id="bk-tab-script" data-tab="script" role="tab" aria-controls="bk-extra">Script</span><span id="bk-tab-runes" data-tab="runes" role="tab" aria-controls="bk-extra">Runes</span><span id="bk-tab-pack" data-tab="pack" role="tab" aria-controls="bk-extra">Pack</span></div>
      <div class="leaf bk__leafnote"><div class="bk__view" role="group" aria-label="Note or talk" hidden><button type="button" class="bk__toggle" role="switch" aria-checked="false" aria-label="Talk version"><span data-tip="Note">${icon('M6 3h9l4 4v14H6zM15 3v4h4M9 12h7M9 16h7')}</span><span data-tip="Talk">${icon('M3 4h18v12H3zM12 16v4M8 20h8')}</span></button><button type="button" data-view-play class="bk__view-play" aria-label="Play the lesson with the talk" data-tip="Play with talk (P)">${icon(PLAY_ICON)}</button></div><div class="bk__note" id="bk-note" tabindex="0" role="tabpanel" aria-label="Lesson note"></div><div class="bk__talk" id="bk-talk" role="tabpanel" aria-label="Talk version" hidden><iframe title="Talk version of the note" loading="lazy"></iframe></div></div>
      <div class="leaf bk__leafguide"><div class="bk__guide" id="bk-current" role="tabpanel" aria-labelledby="bk-tab-book"></div><div class="bk__alt" id="bk-extra" role="tabpanel" hidden></div>
        <div class="controls bk__ctl"><details class="bk__objectives"><summary>Objectives <small></small></summary><ol></ol></details><div class="bk__finish" hidden><p role="status"></p><div class="bk__finish-actions"><button data-do="review">Scroll to Trial</button><button class="primary" data-do="marktrial">Mark trial done</button><button data-do="nextquest" hidden>Next quest</button></div></div><div class="bk__prog"><div class="ribbonbar" aria-hidden="true"><i></i><u></u></div><div class="stops"><span class="bk__dots"></span></div></div>
          </div></div>
      <div class="bk__footer controls" hidden>
        <div class="bk__transport" role="group" aria-label="Lesson playback"><button data-do="prev" aria-keyshortcuts="," aria-label="Previous line" title="Previous line (,)">${skipIcon('prev')}</button> <button data-do="play" aria-keyshortcuts="P" title="Play or pause (P)" class="primary" aria-label="Play">\u25b6</button> <button data-do="next" aria-keyshortcuts="." aria-label="Next line" title="Next line (.)">${skipIcon('next')}</button> <button data-do="speed" aria-keyshortcuts="S" aria-label="Playback speed: 1.15×">1.15×</button> <button data-do="mute" aria-keyshortcuts="M" aria-pressed="false" aria-label="Mute the voice" title="Mute the voice" hidden></button></div>
        <output class="bk__readcount" aria-live="polite" hidden></output>
        <div class="bk__stop-nav" role="group" aria-label="Stop navigation"><button type="button" data-do="prevstop" aria-label="Previous stop">${panelNavIcon('prev')}</button><details class="route-picker"><summary title="Choose a stop"><span class="check" aria-hidden="true"></span><span class="label"></span></summary><div class="route-picker__popup"><div class="route-picker__list"></div></div></details><button type="button" data-do="nextstop" aria-label="Next stop">${panelNavIcon('next')}</button></div>
      </div>
      <div class="bk__toasts" role="region" aria-label="Rune notifications" aria-live="polite" hidden></div><div class="toast bk__toast" hidden></div></div>
      <dialog class="bk__reward" aria-labelledby="bk-rune-heading"><div class="bk__reward-card"><canvas width="7" height="7" aria-hidden="true"></canvas><h3 id="bk-rune-heading">Rune earned</h3><strong></strong><div class="bk__reward-block"><span>What it means</span><p class="bk__reward-means"></p></div><div class="bk__reward-block"><span>From the note</span><blockquote></blockquote></div><p class="bk__reward-where"></p><small class="bk__reward-xp"></small><button type="button" autofocus>Continue</button></div></dialog><dialog class="bk__reward bk__confirm" aria-labelledby="bk-confirm-heading"><div class="bk__reward-card"><h3 id="bk-confirm-heading">Go to the next quest?</h3><p class="bk__confirm-title"></p><p class="bk__reward-where">Your progress here is saved.</p><div class="bk__finish-actions"><button type="button" class="primary" data-do="confirmgo">Go to the quest</button><button type="button" data-do="confirmstay">Stay here</button></div></div></dialog>`;
    document.body.append(root);
    ['note', 'guide'].forEach((k) => (ui[k] = root.querySelector('.bk__' + k)));
    ui.crumb = root.querySelector('.bk__crumb'); ui.alt = root.querySelector('.bk__alt'); ui.sheet = root.querySelector('.bk__sheet'); ui.ctl = root.querySelector('.bk__ctl'); ui.toast = root.querySelector('.bk__toast');
    ui.finish = root.querySelector('.bk__finish');
    ui.objectives = root.querySelector('.bk__objectives');
    ui.reward = root.querySelector('.bk__reward:not(.bk__confirm)');
    ui.confirm = root.querySelector('.bk__confirm');
    ui.runeNotice = root.querySelector('.bk__toasts');
    ui.footer = root.querySelector('.bk__footer'); ui.readcount = root.querySelector('.bk__readcount');
    /* The rune card floats above the control bar, so it has to know how tall that bar is: two rows on
       a phone, one on a wide screen, and no rows in note-only mode. */
    new ResizeObserver(() => root.style.setProperty('--bk-footer-h', `${ui.footer.getBoundingClientRect().height}px`)).observe(ui.footer);
    ui.stopPicker = root.querySelector('.bk__stop-nav .route-picker');
    ui.reward.addEventListener('click', dismissReward);
    ui.confirm.addEventListener('click', (e) => { const b = e.target.closest('[data-do]'); if (b) answerQuest(b.dataset.do === 'confirmgo'); });
    ui.confirm.addEventListener('close', () => { if (pendingQuest) { pendingQuest = null; if (confirmReturn?.isConnected) confirmReturn.focus(); confirmReturn = null; } });
    ui.reward.addEventListener('cancel', (e) => { e.preventDefault(); dismissReward(); });
    ui.fill = root.querySelector('.ribbonbar i'); ui.flag = root.querySelector('.ribbonbar u'); ui.dots = root.querySelector('.bk__dots'); ui.playBtn = root.querySelector('[data-do="play"]');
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
      if (!S.solo && !S.reader && !S.ended && S.lesson) {
        const beat = beatOf(); light(beat.section, beat.quote, beat.figure); markRunes(beat);
      }
    });
    root.querySelector('.bk__toggle').addEventListener('click', () => showLeft(talk.view === 'talk' ? 'note' : 'talk'));
    /* Play runs the lesson's own transport with the talk showing, so the slides follow the script. */
    const playBtn = root.querySelector('[data-view-play]'), footPlay = () => root.querySelector('.bk__transport [data-do="play"]');
    playBtn.addEventListener('click', () => { if (talk.view !== 'talk') showLeft('talk'); footPlay()?.click(); });
    new MutationObserver(() => { const f = footPlay(); if (!f) return; const on = f.getAttribute('aria-label') === 'Pause'; playBtn.innerHTML = icon(on ? PAUSE_ICON : PLAY_ICON); playBtn.setAttribute('aria-label', on ? 'Pause the lesson' : 'Play the lesson with the talk'); playBtn.dataset.tip = on ? 'Pause (P)' : 'Play with talk (P)'; }).observe(root.querySelector('.bk__transport'), { subtree: true, attributes: true, attributeFilter: ['aria-label'] });
    /* The talk link under a note's summary is the same block the note page shows; in the book it switches tabs instead of leaving. */
    ui.note.addEventListener('click', (e) => { const a = e.target.closest('[data-note-talk-link]'); if (a) { e.preventDefault(); showLeft('talk'); root.querySelector('.bk__toggle').focus(); } });
    const expand = root.querySelector('[data-expand]');
    expand.addEventListener('click', () => setFull(!root.classList.contains('bk--full')));
    document.addEventListener('click', (e) => { if (ui.stopPicker?.open && !ui.stopPicker.contains(e.target)) ui.stopPicker.open = false; }, true);
    root.addEventListener('click', (e) => {
      const expand = e.target.closest('[data-expand-fig]');
      if (expand) { toggleFigureModal(expand.closest('figure.diagram')); return; }
      if (e.target.closest('[data-close-fig]')) toggleFigureModal(null);
    });
    /* One-key shortcuts for the lesson controls, so a keyboard student does not Tab through the book to reach them. They press the
       same buttons a mouse would, and stand down while typing, with a modifier held, or while a card is open over the book. */
    const KEYS = { p: 'play', '.': 'next', ',': 'prev', m: 'mute', s: 'speed', ']': 'nextstop', '[': 'prevstop' };
    root.addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing || loading || ui.reward.open || ui.confirm.open) return;
      if (e.target.closest?.('input,textarea,select,[contenteditable]')) return;
      if (e.key === '?') { toast('Keys: P play or pause, . next line, , previous line, S speed, M mute, [ and ] previous and next stop.'); return; }
      const button = KEYS[e.key.toLowerCase()] && root.querySelector(`.bk__footer [data-do="${KEYS[e.key.toLowerCase()]}"]`);
      if (!button || button.disabled || button.hidden || !button.getClientRects().length) return;
      e.preventDefault(); button.click();
    });
    /* With the talk showing, left and right turn its slides wherever focus is in the book. Inside the deck's own frame the deck
       handles the arrows itself, so this only covers focus on the book's own controls and page. */
    root.addEventListener('keydown', (e) => {
      if (talk.view !== 'talk' || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return;
      if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || e.isComposing || ui.reward.open || ui.confirm.open) return;
      if (e.target.closest?.('input,textarea,select,[contenteditable],[role="tab"],summary,.route-picker')) return;
      e.preventDefault();
      root.querySelector('.bk__talk iframe').contentWindow?.postMessage({ type: 'talk:step', by: e.key === 'ArrowLeft' ? -1 : 1 }, location.origin);
    });
    root.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      if (root.querySelector('figure.bk__fig-modal')) { e.stopPropagation(); toggleFigureModal(null); return; }
      e.stopPropagation();
      if (ui.reward.open || ui.confirm.open) return;       // each closes itself on Escape
      if (ui.stopPicker.open) {
        e.preventDefault();
        ui.stopPicker.open = false;
        ui.stopPicker.querySelector('summary').focus();
      } else close();
    });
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
    const handleControls = (e) => { const b = e.target.closest('[data-do]'); if (!b || loading) return; const a = b.dataset.do;
      if (a === 'play') toggle(); else if (a === 'next') step(1); else if (a === 'prev') step(-1);
      else if (a === 'nextstop' && b.dataset.quest) askQuest(b.dataset.quest, 'next', b);
      else if (a === 'nextquest') askQuest(nextQuestId(), 'next', b);
      else if (a === 'questnav') askQuest(b.dataset.quest, b.dataset.dir, ui.stopPicker.querySelector('summary'));
      else if (a === 'nextstop' || a === 'prevstop') {
        jumpToStop(questOf(S.stop).local + (a === 'nextstop' ? 1 : -1));
        if (b.disabled) ui.stopPicker.querySelector('summary').focus({preventScroll:true});
      }
      else if (a === 'pickstop') {
        jumpToStop(+b.dataset.stop);
        ui.stopPicker.open = false;
        ui.stopPicker.querySelector('summary').focus({preventScroll:true});
      }
      else if (a === 'toggledone') {
        const index = +b.dataset.stop;
        setStopDone(index, !PROG[questOf(S.stop).id].has(index));
      }
      else if (a === 'review') {
        if (objectivesDone()) focusTrial();
        else { ui.objectives.open = true; ui.objectives.querySelector('summary').focus(); }
      }
      else if (a === 'marktrial' && objectivesDone()) {
        const checkbox = ui.guide.querySelector('.bk__trial input');
        if (!checkbox.checked) checkbox.click();
        ui.playBtn.focus();
      }
      else if (a === 'mute') {
        S.muted = !S.muted;
        try { localStorage.setItem(MUTE_KEY, S.muted ? '1' : '0'); } catch { /* the choice just does not persist */ }
        updateMute();
      }
      else if (a === 'voice') {
        S.ai = !S.ai;
        try { localStorage.setItem(VOICE_KEY, S.ai ? 'ai' : 'me'); } catch { /* the choice just does not persist */ }
        const was = S.playing; aheadKey = ''; clipLoaded = ''; if (was) pauseVoice();
        updateVoice(); if (was) say();
      }
      else if (a === 'speed') {
        const progress = S.playing ? Math.min(1, (performance.now() - lineStart) / beatMs(beatOf().text)) : 0;
        const speeds = [DEFAULT_SPEED, 1.25, 1.5, 2, 1, 0.75];
        S.speed = speeds[(speeds.indexOf(S.speed) + 1) % speeds.length]; updateSpeed();
        if (clipLive()) voice.playbackRate = S.speed;
        else if (S.playing) say(progress);
      } };
    ui.guide.addEventListener('click', (e) => { if (e.target.closest('[data-do="voice"]')) handleControls(e); });
    ui.ctl.addEventListener('click', handleControls);
    ui.footer.addEventListener('click', handleControls);
    root.dataset.page = 'note';
  }

  function updateMute() {
    const button = root.querySelector('[data-do="mute"]');
    if (!button) return;
    voice.muted = ahead.muted = S.muted;
    button.hidden = !Object.keys(S.takes || {}).length;       // a lesson with no recording has nothing to mute
    button.innerHTML = soundIcon(S.muted);
    button.setAttribute('aria-pressed', String(S.muted));
    const label = S.muted ? 'Unmute the voice' : 'Mute the voice';
    button.setAttribute('aria-label', label); button.title = label + ' (M)';
  }
  /* The voice switch shows only in a lesson that has both Tjakoen's takes and an AI read of them. */
  const hasAlt = () => Object.values(S.takes || {}).some((t) => t && !t.synthetic && t.ai);
  function updateVoice() {
    const button = root.querySelector('[data-do="voice"]');
    if (button) {
      button.hidden = !hasAlt();
      button.textContent = S.ai ? 'AI Voice' : "TJ's Voice";
      button.setAttribute('aria-pressed', String(S.ai));
      const label = S.ai ? 'Voice: AI. Switch to my own recording' : 'Voice: my own recording. Switch to the AI voice';
      button.setAttribute('aria-label', label); button.title = label;
    }
    paintGuide();
  }
  /* The guide is a robot with a label exactly when the line on the page has an AI recording: the rule reads the synthetic flag of the take that plays, never the lesson or the chapter. */
  function paintGuide() {
    const dlg = ui.guide?.querySelector('.dlg'); if (!dlg || !S.lesson) return;
    const ai = !!clipOf()?.synthetic;
    drawGuide(dlg.querySelector('canvas'), ai);
    dlg.dataset.voice = ai ? 'ai' : 'me';
    dlg.querySelector('.plate').textContent = ai ? 'Meccha-Tjakoen, the new guide' : 'Tjakoen, the Guide';
    dlg.querySelector('.aivoice').hidden = !ai || hasAlt();   // with a switch, the switch names the voice
  }
  function updateSpeed() {
    const button = root.querySelector('[data-do="speed"]');
    button.textContent = `${S.speed}×`;
    button.setAttribute('aria-label', `Playback speed: ${button.textContent}`); button.title = 'Change the playback speed (S)';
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
  /* Reading the note alone has no Guide to say how far along it is, so the footer says it: a part counts once it has stayed on screen for a moment. */
  function renderReadCount() {
    const on = S.reader && !!S.lesson; ui.readcount.hidden = !on; if (!on) return;
    const total = stopOf().beats.length, n = Math.min(covered.size, total);
    ui.readcount.textContent = n === total ? 'Every part read' : `${n} of ${total} parts read`;
    ui.readcount.title = 'A part counts once it has been on screen for a moment, so scroll at reading pace.';
  }
  function renderTrial() {
    const trial = ui.guide.querySelector('.bk__trial');
    trial.innerHTML = `<h4>Trial</h4><span>${readingText(stopOf().trial)}</span>
      <label><input type="checkbox" ${doneStop(S.stop) ? 'checked' : ''}> Mark trial done · +100 XP</label>`;
    trial.querySelector('input').addEventListener('change', (e) => {
      const q = questOf(S.stop), set = PROG[q.id]; if (!set) return;
      if (e.target.checked) { set.add(q.local); toast('+100 XP · Trial done'); } else set.delete(q.local);
      persist(); renderDots();
      renderReadActions();
      if (S.ended) renderChapterFinish();
    });
  }
  function renderReadActions() {
    const done = doneStop(S.stop);
    const { id, local } = questOf(S.stop);
    const stops = QUESTS.find(quest => quest.id === id).stops;
    ui.stopPicker.querySelector('summary .label').textContent = `Stop ${local+1} of ${stops.length}`;
    ui.stopPicker.dataset.done = String(done);
    ui.stopPicker.querySelector('.route-picker__list').innerHTML = stops.map((title, i) => {
      const completed = PROG[id].has(i);
      return `<div class="picker-row" ${i===local?'data-current':''}><button type="button" class="rowbtn" data-do="pickstop" data-stop="${i}" ${i===local?'aria-current="step"':''}><span class="n" data-done="${completed}" ${completed?'aria-label="Done"':''}>${i+1}</span><span>${esc(title)}</span></button><button type="button" class="tick" data-do="toggledone" data-stop="${i}" aria-pressed="${completed}" aria-label="${completed?'Mark stop not done':'Mark stop done'}: ${esc(title)}"></button></div>`;
    }).join('') + ['previous', 'next'].map((dir) => {
      const id = neighbourQuestId(dir === 'next' ? 1 : -1), quest = id && QUESTS.find((entry) => entry.id === id);
      const text = dir === 'next' ? 'Next quest' : 'Previous quest';
      return `<button type="button" class="picker-quest" data-do="questnav" data-dir="${dir}" data-quest="${id || ''}" ${quest ? `title="${esc(quest.title).replace(/"/g, '&quot;')}"` : 'disabled'}>${dir === 'next' ? '' : '\u25c0 '}${text}${quest ? `: ${esc(quest.title)}` : ''}${dir === 'next' ? ' \u25b6' : ''}</button>`;
    }).join('');
    ui.footer.querySelector('[data-do="prevstop"]').disabled = local === 0;
    // At a quest's last stop the same arrow carries on to the next quest, so no one has to go back to the map to continue the path.
    const nextQuest = local === stops.length - 1 ? nextQuestId() : null, arrow = ui.footer.querySelector('[data-do="nextstop"]');
    arrow.disabled = local === stops.length - 1 && !nextQuest;
    arrow.dataset.quest = nextQuest || '';
    arrow.classList.toggle('primary', !!nextQuest);       // filled, so the way on stands out from the plain stop arrows
    const arrowLabel = nextQuest ? 'Next quest' : 'Next stop';
    arrow.setAttribute('aria-label', arrowLabel); arrow.title = arrowLabel + ' (])';
    ui.footer.querySelector('[data-do="prevstop"]').title = 'Previous stop ([)';
  }
  /* Completion can be set from the stop list, not only the trial checkbox, so the reader can tick a
     stop they finished without opening it. The trial stays the single source of truth for the save. */
  function setStopDone(index, done) {
    const { id, local } = questOf(S.stop), set = PROG[id];
    if (!set || index === local ? doneStop(S.stop) === done : set.has(index) === done) return;
    if (done) set.add(index); else set.delete(index);
    persist(); renderTrial(); renderReadActions(); renderDots();
    if (S.ended) renderChapterFinish();
    if (done) toast('+100 XP · Stop done');
  }
  /* The quests run in the order of the path on the map, so the next quest is the one after this in that order. */
  function neighbourQuestId(step) {
    const ids = PATH.stages.flatMap((stage) => stage.quests), at = ids.indexOf(questOf(S.stop).id);
    return at >= 0 ? ids[at + step] || null : null;
  }
  const nextQuestId = () => neighbourQuestId(1);
  /* Changing quest is asked about first: the arrow and the buttons sit where a thumb lands by accident, and the reader should see where they are going. */
  let pendingQuest = null, confirmReturn = null;
  function askQuest(id, direction, opener) {
    const quest = QUESTS.find((entry) => entry.id === id); if (!quest || loading) return;
    pendingQuest = id; confirmReturn = opener || document.activeElement;
    ui.confirm.querySelector('h3').textContent = `Go to the ${direction} quest?`;
    ui.confirm.querySelector('.bk__confirm-title').textContent = quest.title;
    ui.stopPicker.open = false;
    ui.confirm.showModal();
    ui.confirm.querySelector('[data-do="confirmgo"]').focus();
  }
  function answerQuest(go) {
    const id = pendingQuest, back = confirmReturn; pendingQuest = null; confirmReturn = null;
    ui.confirm.close();
    if (go && id) goQuest(id);
    else if (back?.isConnected) back.focus();
  }
  function goQuest(id) {
    const reader = S.reader, page = root.dataset.page, expanded = root.classList.contains('bk--full');
    close(); selectQuest(id);
    openQuest(id, !reader, -1, panel.querySelector(reader ? '[data-act="note"]' : '[data-act="begin"]'));
    root.dataset.page = page;
    setFull(expanded);
  }
  function jumpToStop(index) {
    const { id, local } = questOf(S.stop);
    const quest = QUESTS.find(entry => entry.id === id);
    if (index < 0 || index >= quest.stops.length || index === local) return;
    ui.stopPicker.open = false;
    const [lesson, stop] = quest.ls?.[index] ?? [quest.lesson, quest.li[index]];
    if (lesson === S.lesson.id) { gotoStop(stop); return; }
    const reader = S.reader, page = root.dataset.page, expanded = root.classList.contains('bk--full');
    close();
    open({lesson, stop, reader, opener:panel.querySelector(reader ? '[data-act="note"]' : '[data-act="begin"]')});
    root.dataset.page = page;
    setFull(expanded);
  }
  function renderProjectTask(quest, local) {
    ui.noteBody?.querySelector('.bk__portfolio-task')?.remove();
    const task = window.QuestTasks[quest?.id];
    if (!task || !ui.noteBody || local !== quest.stops.length - 1) return;
    const card = h('section', 'bk__portfolio-task');
    card.innerHTML = '<h4></h4><p>Optional project task</p><h5></h5><p class="bk__task-instructions"></p><ol></ol><p>Add the public link to your roadmap so someone reading your guild card can see what you built.</p><button type="button">Add evidence</button>';
    card.querySelector('h4').textContent = `Your turn · ${window.QuestProjects[quest.stage]}`;
    card.querySelector('h5').textContent = task[0];
    card.querySelector('.bk__task-instructions').textContent = task[1];
    const list = card.querySelector('ol');
    for (const slug of PATH.stages.find((stage) => stage.n === quest.stage).quests) {
      const milestone = window.QuestTasks[slug];
      if (!milestone) continue;
      const [title] = milestone;
      const item = h('li');
      const current = slug === quest.id;
      item.textContent = current ? `○ Current: ${title}` : '✓ Earlier: ';
      if (!current) {
        const earlier = QUESTS.find((entry) => entry.id === slug);
        if (!earlier) continue;
        const link = h('a');
        link.href = `/learn#quest=${encodeURIComponent(slug)}`;
        link.target = '_top';
        link.textContent = title;
        link.addEventListener('click', (event) => {
          if (!event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) {
            event.preventDefault();
            close();
            selectQuest(slug);
            openQuest(slug, !!earlier.lesson, earlier.stops.length - 1, panel.querySelector('[data-act="begin"],[data-act="note"]'), true);
          }
        });
        item.append(link);
      }
      list.append(item);
      if (current) break;
    }
    card.querySelector('button').addEventListener('click', (event) => {
      if (S.playing) toggle();
      window.Guild.open(event.currentTarget);
    });
    const signoff = ui.noteBody.querySelector(':scope > hr.rule:last-of-type');
    if (signoff) signoff.before(card);
    else ui.noteBody.append(card);
  }
  function focusTrial() {
    setTab('book');
    const trial = ui.guide.querySelector('.bk__trial');
    trial.scrollIntoView({ block: 'nearest', behavior: reduced() ? 'auto' : 'smooth' });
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
  function readCovered() {
    const saved = read(OBJECTIVE_KEY)[objectiveKey()];
    return new Set(Array.isArray(saved) ? saved.filter((i) => Number.isInteger(i) && i >= 0 && i < stopOf().beats.length) : []);
  }
  function refreshSavedProgress() {
    if (!root || root.hidden || !S.lesson || loading) return;
    covered = readCovered();
    dismissToasts();
    renderObjectives();
    renderTrial();
    renderReadActions();
    renderDots();
    if (S.ended) renderChapterFinish();
    if (S.tab === 'runes' || S.tab === 'pack') renderAlt(S.tab);
  }
  /* A line is covered once, whether it was played, stepped to or read in the note. */
  /* The lines a stop has covered are kept per stop. The stop on screen also keeps them in memory, because the objectives list shows them. */
  function savedCovered(si) {
    if (si === S.stop) return covered;
    const saved = read(OBJECTIVE_KEY)[`${S.lesson.id}:${si}`];
    return new Set(Array.isArray(saved) ? saved : []);
  }
  function coverAt(si, bi) {
    const set = savedCovered(si);
    if (set.has(bi)) return false;
    set.add(bi);
    const progress = read(OBJECTIVE_KEY);
    progress[`${S.lesson.id}:${si}`] = [...set];
    write(OBJECTIVE_KEY, progress);
    if (si === S.stop) renderObjectives();
    if (set.size === S.lesson.stops[si].beats.length) completeStop(si);
    return true;
  }
  /* Covering every line of a stop, by listening or by reading it in the note, is what the trial checkbox stands for, so it ticks itself.
     The reader can still untick it. A line covered again later does not tick it back, because only the last new line gets here. */
  function completeStop(si) {
    const q = questOf(si), set = PROG[q.id];
    if (!set || set.has(q.local)) return;
    set.add(q.local); persist();
    window.track?.('quest_stop', q.id + ':' + q.local);
    const region = window.Guild?.finishedRegion?.(q.id);
    toast(region ? `+100 XP · Stop complete · ${region} finished, your badge is on the map` : '+100 XP · Stop complete');
    if (si !== S.stop) return;
    const onTrial = document.activeElement?.closest?.('.bk__trial') && document.activeElement.matches('input');
    renderTrial(); renderReadActions(); renderDots();
    if (onTrial) ui.guide.querySelector('.bk__trial input')?.focus({ preventScroll: true });
    if (S.ended) renderChapterFinish();
  }
  const coverIndex = (i) => coverAt(S.stop, i);
  const coverBeat = () => coverIndex(S.beat);
  /* The runes a line teaches are collected the first time the line is covered, by any of those routes. */
  function awardRunes(beat, si = S.stop) {
    const have = read(RUNE_KEY);
    const fresh = runesFor(beat, S.lesson.stops[si]).filter((rune) => !have[`${S.lesson.id}:${rune.id}`]);
    if (!fresh.length) return;
    const chapter = si;
    for (const rune of fresh) {
      have[`${S.lesson.id}:${rune.id}`] = 1;
      runeToast(rune, chapter);
    }
    write(RUNE_KEY, have);
    if (S.tab === 'runes') renderAlt('runes');
  }
  function renderAlt(t) {
    const L = S.lesson; if (!L) { ui.alt.innerHTML = ''; return; }
    const have = read(RUNE_KEY);
    if (t === 'script') {
      ui.alt.innerHTML = `<h4>Stop ${S.stop + 1} · Script</h4><ol class="bk__script">${stopOf().beats.map((beat) => `<li>${readingText(beat.text)}</li>`).join('')}</ol>`;
      markScriptLine();
    } else if (t === 'runes') {
      ui.alt.innerHTML = '<div class="mini"><h3>Runes</h3><div class="runes"></div><small>A rune is one idea from a stop, collected the first time its line is played or read in the note. Open one to read it again.</small></div>';
      const grid = ui.alt.querySelector('.runes');
      L.stops.forEach((stop, i) => stop.runes.forEach((r) => {
        const got = have[`${L.id}:${r.id}`];
        const b = h('button', 'rn' + (got ? '' : ' off'), `<canvas width="7" height="7" aria-hidden="true"></canvas><div>${esc(r.id.replace(/-/g, ' '))}<small>${got ? esc(r.quote) : `not learned yet · stop ${i + 1}`}</small></div>`);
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
      if (previousBounds.top < panelBounds.bottom && previousBounds.bottom > panelBounds.top) line.scrollIntoView({ block: 'center', behavior: reduced() ? 'auto' : 'smooth' });
    }
  }

  function toast(msg) { ui.toast.textContent = msg; ui.toast.hidden = false; clearTimeout(toast._t); toast._t = setTimeout(() => (ui.toast.hidden = true), 2600); }

  function say(progress = 0) {
    const b = beatOf(), clip = clipOf();
    if (clip) {
      if (clipLive() && voice.ended) { advanceBeat(); return; }       // resumed during the pause after a line: go on, do not replay it
      playClip(clip); typeOut(b.text, clip.ms / S.speed); return;
    }
    const ms = beatMs(b.text);
    lineStart = performance.now() - ms * progress;
    typeOut(b.text, ms);
    speak(ms * (1 - progress), () => { if (S.playing) advanceBeat(); });
  }
  function typeOut(text, ms) {
    clearInterval(typer); const el = ui.guide.querySelector('.say'); if (!el) return;
    paintGuide();
    if (reduced() || !S.playing) { el.innerHTML = esc(text); return; }
    const duration = ms * 0.75;
    // Lay the whole line out once with every letter in its own span, so the text never reflows while the voice reads it.
    el.innerHTML = esc(text);
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    const cells = [];
    for (const node of nodes) {
      const frag = document.createDocumentFragment();
      for (const match of node.nodeValue.matchAll(/\P{M}\p{M}*/gsu)) {
        const cell = document.createElement('span'); cell.className = 'u'; cell.textContent = match[0];
        frag.append(cell); cells.push(cell);
      }
      node.replaceWith(frag);
    }
    // a sentence ends at . ! ? or … once a space or the end follows it
    let sentenceId = 0, ended = false;
    const sentenceOf = cells.map((cell) => {
      const ch = cell.textContent;
      if (ended && /\s/.test(ch)) { sentenceId++; ended = false; return sentenceId - 1; }
      if (!/[\s"'”’)\]]/.test(ch)) ended = /[.!?…]/.test(ch);
      return sentenceId;
    });
    let shown = 0;
    function render() {
      const spoken = clipLive() ? (voice.currentTime + TEXT_LEAD_S) / ((voice.duration || clipOf().ms / 1000) - TEXT_EARLY_S) : (performance.now() - lineStart) / duration;
      const target = Math.min(cells.length, Math.max(0, spoken * cells.length));
      // Ease toward the audio position so a stall catches up over a few frames; never pass the target, so the text stays within TEXT_LEAD_S of the voice.
      shown = target < shown || target - shown < 1 ? target : shown + (target - shown) * 0.35;
      const count = Math.floor(shown);
      // the whole line stays on the page: unread letters are dimmed and the sentence being spoken is highlighted
      const sentence = count > 0 ? sentenceOf[Math.min(count, cells.length) - 1] : -1;
      cells.forEach((cell, i) => { cell.classList.toggle('u', i >= count); cell.classList.toggle('now', sentenceOf[i] === sentence); });
      if (count >= cells.length) clearInterval(typer);
    }
    typer = setInterval(render, 32);
    render();
  }
  function markRunes(b) {
    for (const r of runesFor(b)) marginRune(r.id);
  }
  function runesFor(beat, stop = stopOf()) {
    return stop.runes.filter((r) => r.section === beat.section && beat.quote && squash(beat.quote).includes(squash(r.quote).slice(0, 24)));
  }
  function advanceBeat() {
    stopVoice();
    /* Playing the line covers it. Stepping past it by hand covers it only if it stayed up as long as a reader needs, so Next line cannot pay out the trial. */
    const stayed = performance.now() - beatShownAt >= readMs(beatOf());
    if (S.playing || stayed) { coverBeat(); awardRunes(beatOf()); }
    if (S.beat >= stopOf().beats.length - 1) { endStop(); return; }
    S.beat++; showBeat(); if (S.playing) say();
  }
  function beatForRune(stop, rune) {
    return stop.beats.find((beat) => beat.section === rune.section && beat.quote && squash(beat.quote).includes(squash(rune.quote).slice(0, 24)));
  }
  /* A rune earned is a corner notification: it never covers the note, it can be opened for the
     achievement, and it steps aside on its own so a run of runes does not become a queue of dialogs. */
  function dismissToasts() {
    ui.runeNotice.replaceChildren();
    ui.runeNotice.hidden = true;
  }
  function runeToast(rune, chapter) {
    const card = h('div', 'rune-toast');
    const openBtn = h('button', 'rune-toast__open');
    openBtn.type = 'button';
    openBtn.setAttribute('aria-label', `Rune earned: ${rune.id.replace(/-/g, ' ')}`);
    const runeCanvas = h('canvas');
    runeCanvas.width = 7; runeCanvas.height = 7; runeCanvas.setAttribute('aria-hidden', 'true');
    drawRune(runeCanvas, runeIndex(rune.id), inkColor());
    const label = h('span', 'rune-toast__text', `<b>Rune earned</b><span>${esc(rune.id.replace(/-/g, ' '))}</span>`);
    openBtn.append(runeCanvas, label);
    const dismissBtn = h('button', 'rune-toast__x', '\u00d7');
    dismissBtn.type = 'button'; dismissBtn.setAttribute('aria-label', 'Dismiss rune notification');
    card.append(openBtn, dismissBtn);
    let hideTimer;
    const dismiss = () => { clearTimeout(hideTimer); card.remove(); if (!ui.runeNotice.children.length) ui.runeNotice.hidden = true; };
    openBtn.addEventListener('click', () => { dismiss(); showRune(rune, chapter, true, ui.playBtn); });
    dismissBtn.addEventListener('click', dismiss);
    card.addEventListener('pointerenter', () => clearTimeout(hideTimer));
    card.addEventListener('pointerleave', () => { hideTimer = setTimeout(dismiss, 5000); });
    ui.runeNotice.hidden = false;
    ui.runeNotice.append(card);
    while (ui.runeNotice.children.length > 3) ui.runeNotice.firstElementChild.remove();
    hideTimer = setTimeout(dismiss, 12000);
  }
  function showRune(rune, chapterIndex, earned = true, returnFocus = null) {
    const stop = S.lesson.stops[chapterIndex] || stopOf();
    const card = ui.reward.firstElementChild, beat = beatForRune(stop, rune);
    drawRune(card.querySelector('canvas'), runeIndex(rune.id), inkColor());
    card.querySelector('h3').textContent = earned ? 'Rune earned' : 'Rune not learned yet';
    card.querySelector('strong').textContent = rune.id.replace(/-/g, ' ');
    card.querySelector('.bk__reward-means').textContent = rune.means || beat?.text || rune.quote;
    card.querySelector('blockquote').textContent = rune.quote;
    card.querySelector('.bk__reward-where').textContent = `Stop ${questOf(chapterIndex).local + 1} · ${stop.title}`;
    card.querySelector('.bk__reward-xp').textContent = earned ? '+25 XP' : 'Play or read its line to collect it';
    card.dataset.earned = String(earned);
    rewardReturn = returnFocus;
    ui.reward.showModal();
  }
  function dismissReward() {
    if (!ui.reward.open) return;
    ui.reward.close();
    const back = rewardReturn; rewardReturn = null;
    if (back?.isConnected) back.focus();
  }

  let beatShownAt = 0;
  function showBeat() {
    beatShownAt = performance.now();
    const s = stopOf(), b = beatOf(); light(b.section, b.quote, b.figure); markRunes(b);
    if (!S.playing) typeOut(b.text, 0);
    markScriptLine();
    const total = s.beats.length, pct = Math.round((S.beat + 1) / total * 100); ui.fill.style.width = pct + '%'; ui.flag.style.left = 'calc(' + pct + '% - ' + Math.round(pct / 10) + 'px)';
    ui.playBtn.textContent = S.playing ? '❚❚' : '▶';
    ui.playBtn.setAttribute('aria-label', S.playing ? 'Pause' : 'Play');
  }

  function renderStop() {
    stopWatching();
    const s = stopOf(), q = questOf(S.stop), qq = QUESTS.find((x) => x.id === q.id), r = qq ? REG[qq.region - 1] : null;
    /* The stop number is the quest's, not the lesson file's: a note cut into two lesson parts still reads in one sequence. */
    const stopNumber = qq ? q.local + 1 : S.stop + 1;
    const stopCount = qq ? qq.stops.length : S.lesson.stops.length;
    ui.crumb.textContent = (r ? r.name + ' · ' : '') + (qq ? 'Quest ' + qq.order + ' · ' : '') + 'Stop ' + stopNumber + ' of ' + stopCount + ' · ' + s.title;
    ui.guide.innerHTML = `<div class="dlg"><div class="portrait"><canvas width="24" height="24" aria-hidden="true"></canvas><small class="aivoice" hidden>AI Voice</small><button type="button" class="voicebtn" data-do="voice" aria-pressed="false" hidden></button></div><div><h4>Stop ${S.stop + 1} · The Guide speaks</h4><div class="plate">Tjakoen, the Guide</div><div class="say"></div></div></div>
      <section class="bk__takeaways"><h4>Stop takeaways</h4><ul>${s.digest.map((point) => `<li>${readingText(point)}</li>`).join('')}</ul></section>
      <section class="trial bk__trial"></section>`;
    covered = readCovered();
    ui.objectives.open = false;
    renderObjectives(); renderTrial(); renderReadActions(); renderProjectTask(qq, q.local); renderReadCount();
    updateVoice();
    renderDots();
    if (S.reader) {
      clearMarks();
      const heading = s.from === 'intro' ? null : ui.noteBody?.querySelector(`#${CSS.escape(s.from)}`);
      if (heading) scrollNote(heading);
      else ui.note.scrollTop = 0;
    } else {
      showBeat();
      if (S.tab !== 'book') renderAlt(S.tab);
    }
    watchReading();
  }
  function renderDots() { ui.dots.innerHTML = S.lesson.stops.map((_, i) => `<i ${doneStop(i) ? 'data-d' : ''} ${i === S.stop ? 'data-now' : ''}></i>`).join(''); }

  let navigation = 0, diagramListeners;
  /* Figures grow when they upgrade, after the note has already scrolled to the stop's line, and that can push the line off screen
     (a phone opening on a later stop showed the top of the note under a stop 2 heading). Put the line back only if it has gone. */
  function keepPlace() {
    if (!S.lesson || S.solo || !ui.noteBody) return;
    const from = stopOf().from;
    const target = S.reader ? (from === 'intro' ? null : ui.noteBody.querySelector(`#${CSS.escape(from)}`)) : marks[0];
    if (!target) return;
    const box = ui.note.getBoundingClientRect(), at = target.getBoundingClientRect();
    if (at.bottom < box.top || at.top > box.bottom) scrollNote(target);
  }
  /* ---------- the Talk tab: the note's talk version beside the note (standards/NOTE-STANDARD.md, "Every note has a talk") ----------
     The deck is /talks/<slug>?embed in an iframe. Each slide names the note sections it comes from (data-sections), so a lesson beat
     that lights a section in the Note tab moves the deck to that section's slide in the Talk tab. A section with several beats walks
     through its slides in order. */
  const PLAY_ICON = 'M7 4v16l13-8z', PAUSE_ICON = 'M6 4h4v16H6zM14 4h4v16h-4z';
  const talk = { slug: '', view: 'note', slides: [], loaded: '', full: null, current: '' };
  function talkSlugIn(box) { const a = box && box.querySelector('[data-note-talk-link]'); return a ? a.getAttribute('href').replace(/^\/talks\//, '') : ''; }
  function setLeftTabs(slug) {
    talk.slug = slug || ''; talk.view = 'note';
    root.querySelector('.bk__view').hidden = !talk.slug;
    if (talk.full !== null) { setFull(talk.full); talk.full = null; }
    showLeft('note');
  }
  function showLeft(view) {
    talk.view = view;
    const pane = root.querySelector('.bk__talk'), frame = pane.querySelector('iframe');
    root.querySelector('.bk__toggle').setAttribute('aria-checked', String(view === 'talk'));
    /* The talk gets the whole page: the book expands for it and goes back to how the reader had it. */
    if (view === 'talk' && talk.full === null) { talk.full = root.classList.contains('bk--full'); if (!talk.full) setFull(true); }
    else if (view === 'note' && talk.full !== null) { setFull(talk.full); talk.full = null; }
    root.classList.toggle('bk--talk', view === 'talk');
    ui.note.hidden = view === 'talk'; pane.hidden = view !== 'talk';
    if (view === 'talk' && talk.slug && talk.loaded !== talk.slug) {
      talk.loaded = talk.slug; talk.slides = [];
      frame.addEventListener('load', () => {
        try { talk.slides = [...frame.contentDocument.querySelectorAll('.presentation__slide')].map((s) => ({ id: s.dataset.id || '', sections: (s.dataset.sections || '').split(/\s+/).filter(Boolean) })); } catch { talk.slides = []; }
        talkFollow(); try { frame.contentWindow.focus(); } catch { /* the frame is not ready: a click will focus it */ }
      }, { once: true });
      frame.src = '/talks/' + talk.slug + '?embed#1';
    } else if (view === 'talk') { talkFollow(); try { frame.contentWindow.focus(); } catch { /* not ready */ } }
    else if (!S.solo && !S.reader && !S.ended && S.lesson) { const beat = beatOf(); light(beat.section, beat.quote, beat.figure); }
  }
  /* The slide for the current beat: the nth slide of its section, where n is how many earlier beats in this stop named the same section. */
  /* The deck tells the book which slide is up, and its back button asks to return to the note at that slide's part of it. */
  window.addEventListener('message', (e) => {
    if (e.origin !== location.origin || !e.data) return;
    if (e.data.type === 'talk:slide') talk.current = e.data.id;
    if (e.data.type !== 'talk:back') return;
    const id = e.data.id || talk.current, sections = (talk.slides.find((s) => s.id === id) || {}).sections || [];
    showLeft('note');
    if (S.playing) return;                       // playing: the note is already lit at the line being spoken
    clearMarks();
    const at = sections[0], heading = !at || at === 'intro' ? null : ui.noteBody?.querySelector('[id="' + CSS.escape(at) + '"]');
    if (heading) { headingHl = heading; heading.classList.add('hl'); scrollNote(heading); } else ui.note.scrollTo({ top: 0, behavior: reduced() ? 'auto' : 'smooth' });
  });
  function talkFollow() {
    if (talk.view !== 'talk' || !S.lesson || S.solo || S.reader || S.ended) return;
    const beat = beatOf(); if (!beat) return;
    const here = talk.slides.filter((s) => s.sections.includes(beat.section));
    if (!here.length) return;
    const nth = stopOf().beats.slice(0, S.beat).filter((b) => b.section === beat.section).length;
    root.querySelector('.bk__talk iframe').contentWindow?.postMessage({ type: 'talk:goto', id: here[Math.min(nth, here.length - 1)].id, quote: beat.quote, figure: beat.figure }, location.origin);
  }
  async function mountNote(slug, request) {
    diagramListeners?.abort();
    clearMarks(); ui.noteBody = null;
    ui.note.innerHTML = '<p class="sub">Opening the note…</p>';
    try {
      const note = await loadNote(slug);
      if (request !== navigation) return;
      const box = note.cloneNode(true);
      if (root.classList.contains('bk--bionic')) setNoteBionic(box, true);
      ui.note.replaceChildren(box); ui.noteBody = box; ui.note.scrollTop = 0;
      setLeftTabs(talkSlugIn(box));
      Promise.all([mountNoteDiagrams(box), mountNoteFigures(box)]).then(() => { if (request === navigation && ui.noteBody === box) keepPlace(); });
    }
    catch {
      if (request !== navigation) return;
      ui.note.innerHTML = `<p>The note could not be opened here. <a href="${noteHref(QUESTS.find((x) => x.id === slug) || { id: slug })}" target="_blank" rel="noopener">Open it on its own.</a></p>`;
    }
  }
  /* GRAIN draws two kinds of figure into a note: its own diagrams arrive with the toolbar and the
     viewer's class names, and a Mermaid fence arrives as a plain figure with a bare SVG. Both are
     handed to the same generated island the note pages load, so pan, zoom and tracing behave the same
     here as on the page. */
  /* A diagram opens full size over the book, for a screen too small to read it in the column. The figure itself moves into view, so pan and zoom keep working; a placeholder keeps the note from jumping. */
  function toggleFigureModal(figure) {
    const open = root.querySelector('figure.bk__fig-modal');
    if (open) {
      open.classList.remove('bk__fig-modal');
      root.classList.remove('bk--figmodal');
      root.querySelector('.bk__fig-shade')?.remove();
      const back = open.querySelector('[data-expand-fig]'); back.textContent = '⤢'; back.title = back.ariaLabel = 'Open the diagram full size';
      open._holder?.remove(); open._holder = null;
      open.querySelector('[data-zoom="reset"]')?.click();
      back.focus();
      if (!figure || figure === open) return;
    }
    if (!figure) return;
    const holder = document.createElement('div'); holder.style.height = figure.getBoundingClientRect().height + 'px';
    figure.before(holder); figure._holder = holder;
    const shade = document.createElement('div'); shade.className = 'bk__fig-shade'; shade.dataset.closeFig = '';
    figure.before(shade);   // beside the figure, so both share one stacking context
    figure.classList.add('bk__fig-modal');
    root.classList.add('bk--figmodal');
    const close = figure.querySelector('[data-expand-fig]'); close.textContent = '✕'; close.title = close.ariaLabel = 'Close the full-size diagram';
    figure.querySelector('[data-zoom="reset"]')?.click();
  }
  /* A note can carry live figures, such as the six rules or the model picker. They arrive as static
     HTML and are upgraded by the same script the note pages load, with the same stylesheet, so a figure
     that plays on its page plays here. Links inside one stay in the note instead of moving the map. */
  async function mountNoteFigures(note) {
    if (!note.querySelector('[data-live-figure]')) return;
    try {
      if (!document.querySelector('link[data-live-figure-css]')) {
        const sheet = document.createElement('link');
        sheet.rel = 'stylesheet'; sheet.href = '/learn-map/live-figure.css'; sheet.dataset.liveFigureCss = '';
        await new Promise((done) => { sheet.onload = sheet.onerror = done; document.head.append(sheet); });
      }
      const { mountLiveFigures } = await import('/site/figures.js');
      if (root.hidden || ui.noteBody !== note) return;
      await mountLiveFigures(note);
    } catch { /* the static figure stays, and it already says what the figure says */ }
    for (const link of note.querySelectorAll('[data-live-figure] a[href^="#"]')) {
      link.addEventListener('click', (event) => {
        event.preventDefault();
        note.querySelector('[id="' + CSS.escape(link.getAttribute('href').slice(1)) + '"]')?.scrollIntoView({ block: 'start' });
      });
    }
  }
  async function mountNoteDiagrams(note) {
    const figures = [...note.querySelectorAll('figure.diagram, figure[data-variant="diagram"]')];
    if (!figures.length) return;
    try {
      const { mountDiagrams, mermaidFrame } = await import('/site/diagram-island.js');
      if (root.hidden || ui.noteBody !== note) return;
      const template = document.createElement('template');
      template.innerHTML = mermaidFrame;
      for (const figure of figures) {
        if (figure.matches('.diagram')) continue;
        const svg = figure.querySelector('svg[viewBox]');
        if (!svg) continue;
        const { x, y, width, height } = svg.viewBox.baseVal;
        if (x || y || !width || !height) continue;
        const frame = template.content.firstElementChild.cloneNode(true);
        svg.classList.add('diagram__svg');
        svg.style.removeProperty('max-width');
        svg.dataset.w = width; svg.dataset.h = height;
        figure.classList.add('diagram');
        figure.dataset.diagram = frame.dataset.diagram;
        figure.prepend(frame.querySelector('.diagram__bar'));
      }
      // Panning is the one thing the hint needs to say; the buttons explain themselves.
      for (const figure of figures) {
        const hint = figure.querySelector('.diagram__hint'); if (hint) hint.textContent = 'Drag to pan.';
        const bar = figure.querySelector('.diagram__bar');
        if (bar && !bar.querySelector('[data-expand-fig]')) {
          const open = document.createElement('button');
          open.type = 'button'; open.dataset.expandFig = ''; open.textContent = '⤢'; open.title = open.ariaLabel = 'Open the diagram full size';
          bar.append(open);
        }
      }
      diagramListeners = new AbortController();
      mountDiagrams(diagramListeners.signal);
    } catch {
      // The cached drawings are still readable if the optional viewer cannot load.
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
    if (d < 0 && S.beat === 0) { if (S.playing) say(); return; }
    S.beat += d; showBeat(); if (S.playing) say();
  }
  /* The end of a chapter: the bar is full, so the main button becomes the way on. */
  const lastStop = () => S.stop === S.lesson.stops.length - 1;
  function renderChapterFinish() {
    const objectives = objectivesDone(), done = objectives && doneStop(S.stop);
    ui.finish.hidden = false;
    ui.finish.querySelector('p').textContent = done ? 'Stop complete.' :
      objectives ? 'Objectives complete. Do the trial and mark it done before moving on.' :
        'Some objectives are still open. Finish those lines, then do the trial.';
    const review = ui.finish.querySelector('[data-do="review"]');
    review.textContent = objectives ? 'Scroll to Trial' : 'Show objectives';
    review.hidden = done;
    ui.finish.querySelector('[data-do="marktrial"]').hidden = !objectives || done;
    const q = questOf(S.stop), more = nextQuestId() && q.local === QUESTS.find((x) => x.id === q.id).stops.length - 1;
    ui.finish.querySelector('[data-do="nextquest"]').hidden = !more;
  }
  function endStop() {
    stopVoice(); S.playing = false; S.ended = true; clearMarks();
    ui.playBtn.textContent = '↻';
    ui.playBtn.setAttribute('aria-label', 'Reset this stop');
    ui.playBtn.classList.remove('primary');
    ui.guide.querySelector('.say').innerHTML = esc(lastStop() ? "That's the last stop." : "That's the stop.");
    renderChapterFinish();
    if (objectivesDone()) {
      ui.objectives.open = false;
      setTab('book');
      ui.guide.querySelector('.bk__trial').scrollIntoView({ block: 'nearest', behavior: reduced() ? 'auto' : 'smooth' });
    }
    ui.fill.style.width = '100%'; ui.flag.style.left = 'calc(100% - 10px)';
  }
  function resetEnd() { S.ended = false; ui.playBtn.classList.add('primary'); ui.finish.hidden = true; }
  function toggle() {
    if (S.ended) { resetEnd(); S.beat = 0; showBeat(); return; }
    if (S.playing) { S.playing = false; pauseVoice(); ui.playBtn.textContent = '▶'; ui.playBtn.setAttribute('aria-label', 'Play'); typeOut(beatOf().text, 0); return; }
    S.playing = true; ui.playBtn.textContent = '❚❚'; ui.playBtn.setAttribute('aria-label', 'Pause'); say();
  }

  /* ---------- open and close ---------- */
  let opener = null, background = [], loading = false;
  function setLoading(on) {
    loading = on;
    ui.footer.inert = on;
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
    background = Array.from(document.body.children).filter((el) => el instanceof HTMLElement && el !== root && !el.inert && !el.matches('script,style,.lvl'));   // the level-up banner is a live region the book itself triggers, so it must stay announced
    background.forEach((el) => { el.inert = true; });
    const request = ++navigation;
    setLoading(true);
    S.solo = !!opts.solo; S.reader = !!opts.reader;
    root.classList.toggle('bk--solo', S.solo || S.reader);
    setTab('book'); S.playing = false; S.speed = DEFAULT_SPEED; updateSpeed(); updateMute(); resetEnd();
    ui.footer.hidden = S.solo;
    root.dataset.page = 'note';
    ui.guide.textContent = ''; ui.crumb.textContent = ''; ui.note.textContent = '';
    S.lesson = null;
    if (S.solo) {
      const quest = QUESTS.find((x) => x.id === opts.quest);
      ui.crumb.textContent = quest?.title || '';
      await mountNote(opts.quest, request);
      if (request === navigation) {
        if (quest) renderProjectTask(quest, quest.stops.length - 1);
        if (opts.task) ui.noteBody?.querySelector('.bk__portfolio-task')?.scrollIntoView();
        setLoading(false);
      }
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
      S.takes = await fetch('audio/' + encodeURIComponent(opts.lesson) + '/takes.json').then((r) => (r.ok ? r.json() : {})).catch(() => ({}));
      aheadKey = ''; clipLoaded = '';
      if (request !== navigation) return;
      S.lesson = lesson;
      updateMute(); updateVoice();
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
    if (opts.task) ui.noteBody?.querySelector('.bk__portfolio-task')?.scrollIntoView();
    if (document.activeElement === root.querySelector('.bk__x')) {
      if (ui.playBtn.getClientRects().length) ui.playBtn.focus(); else ui.note.focus();
    }
  }
  function close(rest) {
    if (!root || root.hidden) return;
    navigation++;
    diagramListeners?.abort();
    ui.runeNotice.replaceChildren(); ui.runeNotice.hidden = true; if (ui.reward.open) ui.reward.close(); if (ui.confirm?.open) ui.confirm.close();
    const at = S.lesson && !S.solo ? questOf(S.stop) : null;
    stopVoice(); stopWatching(); S.playing = false; clearMarks(); setFull(false); root.hidden = true; document.body.style.overflow = ''; persist();
    background.forEach((el) => { el.inert = false; });
    background = [];
    if (typeof onBookClosed === 'function') onBookClosed(rest === true, at);
    const action = opener?.dataset.act;
    const button = opener?.isConnected ? opener : action && document.querySelector(`#panel button[data-act="${CSS.escape(action)}"]`);
    button?.focus();
  }
  window.Book = { open, close, refreshSavedProgress, drawRune, runeIndex };
})();
