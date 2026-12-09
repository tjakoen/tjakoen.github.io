import { describe, expect, test } from "bun:test";
import { planStateLine, withPlanStateLine } from "./plans.ts";

const card = (owner: string) => `<a class="card proof-card"><span class="proof-card__owner" data-owner="${owner}">x</span></a>`;
const col = (status: string, ...owners: string[]) =>
  `<section class="proof-col" data-status="${status}"><div class="proof-col__cards">${owners.map(card).join("")}</div></section>`;
const board = `<header><p class="proof-lede">5 plans.</p></header><div class="proof-board">${
  col("todo", "human", "ai") + col("doing", "ai", "human") + col("done", "human", "ai", "ai")}</div>`;

describe("planStateLine", () => {
  test("counts what waits on the owner, what moves and what is done", () => {
    expect(planStateLine(board)).toBe("2 waiting on you, 2 moving, 3 done");
  });
  test("a finished plan never counts as waiting", () => {
    expect(planStateLine(`<div>${col("done", "human")}</div>`)).toBe("0 waiting on you, 0 moving, 1 done");
  });
  test("no columns, no line", () => {
    expect(planStateLine("<p>nothing</p>")).toBeNull();
  });
  test("the line lands under the lede once", () => {
    const html = withPlanStateLine(board);
    expect(html).toContain('<p class="proof-state" data-plan-state>2 waiting on you');
    expect(withPlanStateLine(html)).toBe(html);
  });
});
