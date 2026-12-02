import { describe, expect, test } from "bun:test";
import {
  advanceBuild,
  blockedByTrailMate,
  trailClearance,
  combatHealth,
  combatPower,
  damageMound,
  duelOdds,
  foodShares,
  groupCanWin,
  roleSpeed,
  RIVAL_FOUNDING_TIME,
  RIVAL_MOUND_HEALTH,
  MOUND_BITE_INTERVAL,
  stepMovement,
  storeCapacity,
  worshipReturnAt,
  worshipTarget,
  rivalCaps,
  moundSide,
  chooseMoundSpot,
  miniSiteSpots,
  pickSpreadTarget,
  pickBranchTarget,
} from "./nest-simulation.js";
import { antClasses, antMarkup, miniArt } from "./nest-assets.js";

describe("shared nest rules", () => {
  test("mound bites remove one shared hit point without going below zero", () => {
    expect(RIVAL_MOUND_HEALTH).toBe(16);
    expect(RIVAL_FOUNDING_TIME).toBe(3.2);
    expect(MOUND_BITE_INTERVAL).toBe(1.1);
    expect(damageMound(16)).toBe(15);
    expect(damageMound(1)).toBe(0);
    expect(damageMound(0)).toBe(0);
  });

  test("movement eases heading and uses its explicit clock for sway", () => {
    const ant = { id: 3, x: 0, y: 0, heading: Math.PI, job: "follow" };
    const arrived = stepMovement(ant, 20, 0, 0.1, 10, { now: 240, blocked: () => false });
    expect(arrived).toBe(false);
    expect(ant.heading).toBeCloseTo(Math.PI - 0.9 * Math.PI, 6);
    expect(ant.x).toBeCloseTo(1, 6);
  });

  test("ants queue behind same-trail ants moving in the same direction", () => {
    const leader = { id: 1, x: 38, y: 0, px: 37, py: 0, heading: 0, job: "follow", trailId: "trail-1", where: "page" };
    const follower = { id: 2, x: 20, y: 0, px: 20, py: 0, heading: 0, job: "follow", trailId: "trail-1", where: "page" };
    expect(blockedByTrailMate(follower, [leader, follower])).toBe(true);
    expect(blockedByTrailMate({ ...follower, trailId: "trail-2" }, [leader, follower])).toBe(false);
    expect(blockedByTrailMate({ ...follower, heading: Math.PI }, [leader, follower])).toBe(false);
    expect(blockedByTrailMate({ ...follower, stuck: 1 }, [leader, follower])).toBe(false);
  });

  test("a trail follower uses only the space left by the ant ahead", () => {
    const trail = {};
    const leader = { id: 1, x: 19, y: 0, heading: 0, job: "follow", trail };
    const follower = { id: 2, x: 0, y: 0, heading: 0, job: "follow", trail };
    const maxStep = trailClearance(follower, [leader, follower], 50, 0);
    expect(maxStep).toBe(1);
    stepMovement(follower, 50, 0, 0.1, 44, { now: 0, maxStep, wander: 0 });
    expect(follower.x).toBe(1);
    expect(trailClearance(follower, [leader, follower], 50, 0)).toBe(0);
    leader.x += 3;
    expect(trailClearance(follower, [leader, follower], 50, 0)).toBe(3);
    expect(trailClearance(follower, [{ ...leader, trail: {} }, follower], 50, 0)).toBe(Infinity);
    expect(trailClearance(follower, [{ ...leader, job: "home" }, follower], 50, 0)).toBe(Infinity);
    expect(trailClearance(follower, [{ ...leader, x: follower.x }, follower], 50, 0)).toBe(0);
  });

  test("an inbound worker queues behind the center of a letter crew", () => {
    const trail = {};
    const carrier = { id: 1, x: 16, y: 8, cx: 19, cy: 0, heading: 0, job: "carry", trail };
    const follower = { id: 2, x: 0, y: 0, heading: 0, job: "home", trail };
    expect(trailClearance(follower, [carrier, follower], 50, 0)).toBe(1);
  });

  test("two converging followers yield in one direction at a bend", () => {
    const trail = {};
    const first = { id: 1, x: 0, y: -3, heading: Math.PI / 6, job: "follow", trail };
    const second = { id: 2, x: 0, y: 3, heading: -Math.PI / 6, job: "follow", trail };
    expect(trailClearance(first, [first, second], 35, 17)).toBe(Infinity);
    expect(trailClearance(second, [first, second], 35, -17)).toBe(0);
  });

  test("carried letters keep the game's load and role speeds", () => {
    expect(roleSpeed("worker", "carry", 100, { letterNeed: 1 })).toBe(100);
    expect(roleSpeed("worker", "carry", 100, { letterNeed: 3 })).toBeCloseTo(62.5);
    expect(roleSpeed("flyer", "carry", 100, { letterNeed: 3 })).toBe(170);
    expect(roleSpeed("scout", "scout", 100)).toBe(135);
  });

  test("feed portions alternate between stores and meals, including a dead queen", () => {
    expect(foodShares(3, false, true)).toEqual({ stores: 2, meals: 1, feedFlip: true });
    expect(foodShares(2, false, false)).toEqual({ stores: 0, meals: 2, feedFlip: false });
    expect(foodShares(0, false, true)).toEqual({ stores: 1, meals: 0, feedFlip: true });
  });

  test("combat values preserve role health, group threshold, and duel odds", () => {
    expect(combatPower("worker", "main")).toBe(1);
    expect(combatPower("guard", "rival")).toBe(2);
    expect(combatHealth("guard", "rival")).toBe(2);
    expect(groupCanWin(2, combatHealth("guard", "rival"))).toBe(true);
    expect(groupCanWin(1, 2)).toBe(false);
    expect(duelOdds("soldier", "guard")).toBe(0.6);
    expect(duelOdds("flyer", "rival-flyer")).toBe(0.75);
  });

  test("store, build, and worship thresholds keep the game's values", () => {
    expect([0, 1, 4, 8].map(storeCapacity)).toEqual([12, 18, 36, 36]);
    expect(advanceBuild(0, 4)).toBe(0.5);
    expect(advanceBuild(0.95, 1)).toBe(1);
    expect(worshipTarget(0)).toBe(8);
    expect(worshipTarget(20)).toBe(20);
    expect(worshipReturnAt(9000)).toBe(6800);
  });

  test("ant roles and progressive mounds use shared game assets", () => {
    expect(antMarkup()).toContain('class="legs-a"');
    expect(antMarkup({ role: "flyer" })).toContain('class="wing"');
    expect(antMarkup({ role: "rival-guard" })).toBe(antMarkup({ role: "soldier" }));
    expect(antClasses("rival-guard", "rival")).toContain("rival");
    expect(antClasses("rival-worker", "rival")).toContain("rival-worker");
    expect(miniArt(0)).not.toBe(miniArt(1));
    expect(miniArt(0)).toContain("\u2800");
  });
});

