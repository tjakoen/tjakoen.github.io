// tools/portfolio-freshness.ts: has the portfolio's own content kept up with the work behind it?
//
// map-freshness.ts asks whether the derived maps (skills, the code graph) fell behind their sources.
// This asks the other question, about the pages a visitor reads: the desk feed, the "what shipped"
// letter in the mailbox, the calendar, the plans board, the analytics snapshot and the résumé data.
// Every one of them is hand-written or pulled once, and every one goes stale the same quiet way: the
// work carries on and the page that describes it does not.
//
// A surface is judged against evidence that already exists in git, never against a clock alone. The
// feed is stale when features shipped after its newest entry, not merely because time passed; a plan
// is stale when it says "doing" and nothing has touched it for two weeks. A clock is used only where
// no better evidence exists (the calendar, the résumé), and the finding says so.
//
// This tool reports and never writes prose. A mechanical fix (pulling analytics) is named as a command;
// a content fix (a new feed entry, a new "what shipped" letter) is left to the portfolio-freshness
// skill, because those words carry Tjakoen's byline and VOICE governs them.
//
//   bun tools/portfolio-freshness.ts            the summary lines
//   bun tools/portfolio-freshness.ts --json     the findings
//   bun tools/portfolio-freshness.ts --strict   exit 1 when anything is stale
//   bun tools/portfolio-freshness.ts --hook     print only when something is stale (before a commit)

import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

export type State = "fresh" | "stale" | "skip";

export type Finding = {
  /** The surface a visitor reads, as named in SURFACES. */
  surface: string;
  state: State;
  /** What the evidence says, in one line. */
  detail: string;
  /** How it comes back in line: a command, or the skill step that drafts the words. */
  fix: string;
};

export type Ctx = {
  repo: string;
  /** "Today" as YYYY-MM-DD, injected so the tests never depend on the clock. */
  today: string;
  /** Commit subjects (newest first) with their short date, read from git once. */
  commits: Commit[];
  /** The last commit date (YYYY-MM-DD) for a path, or "" when git has none. */
  lastTouched: (path: string) => string;
};

export type Commit = { date: string; subject: string };

// A feature commit is one whose gitmoji says something shipped: the sparkle, the lightning bolt and the
// rocket. A docs, test or chore commit changes the repo and not what a visitor can do, so it does not
// make the feed stale. The pattern reads the leading emoji only, ignoring the variation selector.
const SHIPPED = /^(✨|⚡|🚀)️?/u;

export const THRESHOLDS = {
  /** Feature commits since a surface's newest entry before it counts as behind. */
  shippedSince: 3,
  /** A "doing" or "blocked" plan nobody has touched for this many days. */
  planIdleDays: 14,
  /** The calendar's newest dated event, in days, before a fresh one is overdue. */
  calendarDays: 60,
  /** The résumé data, by last commit. */
  cvDays: 90,
  /** The analytics snapshot's age in days. */
  analyticsDays: 7,
} as const;

export function daysBetween(from: string, to: string): number {
  const p = (s: string) => {
    const [y, m, d] = s.split("-").map(Number);
    return Date.UTC(y, m - 1, d);
  };
  return Math.round((p(to) - p(from)) / 86_400_000);
}

export function shippedSince(commits: Commit[], date: string): Commit[] {
  return commits.filter((c) => c.date > date && SHIPPED.test(c.subject));
}

function titles(list: Commit[], n = 3): string {
  const shown = list.slice(0, n).map((c) => c.subject.replace(SHIPPED, "").trim());
  return shown.join("; ") + (list.length > n ? `; +${list.length - n} more` : "");
}

function readJson<T>(path: string): T | null {
  try {
    return JSON.parse(readFileSync(path, "utf8")) as T;
  } catch {
    return null;
  }
}

// ---- the surfaces ----

type Surface = { name: string; check: (ctx: Ctx) => Finding[] };

function shippedFinding(surface: string, newest: string, ctx: Ctx, what: string, fix: string): Finding {
  const late = shippedSince(ctx.commits, newest);
  if (late.length >= THRESHOLDS.shippedSince) {
    return {
      surface,
      state: "stale",
      detail: `${what} ends ${newest}; ${late.length} feature commits since (${titles(late)})`,
      fix,
    };
  }
  return { surface, state: "fresh", detail: `${what} ends ${newest}; ${late.length} feature commits since`, fix };
}

