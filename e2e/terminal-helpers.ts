// e2e/terminal-helpers.ts — the two helpers the terminal and note-colony specs both drive.
//
// They live here rather than in either spec so a split by surface does not duplicate the console
// keystroke or the frame pump; a change to either reaches both callers.
import type { Page } from "@playwright/test";

export const run = async (page: Page, cmd: string) => {
  const input = page.locator(".console__cmd");
  await input.fill(cmd);
  await input.press("Enter");
};

export async function driveNoteFrames(page: Page) {
  await page.addInitScript(() => {
    // A figure pauses off screen. These tests drive every figure at once, so each one is told it is
    // in view; the pause itself is checked on its own.
    window.IntersectionObserver = class { cb: IntersectionObserverCallback; constructor(cb: IntersectionObserverCallback) { this.cb = cb; } observe(el: Element) { this.cb([{ isIntersecting: true, target: el } as IntersectionObserverEntry], this as unknown as IntersectionObserver); } unobserve() {} disconnect() {} takeRecords() { return []; } } as unknown as typeof IntersectionObserver;
    const realFrame = window.requestAnimationFrame.bind(window);
    const noteCallbacks = new WeakSet<FrameRequestCallback>();
    const queued = new Set<FrameRequestCallback>();
    window.requestAnimationFrame = (callback) => {
      if (!noteCallbacks.has(callback)) {
        if (!new Error().stack?.includes("/site/figure-nest.js:")) return realFrame(callback);
        noteCallbacks.add(callback);
      }
      queued.add(callback);
      return 0;
    };
    let time: number;
    Object.assign(window, {
      async advanceNoteFrames(milliseconds: number) {
        time ??= performance.now();
        for (let elapsed = 0; elapsed < milliseconds; elapsed += 20) {
          time += 20;
          const callbacks = [...queued];
          queued.clear();
          callbacks.forEach((callback) => callback(time));
          await Promise.resolve();
        }
      },
    });
  });
  return (milliseconds: number) => page.evaluate(
    (duration) => window.advanceNoteFrames!(duration),
    milliseconds,
  );
}
