// The colony's small, deterministic rules shared by the game and the note figures.
export const STORE_COSTS = [12, 18, 24, 30, 36];
export const BUILD_TIME = 8;
export const RIVAL_FOUNDING_TIME = 3.2;
export const RIVAL_MOUND_HEALTH = 16;
export const MOUND_BITE_INTERVAL = 1.1;
export const TRAIL_FOLLOW_GAP = 18;

const hasOutboundJob = (job) => job === "follow" || job === "toLetter" || job === "scout-walk" || job === "forage";
const trailId = (ant) => ant.trailId ?? ant.trail?.id;
const leadOf = (ant) => ant.leadId ?? ant.lead;
const isActive = (ant) => ant.active ?? (ant.el !== undefined ? Boolean(ant.el) : ant.location !== "nest" && ant.where !== "nest");

// The note scenarios use a short yield at close range so their bounded loops can replay.
export function blockedByTrailMate(ant, ants, gap = TRAIL_FOLLOW_GAP) {
  const trail = trailId(ant);
  if (ant.job === "dance" || !trail || (ant.stuck || 0) >= 1) return false;
  return ants.some((other) => {
    if (other === ant || !isActive(other) || other.job === "crew") return false;
    if (trailId(other) !== trail || hasOutboundJob(other.job) !== hasOutboundJob(ant.job)) return false;
    const lead = leadOf(ant), otherLead = leadOf(other);
    if ((lead && otherLead === lead) || lead === other || otherLead === ant) return false;
    const dx = other.px - ant.x;
    const dy = other.py - ant.y;
    return Math.hypot(dx, dy) < gap && Math.cos(ant.heading - other.heading) > 0.2 &&
      dx * Math.cos(ant.heading) + dy * Math.sin(ant.heading) > 0;
  });
}

const trafficDirection = (job) => {
  if (hasOutboundJob(job) || job === "rival-follow") return 1;
  if (job === "home" || job === "carry" || job === "rival-home") return -1;
  return 0;
};

export function trailClearance(ant, ants, tx, ty, gap = TRAIL_FOLLOW_GAP) {
  const trail = ant.trailId ?? ant.trail;
  const direction = trafficDirection(ant.job);
  if (!trail || !direction) return Infinity;
  const length = Math.hypot(tx - ant.x, ty - ant.y);
  if (!length) return Infinity;
  const ux = (tx - ant.x) / length, uy = (ty - ant.y) / length;
  let clearance = Infinity;
  for (const other of ants) {
    if (other === ant || !isActive(other) || other.dead || other.el?.hidden || other.fightUntil) continue;
    if ((other.trailId ?? other.trail) !== trail || trafficDirection(other.job) !== direction) continue;
    const x = other.job === "carry" ? other.cx : other.x;
    const y = other.job === "carry" ? other.cy : other.y;
    const dx = x - ant.x, dy = y - ant.y;
    const ahead = dx * ux + dy * uy;
    if (ahead < 0 || (ahead === 0 && other.id > ant.id) || Math.abs(dx * uy - dy * ux) > gap / 2) continue;
    const goal = other.path?.[other.k];
    const vx = goal ? goal[0] - x : Math.cos(other.heading);
    const vy = goal ? goal[1] - y : Math.sin(other.heading);
    if (vx * ux + vy * uy < 0) continue;
    // At a bend two ants can both see the other ahead. Let the earlier ant go first.
    if (-dx * vx - dy * vy > 0 && other.id > ant.id) continue;
    clearance = Math.min(clearance, Math.max(0, ahead - gap));
  }
  return clearance;
}

export function damageMound(health) {
  return Math.max(0, health - 1);
}

export function storeCapacity(builtCount) {
  return STORE_COSTS[Math.min(builtCount, STORE_COSTS.length - 1)];
}

export function roleSpeed(role, job, baseSpeed, { letterNeed = 1, factor = 1 } = {}) {
  if (job === "carry") return baseSpeed * (role === "flyer" ? 1.7 : 1 / (1 + 0.3 * (letterNeed - 1))) * factor;
  if (job === "scout") return baseSpeed * 1.35 * factor;
  if (job === "fly" || role === "rival-flyer") return baseSpeed * 1.5 * factor;
  return baseSpeed * factor;
}

