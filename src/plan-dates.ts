// portfolio/plan-dates.ts — when each plan file last changed, for the /plans board.
//
// PROOF asks for one date per plan file. Answering each with its own `git log` costs one subprocess
// per file on every request once a time-based cache expires: about 3 s on an idle machine and 35 s
// under load for the 83 plans here. This reads every date in ONE `git log` pass and keeps the map
// until something it depends on changes: a plan file's mtime, the plan set, or the repository's HEAD
// log. Nothing expires on a clock, so a request that finds the map valid does no process work at all.
import { readdir, stat } from "node:fs/promises";
import { join } from "node:path";

export interface PlanDates {
  /** the date for one plan file (absolute path), or null when neither git nor the mtime knows */
  (file: string): Promise<string | null>;
  /** how many times the git pass ran, for the test that proves the cache holds */
  readonly gitPasses: () => number;
}

/** Runs git and returns stdout; swapped in tests so no real repository is needed. */
export type GitRunner = (args: string[], cwd: string) => Promise<string | null>;

const runGit: GitRunner = async (args, cwd) => {
  try {
    const p = Bun.spawn(["git", ...args], { cwd, stdout: "pipe", stderr: "ignore" });
    const out = await new Response(p.stdout).text();
    return (await p.exited) === 0 ? out : null;
  } catch {
    return null;
  }
};

/** Parse `git log --format=%x00%cI --name-only` output: newest commit first, so the first date a
 *  path appears under is its last change. Paths are relative to the repository top. */
export function parseGitDates(out: string): Map<string, string> {
  const dates = new Map<string, string>();
  for (const block of out.split("\0")) {
    const [date, ...names] = block.split("\n").map((l) => l.trim()).filter(Boolean);
    if (!date) continue;
    for (const name of names) if (!dates.has(name)) dates.set(name, date);
  }
  return dates;
}

export function createPlanDates(plansDir: string, git: GitRunner = runGit): PlanDates {
  let signature = "";
  let map = new Map<string, string>();
  let top = "";
  let mtimes = new Map<string, string>();
  let passes = 0;
  let building: Promise<void> | null = null;

  const sign = async (): Promise<{ sig: string; mt: Map<string, string> }> => {
    const mt = new Map<string, string>();
    const parts: string[] = [];
    for (const f of (await readdir(plansDir).catch(() => [] as string[])).sort()) {
      if (!f.endsWith(".md")) continue;
      const s = await stat(join(plansDir, f)).catch(() => null);
      if (!s) continue;
      mt.set(join(plansDir, f), s.mtime.toISOString());
      parts.push(`${f}:${s.mtimeMs}`);
    }
    // a commit moves .git/logs/HEAD; absent in some checkouts, then the file mtimes carry the key
    const head = await stat(join(plansDir, "..", ".git", "logs", "HEAD")).catch(() => null);
    parts.push(`head:${head?.mtimeMs ?? 0}`);
    return { sig: parts.join("|"), mt };
  };

  const refresh = async (): Promise<void> => {
    const { sig, mt } = await sign();
    if (sig === signature) return;
    passes += 1;
    top = ((await git(["rev-parse", "--show-toplevel"], plansDir)) ?? "").trim();
    const out = await git(["log", "--format=%x00%cI", "--name-only", "--", "."], plansDir);
    map = out === null ? new Map() : parseGitDates(out);
    mtimes = mt;
    signature = sig;
  };

  const lookup = (async (file: string): Promise<string | null> => {
    building ??= refresh().finally(() => { building = null; });
    await building;
    // git reports repo-relative paths; PROOF asks with absolute ones
    const rel = top && file.startsWith(top + "/") ? file.slice(top.length + 1) : file;
    return map.get(rel) ?? mtimes.get(file) ?? null;
  }) as PlanDates;
  (lookup as { gitPasses: () => number }).gitPasses = () => passes;
  return lookup;
}
