// portfolio/tools/when-check.test.ts — the second-reader pass, tested without a model.
//
// The reader is injected, so none of these tests reaches a model or spends anything. Each one sits
// beside its opposite case: a parser that accepted everything, or nothing, fails one of them.
import { test, expect, describe } from "bun:test";
import { buildPrompt, headingTree, isConfidential, parseScore, rank, recordHashes, renderReport, runPass, type Entry } from "./when-check.ts";
import { whenInputHash } from "./map-freshness.ts";

const entry = (slug: string, when: string | null = "Read this BEFORE testing."): Entry => ({
  slug, file: `standards/${slug.toUpperCase()}.md`, when, summary: "A fixture.",
  sections: [{ heading: "One", level: 2, children: [{ heading: "Child", level: 3 }] }, { heading: "Two", level: 2 }],
});

describe("what is sent", () => {
  test("the prompt carries the when line, the summary and the heading tree, and nothing from the body", () => {
    const p = buildPrompt(entry("alpha"));
    expect(p).toContain("When line: Read this BEFORE testing.");
    expect(p).toContain("Summary: A fixture.");
    expect(p).toContain("- One\n  - Child\n- Two");
  });

  test("a heading tree indents each level under its parent", () => {
    expect(headingTree(entry("a").sections)).toEqual(["- One", "  - Child", "- Two"]);
  });

  test("confidential is read from the frontmatter only, not from the body", () => {
    expect(isConfidential("---\ntitle: X\nconfidential: true\n---\n# X\n")).toBe(true);
    expect(isConfidential("---\ntitle: X\n---\nconfidential: true\n")).toBe(false);
    expect(isConfidential("---\ntitle: X\nconfidential: false\n---\n")).toBe(false);
  });
});

describe("reading the answer", () => {
  test("a JSON line gives its score and sentence, even with prose around it", () => {
    expect(parseScore('Sure. {"score": 0.61, "sentence": "Header says parked."} Done.')).toEqual({ score: 0.61, sentence: "Header says parked." });
  });

  test("a reply with no score, or a score outside 0 to 1, is unreadable and never guessed", () => {
    expect(parseScore("It looks fine to me.")).toBeNull();
    expect(parseScore('{"score": 7, "sentence": "x"}')).toBeNull();
    expect(parseScore('{"score": "high"}')).toBeNull();
  });
});

describe("the pass", () => {
  const files: Record<string, string> = {
    "standards/ALPHA.md": "---\ntitle: A\n---\n",
    "standards/BETA.md": "---\ntitle: B\nconfidential: true\n---\n",
    "standards/GAMMA.md": "---\ntitle: G\n---\n",
    "standards/DELTA.md": "---\ntitle: D\n---\n",
  };
  const text = (e: Entry) => files[e.file]!;

  test("it scores each standard with a when line, skips a confidential one and skips one with no when line", () => {
    const asked: string[] = [];
    const read = (p: string) => { asked.push(p); return '{"score": 0.9, "sentence": "Fine."}'; };
    const r = runPass([entry("alpha"), entry("beta"), entry("gamma", null)], text, read);
    expect(r.rows.map((x) => x.slug)).toEqual(["alpha"]);
    expect(r.skipped).toEqual(["beta"]);
    expect(asked).toHaveLength(1);
  });

  test("a confidential standard is never handed to the reader", () => {
    let called = 0;
    runPass([entry("beta")], text, () => { called++; return "{}"; });
    expect(called).toBe(0);
  });

  test("an unreadable reply lands in unreadable, not in the scores", () => {
    const replies = ["nope", '{"score": 0.4, "sentence": "x"}'];
    const r = runPass([entry("alpha"), entry("delta")], text, () => replies.shift()!);
    expect(r.unreadable).toEqual(["alpha"]);
    expect(r.rows.map((x) => x.slug)).toEqual(["delta"]);
  });

  test("only narrows the pass to the named slugs", () => {
    const r = runPass([entry("alpha"), entry("delta")], text, () => '{"score": 1, "sentence": "ok"}', ["delta"]);
    expect(r.rows.map((x) => x.slug)).toEqual(["delta"]);
  });
});

describe("the report", () => {
  const rows = [{ slug: "b", score: 0.9, sentence: "fine" }, { slug: "a", score: 0.61, sentence: "a | pipe" }, { slug: "c", score: 0.2, sentence: "drift" }];

  test("rank puts the lowest score first and breaks a tie by name", () => {
    expect(rank(rows).map((r) => r.slug)).toEqual(["c", "a", "b"]);
    expect(rank([{ slug: "z", score: 0.5, sentence: "" }, { slug: "y", score: 0.5, sentence: "" }]).map((r) => r.slug)).toEqual(["y", "z"]);
  });

  test("the report names the three lowest, the skipped, and a pipe in a sentence does not break the table", () => {
    const md = renderReport("2026-12-02", "haiku", rows, ["beta"], ["delta"]);
    expect(md).toContain("c (0.20), a (0.61), b (0.90)");
    expect(md).toContain("Marked confidential and skipped: beta.");
    expect(md).toContain("The reply could not be read for: delta.");
    expect(md).toContain("| a | 0.61 | a / pipe |");
    expect(md).not.toContain("—");
  });
});

describe("recording what a pass covered", () => {
  test("it records the hash and the when line of the named standards, keeps the others as they were, and sorts by name", () => {
    const next = recordHashes({ old: "keep", zed: "stale" }, [entry("zed"), entry("alpha"), entry("skip")], ["zed", "alpha"]);
    expect(Object.keys(next)).toEqual(["alpha", "old", "zed"]);
    expect(next.old).toBe("keep");
    expect(next.zed).toEqual({ hash: whenInputHash(entry("zed")), when: "Read this BEFORE testing." });
    expect(next.skip).toBeUndefined();
  });

  test("with no only list it records every standard that has a when line, and none that has not", () => {
    const next = recordHashes({}, [entry("a"), entry("b", null)]);
    expect(Object.keys(next)).toEqual(["a"]);
  });
});
