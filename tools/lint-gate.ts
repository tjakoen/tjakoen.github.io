// portfolio/tools/lint-gate.ts — baseline-and-regress lint counting for the turn-end gate.
//
// The repo already carries lint debt: oxlint warnings across src/ and e2e/, and voice-lint flags in
// standards/ now that its default scope covers standards/*.md too (see tools/voice-lint.ts). A
// pass/fail gate over either would be red the day this shipped, and LOOP section 7 names exactly what
// happens next: a gate that starts red gets rationalized ("doctor is noisy, I'll deal with it later")
// and is muted within a week. So this does not grade against zero. It grades against
// tools/lint-baseline.json, a committed snapshot of today's counts, and only speaks up when a count
// goes UP. A regression gets named (which lint, old count, new count, delta); a level result gets
// said out loud too, because a check that only ever complains gets skimmed (session-guard.sh, same
// repo, states that reasoning explicitly and this mirrors it).
//
// Two modes:
//   bun tools/lint-gate.ts            # compute current counts, diff against the baseline, report
//   bun tools/lint-gate.ts --write    # regenerate tools/lint-baseline.json from real current output
//                                      # (this is what `bun run lint:baseline` runs — never hand-edit
//                                      # the JSON; a deliberate increase is updated here, not argued
//                                      # with over a PR comment)
//
// Both lints run here are already fast (oxlint is a native binary, voice-lint is a couple hundred
// lines of regex over a few dozen small files) — see the timing note in the report this script's
// caller (review-gate.sh) was verified with. Nothing here shells out to tsc or the test runner; those
// are `bun run check` / `bun test`, not lint, and are not what a turn-end gate should carry.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { PUBLISHED_DOCS } from "./voice-scope.ts";
import { colorCounts } from "./color-lint.ts";
import { complexityCounts } from "./complexity-lint.ts";

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const baselinePath = join(root, "tools", "lint-baseline.json");

type Counts = Record<string, number>;

// Node's default 1 MiB spawn buffer is smaller than voice-lint's report (several thousand flag lines),
// and an overflow surfaces as a failed run, never as a partial count.
const MAX_BUFFER = 256 * 1024 * 1024;

// oxlint's own JSON reporter gives one diagnostic object per finding with a `code` field shaped like
// `unicorn(no-array-sort)` — that code IS the rule name, so it's the natural per-lint key. Prefixed
// so it can never collide with a voice-lint id in the same flat map.
function oxlintCounts(): Counts {
  const bin = join(root, "node_modules", ".bin", "oxlint");
  // A silent empty map here reads as zero findings, which the ratchet below then treats as level —
  // or as an improvement worth lowering the baseline to. A linter that could not run must fail loud,
  // never quietly report clean, or the gate this file exists to be is defeated by its own input.
  if (!existsSync(bin)) throw new Error(`lint gate: oxlint binary not found at ${bin} — run bun install`);
  const res = spawnSync(bin, ["--format", "json"], { cwd: root, encoding: "utf8", maxBuffer: MAX_BUFFER });
  // oxlint writes its JSON to stdout and exits nonzero when it found anything — that's expected, not
  // a failure of this script, so the exit code is never checked. A spawn error or empty stdout is a
  // different thing: it means oxlint never produced a report, and that must not read as clean.
  if (res.error) throw new Error(`lint gate: failed to run oxlint — ${res.error.message}`);
  if (!res.stdout?.trim()) throw new Error("lint gate: oxlint produced no output — cannot trust a zero count");
  let parsed: { diagnostics?: { code: string }[] };
  try {
    parsed = JSON.parse(res.stdout);
  } catch (e) {
    throw new Error(`lint gate: oxlint output was not valid JSON — ${(e as Error).message}`);
  }
  const counts: Counts = {};
  if (!Array.isArray(parsed?.diagnostics)) throw new Error("lint gate: oxlint report is missing diagnostics");
  for (const d of parsed.diagnostics) {
    if (typeof d?.code !== "string" || !d.code) throw new Error("lint gate: oxlint diagnostic is missing its rule code");
    const key = `oxlint:${d.code}`;
    counts[key] = (counts[key] ?? 0) + 1;
  }
  return counts;
}

