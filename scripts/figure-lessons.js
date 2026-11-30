// site/figure-lessons.js — the five things the Desk View build taught, each with the small animation it
// comes down to.
//
// The note serves five plain link cards (nav.lesson-cards), each pointing at the paragraph that explains
// one. This file reads those cards, so their words and links have one home, and lays them out as a stage
// and a list: pick a thing on the right, its drawing plays on the left, and a button scrolls to the
// paragraph. Without JavaScript, in print and in the static export, the cards stay as they are.

const NS = "http://www.w3.org/2000/svg";
const clamp = (v) => Math.max(0, Math.min(1, v));
const t = (x, y, s, size = 12, extra = "") =>
  `<text x="${x}" y="${y}" text-anchor="middle" style="fill:currentColor;font-size:${size}px${extra}">${s}</text>`;
const box = (x, y, w, h, extra = "") =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="6" style="fill:none;stroke:var(--line-soft);stroke-width:1.5${extra}"/>`;
const line = (x, y, w, on) =>
  `<rect x="${x}" y="${y}" width="${Math.max(0, w * on)}" height="6" rx="3" style="fill:currentColor;opacity:.45"/>`;
const caption = (s, y = 140) => t(150, y, s, 12, ";font-style:italic;fill:var(--ink-muted)");

// One drawing per card, in the order of the cards. Each takes p from 0 to 1 and returns SVG for a 300 by
// 150 stage. Words stay on screen throughout; only fills, positions and marks move.
const DRAW = [
  // 1. Say why, in one line: the reason is typed into the prompt, then copied into the handoff.
  (p) => {
    const said = clamp(p * 2.2);
    const carried = clamp(p * 2.2 - 1.2);
    return box(14, 26, 130, 74) + box(156, 26, 130, 74) +
      t(79, 44, "my prompt", 11, ";opacity:.7") + t(221, 44, "the handoff", 11, ";opacity:.7") +
      line(26, 58, 100, said) + line(26, 74, 76, said) +
      line(168, 58, 100, carried) + line(168, 74, 76, carried) +
      `<g style="opacity:${clamp(p * 4 - 2.6)}">${t(221, 92, "still there", 10, ";fill:var(--ink-muted)")}</g>` +
      caption("the reason has to travel with the work");
  },

  // 2. Find the picture: a description fades out while a room builds in the frame beside it.
  (p) => {
    const on = (i) => clamp(p * 5 - i);
    return `<g style="opacity:${0.25 + 0.75 * clamp(1.3 - p * 1.6)}">` +
        [0, 1, 2].map((i) => `<rect x="24" y="${42 + i * 16}" width="${86 - i * 18}" height="6" rx="3" style="fill:currentColor;opacity:.35"/>`).join("") +
      `</g>` +
      `<rect x="176" y="28" width="96" height="70" rx="4" style="fill:none;stroke:var(--line-soft);stroke-width:1.5"/>` +
      `<g style="opacity:${on(0)}"><line x1="176" y1="86" x2="272" y2="86" style="stroke:var(--ink);stroke-width:1.5"/></g>` +
      `<g style="opacity:${on(1)}"><rect x="198" y="64" width="50" height="9" style="fill:var(--ink)"/></g>` +
      `<g style="opacity:${on(2)}"><rect x="208" y="46" width="30" height="18" style="fill:none;stroke:var(--ink);stroke-width:1.5"/></g>` +
      `<g style="opacity:${on(3)}"><rect x="250" y="44" width="14" height="20" style="fill:none;stroke:var(--ink);stroke-width:1.5"/></g>` +
      t(79, 120, "a description", 11, ";fill:var(--ink-muted)") + t(224, 120, "a picture", 11, ";fill:var(--ink-muted)") +
      caption("words gave me a box; a picture gave me a room");
  },

  // 3. Read the handoff: one confident claim gets marked, then flagged.
  (p) => {
    const claim = clamp(p * 3 - 1);
    const flag = clamp(p * 3 - 2);
    return `<rect x="34" y="20" width="232" height="84" rx="6" style="fill:none;stroke:var(--line-soft);stroke-width:1.5"/>` +
      `<rect x="46" y="36" width="150" height="6" rx="3" style="fill:currentColor;opacity:.4"/>` +
      `<rect x="46" y="54" width="190" height="6" rx="3" style="fill:currentColor;opacity:${0.4 + claim * 0.5}"/>` +
      `<rect x="46" y="72" width="120" height="6" rx="3" style="fill:currentColor;opacity:.4"/>` +
      `<circle cx="248" cy="57" r="5" style="fill:var(--ink);opacity:${flag}"/>` +
      caption("a handoff is conclusions in a confident voice");
  },

  // 4. Look with your own eyes: the suite is green while the real window flashes.
  (p) => {
    const flash = Math.sin(p * Math.PI * 8) > 0.25 ? 0.85 : 0.1;
    return t(74, 20, "headless", 11, ";fill:var(--ink-muted)") + t(221, 20, "the real window", 11, ";fill:var(--ink-muted)") +
      box(14, 30, 120, 66) + box(156, 30, 130, 66) +
      t(74, 68, "all green", 12) +
      `<rect x="164" y="38" width="114" height="50" rx="3" style="fill:var(--ink);opacity:${flash}"/>` +
      caption("the suite passed while the room flashed");
  },

  // 5. Switch, then keep correcting: one line stalls at a plateau, the next one takes it on.
  (p) => {
    const a = clamp(p * 2);
    const b = clamp(p * 2 - 1);
    const x1 = 20 + 100 * a;
    const y1 = 116 - 40 * a;
    const x2 = 120 + 36 * a;
    const x3 = 156 + 124 * b;
    const y3 = 76 - 36 * b;
    return `<line x1="16" y1="124" x2="284" y2="124" style="stroke:var(--line-soft);stroke-width:1.5"/>` +
      `<path d="M20,116 L${x1},${y1}" style="fill:none;stroke:var(--ink);stroke-width:2"/>` +
      (a >= 1 ? `<path d="M120,76 L${x2},76" style="fill:none;stroke:var(--ink);stroke-width:2;opacity:.55"/>` : "") +
      (b > 0 ? `<path d="M156,76 L${x3},${y3}" style="fill:none;stroke:var(--ink);stroke-width:2;stroke-dasharray:4 3"/>` : "") +
      (b > 0 ? `<circle cx="156" cy="76" r="3" style="fill:var(--ink)"/>` : "") +
      t(70, 140, "one model", 11, ";fill:var(--ink-muted)") + t(226, 140, "the next", 11, ";fill:var(--ink-muted)") +
      caption("switching moved it; the correcting did not stop", 30);
  },
];

export function mountLessons(host) {
  const cards = [...host.querySelectorAll(".lesson-card")];
  if (cards.length !== DRAW.length) return false;
  const items = cards.map((a) => ({
    n: a.querySelector(".lesson-card__n")?.textContent ?? "",
    title: a.querySelector(".lesson-card__t")?.textContent ?? "",
    desc: a.querySelector(".lesson-card__d")?.textContent ?? "",
    href: a.getAttribute("href") ?? "#",
  }));

  host.innerHTML = `<div class="lessons" data-lessons>
    <div class="lessons__stage">
      <svg class="lessons__svg" viewBox="0 0 300 150" role="img" aria-live="polite" data-lessons-svg xmlns="${NS}"></svg>
      <p class="lessons__desc" data-lessons-desc></p>
      <a class="lessons__go" data-lessons-go href="#">Read it</a>
    </div>
    <div class="lessons__list" role="tablist" aria-label="The five things">
      ${items.map((r, i) => `<button type="button" role="tab" class="lessons__item" data-lesson="${i}" aria-selected="false">
        <span class="lessons__n">${r.n}</span><span class="lessons__t">${r.title}</span></button>`).join("")}
    </div>
  </div>`;

  const svg = host.querySelector("[data-lessons-svg]");
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let current = 0;
  let start = 0;
  let raf = 0;

  const frame = (now) => {
    const PLAY = 2600;
    const HOLD = 1600;
    const phase = ((now - start) % (PLAY + HOLD)) / PLAY;
    svg.innerHTML = DRAW[current](clamp(phase));
    raf = requestAnimationFrame(frame);
  };

  const select = (i) => {
    current = i;
    host.querySelectorAll("[data-lesson]").forEach((b) => b.setAttribute("aria-selected", String(Number(b.dataset.lesson) === i)));
    host.querySelector("[data-lessons-desc]").textContent = items[i].desc;
    svg.setAttribute("aria-label", `${items[i].title}. ${items[i].desc}`);
    host.querySelector("[data-lessons-go]").setAttribute("href", items[i].href);
    cancelAnimationFrame(raf);
    if (still) { svg.innerHTML = DRAW[i](1); return; }
    start = performance.now();
    raf = requestAnimationFrame(frame);
  };

  host.addEventListener("click", (e) => {
    const b = e.target.closest("[data-lesson]");
    if (b) select(Number(b.dataset.lesson));
  });
  // The section links scroll themselves: the shell scrolls a pane, not the document, and a bare
  // fragment jump leaves it where it was. scroll-margin-top on the target clears the sticky bar.
  host.querySelector("[data-lessons-go]").addEventListener("click", (e) => {
    const target = document.querySelector(items[current].href);
    if (!target) return;
    e.preventDefault();
    target.scrollIntoView({ block: "start", behavior: still ? "auto" : "smooth" });
    history.replaceState(null, "", items[current].href);
  });
  host.addEventListener("keydown", (e) => {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    const next = (current + (e.key === "ArrowDown" ? 1 : DRAW.length - 1)) % DRAW.length;
    select(next);
    host.querySelector(`[data-lesson="${next}"]`)?.focus();
    e.preventDefault();
  });

  select(0);
  return true;
}
