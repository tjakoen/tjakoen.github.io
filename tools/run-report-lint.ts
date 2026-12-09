// portfolio/tools/run-report-lint.ts — check the consulted list on every run report.
//
// A run report says what changed and which gates passed. The consulted field says what the run read
// before it wrote: standard sections, skills, graph queries. LOOP section 4a treats a claim with
// nothing behind it as unverified, and "I followed VOICE" is that claim until it names the section.
//
//   bun run lint:runs                       # every report under artifacts/runs/
//   bun run lint:runs artifacts/runs/x.md   # explicit files
//
// What it checks: every entry has one of the three shapes, every standard file named exists, and every
// #anchor resolves to a ## or ### heading in that file under MILL's slugifyHeading, the same function
// that stamps the id on the rendered page. A report dated on or after CONSULTED_SINCE must carry the
// field; older reports predate it and are only checked when they have it.
//
// What it cannot check: that the run actually read what it lists. A tidy, fabricated list passes.
// The field makes the claim specific enough for a person or a later audit to hold against the
// transcript, and that is the whole of what it does. It exits non-zero on a hit, because a dangling
// anchor is a defect with one fix, not a style call.

import { readdir, readFile } from "node:fs/promises";
import { basename, join } from "node:path";
import { slugifyHeading } from "@tjakoen/mill/core/slug.ts";

/** The first day a run report owes the field. Reports before it are grandfathered. */
export const CONSULTED_SINCE = "2026-11-17";

/**
 * The first day a run report owes the evidence the pantry doctor checks: a Gate output section with a
 * verbatim block, a diffstat, an unpushed count, a doctor line and a touched list inside its scope.
 * Reports before it are grandfathered, because 47 of them predate the rule and a gate that starts red
 * gets muted (LOOP section 7).
 */
export const EVIDENCE_SINCE = "2026-12-10";

const RUNS_DIR = "artifacts/runs";
const STANDARDS_DIR = "standards";

export type Entry =
  | { kind: "standard"; file: string; anchor: string | null }
  | { kind: "skill"; name: string }
  | { kind: "graph"; query: string };

