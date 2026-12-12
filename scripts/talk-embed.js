/* site/talk-embed.js: lets the questbook drive a talk shown in its Talk tab.
 *
 * The book loads /talks/<slug>?embed in an iframe. In that mode the page hides the deck's own bar so
 * the book's tabs are the only chrome, tells the parent which slide is up, and moves to a slide when the
 * parent asks. The deck itself stays GRAIN's presentation organism; this file only uses its public seam:
 * the presentation:slide event and the dots it draws. Outside an iframe it does nothing.
 *
 *   parent -> talk   { type: "talk:goto", id: "<slide data-id>" } or { type: "talk:step", by: -1 | 1 }
 *   talk -> parent   { type: "talk:slide", id, index, total }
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
  });
}
