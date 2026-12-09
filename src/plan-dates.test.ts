import { describe, expect, test } from "bun:test";
import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createPlanDates, parseGitDates, type GitRunner } from "./plan-dates.ts";

describe("parseGitDates", () => {
  test("the newest commit wins for each path", () => {
    const out = "\0" + "2026-12-02T10:00:00+00:00\nplans/a.md\nplans/b.md\n\0" + "2026-11-01T10:00:00+00:00\nplans/a.md\n";
    const m = parseGitDates(out);
    expect(m.get("plans/a.md")).toBe("2026-12-02T10:00:00+00:00");
    expect(m.get("plans/b.md")).toBe("2026-12-02T10:00:00+00:00");
  });
});

describe("createPlanDates", () => {
  test("many lookups cost one git pass, not one per file or per request", async () => {
    const dir = await mkdtemp(join(tmpdir(), "plans-"));
    for (const n of ["a", "b", "c"]) await writeFile(join(dir, `${n}.md`), "x");
    let calls = 0;
    const git: GitRunner = async (args) => {
      calls += 1;
      if (args[0] === "rev-parse") return "/repo\n";
      return "\0" + "2026-12-02T10:00:00+00:00\nplans/a.md\n";
    };
    const dates = createPlanDates(dir, git);
    const files = ["a", "b", "c"].map((n) => join(dir, `${n}.md`));
    await Promise.all(files.map((f) => dates(f)));
    await Promise.all(files.map((f) => dates(f)));
    await dates(files[0]!);
    expect(dates.gitPasses()).toBe(1);
    expect(calls).toBe(2); // rev-parse + log, once
  });

  test("a changed plan file invalidates the map", async () => {
    const dir = await mkdtemp(join(tmpdir(), "plans-"));
    const f = join(dir, "a.md");
    await writeFile(f, "x");
    const git: GitRunner = async () => "";
    const dates = createPlanDates(dir, git);
    await dates(f);
    await Bun.sleep(15);
    await writeFile(f, "y");
    await dates(f);
    expect(dates.gitPasses()).toBe(2);
  });

  test("falls back to the file mtime when git has no date", async () => {
    const dir = await mkdtemp(join(tmpdir(), "plans-"));
    const f = join(dir, "a.md");
    await writeFile(f, "x");
    const dates = createPlanDates(dir, async () => null);
    expect(await dates(f)).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  });
});
