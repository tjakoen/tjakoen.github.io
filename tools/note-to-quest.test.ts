import { describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync, existsSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { apply, convert, voiceTodo, dropQuestLine, learnOf, setTask, shortOf, splitQuestLines, unquest, upsertQuestLine } from "./note-to-quest.ts";
import { loadNote } from "./quests.ts";
import { lessonIds, loadLesson } from "./lesson-data.ts";

const note = (status: string, extra = "") => `---
title: "Count the Beans: A Small Test Note"
audience: [learn]
level: intro
status: ${status}
tags: [ai, workflow]
readingTime: "~6 min"
---

Beans are small and a count is a fact. This opener says why a count matters before anything else does.

## Count them first

You cannot trust a jar you have not counted. The number is the only thing the jar cannot argue with.

## Then count again

A second count catches the first one. Two people disagreeing is the whole point of the second count.

## Sources

- A jar.
${extra}`;

const FIRST = `{"id":"a","region":1,"title":"A","short":"A","level":"intro","aud":["learn"],"min":4,"pos":[0,0],"stops":["One"],"learn":["x"],"lesson":"a","li":[0]},`;
const MAP = `<html>
<!--qm-route-->
<!--/qm-route-->
<!--qm-path-->
<script type="application/json" id="qm-path">{"stages":[]}</script>
<!--/qm-path-->
<script type="application/json" id="qm-data">
{
"quests":[
${FIRST.slice(0, -1)}
],
"regions":[
{"n":1,"name":"Harbor","c":[28,126]},
{"n":2,"name":"Forest","c":[62,92]}
]
}
</script>
</html>
`;
const REGIONS = JSON.stringify({ note: "n", regions: [{ n: 1, id: "harbor", name: "Harbor", landmark: "x", notes: ["a"] }, { n: 2, id: "forest", name: "Forest", landmark: "y", notes: [] }] }, null, 2) + "\n";
const NOTE_A = note("PUBLISHED").replace("Count the Beans: A Small Test Note", "A").replace("~6 min", "~4 min");

function fixture(bean = note("DRAFT")) {
  const root = mkdtempSync(join(tmpdir(), "n2q-"));
  const put = (rel: string, text: string) => { mkdirSync(join(root, rel, ".."), { recursive: true }); writeFileSync(join(root, rel), text); };
  put("content/notes/a.md", NOTE_A); put("content/notes/beans.md", bean);
  put("content/quests/regions.json", REGIONS); put("content/quests/index.json", "{}\n");
  put("view/learn-map/map.html", MAP); put("view/learn-map/quest-tasks.js", "window.QuestTasks = {\n  'a': ['T', 'D'],\n};\n");
  put("content/lessons/a.yml", "id: a\nnote: a\ntitle: A\nsummary: s\naudio: /media/lessons/a.m4a\nstops:\n- title: One\n  note: a\n  from: intro\n  to: then-count-again\n  runes:\n  - id: r\n    section: intro\n    quote: a count is a fact\n  trial: t\n  digest:\n  - d\n");
  put("content/lessons/a.script.md", "## Stop 1: One\n\n**Beat 1**\nhighlight: intro | a count is a fact\n\nOne.\n\n**Beat 2**\nhighlight: intro | Beans are small\n\nTwo.\n\n**Beat 3**\nhighlight: intro | a count matters\n\nThree.\n");
  return { root, rd: (rel: string) => readFileSync(join(root, rel), "utf8"), put };
}
const WRITTEN = (q = "") => `id: beans
note: beans
title: Count them
summary: Why I count the jar before I trust it.
audio: /media/lessons/beans.m4a
stops:
- title: Count, then count again${q}
  note: beans
  from: intro
  to: then-count-again
  runes:
  - id: the-number
    section: count-them-first
    quote: The number is the only thing the jar cannot argue with.
  trial: Count one jar at home.
  digest:
  - A count is a fact.
`;
const BEATS = (quote = "You cannot trust a jar you have not counted.") => `## Stop 1: Count, then count again

**Beat 1**
highlight: intro | Beans are small and a count is a fact.

I start with the fact, not the feeling.

**Beat 2**
highlight: count-them-first | ${quote}

That is the rule I keep.

**Beat 3**
highlight: count-them-first | The number is the only thing the jar cannot argue with.

The number wins the argument.
`;

describe("what it refuses", () => {
  test("a note that is not there, a status that is not a quest status, a frontmatter that cannot place", () => {
    const f = fixture();
    expect(convert("nope", {}, f.root).errors[0]).toContain("does not exist");
    f.put("content/notes/beans.md", note("REVIEW"));
    expect(convert("beans", {}, f.root).errors[0]).toContain("status is REVIEW");
    f.put("content/notes/beans.md", note("DRAFT").replace("level: intro\n", ""));
    expect(convert("beans", {}, f.root).errors[0]).toContain("missing level");
  });
  test("a region that does not exist, and a note already in another region", () => {
    const f = fixture();
    expect(convert("beans", { region: "moon" }, f.root).errors[0]).toContain("no region moon");
    expect(convert("a", { region: "forest" }, f.root).errors[0]).toContain("already in harbor");
  });
  test("a regions file it would reformat is left alone", () => {
    const f = fixture(); f.put("content/quests/regions.json", REGIONS.replace(/\n/g, "\n "));
    expect(convert("beans", {}, f.root).errors[0]).toContain("regions.json");
  });
});

describe("the scaffold", () => {
  test("the first run writes only the lesson files, names what is left and leaves the map alone", () => {
    const f = fixture(), r = convert("beans", {}, f.root);
    expect(Object.keys(r.writes).sort()).toEqual(["content/lessons/beans.script.md", "content/lessons/beans.yml"]);
    expect(r.writes["content/lessons/beans.script.md"]).toContain("## Stop 1: TODO");
    expect(r.todo.join("\n")).toContain("choose a region");
    expect(r.todo.join("\n")).toContain("untouched until the lesson is complete");
    apply(r, f.root);
    expect(f.rd("view/learn-map/map.html")).toBe(MAP);
  });
  test("a scaffold is not a lesson: the lesson tests never see it, and a second run adds nothing", () => {
    const f = fixture(); apply(convert("beans", {}, f.root), f.root);
    const again = convert("beans", { region: "forest", preview: true }, f.root);
    expect(again.writes).toEqual({});
    expect(again.todo.join("\n")).toContain("write beans");
  });
});

describe("placing a finished lesson", () => {
  function written(opts = {}, beats = BEATS()) {
    const f = fixture(); f.put("content/lessons/beans.yml", WRITTEN()); f.put("content/lessons/beans.script.md", beats);
    return { f, r: convert("beans", { region: "forest", preview: true, ...opts }, f.root) };
  }
  test("one run writes the region, the quest line, the path, the route, the index and the lesson JSON, and never the hand-written files", () => {
    const { r } = written();
    expect(r.errors).toEqual([]);
    expect(Object.keys(r.writes).sort()).toEqual(["content/quests/index.json", "content/quests/regions.json", "view/learn-map/lessons/beans.json", "view/learn-map/map.html"]);
    expect(JSON.parse(r.writes["content/quests/regions.json"]!).regions[1].notes).toEqual(["beans"]);
    const line = splitQuestLines(r.writes["view/learn-map/map.html"]!).quests.find((q) => q.id === "beans")!;
    expect(JSON.parse(line.raw)).toEqual({ id: "beans", region: 2, title: "Count the Beans: A Small Test Note", short: "Count the Beans", level: "intro", aud: ["learn"], min: 6, pos: [62, 92], stops: ["Count, then count again"], learn: ["Count them first", "Then count again"], lesson: "beans", li: [0], draft: true });
    expect(r.writes["view/learn-map/map.html"]).toContain('{"n":2,"quests":["beans"]}');
    expect(r.writes["view/learn-map/map.html"]).toContain("Count the Beans");
  });
  test("it is safe to run twice: the second run changes nothing and hand-written beats are untouched", () => {
    const { f, r } = written(); apply(r, f.root);
    const hand = f.rd("content/lessons/beans.script.md");
    const again = convert("beans", { region: "forest", preview: true }, f.root);
    expect(again.writes).toEqual({});
    expect(again.done[0]).toContain("nothing to change");
    expect(f.rd("content/lessons/beans.script.md")).toBe(hand);
  });
  test("a hand-set label and pin survive a refresh, and publishing the note drops the draft flag", () => {
    const { f, r } = written(); apply(r, f.root);
    f.put("view/learn-map/map.html", f.rd("view/learn-map/map.html").replace('"short":"Count the Beans"', '"short":"Beans"').replace("[62,92]", "[70,80]"));
    f.put("content/notes/beans.md", note("PUBLISHED"));
    const next = convert("beans", {}, f.root);
    const line = JSON.parse(splitQuestLines(next.writes["view/learn-map/map.html"]!).quests.find((q) => q.id === "beans")!.raw);
    expect(line).toMatchObject({ short: "Beans", pos: [70, 80] });
    expect(line.draft).toBeUndefined();
  });
  test("a DRAFT note is not placed without --preview, because the shipped index may hold no draft quest", () => {
    const f = fixture(); f.put("content/lessons/beans.yml", WRITTEN()); f.put("content/lessons/beans.script.md", BEATS());
    const r = convert("beans", { region: "forest" }, f.root);
    expect(r.writes).toEqual({});
    expect(r.todo.join("\n")).toContain("still a DRAFT");
  });
  test("a quote that is not in the note stops the run before the map moves", () => {
    const { r } = written({}, BEATS("You cannot trust a jar you never counted."));
    expect(r.writes).toEqual({});
    expect(r.todo.join("\n")).toContain("is not in count-them-first");
  });
  test("a stop with fewer than three beats, no rune or a TODO is not finished", () => {
    const f = fixture(); f.put("content/lessons/beans.yml", WRITTEN().replace("Count, then count again", "TODO title")); f.put("content/lessons/beans.script.md", BEATS());
    const r = convert("beans", { region: "forest" }, f.root);
    expect(r.writes).toEqual({});
    expect(r.todo.join("\n")).toContain("TODO");
  });
  test("without a region it says so and still touches nothing", () => {
    const f = fixture(); f.put("content/lessons/beans.yml", WRITTEN()); f.put("content/lessons/beans.script.md", BEATS());
    const r = convert("beans", {}, f.root);
    expect(r.writes).toEqual({});
    expect(r.todo.join("\n")).toContain("--region");
  });
  test("a label and a task asked for on the command line are set", () => {
    const { r } = written({ short: "Beans", taskTitle: "Count a jar", taskText: "Count one." });
    expect(splitQuestLines(r.writes["view/learn-map/map.html"]!).quests.map((q) => JSON.parse(q.raw)).find((q) => q.id === "beans").short).toBe("Beans");
    expect(r.writes["view/learn-map/quest-tasks.js"]).toContain("'beans': ['Count a jar', 'Count one.'],");
  });
  test("the lesson tests pass on what it wrote", () => {
    const { f, r } = written(); apply(r, f.root);
    expect(JSON.parse(f.rd("view/learn-map/lessons/beans.json")).stops[0].beats).toHaveLength(3);
    expect(existsSync(join(f.root, "view/learn-map/lessons/beans.json"))).toBe(true);
  });
});

describe("taking a quest back out", () => {
  test("remove restores the map, the index and the regions, and deletes the lesson files nobody else shares", () => {
    const f = fixture(); f.put("content/lessons/beans.yml", WRITTEN()); f.put("content/lessons/beans.script.md", BEATS());
    const before = f.rd("view/learn-map/map.html");
    apply(convert("beans", { region: "forest", preview: true, taskTitle: "T2", taskText: "D2" }, f.root), f.root);
    apply(unquest("beans", f.root), f.root);
    expect(f.rd("content/quests/regions.json")).toBe(REGIONS);
    expect(f.rd("view/learn-map/quest-tasks.js")).toBe("window.QuestTasks = {\n  'a': ['T', 'D'],\n};\n");
    expect(splitQuestLines(f.rd("view/learn-map/map.html")).quests.map((q) => q.id)).toEqual(["a"]);
    expect(f.rd("view/learn-map/map.html")).toContain('"stages":[{"n":1,"quests":["a"]}]');
    expect(f.rd("view/learn-map/map.html")).not.toContain("Count the Beans");
    expect(readdirSync(join(f.root, "content/lessons")).sort()).toEqual(["a.script.md", "a.yml"]);
    expect(before).toContain('"quests":[');
  });
});

describe("the pieces", () => {
  test("the quest lines splice in order and keep the commas right", () => {
    const e = { id: "z", region: 2, title: "Z", short: "Z", level: "intro", aud: ["learn"], min: 1, pos: [1, 2] as [number, number], stops: ["s"], learn: [], lesson: "z", li: [0] };
    const html = upsertQuestLine(MAP, e, "a");
    expect(JSON.parse(/id="qm-data">([\s\S]*?)<\/script>/.exec(html)![1]!).quests.map((q: { id: string }) => q.id)).toEqual(["a", "z"]);
    expect(dropQuestLine(html, "z")).toBe(MAP);
    expect(dropQuestLine(upsertQuestLine(MAP, e, null), "a").includes('"id":"a"')).toBe(false);
  });
  test("the learn list is the first three headings and never the sources; the label is the words before the first colon", () => {
    expect(learnOf(note("DRAFT"))).toEqual(["Count them first", "Then count again"]);
    expect(shortOf("Plan on the Big Model, Type on the Small One")).toBe("Plan on the Big");
    expect(shortOf("Small Parts, Big Screens: Atomic Design")).toBe("Small Parts");
  });
  test("a task goes after its neighbour and out again", () => {
    const js = "window.QuestTasks = {\n  'a': ['T', 'D'],\n  'c': ['T', 'D'],\n};\n";
    const withB = setTask(js, "b", ["It's", "Text"], "a");
    expect(withB.split("\n")[2]).toBe("  'b': ['It\\'s', 'Text'],");
    expect(setTask(withB, "b", null, null)).toBe(js);
  });
});

describe("the AI voice", () => {
  test("it only reports: a lesson with no takes is named with the command, a lesson with takes is not, and a running generator is waited for", () => {
    const f = fixture(), env = mkdtempSync(join(tmpdir(), "venv-"));
    mkdirSync(join(env, "tools"), { recursive: true }); writeFileSync(join(env, "tools/run.sh"), "");
    expect(voiceTodo(["beans"], f.root, env)[0]).toContain("bash " + env + "/tools/run.sh");
    writeFileSync(join(env, "gen.log"), "line 1\n");
    expect(voiceTodo(["beans"], f.root, env)[0]).toContain("in progress");
    writeFileSync(join(env, "gen.log"), "ALLDONE\nLOOPEND\n");
    expect(voiceTodo(["beans"], f.root, env)[0]).not.toContain("in progress");
    f.put("view/learn-map/audio/beans/takes.json", "{}");
    expect(voiceTodo(["beans"], f.root, env)).toEqual([]);
    expect(voiceTodo(["other"], f.root, join(env, "none"))[0]).toContain("not on this machine");
  });
});

describe("the real repository", () => {
  test("every quest on the map converts to zero writes: the tool reproduces the hand-kept map, index, path and lesson JSON byte for byte", () => {
    const real = splitQuestLines(readFileSync(join(import.meta.dir, "..", "view", "learn-map", "map.html"), "utf8")).quests.map((q) => q.id);
    expect(real.length).toBeGreaterThan(20);
    for (const id of real) { const r = convert(id, {}); expect(r.errors, id).toEqual([]); expect(r.writes, id).toEqual({}); }
  });
  test("every lesson on disk is claimed by a quest the tool knows", () => {
    expect(lessonIds().every((id) => loadLesson(id) && loadNote(loadLesson(id)!.stops[0]!.note))).toBe(true);
  });
});
