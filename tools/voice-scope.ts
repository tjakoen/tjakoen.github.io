// portfolio/tools/voice-scope.ts — which files the voice gate treats specially.
//
// PUBLISHED_DOCS are the docs a visitor or a new contributor reads first. voice-lint covers them
// like everything else, and lint-gate.ts also keeps a baseline per file for them, so a flag added
// to the README cannot hide behind a larger drop somewhere else in the aggregate count.
//
// A dated audit report is a record of what a pass found on that day, quoting the text it judged,
// em-dashes and backticks included. Rewriting a record falsifies it, so records are exempt
// (AUDIT.md section 4).
export const PUBLISHED_DOCS = [
  "README.md",
  "docs/CONTENT-BACKLOG.md",
  "docs/HACKING.md",
  "docs/PHILOSOPHY.md",
] as const;

/** A dated audit report (docs/AUDIT-*.md) or a folder of one pass's lane reports (docs/audit-*). */
export function isDatedRecord(file: string): boolean {
  return /^docs\/AUDIT-[^/]*\d{4}-\d{2}-\d{2}[^/]*\.md$/.test(file) || /^docs\/audit-[^/]+\//.test(file);
}
