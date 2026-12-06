import { expect, test } from "bun:test";
import { buildReport } from "./analytics-report.js";

const data = {
  visits: 100, pulledAt: "2026-12-06",
  paths: { "/": 50, "/mail/": 20, "/notes/a/": 9, "/notes/b/": 8, "/notes/c/": 7, "/notes/d/": 6, "/notes/e/": 5, "/notes/f/": 4, "/notes/g/": 1 },
  events: [
    { name: "ant_open", label: "", path: "/", from: "linkedin", day: "2026-12-05", n: 6 },
    { name: "contact_reason", label: "hiring", path: "/mail", from: "", day: "2026-12-01", n: 4 },
    { name: "contact_send", label: "", path: "/mail", from: "", day: "2026-11-01", n: 1 },
  ],
};

test("the report carries cards, a funnel from Contact views, features and the least read notes", () => {
  const r = buildReport(data, "2026-12-06");
  expect(r.hasEvents).toBe(true);
  expect(r.cards[3]).toMatchObject({ label: "Ant game opens", value: "6", change: null });
  expect(r.funnel.map((s) => s.n)).toEqual([20, 4, 1]);
  expect(r.funnel.map((s) => s.rate)).toEqual([null, 20, 25]);
  expect(r.insights.some((i) => i.kind === "good" && i.text.includes("20%"))).toBe(true);
  expect(r.trend.days[28]).toBe(6);
  expect(r.features[0]).toMatchObject({ name: "ant_open", last7: 6, total: 6 });
  expect(r.features[1].detail).toBe("hiring (4)");
  expect(r.bottom[0].path).toBe("/notes/g/");
  expect(r.sources).toEqual([{ from: "linkedin", n: 6 }]);
});

test("a snapshot with no events still builds and says so", () => {
  const r = buildReport({ visits: 3, paths: {}, pulledAt: "2026-12-06" }, "2026-12-06");
  expect(r.hasEvents).toBe(false);
  expect(r.features).toEqual([]);
  expect(r.bottom).toEqual([]);
});
