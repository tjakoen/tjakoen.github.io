// Which files voice-lint holds to a per-file baseline, and which dated files it leaves alone.
// Each case pairs a path that must be in with one that must be out.
import { describe, expect, test } from "bun:test";
import { existsSync } from "node:fs";
import { PUBLISHED_DOCS, isDatedRecord } from "./voice-scope.ts";

describe("PUBLISHED_DOCS", () => {
  test("names the README and the three published docs, and every one exists", () => {
    expect([...PUBLISHED_DOCS]).toEqual([
      "README.md",
      "docs/CONTENT-BACKLOG.md",
      "docs/HACKING.md",
      "docs/PHILOSOPHY.md",
    ]);
    for (const f of PUBLISHED_DOCS) expect(existsSync(f)).toBe(true);
  });
});

describe("isDatedRecord", () => {
  test("dated audit reports and their lane folders are records", () => {
    expect(isDatedRecord("docs/AUDIT-2026-12-09.md")).toBe(true);
    expect(isDatedRecord("docs/AUDIT-AI-LOOP-2026-08-13.md")).toBe(true);
    expect(isDatedRecord("docs/audit-2026-12-09/lane-1-gate.md")).toBe(true);
  });

  test("published docs and standards are not", () => {
    expect(isDatedRecord("docs/HACKING.md")).toBe(false);
    expect(isDatedRecord("README.md")).toBe(false);
    expect(isDatedRecord("standards/AUDIT-STANDARD.md")).toBe(false);
    expect(isDatedRecord("AUDIT.md")).toBe(false);
  });
});
