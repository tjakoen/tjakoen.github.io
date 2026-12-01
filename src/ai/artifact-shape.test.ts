// src/ai/artifact-shape.test.ts — a 200 response is not the same claim as the right artifact.
import { describe, expect, test } from "bun:test";
import { isDeskNotesJson, isKnowledgeJson } from "./artifact-shape.ts";

const chunk = { id: "notes/x#1", route: "/notes/x", title: "X", heading: "Lead", text: "Words." };
const knowledge = { builtAt: "2026-12-01", chunks: [chunk], df: { words: 1 }, n: 1 };

describe("isKnowledgeJson", () => {
  test("accepts the compiled corpus", () => {
    expect(isKnowledgeJson(knowledge)).toBe(true);
  });

  test("refuses a parsed error page rather than casting it", () => {
    expect(isKnowledgeJson({ error: "not found" })).toBe(false);
    expect(isKnowledgeJson(null)).toBe(false);
    expect(isKnowledgeJson([])).toBe(false);
  });

  test("refuses a corpus whose chunks are not chunks", () => {
    expect(isKnowledgeJson({ ...knowledge, chunks: [{ route: "/notes/x" }] })).toBe(false);
    expect(isKnowledgeJson({ ...knowledge, df: [] })).toBe(false);
  });
});

describe("isDeskNotesJson", () => {
  test("accepts the notes list", () => {
    expect(isDeskNotesJson([{ slug: "x", title: "X", route: "/notes/x" }])).toBe(true);
    expect(isDeskNotesJson([])).toBe(true);
  });

  test("refuses a record where a list of notes is expected", () => {
    expect(isDeskNotesJson({ note: "x" })).toBe(false);
    expect(isDeskNotesJson([{ slug: "x" }])).toBe(false);
    expect(isDeskNotesJson([null])).toBe(false);
  });
});
