// site/figure-regions.js: a tour of the Learn path map, one stop at a time.
//
// Seven stops: the whole map, then the six regions in the order the path visits them. Next plays the recorded
// camera move to the following stop (the map zooms in to the Harbor, then the view pans from region to region),
// Prev plays the way back, and each recording rests on its last frame, so the picture always shows the stop you
// are at. A caption with the stop's name fades in once the move lands. The server sends a still of the whole map
// and a plain table of the six regions, and this file swaps in the version that plays. The arrow keys work while
// the figure has focus.

const STOPS = [
  { key: 'map', name: 'The whole map', quests: '1 to 27', count: 27, what: 'Six regions on one island. The Harbor is where you start and the Summit is where it ends.' },
  { key: 'harbor', name: 'The Harbor', quests: '1 to 13', count: 13, what: 'The basics. Where you start, and the longest stretch of the path.' },
  { key: 'loop-forest', name: 'Loop Forest', quests: '14 to 17', count: 4, what: 'Working in loops: plan, run, check, repeat.' },
  { key: 'model-mines', name: 'Model Mines', quests: '18 to 20', count: 3, what: 'Choosing a model and reading what it says back.' },
  { key: 'guild-hall', name: 'Guild Hall', quests: '21 to 23', count: 3, what: 'Putting a team on AI work.' },
  { key: 'grain-keep', name: 'GRAIN Keep', quests: '24 to 25', count: 2, what: 'Designing so an AI can operate it.' },
  { key: 'summit', name: 'The Summit', quests: '26 to 27', count: 2, what: 'The two arguments the rest rests on.' },
];

const STILL = '/media/notes/learn-tour-map.png';
const move = (from, to) => `/media/notes/learn-tour-${STOPS[from].key}-to-${STOPS[to].key}.gif`;

export function mountRegions(host) {
  host.innerHTML = `<div class="regions" data-regions role="group" tabindex="0" aria-label="A tour of the map, one stop at a time. Use the arrow keys, or the Previous and Next buttons.">
    <div class="regions__view">
      <img class="regions__img" data-regions-img src="${STILL}" width="800" height="472" alt="" data-lightbox>
      <p class="regions__cap" data-regions-cap aria-live="polite"></p>
    </div>
    <p class="regions__what" data-regions-what></p>
    <div class="regions__nav">
      <button type="button" class="regions__step" data-step="-1">← Previous</button>
      <span class="regions__count" data-regions-count></span>
      <button type="button" class="regions__step" data-step="1">Next →</button>
    </div>
  </div>`;
  const root = host.querySelector('[data-regions]');
  if (!root) return false;
  const img = root.querySelector('[data-regions-img]');
  const cap = root.querySelector('[data-regions-cap]');
  const what = root.querySelector('[data-regions-what]');
  const count = root.querySelector('[data-regions-count]');
  const prev = root.querySelector('[data-step="-1"]');
  const next = root.querySelector('[data-step="1"]');
  let at = 0;
  let plays = 0;

  const render = (from) => {
    const s = STOPS[at];
    // A GIF restarts only when it is fetched again, so each move asks for the same file with a new query.
    img.src = from === null ? STILL : `${move(from, at)}?play=${++plays}`;
    img.alt = `${s.name}${at ? `, quests ${s.quests}` : ''}.`;
    what.textContent = at ? `${s.what} Quests ${s.quests}, ${s.count} in all.` : s.what;
    count.textContent = `${at + 1} of ${STOPS.length} · ${s.name}`;
    prev.disabled = at === 0;
    next.disabled = at === STOPS.length - 1;
    cap.classList.remove('is-in');
    cap.textContent = at ? `${s.name} · quests ${s.quests}` : `${s.name} · ${s.count} quests`;
    void cap.offsetWidth; // restart the fade
    cap.classList.add('is-in');
  };
  const go = (delta) => {
    const to = at + delta;
    if (to < 0 || to >= STOPS.length) return;
    const from = at;
    at = to;
    render(from);
  };

  root.addEventListener('click', (e) => {
    const b = e.target.closest('[data-step]');
    if (b) go(Number(b.dataset.step));
  });
  root.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') { e.preventDefault(); go(1); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); }
  });
  render(null);
  return true;
}
