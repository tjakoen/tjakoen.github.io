import { describe, expect, test } from "bun:test";
import worker, { allowedOrigin, parseEvent, type Env } from "./index.ts";

const ORIGIN = "https://portfolio.tjakoen.com";
const env = () => {
  const points: unknown[] = [];
  return { points, env: { ALLOWED_ORIGINS: `${ORIGIN},https://tjakoen.github.io`, EVENTS: { writeDataPoint: (p: unknown) => points.push(p) } } as unknown as Env };
};
const post = (body: string, origin: string | null = ORIGIN) =>
  new Request("https://events.example/e", { method: "POST", body, headers: origin ? { Origin: origin } : {} });

describe("parseEvent", () => {
  test("accepts a name with optional label, path and from", () => {
    expect(parseEvent({ e: "ant_open" })).toEqual({ name: "ant_open", label: "", path: "", from: "" });
    expect(parseEvent({ e: "contact_reason", l: "hiring", p: "/mail", f: "note-x" })).toEqual({ name: "contact_reason", label: "hiring", path: "/mail", from: "note-x" });
  });
  test("rejects a bad name, a long label, a relative path and a non-object", () => {
    for (const bad of [{ e: "Ant" }, { e: "a" }, { e: "x".repeat(40) }, { e: "ok_name", l: "x".repeat(65) }, { e: "ok_name", p: "mail" }, { e: "ok_name", l: 5 }, "str", null, [1]]) {
      expect(parseEvent(bad)).toBeNull();
    }
  });
});

describe("allowedOrigin", () => {
  test("matches only listed origins", () => {
    expect(allowedOrigin(ORIGIN, `${ORIGIN}, https://x.test`)).toBe(ORIGIN);
    expect(allowedOrigin("https://evil.test", ORIGIN)).toBeNull();
    expect(allowedOrigin(null, ORIGIN)).toBeNull();
  });
});

describe("the worker", () => {
  test("a valid post writes one data point and answers 204 with CORS", async () => {
    const { env: e, points } = env();
    const res = await worker.fetch(post(JSON.stringify({ e: "ant_open", p: "/notes/x" })), e);
    expect(res.status).toBe(204);
    expect(res.headers.get("Access-Control-Allow-Origin")).toBe(ORIGIN);
    expect(points).toEqual([{ blobs: ["ant_open", "", "/notes/x", ""], doubles: [1], indexes: ["ant_open"] }]);
  });
  test("a foreign origin, a missing origin, bad JSON and a bad event write nothing", async () => {
    const { env: e, points } = env();
    expect((await worker.fetch(post('{"e":"ant_open"}', "https://evil.test"), e)).status).toBe(403);
    expect((await worker.fetch(post('{"e":"ant_open"}', null), e)).status).toBe(403);
    expect((await worker.fetch(post("not json"), e)).status).toBe(400);
    expect((await worker.fetch(post('{"e":"NOPE"}'), e)).status).toBe(400);
    expect((await worker.fetch(post("x".repeat(2000)), e)).status).toBe(413);
    expect(points).toHaveLength(0);
  });
  test("preflight answers for an allowed origin and the health check answers ok", async () => {
    const { env: e } = env();
    const pre = await worker.fetch(new Request("https://events.example/e", { method: "OPTIONS", headers: { Origin: ORIGIN } }), e);
    expect(pre.status).toBe(204);
    expect((await worker.fetch(new Request("https://events.example/"), e)).status).toBe(200);
    expect((await worker.fetch(new Request("https://events.example/nope"), e)).status).toBe(404);
  });
});
