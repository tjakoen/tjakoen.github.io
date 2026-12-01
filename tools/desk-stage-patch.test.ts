// tools/desk-stage-patch.test.ts — the portfolio carries a Safari fix for GRAIN's Desk view as a bun
// patch. A dependency bump drops that patch without saying so, and the bug it fixes only shows in
// Safari, so this test fails the moment the shipped scene stops putting a page's scroll panes back.
import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const scene = readFileSync(fileURLToPath(import.meta.resolve("@tjakoen/grain/scripts/desk-stage-scene.js")), "utf8");

test("the Desk view puts a nested scroll pane back after staging, both ways", () => {
  // WebKit resets a pane when its ancestor stops being display: contents and becomes the stage's
  // box. The scene reads every scrolled pane before the box is made and writes it back once it
  // exists: once on the way out, once on the way back.
  expect(scene).toContain("panes = scrolledPanes()");
  expect(scene.match(/restorePanes\(panes\)/g) ?? []).toHaveLength(2);
  expect(scene).toContain("scrollTop || el.scrollLeft");
  // scrollTo and not the scrollTop setter: WebKit drops a scrollTop written in the frame the pane
  // is laid out again.
  expect(scene).toContain('el.scrollTo({ top, left, behavior: "instant" })');
});
