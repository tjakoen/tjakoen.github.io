// e2e/nest-fixture.ts — the colony's debug surface in one typed place.
//
// The nest specs reach into the simulation through window.__nest, and every one of them used to cast
// that access to any. That let a renamed field pass review and fail only when the browser ran it, and
// it repeated the same shapes six times. This module is the one declaration: the fields and verbs the
// tests actually drive. Internals a test only reads through one narrow call stay unknown, which is
// the honest type for a debug hook the game does not promise to keep.
import { expect, type Page } from "@playwright/test";

export type NestSpot = { x: number; y: number };

export interface NestAnt {
  id: number;
  role: string;
  job?: string;
  side?: string;
  where?: string;
  x: number;
  y: number;
  hp?: number;
  heading: number;
  path?: number[][];
  k?: number;
  nextBite?: number;
  fightUntil?: number;
  el: HTMLElement;
  block?: HTMLElement | null;
  mini?: NestMound | null;
  scoutRoute?: unknown;
  letter?: unknown;
  tongue?: boolean;
  dead?: boolean;
  hidden?: boolean;
  raidMini?: NestMound;
  [key: string]: unknown;
}

export interface NestTrail {
  block: HTMLElement;
  ants: Set<NestAnt>;
  pts: number[][];
  start?: [number, number];
  end?: [number, number];
  born?: number;
  lastUse?: number;
  [key: string]: unknown;
}

export interface NestMound {
  base: [number, number];
  hole: [number, number];
  el: HTMLElement;
  hp: number;
  guards: Set<unknown>;
  spot: NestSpot;
  next?: number;
  sealed?: number;
  cool?: number;
  [key: string]: unknown;
}

export interface NestParty {
  final?: boolean;
  wanderers?: unknown[];
  dancers: unknown[];
  [key: string]: unknown;
}

export interface NestState {
  ants: NestAnt[];
  trails: NestTrail[];
  built: number;
  squashed: number;
  speed: number;
  over: boolean;
  party: NestParty | null;
  partyIndex: number;
  eggs: unknown[];
  stores: number;
  meals: number;
  stolen: Set<unknown>;
  hiddenLetters: Set<unknown>;
  cache: unknown;
  cacheLetters: unknown[];
  builder: NestAnt | null;
  [key: string]: unknown;
}

export interface NestRival {
  active: boolean;
  ants: NestAnt[];
  trails: NestTrail[];
  minis: NestMound[];
  mound: NestMound | null;
  stolen: Set<unknown>;
  returnAt: number;
  tier: number;
  war: boolean;
  hp: number;
  nextWorship: number;
  nextMiniAt: number;
  founding: unknown;
  constructing?: NestMound;
  el: HTMLElement;
  exits: unknown[];
  nextExit: number;
  sealed?: unknown;
  [key: string]: unknown;
}

export interface NestDebug {
  state: NestState;
  rival: NestRival;
  home: NestMound;
  minis: NestMound[];
  pageLetters: number;
  startParty(final?: boolean): void;
  startRival(): void;
  forceRivalSteal(): boolean;
  makeMini(spot: NestSpot): NestMound;
  findMiniSpot(): NestSpot | null;
  squash(ant: unknown): void;
  newAnt(role: string, route: string, d?: number): NestAnt;
  spawnPageAnt(role: string, at: number[], mini: unknown): NestAnt;
  spawnRivalUnit(job: string, at: number[], path?: number[][], sweet?: unknown): NestAnt;
  rivalCombat(now?: number): void;
  finishFights(): void;
  wipeTrail(trail: NestTrail, at: [number, number]): void;
  checkWipe(): void;
  consumeRivalLetter(): void;
  retreatRival(): void;
  removeRivalAnt(ant: NestAnt): void;
  foundRival(): void;
  needOf(...args: unknown[]): number;
  finishPage(): void;
}

declare global {
  interface Window {
    advanceNoteFrames?: (milliseconds: number) => Promise<void>;
    __nestStray?: { spawn: (force?: boolean) => void; cancel: () => void };
    __rafCount?: number;
    __nestResetSamples?: number[];
    __nest?: NestDebug;
  }
}

/** Open the debug panel and wait until its handle is published. The panel is the same one a visitor
 *  gets; only the URL flag that exposes the handle is test-only. */
export async function openDebugNest(page: Page): Promise<void> {
  await page.goto("/?nest-debug");
  await page.locator(".nest-switch").click();
  await expect(page.locator("#nest-mock")).toBeVisible();
  await page.waitForFunction(() => Boolean(window.__nest));
}
