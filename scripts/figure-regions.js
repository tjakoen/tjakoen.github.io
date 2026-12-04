// site/figure-regions.js: the six regions of the Learn path map, one at a time.
//
// The picture on the left is a short recording of the real map flying in to a region; the buttons on the
// right choose which region it shows. Once the flight lands, a caption with the region's name and its quests
// fades in over the picture. The server sends a plain list with the same six regions and their quest
// numbers (the note carries it), and this file swaps in the version that plays. Clicking the region that is
// already showing plays its flight again.

const REGIONS = [
  { key: 'harbor', name: 'The Harbor', quests: '1 to 13', count: 13, what: 'The basics. Where you start, and the longest stretch of the path.' },
  { key: 'loop-forest', name: 'Loop Forest', quests: '14 to 17', count: 4, what: 'Working in loops: plan, run, check, repeat.' },
  { key: 'model-mines', name: 'Model Mines', quests: '18 to 20', count: 3, what: 'Choosing a model and reading what it says back.' },
  { key: 'guild-hall', name: 'Guild Hall', quests: '21 to 23', count: 3, what: 'Putting a team on AI work.' },
  { key: 'grain-keep', name: 'GRAIN Keep', quests: '24 to 25', count: 2, what: 'Designing so an AI can operate it.' },
  { key: 'summit', name: 'The Summit', quests: '26 to 27', count: 2, what: 'The two arguments the rest rests on.' },
];

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const src = (key) => `/media/notes/learn-region-${key}.gif`;

export function mountRegions(host) {
  const first = REGIONS[0];
  host.innerHTML = `<div class="regions" data-regions>
    <div class="regions__view">
      <img class="regions__img" data-regions-img src="${src(first.key)}" width="800" height="472" alt="" data-lightbox>
      <p class="regions__cap" data-regions-cap aria-live="polite"></p>
    </div>
    <p class="regions__what" data-regions-what></p>
    <div class="regions__list" role="group" aria-label="Pick a region">
      ${REGIONS.map((r, i) => `<button type="button" class="regions__btn" data-region="${i}" aria-pressed="false">
        <b class="regions__name">${esc(r.name)}</b>
        <span class="regions__q">${esc(r.quests)}</span>
      </button>`).join('')}
    </div>
  </div>`;
  const root = host.querySelector('[data-regions]');
  if (!root) return false;
  const img = root.querySelector('[data-regions-img]');
  const cap = root.querySelector('[data-regions-cap]');
  const what = root.querySelector('[data-regions-what]');
  let plays = 0;

  const show = (i) => {
    const r = REGIONS[i];
    for (const b of root.querySelectorAll('[data-region]')) b.setAttribute('aria-pressed', String(Number(b.dataset.region) === i));
    // A GIF restarts only when it is fetched again, so each play asks for the same file with a new query.
    img.src = `${src(r.key)}?play=${++plays}`;
    img.alt = `The map flying in to ${r.name}, quests ${r.quests}.`;
    what.textContent = `${r.what} Quests ${r.quests}, ${r.count} in all.`;
    cap.classList.remove('is-in');
    cap.textContent = `${r.name} · quests ${r.quests}`;
    void cap.offsetWidth; // restart the fade
    cap.classList.add('is-in');
  };

  root.addEventListener('click', (e) => {
    const b = e.target.closest('[data-region]');
    if (b) show(Number(b.dataset.region));
  });
  show(0);
  return true;
}