describe("rival sizing", () => {
  test("a small colony still gets the minimum rival", () => {
    expect(rivalCaps(0, 0)).toEqual({ ants: 3, trails: 3, minis: 1 });
    expect(rivalCaps(6, 1)).toEqual({ ants: 3, trails: 3, minis: 1 });
  });

  test("a large colony in a late tier hits every ceiling", () => {
    expect(rivalCaps(40, 3)).toEqual({ ants: 20, trails: 5, minis: 3 });
  });

  test("the rival keeps a little over half the colony and grows with the tier", () => {
    expect(rivalCaps(20, 1)).toEqual({ ants: 12, trails: 3, minis: 2 });
    expect(rivalCaps(30, 2).ants).toBeGreaterThan(rivalCaps(30, 1).ants);
  });
});

describe("rival mound placement", () => {
  const page = { width: 1600, height: 3000 };
  const size = { w: 100, h: 40 };
  const home = [200, 400];
  const first = () => 0;
  const base = { home, side: 1, lastBase: null, page, size, rand: first, clear: () => true };

  test("the home side decides which way the rival goes", () => {
    expect(moundSide(200, 1600)).toBe(1);
    expect(moundSide(1400, 1600)).toBe(-1);
  });

  test("an open page puts the rival on the far ring, beyond the minimum reach", () => {
    const pick = chooseMoundSpot(base);
    expect(pick.stage).toBe("ring");
    expect((pick.x - home[0]) * 1).toBeGreaterThanOrEqual(260);
    expect(Math.hypot(pick.x - home[0], pick.y - home[1])).toBeGreaterThanOrEqual(430);
    expect(Math.abs(pick.y - home[1])).toBeLessThanOrEqual(460);
  });

  test("the same random draws give the same spot", () => {
    expect(chooseMoundSpot(base)).toEqual(chooseMoundSpot(base));
  });

  test("a mirrored home mirrors the pick to the other side", () => {
    const pick = chooseMoundSpot({ ...base, home: [1400, 400], side: -1 });
    expect(pick.stage).toBe("ring");
    expect(pick.x).toBeLessThan(1400 - 260 + 1);
  });

  test("separation holds while any ring spot can honour it", () => {
    const earlier = chooseMoundSpot(base);
    const again = chooseMoundSpot({ ...base, lastBase: [earlier.x, earlier.y] });
    expect(again.stage).toBe("ring");
    expect(Math.hypot(again.x - earlier.x, again.y - earlier.y)).toBeGreaterThanOrEqual(260);
  });

  // The decision recorded in the run report: separation from the previous mound is a preference,
  // not an invariant. When the only clear patch sits on the previous mound, the rival founds there
  // rather than not appearing at all.
  test("separation is a preference: the last resort drops it when only the old patch is clear", () => {
    const last = [640, 520];
    const nearOld = (box) => Math.hypot((box[0] + box[2]) / 2 - last[0], (box[1] + box[3]) / 2 - (last[1] - size.h / 2)) < 120;
    const pick = chooseMoundSpot({ ...base, lastBase: last, clear: nearOld });
    expect(pick).not.toBeNull();
    expect(pick.stage).toBe("last-resort");
    expect(Math.hypot(pick.x - last[0], pick.y - last[1])).toBeLessThan(260);
  });

  test("the scan stage honours separation and prefers the far, opposite side", () => {
    const openOnlyFar = (box) => (box[0] + box[2]) / 2 > 1100 && (box[0] + box[2]) / 2 < 1200;
    const pick = chooseMoundSpot({ ...base, clear: openOnlyFar, lastBase: [100, 100] });
    expect(pick.stage).toBe("scan");
    expect(pick.x).toBeGreaterThan(1050);
  });

  test("a page with no clear patch gives no rival spot", () => {
    expect(chooseMoundSpot({ ...base, clear: () => false })).toBeNull();
  });

  test("the pick is random only inside a band just beyond the nearest spot", () => {
    const low = chooseMoundSpot({ ...base, rand: () => 0 });
    const high = chooseMoundSpot({ ...base, rand: () => 0.999 });
    const reach = (p) => Math.hypot(p.x - home[0], p.y - home[1]);
    expect(Math.abs(reach(low) - reach(high))).toBeLessThan(140);
  });
});