// voice-lint has no machine-readable output mode and doesn't need one just for this — its stdout
// lines are already `file:line: TAG [id] message`, so the id is pulled straight out of the bracket
// rather than reimplementing its rule table here. Running it with no args uses ITS default scope,
// which is the SCOPE list at the foot of that file, so this stays in step automatically when the
// scope changes again (it has twice: standards/ in August, then docs/ and src/ page copy).
function voiceCounts(): Counts {
  const res = spawnSync("bun", ["tools/voice-lint.ts"], { cwd: root, encoding: "utf8", maxBuffer: MAX_BUFFER });
  // voice-lint exits 1 whenever it finds a tell, and so does a crash, so the exit code cannot tell a
  // finished run from a broken one. Its closing summary line can: every completed run prints it,
  // with the total it counted. No summary, or a total that disagrees with the lines parsed here,
  // means the report was not the whole report, and a partial count must never read as level.
  if (res.error) throw new Error(`lint gate: failed to run voice-lint — ${res.error.message}`);
  const stdout = res.stdout ?? "";
  const summary = stdout.match(/voice-lint: (\d+) flag\(s\) across/);
  if (!summary) {
    throw new Error(`lint gate: voice-lint did not finish (exit ${res.status}) — ${(res.stderr ?? "").trim().slice(0, 300)}`);
  }
  const counts: Counts = {};
  let parsedTotal = 0;
  for (const line of stdout.split("\n")) {
    const m = line.match(/:\s(?:TELL|warn)\s\[([a-z-]+)\]/);
    if (m) {
      const key = `voice:${m[1]}`;
      counts[key] = (counts[key] ?? 0) + 1;
      parsedTotal++;
      // The published docs also get a baseline of their own, so a flag in the README cannot hide
      // behind a larger drop elsewhere in the aggregate.
      const file = line.slice(0, line.indexOf(":"));
      if ((PUBLISHED_DOCS as readonly string[]).includes(file)) {
        counts[`voice-file:${file}`] = (counts[`voice-file:${file}`] ?? 0) + 1;
      }
    }
  }
  if (parsedTotal !== Number(summary[1])) {
    throw new Error(`lint gate: voice-lint reported ${summary[1]} flags but ${parsedTotal} parsed — the line format changed`);
  }
  return counts;
}

// Two more ratchets share the same baseline. `color:<file>` counts raw hex colours per file under
// view, src and scripts in .css, .ts, .html and .js (tools/color-lint.ts, AUDIT.md A3). `fn-lines:` and
// `fn-branches:` key one function each that is over the length or branching limit
// (tools/complexity-lint.ts). A new file with a hex, a new oversized function, or a bigger one is a
// rise from the baseline and gets named like any other regression.
function currentCounts(): Counts {
  return { ...oxlintCounts(), ...voiceCounts(), ...colorCounts(), ...complexityCounts() };
}

function loadBaseline(): { generated: string; counts: Counts } | undefined {
  // Missing is a real state (the first run writes it). Unreadable is not: treating a corrupt file as
  // missing would print "no baseline yet", exit clean, and switch the ratchet off without a word.
  if (!existsSync(baselinePath)) return undefined;
  try {
    const parsed = JSON.parse(readFileSync(baselinePath, "utf8"));
    if (typeof parsed?.generated !== "string" || !parsed.counts || typeof parsed.counts !== "object"
      || Array.isArray(parsed.counts) || Object.values(parsed.counts).some((count) => !Number.isSafeInteger(count) || Number(count) < 0)) {
      throw new Error("expected a generated date and non-negative integer counts");
    }
    return parsed;
  } catch (e) {
    throw new Error(`lint gate: ${baselinePath} is not valid JSON — ${(e as Error).message}`, { cause: e });
  }
}

// The one piece of arithmetic the ratchet turns on: which keys are higher now than they were in the
// baseline, and by how much, sorted worst-first. Both the write path (refuse to raise) and the read
// path (report a regression) ask exactly this question, so it lives here once and is exported for a
// test — the gate that guards the repo's lint debt is itself worth a RED/GREEN test.
export type Rise = { key: string; base: number; now: number };
export function risingCounts(previous: Counts, current: Counts): Rise[] {
  const rising: Rise[] = [];
  for (const key of new Set([...Object.keys(current), ...Object.keys(previous)])) {
    const base = previous[key] ?? 0;
    const now = current[key] ?? 0;
    if (now > base) rising.push({ key, base, now });
  }
  return rising.toSorted((a, b) => b.now - b.base - (a.now - a.base));
}

