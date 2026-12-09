// The lint is worth testing at its two edges: an entry that points at a real section must pass, and
// one that points at nothing must fail. A checker that flags everything gets muted, and one that
// flags nothing is the unbacked claim it was written to catch. The last block runs it over the real
// standards and the real run reports, so a renamed heading breaks this test rather than a link.

import { describe, expect, test } from "bun:test";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import {
  CONSULTED_SINCE,
  EVIDENCE_SINCE,
  evidenceProblems,
  headingAnchors,
  lintReport,
  loadStandards,
  parseEntry,
  type Standards,
} from "./run-report-lint.ts";

const standards: Standards = new Map([
  ["VOICE.md", new Set(["core-principles", "register-by-surface"])],
  ["LOOP.md", new Set(["a-the-run-ledger-evidence-or-it-didnt-happen"])],
]);

const report = (date: string, consulted: string) =>
  `---\ntitle: A run\ndate: ${date}\n${consulted}\n---\n\nbody\n`;

describe("parseEntry", () => {
  test("reads the three shapes", () => {
    expect(parseEntry("VOICE.md#core-principles")).toEqual({
      kind: "standard",
      file: "VOICE.md",
      anchor: "core-principles",
    });
    expect(parseEntry("LOOP.md")).toEqual({ kind: "standard", file: "LOOP.md", anchor: null });
    expect(parseEntry("skill:loop-standard")).toEqual({ kind: "skill", name: "loop-standard" });
    expect(parseEntry("skill:anthropic-skills:pdf")).toEqual({ kind: "skill", name: "anthropic-skills:pdf" });
    expect(parseEntry("graph:slugifyHeading")).toEqual({ kind: "graph", query: "slugifyHeading" });
  });

  test("refuses the shapes that would not line up with the index", () => {
    expect("error" in parseEntry("voice.md#core-principles")).toBe(true);
    expect("error" in parseEntry("standards/VOICE.md#core-principles")).toBe(true);
    expect("error" in parseEntry("VOICE.md#Core Principles")).toBe(true);
    expect("error" in parseEntry("skill:Voice")).toBe(true);
    expect("error" in parseEntry("graph:")).toBe(true);
    expect("error" in parseEntry("read the voice file")).toBe(true);
  });
});

describe("headingAnchors", () => {
  test("slugs ## and ### headings the way MILL renders them, and skips fences and #", () => {
    const md = [
      "# Title",
      "## 1. The primitives (Osmani's five)",
      "### (a) The run ledger — evidence",
      "## A [linked](https://x.test) `code` heading",
      "```md",
      "## not a heading",
      "```",
    ].join("\n");
    expect([...headingAnchors(md)]).toEqual([
      "1-the-primitives-osmanis-five",
      "a-the-run-ledger-evidence",
      "a-linked-code-heading",
    ]);
  });
});

describe("lintReport", () => {
  test("passes a list whose every entry resolves", () => {
    const text = report(
      CONSULTED_SINCE,
      "consulted:\n  - VOICE.md#core-principles\n  - LOOP.md\n  - skill:voice\n  - graph:lintReport",
    );
    expect(lintReport("r.md", text, standards)).toEqual([]);
  });

  test("flags an anchor with no heading and a file that is not a standard", () => {
    const text = report(CONSULTED_SINCE, "consulted:\n  - VOICE.md#no-such-section\n  - NOPE.md");
    const problems = lintReport("r.md", text, standards);
    expect(problems).toHaveLength(2);
    expect(problems[0]).toContain("VOICE.md#no-such-section");
    expect(problems[1]).toContain("NOPE.md");
  });

  test("owes the field from the cutoff on, and grandfathers what came before", () => {
    expect(lintReport("r.md", report(CONSULTED_SINCE, "status: complete"), standards)).toHaveLength(1);
    expect(lintReport("r.md", report("2026-11-11", "status: complete"), standards)).toEqual([]);
    expect(lintReport("2026-08-01-old.md", "# no frontmatter\n", standards)).toEqual([]);
    expect(lintReport("2026-12-01-new.md", "# no frontmatter\n", standards)).toHaveLength(1);
  });

  test("accepts none as an honest answer, and refuses an empty list that says nothing", () => {
    expect(lintReport("r.md", report(CONSULTED_SINCE, "consulted: none"), standards)).toEqual([]);
    expect(lintReport("r.md", report(CONSULTED_SINCE, "consulted: []"), standards)).toHaveLength(1);
    expect(lintReport("r.md", report(CONSULTED_SINCE, "consulted: VOICE.md"), standards)).toHaveLength(1);
  });
});

