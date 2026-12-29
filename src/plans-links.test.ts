import { expect, test } from "bun:test";
import { fixPlanBodyLinks } from "./plans.ts";

const link = (href: string) => fixPlanBodyLinks(`<p><a href="${href}">label</a></p>`);

test("a link to another plan goes to its board page", () => {
  expect(link("portfolio-finish-line.md")).toBe(`<p><a href="/plans/plan/portfolio-finish-line">label</a></p>`);
});

test("a link to a repository file goes to GitHub", () => {
  expect(link("../scripts/nest-game.js")).toContain("/blob/main/scripts/nest-game.js");
  expect(link("scripts/nest-game.js")).toContain("/blob/main/scripts/nest-game.js");
});

test("a link to a missing file keeps its text only", () => {
  expect(link("grain/packages/grain/README.md")).toBe("<p>label</p>");
});

test("absolute, external and in-page links are left alone", () => {
  for (const href of ["/plans", "https://example.com/x", "#top"]) expect(link(href)).toContain(`href="${href}"`);
});