describe("rival mini sites", () => {
  const moundBase = [900, 500];
  const homeBase = [200, 400];

  test("sites keep 90px apart, avoid the main home, and stop at the count asked for", () => {
    const sites = miniSiteSpots({ moundBase, homeBase, occupied: [], count: 2, fits: () => true });
    expect(sites).toHaveLength(2);
    expect(Math.hypot(sites[0].x - sites[1].x, sites[0].y - sites[1].y)).toBeGreaterThanOrEqual(90);
    for (const s of sites) expect(Math.hypot(s.x - homeBase[0], s.y - homeBase[1])).toBeGreaterThanOrEqual(180);
  });

  test("an existing mini blocks the sites around it", () => {
    const open = miniSiteSpots({ moundBase, homeBase, occupied: [], count: 1, fits: () => true })[0];
    const blocked = miniSiteSpots({ moundBase, homeBase, occupied: [[open.x, open.y]], count: 1, fits: () => true })[0];
    expect(Math.hypot(blocked.x - open.x, blocked.y - open.y)).toBeGreaterThanOrEqual(90);
  });

  test("ground that does not fit yields nothing, and the caller's list is left alone", () => {
    const occupied = [];
    expect(miniSiteSpots({ moundBase, homeBase, occupied, count: 2, fits: () => false })).toEqual([]);
    expect(occupied).toEqual([]);
  });

  test("a site too close to home is skipped", () => {
    const sites = miniSiteSpots({ moundBase: [260, 400], homeBase, occupied: [], count: 1, fits: () => true });
    for (const s of sites) expect(Math.hypot(s.x - homeBase[0], s.y - homeBase[1])).toBeGreaterThanOrEqual(180);
  });
});

describe("rival trail targets", () => {
  const hole = [0, 0];
  const at = (x, y, extra = {}) => ({ ox: x, oy: y, x, y, ...extra });

  test("with no trail yet the closest reachable letter wins", () => {
    const pick = pickSpreadTarget([at(300, 0, { id: "far" }), at(100, 0, { id: "near" })], hole, []);
    expect(pick.id).toBe("near");
  });

  test("letters beyond the 620px reach are ignored", () => {
    expect(pickSpreadTarget([at(700, 0)], hole, [])).toBeNull();
  });

  test("with trails open the new one spreads away from every end", () => {
    const pick = pickSpreadTarget([at(100, 0, { id: "beside" }), at(0, 400, { id: "apart" })], hole, [{ x: 100, y: 0 }]);
    expect(pick.id).toBe("apart");
  });

  test("a letter that rounds to an existing trail end is never chosen", () => {
    expect(pickSpreadTarget([at(100.4, 0.2)], hole, [{ x: 100, y: 0 }])).toBeNull();
  });

  test("a branch keeps at least 55px from every end and takes the widest gap", () => {
    const avoid = [{ x: 100, y: 0 }];
    const pick = pickBranchTarget([at(120, 0, { id: "tooClose" }), at(100, 200, { id: "wide" }), at(100, 100, { id: "mid" })], hole, avoid);
    expect(pick.id).toBe("wide");
    expect(pickBranchTarget([at(120, 0)], hole, avoid)).toBeNull();
  });

  test("a first branch ranks by distance from the hole", () => {
    expect(pickBranchTarget([at(100, 0, { id: "a" }), at(300, 0, { id: "b" })], hole, []).id).toBe("b");
    expect(pickBranchTarget([at(700, 0)], hole, [])).toBeNull();
  });
});
