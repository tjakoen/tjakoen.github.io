import { expect, test } from "bun:test";
import { keyPressOpening } from "./lesson-clean.ts";

// Window levels (20 ms each, dB) measured from three real takes: quiet, a key thump with a smaller bump after it, a gap, then the voice.
const quiet = (n: number) => Array(n).fill(-87);
const thump = [-21, -22, -29, -35, -39, -32, -36, -42, -47, -49, -52, -54, -56, -47, -51, -53, -55, -57, -55, -55, -53, -53, -56, -56, -55, -55, -59, -61, -61, -65, -70, -75];
const voice = [-42, -39, -36, -36, -17, -12, -10, -14, -18, -16, -11, -10];

test("a key-press opening is cut and the voice keeps a quarter second of room", () => {
  const s = [...quiet(7), ...thump, ...quiet(30), ...voice];
  const start = keyPressOpening(s);
  const voiceAt = (7 + thump.length + 30) * 0.02;
  expect(start).toBeGreaterThan(0.5);
  expect(start).toBeCloseTo(voiceAt - 0.25, 1);
});

test("a take that starts straight into speech is left alone", () => {
  expect(keyPressOpening([...quiet(3), ...voice, ...voice, ...voice])).toBe(0);
});

test("a short first word with a steady level is not mistaken for a key press", () => {
  const word = [-30, -29, -28, -28, -27, -28, -29, -30, -31, -33];
  expect(keyPressOpening([...quiet(5), ...word, ...quiet(20), ...voice])).toBe(0);
});

test("a voice only 100 ms behind the thump is found by the jump rule", () => {
  expect(keyPressOpening([...quiet(7), ...thump.slice(0, 12), ...quiet(5), ...voice])).toBeGreaterThan(0.3);
});

// The voice starts right behind the thump here, with no real gap (windows measured from real takes 1-4 and 3-0).
const fromTake = (a: number[]) => [-90, -90, -90, -90, -90, -90, -90, ...a];
const take14 = fromTake([-26, -35, -42, -47, -53, -33, -35, -41, -44, -51, -53, -57, -56, -57, -58, -59, -59, -58, -56, -59, -59, -55, -59, -61, -64, -67, -67, -73, -79, -81, -27, -21, -20, -23, -13, -7, -9, -10, -10, -17]);
const take30 = fromTake([-35, -37, -48, -52, -55, -55, -38, -41, -44, -50, -53, -54, -54, -56, -58, -57, -60, -62, -64, -67, -75, -50, -20, -12, -14, -16, -22, -24, -25, -13, -8, -9]);

test("a voice that starts right behind the key press is still found", () => {
  expect(keyPressOpening(take14)).toBeCloseTo((7 + 30) * 0.02 - 0.15, 1);
  expect(keyPressOpening(take30)).toBeCloseTo((7 + 22) * 0.02 - 0.15, 1);
});

test("speech that begins at once and keeps going is never cut", () => {
  expect(keyPressOpening([...quiet(7), -26, -24, -22, -20, -14, -12, -10, -12, -14, -11, -10, -12, -14, -13, -10, -9, -11, -12, -13, -14])).toBe(0);
});

// Window levels from takes where the decay runs into the voice with a ramp or a short gap (measured before the loudness step).
const take21 = [-143, -95, -89, -87, -88, -88, -88, -87, -41, -39, -45, -51, -54, -57, -36, -42, -48, -53, -56, -57, -57, -59, -57, -57, -58, -58, -58, -60, -63, -67, -72, -77, -82, -87, -84, -52, -44, -40, -43, -35, -13, -12, -11, -11, -12, -14, -13, -16];
const take32 = [-134, -86, -80, -79, -76, -62, -44, -33, -32, -37, -34, -40, -48, -52, -55, -42, -38, -40, -46, -48, -50, -52, -33, -37, -47, -48, -50, -52, -52, -52, -47, -48, -49, -52, -56, -57, -59, -61, -64, -67, -71, -35, -25, -26, -27, -12, -8, -8, -8, -9];
const take13 = [-136, -93, -87, -88, -88, -88, -86, -83, -38, -31, -38, -45, -49, -52, -41, -34, -42, -47, -51, -54, -55, -56, -56, -56, -58, -56, -56, -57, -59, -62, -64, -56, -50, -55, -60, -65, -72, -76, -81, -86, -86, -85, -86, -86, -87, -87, -88, -90, -87, -87, -86, -30, -13, -11, -11, -12];

test("a voice that comes in through a ramp, or after a bump, is found", () => {
  expect(keyPressOpening(take21)).toBeCloseTo(0.57, 2);
  expect(keyPressOpening(take32)).toBeGreaterThan(0.5);
  expect(keyPressOpening(take13)).toBeGreaterThan(0.5);
});
