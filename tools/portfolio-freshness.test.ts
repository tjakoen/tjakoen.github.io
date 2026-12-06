import { describe, expect, test } from "bun:test";
import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { daysBetween, run, shippedSince, type Commit, type Ctx } from "./portfolio-freshness.ts";

function repo(files: Record<string, string>): string {
  const dir = mkdtempSync(join(tmpdir(), "pf-"));
  for (const [rel, text] of Object.entries(files)) {
    mkdirSync(join(dir, rel, ".."), { recursive: true });
    writeFileSync(join(dir, rel), text);
  }
  return dir;
}
const ctx = (r: string, commits: Commit[] = [], touched: Record<string, string> = {}): Ctx => ({
  repo: r, today: "2026-12-06", commits, lastTouched: (p) => touched[p] ?? "",
});
const feat = (date: string, n: number): Commit[] => Array.from({ length: n }, (_, i) => ({ date, subject: `✨ Thing ${i}` }));

describe("shippedSince", () => {
  test("counts only feature gitmoji after the date", () => {
    const c: Commit[] = [...feat("2026-12-01", 2), { date: "2026-12-02", subject: "📝 Docs" }, { date: "2026-11-01", subject: "✨ Old" }];
    expect(shippedSince(c, "2026-11-15")).toHaveLength(2);
  });
});

describe("daysBetween", () => {
  test("whole days", () => expect(daysBetween("2026-12-01", "2026-12-06")).toBe(5));
});

describe("surfaces", () => {
  const feed = JSON.stringify([{ date: "2026-07-11" }]);
  test("desk feed is stale once three features shipped after its newest entry", () => {
    const r = repo({ "content/data/desk-feed.json": feed });
    expect(run(ctx(r, feat("2026-12-01", 3))).find((f) => f.surface === "desk feed")?.state).toBe("stale");
    expect(run(ctx(r, feat("2026-12-01", 2))).find((f) => f.surface === "desk feed")?.state).toBe("fresh");
  });
  test("mailbox reads the 'shipped' letter's date", () => {
    const r = repo({ "content/data/mailbox.json": JSON.stringify({ messages: [{ id: "shipped", date: "2026-11-06" }] }) });
    expect(run(ctx(r, feat("2026-12-01", 5))).some((f) => f.surface === "mailbox" && f.state === "stale")).toBe(true);
  });
  test("mailbox: the About letter is behind once the mail page changed after it", async () => {
    const r = repo({ "content/data/mailbox.json": JSON.stringify({ messages: [{ id: "shipped", date: "2026-12-06" }, { id: "welcome", date: "2026-07-14" }] }) });
    const behind = run(ctx(r, [], { "view/pages/mail.html": "2026-12-06" })).filter((f) => f.surface === "mailbox");
    expect(behind.some((f) => f.state === "stale" && f.detail.includes("About this mailbox"))).toBe(true);
    const current = run(ctx(r, [], { "view/pages/mail.html": "2026-07-01" })).filter((f) => f.surface === "mailbox");
    expect(current.every((f) => f.state !== "stale")).toBe(true);
  });
  test("calendar goes stale on the clock rule", () => {
    const r = repo({ "content/events/a.md": "---\ndate: 2026-09-01\n---\n" });
    expect(run(ctx(r)).find((f) => f.surface === "calendar")?.state).toBe("stale");
  });
  test("plans: an idle doing plan and a done plan with open tasks are stale", () => {
    const r = repo({
      "plans/a.md": "---\nid: a\nstatus: doing\n---\n- [ ] x\n",
      "plans/b.md": "---\nid: b\nstatus: done\n---\n- [ ] left\n",
      "plans/README.md": "status: todo",
    });
    const f = run(ctx(r, [], { "plans/a.md": "2026-11-01" })).find((x) => x.surface === "plans")!;
    expect(f.state).toBe("stale");
    expect(f.detail).toContain("a is doing, untouched 35 days");
    expect(f.detail).toContain("b is done with 1 open task");
  });
  test("plans are fresh when nothing contradicts a status", () => {
    const r = repo({ "plans/a.md": "---\nid: a\nstatus: done\n---\n- [x] x\n" });
    expect(run(ctx(r)).find((f) => f.surface === "plans")?.state).toBe("fresh");
  });
  test("a missing analytics snapshot is skipped, not stale", () => {
    expect(run(ctx(repo({}))).find((f) => f.surface === "analytics")?.state).toBe("skip");
  });
  test("a surface that cannot be read is skipped, never a crash", () => {
    const r = repo({ "content/data/desk-feed.json": "not json" });
    expect(run(ctx(r)).find((f) => f.surface === "desk feed")?.state).toBe("skip");
  });
});
