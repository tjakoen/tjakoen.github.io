// portfolio/tools/color-lint.ts — count raw hex colours per file, for the lint gate's ratchet.
//
// AUDIT.md A3 asks that colour live in tokens. The grep it carried only read .css and .ts, so the
// learn map, the talks, the analytics page and the nest game kept raw hex in .html and .js where the
// check never looked (audit 2026-12-09, lane 3). This scans all four extensions under view, src and
// scripts and returns one count per file, keyed `color:<path>`. The gate compares those counts to
// tools/lint-baseline.json: an existing hit is debt with a number, a new file or a higher count fails.
//
// A hex inside an HTML entity (&#169;) or a var() fallback is not a colour choice, so neither counts.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(dirname(fileURLToPath(import.meta.url)));

export const COLOR_ROOTS = ["view", "src", "scripts"];
const EXTENSIONS = [".css", ".ts", ".html", ".js"];

/** How many raw hex colours one file's text carries. */
export function colorHits(text: string): number {
  const stripped = text
    .replace(/&#x?[0-9a-fA-F]+;/g, "")
    .replace(/var\(--[a-z0-9-]+,\s*#[0-9a-fA-F]+\)/gi, "");
  return stripped.match(/#[0-9a-fA-F]{3,8}\b/g)?.length ?? 0;
}

function walk(dir: string, out: string[]): void {
  for (const name of readdirSync(dir)) {
    if (name === "node_modules" || name.startsWith(".")) continue;
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path, out);
    else if (EXTENSIONS.some((e) => name.endsWith(e)) && !/\.test\.[a-z]+$/.test(name)) out.push(path);
  }
}

/** `color:<repo-relative path>` to the file's hit count, only for files with at least one. */
export function colorCounts(): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const base of COLOR_ROOTS) {
    const files: string[] = [];
    walk(join(root, base), files);
    for (const file of files) {
      const n = colorHits(readFileSync(file, "utf8"));
      if (n > 0) counts[`color:${relative(root, file)}`] = n;
    }
  }
  return counts;
}
