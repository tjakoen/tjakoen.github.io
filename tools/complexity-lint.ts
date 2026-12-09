// portfolio/tools/complexity-lint.ts — measure every function's length and branching, for the lint
// gate's ratchet.
//
// The 2026-12-09 audit (lane 2) found the biggest functions in the repo, boot in the builder canvas,
// deterministicTurn in the desk and shellChrome in content.ts, each doing the work of a module. Nothing
// stopped the next one. oxlint's complexity rules are off here and turning them on would flag the
// existing giants on day one, so this follows the repo's own pattern: baseline what exists, fail on
// anything new or bigger. A function over a limit is keyed `fn-lines:<file>:<name>` or
// `fn-branches:<file>:<name>` with its measure as the count, so the ratchet in lint-gate.ts reads it
// like any other count: a new key is a rise from zero, a grown function is a rise, a shrunk one is free.
//
// Branches are McCabe's count: one for the function, plus one per if, loop, case, catch, ternary, &&,
// || and ??. A nested function is measured on its own and does not add to its parent.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const root = dirname(dirname(fileURLToPath(import.meta.url)));

/** A function longer than this many lines is oversized. */
export const LINE_LIMIT = 120;
/** A function with more than this many branches is over-complex. */
export const BRANCH_LIMIT = 30;

const SCAN_ROOTS = ["src", "tools"];

export type Measured = { name: string; line: number; lines: number; branches: number };

type FnNode = ts.FunctionLikeDeclaration;
const isFn = (n: ts.Node): n is FnNode =>
  ts.isFunctionDeclaration(n) || ts.isMethodDeclaration(n) || ts.isArrowFunction(n) ||
  ts.isFunctionExpression(n) || ts.isConstructorDeclaration(n) || ts.isGetAccessor(n) || ts.isSetAccessor(n);

function ownName(node: FnNode): string {
  if ((ts.isFunctionDeclaration(node) || ts.isFunctionExpression(node)) && node.name) return node.name.text;
  if (ts.isConstructorDeclaration(node)) return "constructor";
  if (ts.isMethodDeclaration(node) || ts.isGetAccessor(node) || ts.isSetAccessor(node)) return node.name.getText();
  const parent = node.parent;
  if (ts.isVariableDeclaration(parent) && ts.isIdentifier(parent.name)) return parent.name.text;
  if (ts.isPropertyAssignment(parent) || ts.isPropertyDeclaration(parent)) return parent.name.getText();
  return "<fn>";
}

function branchesIn(fn: FnNode): number {
  let count = 1;
  const visit = (n: ts.Node): void => {
    if (n !== fn && isFn(n)) return; // a nested function carries its own count
    if (ts.isIfStatement(n) || ts.isForStatement(n) || ts.isForInStatement(n) || ts.isForOfStatement(n) ||
      ts.isWhileStatement(n) || ts.isDoStatement(n) || ts.isCatchClause(n) || ts.isConditionalExpression(n) ||
      ts.isCaseClause(n)) count++;
    else if (ts.isBinaryExpression(n)) {
      const k = n.operatorToken.kind;
      if (k === ts.SyntaxKind.AmpersandAmpersandToken || k === ts.SyntaxKind.BarBarToken || k === ts.SyntaxKind.QuestionQuestionToken) count++;
    }
    ts.forEachChild(n, visit);
  };
  ts.forEachChild(fn, visit);
  return count;
}

/** Every function in one file, with a dotted name that includes its enclosing functions and classes. */
export function measureFunctions(file: string, text: string): Measured[] {
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
  const out: Measured[] = [];
  const seen = new Map<string, number>();
  const visit = (node: ts.Node, path: string[]): void => {
    let next = path;
    if (ts.isClassDeclaration(node) && node.name) next = [...path, node.name.text];
    if (isFn(node) && node.body) {
      const base = [...path, ownName(node)].join(".");
      const n = (seen.get(base) ?? 0) + 1;
      seen.set(base, n);
      const start = source.getLineAndCharacterOfPosition(node.getStart(source)).line;
      const end = source.getLineAndCharacterOfPosition(node.getEnd()).line;
      out.push({ name: n === 1 ? base : `${base}#${n}`, line: start + 1, lines: end - start + 1, branches: branchesIn(node) });
      next = [...path, ownName(node)];
    }
    ts.forEachChild(node, (child) => visit(child, next));
  };
  visit(source, []);
  return out;
}

function walk(dir: string, out: string[]): void {
  for (const name of readdirSync(dir)) {
    if (name === "node_modules" || name.startsWith(".")) continue;
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path, out);
    else if (name.endsWith(".ts") && !name.endsWith(".d.ts") && !name.endsWith(".test.ts")) out.push(path);
  }
}

/** Over-limit functions keyed by kind, file and name, valued by the measure. Reads the repo when no files are given. */
export function complexityCounts(files?: [string, string][]): Record<string, number> {
  const inputs: [string, string][] = files ?? SCAN_ROOTS.flatMap((base) => {
    const paths: string[] = [];
    walk(join(root, base), paths);
    return paths.map((p): [string, string] => [relative(root, p), readFileSync(p, "utf8")]);
  });
  const counts: Record<string, number> = {};
  for (const [file, text] of inputs) {
    for (const fn of measureFunctions(file, text)) {
      if (fn.lines > LINE_LIMIT) counts[`fn-lines:${file}:${fn.name}`] = fn.lines;
      if (fn.branches > BRANCH_LIMIT) counts[`fn-branches:${file}:${fn.name}`] = fn.branches;
    }
  }
  return counts;
}