describe("the real tree", () => {
  test("every run report under artifacts/runs/ passes against the real standards", async () => {
    const real = await loadStandards();
    const dir = "artifacts/runs";
    const files = (await readdir(dir)).filter((name) => name.endsWith(".md") && name !== "README.md");
    const problems: string[] = [];
    for (const name of files) {
      problems.push(...lintReport(join(dir, name), await readFile(join(dir, name), "utf8"), real));
    }
    expect(problems).toEqual([]);
  });
});

// The evidence gate: the same gaps the pantry doctor flags, owed from EVIDENCE_SINCE on. Each case
// pairs a report that is missing one thing with the complete report, so a check that flags every
// report or none fails one of the two.
const FENCE = "```";
const complete = (date: string, patch: Record<string, string | null> = {}) => {
  const fields: Record<string, string | null> = {
    title: "A run",
    date,
    scope: "[src, tools]",
    touched: "[src/a.ts]",
    diffstat: "1 file changed, 2 insertions(+)",
    unpushed: '"0 | pushed"',
    doctor: '"carried: audit freshness"',
    consulted: "none",
    ...patch,
  };
  const head = Object.entries(fields)
    .filter(([, v]) => v !== null)
    .map(([k, v]) => `${k}: ${v}`)
    .join("\n");
  return `---\n${head}\n---\n\n## Gate output\n\n${FENCE}\nbun test: 0 fail\n${FENCE}\n`;
};

describe("evidenceProblems", () => {
  const since = EVIDENCE_SINCE;
  const ids = (text: string, file = "r.md") =>
    evidenceProblems(file, text).map((p) => p.replace(/^r\.md: /, ""));

  test("a complete report dated on the cutoff is clean", () => {
    expect(ids(complete(since))).toEqual([]);
  });

  test("a report dated before the cutoff is grandfathered whatever it lacks", () => {
    expect(ids(complete("2026-12-09", { diffstat: null, doctor: null }))).toEqual([]);
  });

  test("a missing Gate output section is flagged, and so is one with no fenced block", () => {
    const noSection = complete(since).replace("## Gate output", "## Notes");
    expect(ids(noSection).join()).toContain("Gate output");
    const noFence = complete(since).replace(/```[\s\S]*```/, "pasted prose");
    expect(ids(noFence).join()).toContain("verbatim");
  });

  test("no diffstat is flagged", () => {
    expect(ids(complete(since, { diffstat: null })).join()).toContain("diffstat");
  });

  test("unpushed must be a count, not a hedge, and a nonzero count must say why", () => {
    expect(ids(complete(since, { unpushed: '"2 commits, not pushed by instruction"' })).join()).toContain("not a count");
    expect(ids(complete(since, { unpushed: null })).join()).toContain("unpushed");
    expect(ids(complete(since, { unpushed: '"2"' })).join()).toContain("reason");
    expect(ids(complete(since, { unpushed: '"2 | owner pushes"' }))).toEqual([]);
  });

  test("no doctor line is flagged", () => {
    expect(ids(complete(since, { doctor: null })).join()).toContain("doctor");
  });

  test("a touched path outside the declared scope is flagged, and a dot scope allows everything", () => {
    expect(ids(complete(since, { touched: "[docs/x.md]" })).join()).toContain("outside the declared scope");
    expect(ids(complete(since, { scope: "[.]", touched: "[docs/x.md]" }))).toEqual([]);
    expect(ids(complete(since, { scope: null })).join()).toContain("scope");
  });

  test("lintReport carries the evidence problems alongside the consulted ones", () => {
    const problems = lintReport("r.md", complete(since, { diffstat: null }), standards);
    expect(problems.join()).toContain("diffstat");
  });
});
