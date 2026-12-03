// portfolio/tools/when-check.ts — the second-reader pass of WHEN-CHECK, written down as a tool.
//
// The tests in standards-index.test.ts prove that a when line's pointers resolve. This asks a second
// model whether the line and its file still agree: it is sent the when line, the summary and the
// heading tree, never the body, and it answers with a score and one sentence. It ranks the lines; the
// owner reads the lowest and edits by hand. It sends text out and costs money, so it never runs in a
// test run, and with no flag it sends nothing at all.
//
//   bun tools/when-check.ts                 dry run: list what would be sent, print the first prompt
//   bun tools/when-check.ts --run           send every standard, write docs/WHEN-CHECK-<date>.md
//   bun tools/when-check.ts --run --only voice,loop    send only those slugs
//   bun tools/when-check.ts --record [--only a,b]   record that a pass covered these, so the session-start
//                                           row stops calling them due (use it after a pass run any other way)
//   bun tools/when-check.ts --model <name>  the model the claude command should use (default haiku)
//
// The model is reached through the claude command in print mode, with no tools and no saved session,
// so a run needs that command on the PATH and signed in, and nothing else.
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { INDEX_PATH } from "./standards-index.ts";
import { WHEN_HASHES, whenInputHash, type WhenRecorded } from "./map-freshness.ts";

const ROOT = join(import.meta.dir, "..");

export interface Heading { heading: string; level: number; children?: Heading[] }
export interface Entry { slug: string; file: string; when: string | null; summary: string; sections: Heading[] }
export interface Row { slug: string; score: number; sentence: string }
export type Reader = (prompt: string) => string;

const QUESTION = `Below are the when line of a standard, its one-line summary, and its heading tree. The when line
tells a reader with no other context when to open this file.

Score from 0 to 1 how well the when line and the headings still agree. Lower the score if the when
line promises something no heading holds, or if a heading holds a rule that a reader following the
when line would never be led to the file to find. Answer with one line of JSON and nothing else:
{"score": 0.0, "sentence": "one sentence naming the mismatch, or saying there is none"}`;

/** A standard marked confidential in its frontmatter is not sent. The index does not carry the key, so it is read from the file. */
export function isConfidential(fileText: string): boolean {
  const block = fileText.match(/^---\n([\s\S]*?)\n---/);
  return block ? /^confidential:\s*true\s*$/m.test(block[1]!) : false;
}

export function headingTree(sections: Heading[], depth = 0): string[] {
  return sections.flatMap((s) => [`${"  ".repeat(depth)}- ${s.heading}`, ...headingTree(s.children ?? [], depth + 1)]);
}

export function buildPrompt(e: Entry): string {
  return [QUESTION, "", `When line: ${e.when}`, `Summary: ${e.summary}`, "Headings:", ...headingTree(e.sections)].join("\n");
}

/** The first JSON object in the reply that carries a score between 0 and 1, or null. */
export function parseScore(reply: string): { score: number; sentence: string } | null {
  for (const m of reply.matchAll(/\{[^{}]*\}/g)) {
    try {
      const o = JSON.parse(m[0]) as { score?: unknown; sentence?: unknown };
      if (typeof o.score === "number" && o.score >= 0 && o.score <= 1) {
        return { score: o.score, sentence: typeof o.sentence === "string" ? o.sentence.trim() : "" };
      }
    } catch { /* not this one */ }
  }
  return null;
}

export function rank(rows: Row[]): Row[] {
  return rows.toSorted((a, b) => a.score - b.score || a.slug.localeCompare(b.slug));
}

export function renderReport(date: string, model: string, rows: Row[], skipped: string[], unreadable: string[]): string {
  const ranked = rank(rows);
  const lowest = ranked.slice(0, 3);
  const cell = (t: string) => t.replace(/\|/g, "/").replace(/\n/g, " ");
  const lines = [
    `# WHEN-CHECK run, ${date}`,
    "",
    `This is the second-reader pass from [WHEN-CHECK](../standards/WHEN-CHECK.md), run on ${date} with the model ${model}. ` +
      `It was sent each standard's when line, summary and heading tree, never the body. It ranks the lines and does not decide: ` +
      `the owner read the lowest scores against the files and made the edits recorded at the end.`,
    "",
    "## Scores",
    "",
    "A low score means the model found a mismatch between the when line and the headings.",
    "",
    "| Standard | Score | The model's sentence |",
    "|---|---|---|",
    ...ranked.map((r) => `| ${r.slug} | ${r.score.toFixed(2)} | ${cell(r.sentence)} |`),
    "",
    "## The three lowest",
    "",
    lowest.length
      ? "These are the ones to read against the file first: " + lowest.map((r) => `${r.slug} (${r.score.toFixed(2)})`).join(", ") + "."
      : "No standard was scored.",
    "",
    "## Not sent",
    "",
    skipped.length ? `Marked confidential and skipped: ${skipped.join(", ")}.` : "No standard was marked confidential, so every one with a when line was sent.",
    unreadable.length ? `The reply could not be read for: ${unreadable.join(", ")}. These have no score and need a second run.` : "Every reply carried a readable score.",
    "",
    "## What was changed",
    "",
    "Nothing yet. Fill this in after reading the lowest three: for each, say whether the when line was edited, " +
      "or that the file was read and the model was wrong.",
    "",
  ];
  return lines.join("\n");
}

