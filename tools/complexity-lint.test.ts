// The complexity ratchet measures every function's length and branching. Each case pairs a function
// that must be measured one way with a neighbour that must not, so a scanner that reports everything
// or nothing fails.
import { describe, expect, test } from "bun:test";
import { measureFunctions, complexityCounts, LINE_LIMIT, BRANCH_LIMIT } from "./complexity-lint.ts";

const body = (n: number) => Array.from({ length: n }, (_, i) => `  total += ${i};`).join("\n");

describe("measureFunctions", () => {
  test("counts a function's lines and its branches", () => {
    const [fn] = measureFunctions(
      "x.ts",
      `function pick(a: number, b: number) {\n  if (a && b) return 1;\n  for (const i of [1]) { if (i) return a ? 2 : 3; }\n  return 0;\n}\n`,
    );
    expect(fn.name).toBe("pick");
    expect(fn.lines).toBe(5);
    // 1 base + if + && + for + if + ternary
    expect(fn.branches).toBe(6);
  });

  test("a nested function is measured on its own and not added to its parent", () => {
    const fns = measureFunctions("x.ts", `function outer() {\n  const inner = () => { if (1) return 1; return 2; };\n  return inner();\n}\n`);
    const outer = fns.find((f) => f.name === "outer")!;
    const inner = fns.find((f) => f.name === "outer.inner")!;
    expect(outer.branches).toBe(1);
    expect(inner.branches).toBe(2);
  });

  test("names methods and arrow assignments", () => {
    const names = measureFunctions("x.ts", `class A { run() { return 1; } }\nconst go = () => 1;\n`).map((f) => f.name);
    expect(names).toEqual(expect.arrayContaining(["A.run", "go"]));
  });
});

describe("complexityCounts", () => {
  test("reports only the functions over a limit, keyed by file and name", () => {
    const small = `function tiny() { return 1; }\n`;
    const long = `function huge() {\n  let total = 0;\n${body(LINE_LIMIT)}\n  return total;\n}\n`;
    const counts = complexityCounts([["a.ts", small + long]]);
    expect(counts[`fn-lines:a.ts:huge`]).toBeGreaterThan(LINE_LIMIT);
    expect(Object.keys(counts).some((k) => k.endsWith(":tiny"))).toBe(false);
  });

  test("a branchy function is reported under fn-branches", () => {
    const branchy = `function many(a: number) {\n${Array.from({ length: BRANCH_LIMIT }, () => "  if (a) a++;").join("\n")}\n  return a;\n}\n`;
    expect(complexityCounts([["b.ts", branchy]])["fn-branches:b.ts:many"]).toBeGreaterThan(BRANCH_LIMIT);
  });

  test("the real tree names the three known giants", () => {
    const keys = Object.keys(complexityCounts());
    for (const name of ["boot", "deterministicTurn", "shellChrome"]) {
      expect(keys.some((k) => k.endsWith(`:${name}`))).toBe(true);
    }
  });
});
