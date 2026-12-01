// src/ai/artifact-shape.ts — the shape guards for the two frozen JSON artifacts the desk fetches.
//
// /knowledge.json and /notes.json are fetched at runtime and used immediately. A 200 response is not
// the same claim as the right artifact: a broken deploy can serve an HTML error page with a 200, and a
// truncated file still parses. Casting those put an empty or malformed corpus into the desk for the
// life of the page, with nothing to debug from. These guards make the boundary explicit, and a refusal
// here is what lets the caller treat the load as failed and retry it.
import type { DeskNote } from "./desk-reasoner.ts";
import type { Knowledge } from "./retrieval.ts";

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

export function isKnowledgeJson(value: unknown): value is Knowledge {
  if (!isRecord(value)) return false;
  if (typeof value.builtAt !== "string" || typeof value.n !== "number" || !isRecord(value.df) || !Array.isArray(value.chunks)) return false;
  return value.chunks.every((chunk) =>
    isRecord(chunk)
    && typeof chunk.route === "string"
    && typeof chunk.title === "string"
    && typeof chunk.heading === "string"
    && typeof chunk.text === "string");
}

export function isDeskNotesJson(value: unknown): value is DeskNote[] {
  return Array.isArray(value) && value.every((note) =>
    isRecord(note)
    && typeof note.slug === "string"
    && typeof note.title === "string"
    && typeof note.route === "string");
}