/** The claude command in print mode with no tools and no saved session. */
export const claudeReader = (model: string): Reader => (prompt) => {
  const r = spawnSync("claude", ["-p", "--model", model, "--tools", "", "--no-session-persistence"], {
    input: prompt, encoding: "utf8", timeout: 120_000,
  });
  if (r.error) throw new Error(`could not run the claude command: ${r.error.message}`);
  if (r.status !== 0) throw new Error(`claude exited ${r.status}: ${(r.stderr || "").slice(0, 200)}`);
  return r.stdout;
};

/** Pure core: select, ask, parse. The reader is injected, so a test never reaches a model. */
export function runPass(entries: Entry[], fileText: (e: Entry) => string, read: Reader, only?: string[]) {
  const rows: Row[] = [], skipped: string[] = [], unreadable: string[] = [];
  for (const e of entries) {
    if (!e.when) continue;
    if (only && !only.includes(e.slug)) continue;
    if (isConfidential(fileText(e))) { skipped.push(e.slug); continue; }
    const parsed = parseScore(read(buildPrompt(e)));
    if (parsed) rows.push({ slug: e.slug, ...parsed }); else unreadable.push(e.slug);
  }
  return { rows, skipped, unreadable };
}

/** Merge the current hash and when line of each named standard into the recorded set. Pure, so a test can see it. */
export function recordHashes(existing: WhenRecorded, entries: Entry[], only?: string[]): WhenRecorded {
  const next: WhenRecorded = { ...existing };
  for (const e of entries) {
    if (!e.when) continue;
    if (only && !only.includes(e.slug)) continue;
    next[e.slug] = { hash: whenInputHash(e), when: e.when };
  }
  return Object.fromEntries(Object.entries(next).sort(([a], [b]) => a.localeCompare(b)));
}

function record(entries: Entry[], only?: string[]) {
  const path = join(ROOT, WHEN_HASHES);
  let existing: WhenRecorded = {};
  try { existing = JSON.parse(readFileSync(path, "utf8")); } catch { /* a first record starts empty */ }
  const next = recordHashes(existing, entries, only);
  writeFileSync(path, JSON.stringify(next, null, 2) + "\n");
  console.log(`recorded ${Object.keys(next).length} hash(es) in ${WHEN_HASHES}`);
}

function main(argv: string[]) {
  const flag = (n: string) => argv.includes(n);
  const val = (n: string) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : undefined; };
  const model = val("--model") ?? "haiku";
  const only = val("--only")?.split(",").map((s) => s.trim()).filter(Boolean);
  const entries = (JSON.parse(readFileSync(INDEX_PATH, "utf8")) as { standards: Entry[] }).standards;
  const fileText = (e: Entry) => readFileSync(join(ROOT, e.file), "utf8");
  if (flag("--record")) { record(entries, only); return; }
  const chosen = entries.filter((e) => e.when && (!only || only.includes(e.slug)));

  if (!flag("--run")) {
    console.log(`Dry run: ${chosen.length} standard(s) would be sent to the model ${model}. Nothing was sent.`);
    console.log("Pass --run to send them. The first prompt would be:\n");
    if (chosen[0]) console.log(buildPrompt(chosen[0]));
    return;
  }
  const date = new Date().toISOString().slice(0, 10);
  const result = runPass(entries, fileText, claudeReader(model), only);
  const out = join(ROOT, "docs", `WHEN-CHECK-${date}.md`);
  writeFileSync(out, renderReport(date, model, result.rows, result.skipped, result.unreadable));
  record(entries, result.rows.map((r) => r.slug));
  console.log(`wrote ${out}: ${result.rows.length} scored, ${result.skipped.length} skipped, ${result.unreadable.length} unreadable`);
}

if (import.meta.main) main(process.argv.slice(2));
