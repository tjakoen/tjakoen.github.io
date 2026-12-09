// The colour ratchet counts raw hex colours per file. Each case pairs a line that must count with
// one that must not, so a scanner that flags everything or nothing fails one of the two.
import { describe, expect, test } from "bun:test";
import { colorCounts, colorHits, COLOR_ROOTS } from "./color-lint.ts";

describe("colorHits", () => {
  test("counts a raw hex in css, html and js alike", () => {
    expect(colorHits("a { color: #fff; border: 1px solid #1a2b3c; }")).toBe(2);
    expect(colorHits('<rect fill="#abcdef"/>')).toBe(1);
    expect(colorHits("ctx.fillStyle = '#f80';")).toBe(1);
  });

  test("ignores an html entity, a var() fallback and plain prose", () => {
    expect(colorHits("&#169; and &#x27; are entities")).toBe(0);
    expect(colorHits("color: var(--ink, #222);")).toBe(0);
    expect(colorHits("no colours here, issue #12345678901")).toBe(0);
  });

  test("a var() fallback does not hide a raw hex on the same line", () => {
    expect(colorHits("color: var(--ink, #222); background: #000;")).toBe(1);
  });
});

describe("colorCounts", () => {
  test("scans html and js under view and scripts, and skips tests", () => {
    expect(COLOR_ROOTS).toContain("view");
    expect(COLOR_ROOTS).toContain("scripts");
    const counts = colorCounts();
    expect(Object.keys(counts).some((k) => k.endsWith(".html"))).toBe(true);
    expect(Object.keys(counts).some((k) => k.endsWith(".js"))).toBe(true);
    expect(Object.keys(counts).every((k) => k.startsWith("color:") && !k.includes(".test."))).toBe(true);
  });
});
