// A missing file is a normal state and a corrupt or unreadable one is not. Each case pairs the two,
// so a helper that swallows every error, or throws on a missing file, fails one of them.
import { describe, expect, test } from "bun:test";
import { mkdtempSync, writeFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { readOptionalJson } from "./read-optional-json.ts";

const dir = mkdtempSync(join(tmpdir(), "optjson-"));

describe("readOptionalJson", () => {
  test("returns the parsed value for a good file", () => {
    const p = join(dir, "ok.json");
    writeFileSync(p, '{"a":1}');
    expect(readOptionalJson<{ a: number }>(p)).toEqual({ a: 1 });
  });

  test("returns null for a file that does not exist", () => {
    expect(readOptionalJson(join(dir, "missing.json"))).toBeNull();
  });

  test("throws with the path for a corrupt file instead of reading as missing", () => {
    const p = join(dir, "bad.json");
    writeFileSync(p, "{not json");
    expect(() => readOptionalJson(p)).toThrow(p);
  });

  test("throws with the path for an unreadable path that is not ENOENT", () => {
    const p = join(dir, "a-directory.json");
    mkdirSync(p);
    expect(() => readOptionalJson(p)).toThrow(p);
  });
});