export function turnToward(ant, heading, dt) {
  const difference = ((heading - ant.heading + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
  ant.heading += difference * Math.min(1, 9 * dt);
}

export function stepMovement(ant, tx, ty, dt, speed, { now, blocked = () => false, maxStep = Infinity, wander = 0.12 } = {}) {
  const dx = tx - ant.x;
  const dy = ty - ant.y;
  const distance = Math.hypot(dx, dy);
  const step = Math.min(speed * dt, maxStep);
  if (distance > 0.5) turnToward(ant, Math.atan2(dy, dx), dt);
  if (distance <= step) {
    ant.x = tx;
    ant.y = ty;
    ant.paused = false;
    return true;
  }
  if (step <= 0) { ant.paused = true; return false; }
  if (ant.job !== "carry" && blocked(ant) && (ant.stuck || 0) < 0.32) {
    ant.paused = true;
    ant.stuck = (ant.stuck || 0) + dt;
    return false;
  }
  ant.paused = false;
  if (ant.stuck) ant.stuck = Math.max(0, ant.stuck - dt * 1.4);
  const sway = Math.sin(now / 240 + ant.id * 0.7) * Math.min(wander, maxStep * 0.15);
  ant.x += (dx / distance) * step - (dy / distance) * sway;
  ant.y += (dy / distance) * step + (dx / distance) * sway;
  return false;
}

export function foodShares(letterNeed, feedFlip, queenAlive = true) {
  let stores = 0;
  let meals = 0;
  let nextFlip = feedFlip;
  for (let portion = 0; portion < Math.max(1, letterNeed || 1); portion++) {
    nextFlip = !nextFlip;
    if (nextFlip && queenAlive) stores++;
    else meals++;
  }
  return { stores, meals, feedFlip: nextFlip };
}

export function combatPower(role, side = "main") {
  return side === "rival"
    ? (role === "guard" || role === "rival-guard" ? 2 : 1)
    : (role === "soldier" || role === "guard" ? 3 : 1);
}

export function combatHealth(role, side = "main") {
  return side === "rival"
    ? (role === "guard" || role === "rival-guard" ? 2 : 1)
    : (role === "soldier" || role === "guard" ? 4 : 1);
}

export function duelOdds(mainRole, rivalRole) {
  if ((mainRole === "soldier" || mainRole === "guard") && (rivalRole === "guard" || rivalRole === "rival-guard")) return 0.6;
  if (mainRole === "flyer" && (rivalRole === "flyer" || rivalRole === "rival-flyer")) return 0.75;
  return 0.5;
}

export function groupCanWin(power, health) {
  return power >= health;
}

export function advanceBuild(progress, dt, duration = BUILD_TIME) {
  return Math.min(1, Math.max(0, progress) + dt / duration);
}

export function worshipTarget(nextParty) {
  return Math.max(8, nextParty);
}

export function worshipReturnAt(until) {
  return until - 2200;
}

// The rival is an opponent, not a mirror. It keeps a little over half the main colony, so the
// player's nest can win a straight fight, and a later rival starts from the colony in front of it.
export function rivalCaps(crewCount, tier) {
  const crew = Math.max(6, crewCount);
  const level = Math.max(1, tier);
  const share = 0.58 + Math.min(0.1, (level - 1) * 0.025);
  return {
    ants: Math.max(3, Math.min(20, Math.round(crew * share))),
    trails: Math.max(3, Math.min(5, Math.ceil(crew / 7) + level - 1)),
    minis: Math.max(1, Math.min(3, Math.floor(crew / 8) + level - 1)),
  };
}

export const moundSide = (homeX, pageWidth) => (homeX < pageWidth / 2 ? 1 : -1);

const moundBox = (x, y, { w, h }) => [x - w / 2 - 10, y - h - 10, x + w / 2 + 10, y + 10];
const homeDistance = (p, home) => Math.hypot(p.x - home[0], p.y - home[1]);

// Where the rival's first mound goes. Three stages, each looser than the one before:
//   ring        18 spots on four ellipses around home, on the far side, away from the last mound;
//   scan        a page-wide grid with the same separation from the last mound, preferring far spots;
//   last-resort a coarser grid with no separation at all, only a pull toward the far side.
// Separation from the previous mound is therefore a preference, not an invariant: a page whose only
// clear patch is the old one still gets a rival, because a colony that never appears reads worse
// than one that founds close to where the last stood. The stage is returned so a test can pin it.
export function chooseMoundSpot({ home, side, lastBase, page, size, clear, rand = Math.random }) {
  const apart = (x, y) => !lastBase || Math.hypot(x - lastBase[0], y - lastBase[1]) >= 260;
  let spots = [];
  let stage = "ring";
  for (const radius of [460, 560, 660, 760]) {
    for (let k = 0; k < 18; k++) {
      const angle = (k / 18) * Math.PI * 2 + rand() * 0.2;
      const x = home[0] + Math.cos(angle) * radius;
      const y = home[1] + Math.sin(angle) * radius * 0.62;
      if ((x - home[0]) * side < 260) continue;
      if (Math.hypot(x - home[0], y - home[1]) < 430) continue;
      if (Math.abs(y - home[1]) > 460) continue;
      if (!apart(x, y)) continue;
      if (clear(moundBox(x, y, size))) spots.push({ x, y });
    }
  }
  if (!spots.length) {
    stage = "scan";
    for (let y = 80; y < page.height - 40; y += 46) {
      for (let x = 100; x < page.width - 100; x += 46) {
        if (Math.abs(y - home[1]) > 460) continue;
        if (!apart(x, y)) continue;
        if (clear(moundBox(x, y, size))) spots.push({ x, y });
      }
    }
    const far = spots.filter((p) => homeDistance(p, home) > 360);
    const opposite = far.filter((p) => (p.x - home[0]) * side > 260);
    if (opposite.length) spots = opposite;
    else if (far.length) spots = far;
  }
  if (!spots.length) {
    stage = "last-resort";
    for (let y = 80; y < page.height - 40; y += 54) {
      for (let x = 100; x < page.width - 100; x += 54) {
        if (clear(moundBox(x, y, size))) spots.push({ x, y });
      }
    }
    const away = spots.filter((p) => (p.x - home[0]) * side > 220);
    if (away.length) spots = away;
  }
  if (!spots.length) return null;
  const nearest = Math.min(...spots.map((p) => homeDistance(p, home)));
  const pool = spots.filter((p) => homeDistance(p, home) < nearest + 140);
  const { x, y } = pool[Math.floor(rand() * pool.length)];
  return { x, y, stage };
}

// Sites for the rival's mini mounds around its main mound. `occupied` is read, never changed.
export function miniSiteSpots({ moundBase, homeBase, occupied, count, fits }) {
  const taken = occupied.slice();
  const sites = [];
  for (const radius of [130, 170, 210]) {
    for (let k = 0; k < 18; k++) {
      const a = (k / 18) * Math.PI * 2;
      const x = moundBase[0] + Math.cos(a) * radius;
      const y = moundBase[1] + Math.sin(a) * radius * 0.6;
      if (!fits(x, y)) continue;
      if (Math.hypot(x - homeBase[0], y - homeBase[1]) < 180) continue;
      if (taken.some(([bx, by]) => Math.hypot(bx - x, by - y) < 90)) continue;
      taken.push([x, y]);
      sites.push({ x, y });
      if (sites.length === count) return sites;
    }
  }
  return sites;
}

const RIVAL_REACH = 620;
const sameCell = (candidate, end) => Math.round(candidate.x) === Math.round(end.x) && Math.round(candidate.y) === Math.round(end.y);

// A candidate is { ox, oy, x, y }: where the letter sits and where the trail would end.
// The first trail takes the closest reachable letter. Later ones spread away from every open end.
export function pickSpreadTarget(candidates, hole, avoid) {
  let best = null;
  let bestScore = -Infinity;
  for (const c of candidates) {
    const d = Math.hypot(c.ox - hole[0], c.oy - hole[1]);
    if (d > RIVAL_REACH) continue;
    if (avoid.some((end) => sameCell(c, end))) continue;
    const spread = avoid.length ? Math.min(...avoid.map((end) => Math.hypot(c.x - end.x, c.y - end.y))) : -d;
    if (spread > bestScore) { bestScore = spread; best = c; }
  }
  return best;
}

// A branch needs 55px of its own from every open end and takes the widest gap.
export function pickBranchTarget(candidates, hole, avoid) {
  let best = null;
  let bestScore = -Infinity;
  for (const c of candidates) {
    if (Math.hypot(c.x - hole[0], c.y - hole[1]) > RIVAL_REACH) continue;
    const nearest = avoid.length ? Math.min(...avoid.map((end) => Math.hypot(c.x - end.x, c.y - end.y))) : Math.hypot(c.x - hole[0], c.y - hole[1]);
    if (nearest < 55) continue;
    if (nearest > bestScore) { bestScore = nearest; best = c; }
  }
  return best;
}