export const SURFACES: Surface[] = [
  {
    name: "desk feed",
    check(ctx) {
      const feed = readJson<Array<{ date?: string }>>(join(ctx.repo, "content/data/desk-feed.json"));
      const newest = (feed ?? []).map((e) => e.date ?? "").sort().pop();
      if (!newest) return [{ surface: "desk feed", state: "skip", detail: "no dated entries to compare", fix: "" }];
      return [
        shippedFinding("desk feed", newest, ctx, "newest entry", "skill portfolio-freshness: draft the feed entries in content/data/desk-feed.json"),
      ];
    },
  },
  {
    name: "mailbox",
    check(ctx) {
      const box = readJson<{ messages: Array<{ id: string; date?: string }> }>(join(ctx.repo, "content/data/mailbox.json"));
      const shipped = box?.messages.find((m) => m.id === "shipped");
      if (!shipped?.date) return [{ surface: "mailbox", state: "skip", detail: "no dated 'shipped' letter", fix: "" }];
      // The About letter describes what the panel can do, so it is behind the moment the panel's own
      // page changed after the letter's date. The CI letters are costume and say so; they are not judged.
      const about = box?.messages.find((m) => m.id === "welcome");
      const pageChanged = ctx.lastTouched("view/pages/mail.html");
      const aboutBehind = !!about?.date && !!pageChanged && pageChanged > about.date;
      const aboutFinding: Finding = about?.date
        ? {
            surface: "mailbox",
            state: aboutBehind ? "stale" : "fresh",
            detail: `'About this mailbox' letter is dated ${about.date}; the mail page last changed ${pageChanged || "never"}`,
            fix: aboutBehind ? "skill portfolio-freshness: reread the 'welcome' letter against what the panel does now, then update its text and date" : "",
          }
        : { surface: "mailbox", state: "skip", detail: "no dated 'welcome' letter", fix: "" };
      return [
        aboutFinding,
        shippedFinding("mailbox", shipped.date, ctx, "'What shipped recently' letter", "skill portfolio-freshness: rewrite the 'shipped' letter in content/data/mailbox.json, archive the old one"),
      ];
    },
  },
  {
    name: "calendar",
    check(ctx) {
      const dir = join(ctx.repo, "content/events");
      if (!existsSync(dir)) return [{ surface: "calendar", state: "skip", detail: "no events folder", fix: "" }];
      const dates: string[] = [];
      for (const f of readdirSync(dir)) {
        if (!f.endsWith(".md")) continue;
        const m = /^date:\s*"?(\d{4}-\d{2}-\d{2})/m.exec(readFileSync(join(dir, f), "utf8"));
        if (m) dates.push(m[1]);
      }
      const newest = dates.sort().pop();
      if (!newest) return [{ surface: "calendar", state: "skip", detail: "no dated events", fix: "" }];
      const age = daysBetween(newest, ctx.today);
      const stale = age > THRESHOLDS.calendarDays;
      return [
        {
          surface: "calendar",
          state: stale ? "stale" : "fresh",
          detail: `newest dated event ${newest}, ${age} days ago (clock rule: no evidence in git says what happened since)`,
          fix: stale ? "skill portfolio-freshness: ask what happened since (talks, cohorts, launches) and add events" : "",
        },
      ];
    },
  },
  {
    name: "plans",
    check(ctx) {
      const dir = join(ctx.repo, "plans");
      if (!existsSync(dir)) return [{ surface: "plans", state: "skip", detail: "no plans folder", fix: "" }];
      const out: string[] = [];
      let total = 0;
      for (const f of readdirSync(dir).sort()) {
        if (!f.endsWith(".md") || f === "README.md") continue;
        const text = readFileSync(join(dir, f), "utf8");
        const status = /^status:\s*(\w+)/m.exec(text)?.[1];
        if (!status) continue;
        total++;
        const rel = `plans/${f}`;
        if (status === "doing" || status === "blocked") {
          const last = ctx.lastTouched(rel);
          if (last && daysBetween(last, ctx.today) > THRESHOLDS.planIdleDays) {
            out.push(`${f.replace(/\.md$/, "")} is ${status}, untouched ${daysBetween(last, ctx.today)} days`);
          }
        } else if (status === "done") {
          // a task that says it is not part of the plan, or is for later, was left open on purpose
          const open = text.split("\n").filter((l) => /^\s*- \[ \]/.test(l) && !/not part of this plan|\(later\b/i.test(l)).length;
          if (open > 0) out.push(`${f.replace(/\.md$/, "")} is done with ${open} open task${open === 1 ? "" : "s"}`);
        }
      }
      if (out.length === 0) return [{ surface: "plans", state: "fresh", detail: `${total} plans, none idle or contradicting their status`, fix: "" }];
      return [
        {
          surface: "plans",
          state: "stale",
          detail: `${out.length} of ${total}: ${out.slice(0, 3).join("; ")}${out.length > 3 ? `; +${out.length - 3} more` : ""}`,
          fix: "skill portfolio-freshness: for each, check the code and the run report, then set status or tick the tasks",
        },
      ];
    },
  },
  {
    name: "analytics",
    check(ctx) {
      const path = join(ctx.repo, ".cache/analytics.json");
      if (!existsSync(path)) {
        return [{ surface: "analytics", state: "skip", detail: "no local snapshot; the deploy pulls one (CF_ACCOUNT_ID and CF_ANALYTICS_TOKEN live in CI)", fix: "" }];
      }
      const age = Math.floor((Date.parse(ctx.today) - statSync(path).mtimeMs) / 86_400_000);
      const stale = age > THRESHOLDS.analyticsDays;
      return [
        {
          surface: "analytics",
          state: stale ? "stale" : "fresh",
          detail: `local snapshot is ${age} days old`,
          fix: stale ? "bun run analytics:pull (needs CF_ACCOUNT_ID and CF_ANALYTICS_TOKEN)" : "",
        },
      ];
    },
  },
  {
    name: "résumé data",
    check(ctx) {
      const last = ctx.lastTouched("content/data/cv.json");
      if (!last) return [{ surface: "résumé data", state: "skip", detail: "cv.json has no git history", fix: "" }];
      const age = daysBetween(last, ctx.today);
      const stale = age > THRESHOLDS.cvDays;
      return [
        {
          surface: "résumé data",
          state: stale ? "stale" : "fresh",
          detail: `cv.json last changed ${last}, ${age} days ago (clock rule)`,
          fix: stale ? "skill portfolio-freshness: ask what changed in role, teaching load and skills, then edit cv.json" : "",
        },
      ];
    },
  },
];

// ---- running it ----

function git(repo: string, args: string[]): string {
  const r = spawnSync("git", args, { cwd: repo, encoding: "utf8" });
  return r.status === 0 ? r.stdout : "";
}

export function realCtx(repo: string, today = new Date().toISOString().slice(0, 10)): Ctx {
  const commits = git(repo, ["log", "--format=%cs\t%s", "-n", "5000"])
    .split("\n")
    .filter(Boolean)
    .map((line) => {
      const [date, ...rest] = line.split("\t");
      return { date, subject: rest.join("\t") };
    });
  return {
    repo,
    today,
    commits,
    lastTouched: (path) => git(repo, ["log", "-1", "--format=%cs", "--", path]).trim(),
  };
}

export function run(ctx: Ctx): Finding[] {
  return SURFACES.flatMap((s) => {
    try {
      return s.check(ctx);
    } catch (e) {
      return [{ surface: s.name, state: "skip" as const, detail: `could not check: ${(e as Error).message}`, fix: "" }];
    }
  });
}

export function render(findings: Finding[]): string[] {
  return findings.map((f) => {
    const tag = f.state === "stale" ? "STALE" : f.state === "fresh" ? "ok   " : "skip ";
    return `${tag} ${f.surface}: ${f.detail}${f.state === "stale" && f.fix ? `\n       fix: ${f.fix}` : ""}`;
  });
}

if (import.meta.main) {
  const args = process.argv.slice(2);
  const repo = join(import.meta.dir, "..");
  const findings = run(realCtx(repo));
  const stale = findings.filter((f) => f.state === "stale");
  if (args.includes("--json")) console.log(JSON.stringify(findings, null, 2));
  else if (args.includes("--hook")) {
    if (stale.length > 0) {
      console.log(`portfolio-freshness: ${stale.length} surface${stale.length === 1 ? "" : "s"} behind the work (run the portfolio-freshness skill)`);
      for (const line of render(stale)) console.log(line);
    }
  } else for (const line of render(findings)) console.log(line);
  if (args.includes("--strict") && stale.length > 0) process.exit(1);
}
