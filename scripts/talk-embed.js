/* site/talk-embed.js: lets the questbook drive a talk shown in its Talk tab.
 *
 * The book loads /talks/<slug>?embed in an iframe. In that mode the page hides the deck's own bar so
 * the book's tabs are the only chrome, tells the parent which slide is up, and moves to a slide when the
 * parent asks. The deck itself stays GRAIN's presentation organism; this file only uses its public seam:
 * the presentation:slide event and the dots it draws. Outside an iframe it does nothing.
 *
 *   parent -> talk   { type: "talk:goto", id: "<slide data-id>" } or { type: "talk:step", by: -1 | 1 }
 *   talk -> parent   { type: "talk:slide", id, index, total } and { type: "talk:back", id } from the back button
 * goto may also carry the beat's quote or figure name, which lights the matching element (data-lit) on the slide.
 */
const deck = document.querySelector('.presentation[data-deck]');
/* A fragment is a bullet that lands on its own click, which is right for a presenter and wrong for someone reading a slide: next and
   previous take one press per fragment before they change slide. In the book and on a phone the slide shows whole, so a press is a slide.
   The deck reads its fragments from the DOM on every move, so dropping the class here is enough. */
if (deck && (new URLSearchParams(location.search).has('embed') || matchMedia('(max-width: 760px)').matches)) {
  deck.querySelectorAll('.frag').forEach((f) => f.classList.remove('frag'));
}
const embedded = deck && window.parent !== window && new URLSearchParams(location.search).has('embed');
if (embedded) {
  document.documentElement.setAttribute('data-embed', '');
  const slides = [...deck.querySelectorAll('.presentation__slide')];
  deck.addEventListener('presentation:slide', (e) => {
    const index = slides.findIndex((s) => s.hasAttribute('data-current') || s.getAttribute('aria-current') === 'true');
    const title = e.detail && e.detail.title;
    const at = index >= 0 ? index : slides.findIndex((s) => s.dataset.title === title);
    parent.postMessage({ type: 'talk:slide', id: slides[at]?.dataset.id || '', index: at, total: slides.length }, location.origin);
  });
  window.addEventListener('message', (e) => {
    if (e.origin !== location.origin || !e.data) return;
    if (e.data.type === 'talk:step') { deck.querySelector(e.data.by < 0 ? '[data-ctl="prev"]' : '[data-ctl="next"]')?.click(); return; }
    if (e.data.type !== 'talk:goto') return;
    const at = slides.findIndex((s) => s.dataset.id === e.data.id);
    const dot = at >= 0 && deck.querySelectorAll('[data-dots] .presentation__dot')[at];
    if (dot) dot.click();
    light(at >= 0 ? slides[at] : null, e.data.quote, e.data.figure);
  });
  /* The element the spoken line is about. A slide names the lines it carries with data-lit (a phrase from the line's quote); a line that
     points at a figure finds it by its accessible name, the way the note does. Nothing matches, nothing lights: the slide itself is the cue. */
  const squash = (t) => String(t || '').replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/\s+/g, ' ').trim().toLowerCase();
  function light(slide, quote, figure) {
    deck.querySelectorAll('.talk-lit').forEach((n) => n.classList.remove('talk-lit'));
    if (!slide) return;
    const q = squash(quote), f = squash(figure);
    let hit = null;
    if (f) hit = [...slide.querySelectorAll('[aria-label]')].find((n) => squash(n.getAttribute('aria-label')).includes(f));
    if (!hit && q) hit = [...slide.querySelectorAll('[data-lit]')].find((n) => n.dataset.lit.split('|').some((p) => { const k = squash(p); return k && (q.includes(k) || k.includes(q)); }));
    if (!hit && (q || f)) hit = slide.querySelector('.slide-head');   /* a line the slide has no phrase for still lights what the slide is about */
    if (hit) hit.classList.add('talk-lit');
  }
  /* The way back to the note, top right. The book moves the note to the section the slide on screen comes from. */
  const back = document.createElement('button');
  back.type = 'button'; back.className = 'talk-back'; back.setAttribute('aria-label', 'Back to the note'); back.title = 'Back to the note';
  back.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h12a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM9 8h6M9 12h6M9 16h4"/></svg>';
  back.addEventListener('click', () => {
    const cur = slides.find((s) => s.hasAttribute('data-current'));
    parent.postMessage({ type: 'talk:back', id: cur?.dataset.id || '' }, location.origin);
  });
  deck.append(back);
  /* A link to the note, on the last slide, would load the note in place of the whole book. Inside the book it means the same as the back button. */
  deck.addEventListener('click', (e) => {
    const a = e.target.closest && e.target.closest('a[data-note-link]');
    if (!a) return;
    e.preventDefault();
    back.click();
  });
}