/** Parse one consulted entry, or return the reason it is malformed. */
export function parseEntry(raw: string): Entry | { error: string } {
  const value = raw.trim();
  if (value.startsWith("skill:")) {
    const name = value.slice("skill:".length).trim();
    return /^[a-z0-9][a-z0-9-]*(:[a-z0-9][a-z0-9-]*)?$/.test(name)
      ? { kind: "skill", name }
      : { error: `skill name "${name}" is not a lowercase slug (plugin:skill is allowed)` };
  }
  if (value.startsWith("graph:")) {
    const query = value.slice("graph:".length).trim();
    return query ? { kind: "graph", query } : { error: "graph: entry has no query" };
  }
  const match = /^([A-Z][A-Z0-9.-]*\.md)(?:#([a-z0-9-]+))?$/.exec(value);
  if (match) return { kind: "standard", file: match[1], anchor: match[2] ?? null };
  return {
    error: `"${value}" is none of STANDARD.md#section-slug, skill:name or graph:query`,
  };
}

/** The anchors MILL renders for a Markdown file: ## and ### headings, outside code fences. */
export function headingAnchors(markdown: string): Set<string> {
  const anchors = new Set<string>();
  let fenced = false;
  for (const line of markdown.split("\n")) {
    if (/^\s*(```|~~~)/.test(line)) fenced = !fenced;
    if (fenced) continue;
    const heading = /^#{2,3}\s+(.+?)\s*#*\s*$/.exec(line);
    if (!heading) continue;
    const plain = heading[1]
      .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1") // a link keeps its text, drops its target
      .replace(/[`*_]/g, "");
    const slug = slugifyHeading(plain);
    if (slug) anchors.add(slug);
  }
  return anchors;
}

/** Frontmatter as an object, or null when the file has none. */
export function frontmatter(text: string): Record<string, unknown> | null {
  if (!text.startsWith("---")) return null;
  const end = text.indexOf("\n---", 3);
  if (end === -1) return null;
  try {
    const parsed = Bun.YAML.parse(text.slice(3, end));
    return parsed && typeof parsed === "object" ? (parsed as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

/** The report's date: the date field, else the filename prefix. */
export function reportDate(file: string, fields: Record<string, unknown>): string | null {
  const raw = fields.date;
  if (raw instanceof Date) return raw.toISOString().slice(0, 10);
  if (typeof raw === "string" && /^\d{4}-\d{2}-\d{2}/.test(raw)) return raw.slice(0, 10);
  return /^(\d{4}-\d{2}-\d{2})/.exec(basename(file))?.[1] ?? null;
}

export type Standards = Map<string, Set<string>>;

const asList = (value: unknown): string[] =>
  Array.isArray(value) ? value.map(String) : typeof value === "string" && value ? [value] : [];

const normalizePath = (p: string) =>
  p.trim().toLowerCase().replace(/^(\.\/|\/)+/, "").replace(/\/+$/, "").replace(/^\.$/, "");

/** Heading text as the doctor matches it: lowercase words only. */
const plainHeading = (s: string) => s.toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
const GATE_HEADINGS = ["gate output", "gate results", "gates", "gate evidence"];

/** The text under the first Gate output heading, or null when the report has none. Fence-aware. */
function gateSection(body: string): string | null {
  const lines = body.split(/\r\n?|\n/);
  let fenced = false;
  let start = -1;
  let level = 0;
  for (const [i, line] of lines.entries()) {
    if (/^\s*(```|~~~)/.test(line)) fenced = !fenced;
    if (fenced) continue;
    const heading = /^(#{1,6})\s+(.+?)\s*#*\s*$/.exec(line);
    if (!heading) continue;
    if (start === -1) {
      const h = plainHeading(heading[2]);
      if (!GATE_HEADINGS.some((a) => h === a || h.startsWith(`${a} `))) continue;
      start = i + 1;
      level = heading[1].length;
    } else if (heading[1].length <= level) {
      return lines.slice(start, i).join("\n");
    }
  }
  return start === -1 ? null : lines.slice(start).join("\n");
}

/** A fenced block with at least one non-blank line inside: the shape verbatim output takes. */
function hasVerbatimBlock(section: string): boolean {
  let fenced = false;
  for (const line of section.split(/\r\n?|\n/)) {
    if (/^\s*(```|~~~)/.test(line)) {
      fenced = !fenced;
      continue;
    }
    if (fenced && line.trim()) return true;
  }
  return false;
}

/**
 * The evidence gaps the pantry doctor flags, for a report dated EVIDENCE_SINCE or later: no verbatim
 * Gate output section, no diffstat, an unpushed field that is not a count (or a nonzero count with no
 * reason), no doctor line, no scope, and touched paths outside the declared scope. This mirrors
 * pantry's evidenceGaps on purpose; PANTRY is unpublished, so the rules are held here and the two
 * are kept level by the doctor line in the audit report rather than by an import.
 */
export function evidenceProblems(file: string, text: string): string[] {
  const fields = frontmatter(text);
  if (!fields) return [];
  const date = reportDate(file, fields);
  if (date === null || date < EVIDENCE_SINCE) return [];
  const body = text.slice(text.indexOf("\n---", 3) + 4);
  const problems: string[] = [];
  const gate = gateSection(body);
  if (gate === null) problems.push(`${file}: no Gate output section`);
  else if (!hasVerbatimBlock(gate)) problems.push(`${file}: Gate output is not a verbatim fenced block`);
  if (!fields.diffstat) problems.push(`${file}: no diffstat`);
  const unpushed = fields.unpushed === undefined ? "" : String(fields.unpushed);
  const bar = unpushed.indexOf("|");
  const label = (bar === -1 ? unpushed : unpushed.slice(0, bar)).trim();
  const detail = bar === -1 ? "" : unpushed.slice(bar + 1).trim();
  if (!unpushed) problems.push(`${file}: no unpushed count (write 0 when there are none)`);
  else if (!/^\d+$/.test(label)) problems.push(`${file}: unpushed "${label}" is not a count, write the number`);
  else if (label !== "0" && !detail) problems.push(`${file}: unpushed commits counted with no reason given (use "N | reason")`);
  if (!fields.doctor) problems.push(`${file}: no doctor line, name the flags fixed or carried`);
  const scope = asList(fields.scope).map(normalizePath);
  if (scope.length === 0) problems.push(`${file}: no scope list, the declared envelope is missing`);
  else if (!scope.includes("")) {
    const outside = asList(fields.touched)
      .map(normalizePath)
      .filter(Boolean)
      .filter((t) => !scope.some((s) => t === s || t.startsWith(`${s}/`)));
    if (outside.length) problems.push(`${file}: touched outside the declared scope: ${outside.join(", ")}`);
  }
  return problems;
}

/** Lint one report's text. Returns the problems, empty when it is clean. */
export function lintReport(file: string, text: string, standards: Standards): string[] {
  return [...lintConsulted(file, text, standards), ...evidenceProblems(file, text)];
}

function lintConsulted(file: string, text: string, standards: Standards): string[] {
  const fields = frontmatter(text);
  const date = reportDate(file, fields ?? {});
  if (!fields) {
    return date !== null && date >= CONSULTED_SINCE ? [`${file}: no frontmatter`] : [];
  }
  const owed = date !== null && date >= CONSULTED_SINCE;

  if (!("consulted" in fields)) {
    return owed ? [`${file}: dated ${date}, owes a consulted list (LOOP section 4a)`] : [];
  }
  const value = fields.consulted;
  if (value === "none") return [];
  if (!Array.isArray(value)) {
    return [`${file}: consulted is a list, or the word none when the run read nothing`];
  }
  if (value.length === 0) return [`${file}: consulted is empty; write none if the run read nothing`];

  const problems: string[] = [];
  for (const raw of value) {
    if (typeof raw !== "string") {
      problems.push(`${file}: consulted entry ${JSON.stringify(raw)} is not a string`);
      continue;
    }
    const entry = parseEntry(raw);
    if ("error" in entry) {
      problems.push(`${file}: ${entry.error}`);
      continue;
    }
    if (entry.kind !== "standard") continue;
    const anchors = standards.get(entry.file);
    if (!anchors) {
      problems.push(`${file}: ${entry.file} is not a file under standards/`);
    } else if (entry.anchor && !anchors.has(entry.anchor)) {
      problems.push(`${file}: ${entry.file}#${entry.anchor} matches no ## or ### heading`);
    }
  }
  return problems;
}

/** Every standard file and its anchors, read once. */
export async function loadStandards(dir = STANDARDS_DIR): Promise<Standards> {
  const standards: Standards = new Map();
  for (const name of await readdir(dir)) {
    if (!name.endsWith(".md")) continue;
    standards.set(name, headingAnchors(await readFile(join(dir, name), "utf8")));
  }
  return standards;
}

async function main(argv: string[]): Promise<number> {
  const files = argv.length
    ? argv
    : (await readdir(RUNS_DIR))
        .filter((name) => name.endsWith(".md") && name !== "README.md")
        .map((name) => join(RUNS_DIR, name));
  const standards = await loadStandards();
  let traced = 0;
  const problems: string[] = [];
  for (const file of files) {
    const text = await readFile(file, "utf8");
    if (frontmatter(text)?.consulted !== undefined) traced += 1;
    problems.push(...lintReport(file, text, standards));
  }
  for (const problem of problems) console.error(problem);
  console.log(
    `run-report-lint: ${files.length} reports, ${traced} with a consulted list, ${problems.length} problems`,
  );
  return problems.length ? 1 : 0;
}

if (import.meta.main) process.exit(await main(process.argv.slice(2)));