// The ratchet, and why it exists. For its first three months this baseline could only ever grow: any
// run of `bun run lint:baseline` absorbed whatever the current output happened to be, and the gate
// then reported "level" forever. The 2026-08-12 audit found the predictable result, several hundred
// amnestied flags sitting inside the standards that define the rule, with nobody owning them and no
// date by which they were meant to be gone. Baseline-and-regress is still the right design; what was
// missing is that a baseline is a HIGH WATER MARK. So a rewrite may lower a count freely and may not
// raise one without someone saying so out loud:
//
//   bun run lint:baseline             # accepts every DECREASE, refuses on any increase and names it
//   bun run lint:baseline --accept    # accepts increases too, which is the deliberate act
//
// A run that lowers counts is the normal case and needs no ceremony. A run that raises them is a
// decision, and the flag is there to make it one.
function writeBaseline(counts: Counts, accept: boolean): void {
  const previous = loadBaseline();
  const rising = previous ? risingCounts(previous.counts, counts) : [];
  if (rising.length && !accept) {
    console.log("lint gate: refusing to raise the baseline. These counts would go UP:");
    for (const r of rising) {
      console.log(`  ${r.key}: baseline ${r.base} -> now ${r.now} (+${r.now - r.base})`);
    }
    console.log(
      "\nFix them, or rerun with `bun run lint:baseline --accept` to take them on deliberately.\n" +
        "A baseline is a high water mark: it falls for free and rises only when someone says so.",
    );
    process.exit(1);
  }

  const sorted: Counts = {};
  for (const key of Object.keys(counts).sort()) sorted[key] = counts[key];
  const doc = {
    "//": [
      "Committed lint baseline for the turn-end gate (tools/review-gate.sh) and LOOP section 7's",
      "baseline-and-regress design: this repo shipped with pre-existing oxlint warnings and, once",
      "voice-lint's scope grew to cover standards/ and then docs/, content/tours, the README and the",
      "page copy inside src/, a great many pre-existing voice-lint flags too. The gate does not ask",
      "for zero; it asks that today's count never becomes tomorrow's problem.",
      "Regenerate with `bun run lint:baseline` — never hand-edit the numbers below. That command now",
      "accepts any DECREASE and refuses any increase; an increase you mean to take on is accepted",
      "with `--accept`, which is a decision made out loud rather than argued with in review.",
      "The counts below are debt with a direction, not a settled state. Whoever lowers one lowers it",
      "for good: the ratchet will not let it climb back quietly.",
    ],
    // Local date, not UTC: this machine's UTC offset crosses midnight relative to its wall clock, and
    // "generated" is read by a person deciding whether the baseline is stale, not machine-compared.
    generated: (() => {
      const d = new Date();
      const pad = (n: number) => String(n).padStart(2, "0");
      return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    })(),
    counts: sorted,
  };
  writeFileSync(baselinePath, `${JSON.stringify(doc, null, 2)}\n`);
}

function report(): void {
  const current = currentCounts();
  const baseline = loadBaseline();
  if (!baseline) {
    throw new Error("lint gate: no tools/lint-baseline.json yet. Run `bun run lint:baseline` to create one.");
  }

  const regressions = risingCounts(baseline.counts, current);

  const totalNow = Object.values(current).reduce((a, b) => a + b, 0);
  const totalBase = Object.values(baseline.counts).reduce((a, b) => a + b, 0);

  if (regressions.length === 0) {
    console.log(
      `lint gate: level. ${totalNow} flag(s) total (oxlint, voice-lint, colour, complexity), matching or under the ` +
        `${totalBase} in tools/lint-baseline.json (generated ${baseline.generated}).`,
    );
    return;
  }

  console.log(`lint gate: ${regressions.length} lint(s) regressed against tools/lint-baseline.json:`);
  for (const r of regressions) {
    console.log(`  ${r.key}: baseline ${r.base} -> now ${r.now} (+${r.now - r.base})`);
  }
  console.log(
    "A real increase is fine — rerun `bun run lint:baseline --accept` to accept it deliberately. A surprise\n" +
      "one is a warning worth fixing before it joins the baseline permanently.",
  );
}

// Guarded so a test can import risingCounts without spawning oxlint/voice-lint or touching the
// baseline file: this runs only when the file is the entrypoint (bun tools/lint-gate.ts), not on import.
if (import.meta.main) {
  const args = new Set(process.argv.slice(2));
  if (args.has("--write")) {
    writeBaseline(currentCounts(), args.has("--accept"));
    console.log(`lint gate: wrote ${baselinePath}`);
  } else {
    report();
  }
}
