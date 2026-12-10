import { expect, test } from "bun:test";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

// A region with fewer pin places than quests leaves the rest at [0,0], in the sea.
test("every quest on the learn map has a pin place in its region", async () => {
  const html = await readFile(join(import.meta.dir, "..", "view", "learn-map", "map.html"), "utf8");
  const data = JSON.parse(/<script type="application\/json" id="qm-data">([\s\S]*?)<\/script>/.exec(html)![1]!) as { quests: { region: number }[]; spec: Record<string, { q: number[][] }> };
  for (const [region, spec] of Object.entries(data.spec)) {
    expect({ region, places: spec.q.length }).toEqual({ region, places: data.quests.filter((q) => q.region === Number(region)).length });
  }
});
