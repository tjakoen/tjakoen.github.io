// tools/note-to-quest.ts: takes a note to a working quest in the /learn questbook, as far as a machine can, and says what is left.
//   bun tools/note-to-quest.ts <slug> [--region <id|n>] [--short "Label"] [--task-title "T" --task-text "Text"] [--preview] [--dry-run]
//   bun tools/note-to-quest.ts remove <slug> [--dry-run]     take a quest back out (a trial, a mistake); lesson files go only when no other note shares them
// The pipeline it drives, and where each step lives (the skill create-quest tells the same story):
//   1. the note's frontmatter and H2 sections           content/notes/<slug>.md, read by readNote and placeNote in tools/quests.ts
//   2. the cut into stops                                cutStops and groupLessons in tools/lessons.ts (plans/quest-lessons.md, "Where a note is cut")
//   3. the lesson source: stops, runes, trial, digest    content/lessons/<id>.yml and the beats in <id>.script.md  (JUDGMENT: Tjakoen's voice)
//   4. the lesson JSON the book plays                    view/learn-map/lessons/<id>.json, buildLesson and serializeLesson in tools/lesson-data.ts
//   5. the region and the order inside it                content/quests/regions.json
//   6. the quest index and the path and route            content/quests/index.json, qm-path and qm-route in view/learn-map/map.html (renderMap)
//   7. the map's own quest line (qm-data)                one JSON line per quest in view/learn-map/map.html, hand kept until this tool
//   8. the optional project task                         view/learn-map/quest-tasks.js
// Steps 1, 2, 4, 5, 6 and 7 are deterministic and done here. Step 3 is the judgment: this tool scaffolds the files and never overwrites one.
// The map is only touched once the whole lesson is written and every quote is found, so no half-quest reaches the book. It is safe to run twice.
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { buildLesson, problemsOf, serializeLesson, type Lesson } from "./lesson-data.ts";
import { cutStops, groupLessons, sectionsOf as cutSections, yamlOf } from "./lessons.ts";
import { buildIndex, placeNote, readNote, renderMap, serialize, type Region } from "./quests.ts";

const ROOT = join(import.meta.dir, "..");
const PATHS = { notes: "content/notes", lessons: "content/lessons", regions: "content/quests/regions.json", index: "content/quests/index.json", map: "view/learn-map/map.html", out: "view/learn-map/lessons", tasks: "view/learn-map/quest-tasks.js" };

export type Opts = { preview?: boolean; region?: string; short?: string; taskTitle?: string; taskText?: string };
export type Result = { writes: Record<string, string | null>; done: string[]; todo: string[]; errors: string[] };
type Entry = { id: string; region: number; title: string; short: string; level: string; aud: string[]; min: number; pos: [number, number]; stops: string[]; learn: string[]; lesson: string; li: number[]; ls?: [string, number][]; draft?: true };

const LINE = /^\{"id":".*"region"/;
const SOURCES = /^(the )?(sources|references|what i read to get here)$/i;
const squash = (s: string) => s.split(/\s+/).filter(Boolean).join(" ");

/** The first three H2 titles of a note outside its sources: what the quest card lists under "learn". */
export function learnOf(noteText: string): string[] {
  const body = noteText.replace(/^---\n[\s\S]*?\n---\n?/, "");
  let fence = false; const out: string[] = [];
  for (const line of body.split("\n")) {
    if (line.startsWith("```")) fence = !fence;
    const h = !fence && /^## (.+)$/.exec(line);
    if (h && !SOURCES.test(h[1]!.trim())) out.push(h[1]!.trim());
  }
  return out.slice(0, 3);
}

/** A label for the map pin from the title, to be improved by hand: the words before the first colon, comma or full stop, at most four. */
export const shortOf = (title: string) => title.split(/[:,.?!]/)[0]!.split(/\s+/).slice(0, 4).join(" ");

/** The map's quest lines (one JSON object a line, comma at the end but the last) with the text around them. */
export function splitQuestLines(html: string) {
  const lines = html.split("\n");
  const at = lines.map((l, i) => (LINE.test(l) ? i : -1)).filter((i) => i >= 0);
  if (!at.length) throw new Error("the map has no qm-data quest lines");
  const first = at[0]!, last = at.at(-1)!;
  return { before: lines.slice(0, first), after: lines.slice(last + 1), quests: lines.slice(first, last + 1).map((l) => { const raw = l.replace(/,$/, ""); return { id: (JSON.parse(raw) as { id: string }).id, raw }; }) };
}
const joinQuestLines = (parts: ReturnType<typeof splitQuestLines>) =>
  [...parts.before, ...parts.quests.map((q, i) => q.raw + (i < parts.quests.length - 1 ? "," : "")), ...parts.after].join("\n");

/** The map html with one quest line added (a refresh keeps the line's own short, pos and region: the book recomputes region from the path at run time, and 8 shipped lines carry an old stage number)  after `after` (or before the first line when there is none), replaced in place when it exists. */
export function upsertQuestLine(html: string, entry: Entry, after: string | null, keepShort = true): string {
  const p = splitQuestLines(html), at = p.quests.findIndex((q) => q.id === entry.id);
  if (at >= 0) {
    const old = JSON.parse(p.quests[at]!.raw) as Entry;
    p.quests[at] = { id: entry.id, raw: JSON.stringify({ ...entry, short: keepShort ? old.short : entry.short, pos: old.pos, region: old.region }) };
  } else {
    const k = after ? p.quests.findIndex((q) => q.id === after) : -1;
    p.quests.splice(k + 1, 0, { id: entry.id, raw: JSON.stringify(entry) });
  }
  return joinQuestLines(p);
}
export function dropQuestLine(html: string, id: string): string {
  const p = splitQuestLines(html); p.quests = p.quests.filter((q) => q.id !== id); return joinQuestLines(p);
}

/** The tasks file with a quest's entry set after another's (or at the end), or the quest's entry removed when task is null. */
export function setTask(js: string, id: string, task: [string, string] | null, after: string | null): string {
  const lines = js.split("\n").filter((l) => !l.startsWith(`  '${id}':`));
  if (!task) return lines.join("\n");
  const q = (v: string) => `'${v.replace(/\\/g, "\\\\").replace(/'/g, "\\'").replace(/\n/g, " ")}'`;
  const line = `  '${id}': [${q(task[0])}, ${q(task[1])}],`;
  let k = after ? lines.findIndex((l) => l.startsWith(`  '${after}':`)) : -1;
  if (k < 0) k = lines.lastIndexOf("};") - 1;
  lines.splice(k + 1, 0, line);
  return lines.join("\n");
}

/** What a lesson still owes: the lesson-data checks plus the quest-lessons rule that every stop has a title, three beats, a rune, a trial and a digest. */
export function owes(lesson: Lesson, readNoteText: (slug: string) => string | null): string[] {
  const out = problemsOf(lesson, readNoteText);
  if (!lesson.title || lesson.title === lesson.id) out.push(`${lesson.id}: no title`);
  if (!lesson.summary) out.push(`${lesson.id}: no summary`);
  lesson.stops.forEach((s, i) => {
    const at = `${lesson.id} stop ${i + 1}`;
    if (s.beats.length < 3) out.push(`${at}: ${s.beats.length} beats, the book needs three or more`);
    if (!s.trial) out.push(`${at}: no trial`);
    if (s.digest.length < 1 || s.digest.length > 3) out.push(`${at}: the digest has ${s.digest.length} lines, it wants one to three`);
    if (/\bTODO\b/.test(JSON.stringify(s))) out.push(`${at}: still has a TODO in it`);
  });
  return [...new Set(out)];
}

const scriptScaffold = (id: string, y: { title?: string; stops: { title?: string; from: string; to: string; words?: number }[] }) => [
  `# ${y.title || id}`, "",
  "Status: DRAFT script. Not read or checked by Tjakoen.", "",
  "How a beat works. The note stays open on the page while the recording plays. Each beat is a short spoken line about one idea, and it names a quote that must appear word for word in the section it points at, which lights up while the beat plays. A beat can light a figure instead, with figure: and any distinctive part of its accessible name. About 20 to 45 seconds a beat, three to six a stop. Add a Digest line, a Trial line and a Runes block after the beats, as the other scripts do.", "",
  ...y.stops.flatMap((s, i) => [`## Stop ${i + 1}: ${s.title || "TODO the stop's title in my words"}`, "", `From section ${s.from} to ${s.to}${s.words ? `, about ${s.words} words` : ""}. Write the beats here.`, ""]),
].join("\n");

const firstSentence = (s: string) => (squash(s).match(/^.{20,140}?[.!?](?=\s|$)/)?.[0] ?? squash(s).slice(0, 120));

/** Everything the run would write, and what is left. Nothing is written here: the caller applies `writes` (null deletes). */
export function convert(slug: string, opts: Opts = {}, root = ROOT): Result {
  const r: Result = { writes: {}, done: [], todo: [], errors: [] };
  const rd = (rel: string) => (existsSync(join(root, rel)) ? readFileSync(join(root, rel), "utf8") : null);
  const noteText = rd(`${PATHS.notes}/${slug}.md`);
  const readNoteText = (s: string) => rd(`${PATHS.notes}/${s}.md`);
  if (noteText === null) { r.errors.push(`content/notes/${slug}.md does not exist. Finish the note first (create-note).`); return r; }
  const note = readNote(slug, noteText), status = note.status.trim().toUpperCase();
  if (status !== "PUBLISHED" && status !== "DRAFT") r.errors.push(`the note's status is ${note.status || "missing"}: a quest needs PUBLISHED or DRAFT`);
  const placed = placeNote({ ...note, status: "PUBLISHED" }, []);
  if (placed.outcome === "cannot-place") r.errors.push(`the note cannot be a quest, its frontmatter is missing ${placed.missing.join(", ")}`);
  const regionsText = rd(PATHS.regions)!, regions = (JSON.parse(regionsText) as { regions: Region[] }).regions;
  if (JSON.stringify({ ...JSON.parse(regionsText) }, null, 2) + "\n" !== regionsText) r.errors.push("content/quests/regions.json is not in the 2-space JSON form this tool writes back, so it will not rewrite it: edit the file by hand");
  if (r.errors.length) return r;

  // The region: where the note is already listed, or the one asked for.
  const listed = regions.find((g) => g.notes.includes(slug));
  const asked = opts.region ? regions.find((g) => g.id === opts.region || String(g.n) === opts.region) : undefined;
  if (opts.region && !asked) { r.errors.push(`no region ${opts.region}. The regions are: ${regions.map((g) => `${g.id} (${g.n})`).join(", ")}`); return r; }
  if (listed && asked && listed.id !== asked.id) { r.errors.push(`the note is already in ${listed.id}, you asked for ${asked.id}. Move it by hand in content/quests/regions.json, then run this again.`); return r; }
  const region = listed ?? asked;
  if (!region) {
    const tagged = regions.map((g) => ({ g, shared: g.notes.filter((n) => { const m = readNoteText(n); return m && readNote(n, m).level === note.level; }).length })).filter((x) => x.shared).sort((a, b) => b.shared - a.shared);
    r.todo.push(`choose a region and run again with --region <id>. The note is level ${note.level}, audience ${note.audience?.join("/")}. Regions with notes of that level: ${tagged.map((x) => `${x.g.id} (${x.shared})`).join(", ") || "none"}. The path reads in the order of each region's notes, and a new note goes last.`);
  }

  // The lessons that carry this note's stops, or new ones cut from the note.
  const ymls = existsSync(join(root, PATHS.lessons)) ? readdirSync(join(root, PATHS.lessons)).filter((f) => f.endsWith(".yml")).map((f) => f.slice(0, -4)).sort() : [];
  type Y = { title?: string; summary?: string; stops: { note?: string; title?: string; from: string; to: string; words?: number }[]; note?: string };
  const owned = ymls.filter((id) => (Bun.YAML.parse(rd(`${PATHS.lessons}/${id}.yml`)!) as Y).stops?.some((s) => (s.note ?? (Bun.YAML.parse(rd(`${PATHS.lessons}/${id}.yml`)!) as Y).note) === slug));
  if (!owned.length) {
    const cuts = cutStops(cutSections(noteText));
    if (!cuts.length) { r.errors.push("the note has no sections to cut into stops"); return r; }
    for (const l of groupLessons([{ note: slug, stage: region?.n ?? 0, stops: cuts }])) {
      r.writes[`${PATHS.lessons}/${l.id}.yml`] = yamlOf(l);
      r.writes[`${PATHS.lessons}/${l.id}.script.md`] = scriptScaffold(l.id, Bun.YAML.parse(yamlOf(l)) as Y);
      owned.push(l.id); r.done.push(`scaffolded ${l.id}: ${l.stops} stops cut from the headings`);
    }
  }
  const lessons: Lesson[] = [], missing: string[] = [];
  for (const id of owned) {
    const ymlText = r.writes[`${PATHS.lessons}/${id}.yml`] ?? rd(`${PATHS.lessons}/${id}.yml`)!;
    let scriptText = r.writes[`${PATHS.lessons}/${id}.script.md`] ?? rd(`${PATHS.lessons}/${id}.script.md`);
    if (scriptText === null) { scriptText = scriptScaffold(id, Bun.YAML.parse(ymlText) as Y); r.writes[`${PATHS.lessons}/${id}.script.md`] = scriptText; r.done.push(`scaffolded the script for ${id}`); }
    let lesson: Lesson | null;
    try { lesson = buildLesson(id, ymlText, scriptText); } catch (e) { r.errors.push((e as Error).message); continue; }
    if (!lesson) missing.push(id); else lessons.push(lesson);
  }
  if (r.errors.length) return r;
  for (const id of missing) {
    const y = Bun.YAML.parse(r.writes[`${PATHS.lessons}/${id}.yml`] ?? rd(`${PATHS.lessons}/${id}.yml`)!) as Y;
    r.todo.push(`write ${id}: the lesson title and summary, and per stop a title in your words, three to six beats (section id, quote, spoken line), one to three runes, a trial and a digest. Files: content/lessons/${id}.yml and ${id}.script.md. The stops it cuts:`);
    y.stops.forEach((s, i) => {
      const ids = cutSections(noteText).map((x) => x.id), a = ids.indexOf(s.from), b = ids.indexOf(s.to);
      r.todo.push(`  stop ${i + 1}: ${s.from} to ${s.to}${s.words ? ` (${s.words} words)` : ""}${a < 0 || b < 0 ? "  <- a section id that is not in the note" : ""}`);
    });
  }
  const owing = lessons.flatMap((l) => owes(l, readNoteText));
  if (owing.length) r.todo.push(`the lesson is not finished: ${owing.join("; ")}`);
  if (missing.length || owing.length || !region) {
    if (!missing.length && !owing.length) r.todo.push("the lesson is complete, so bun test fails ('every stop of every lesson is claimed') until the quest is placed: run again with --region.");
    r.todo.push("the map, the index and the lesson JSON are untouched until the lesson is complete and placed, so no half-quest reaches the book.");
    return r;
  }

  if (status === "DRAFT" && !opts.preview) {
    r.todo.push("the note is still a DRAFT, and the shipped quest index may hold no draft quest (tools/quests.test.ts: the static export would freeze a link to an unfinished note). The lesson is ready. Run with --preview to see it in the book locally and take it out again with remove before committing, or wait for the note to be PUBLISHED, which is Tjakoen's call, and run again then.");
    r.todo.push("until then bun test fails on 'every stop of every lesson is claimed' for this lesson, so keep the finished lesson files out of a commit.");
    return r;
  }
  // Place it: every deterministic file at once, computed before any is written.
  const regionsNext = listed ? regions : regions.map((g) => (g.id === region.id ? { ...g, notes: [...g.notes, slug] } : g));
  if (!listed) { r.writes[PATHS.regions] = JSON.stringify({ ...JSON.parse(regionsText), regions: regionsNext }, null, 2) + "\n"; r.done.push(`listed ${slug} last in ${region.id}`); }
  const { quests, errors } = buildIndex(regionsNext, (s) => { const t = readNoteText(s); return t === null ? null : readNote(s, t); });
  if (errors.length) { r.errors.push(...errors); return r; }
  const quest = quests.find((q) => q.id === slug)!, before = quests[quests.findIndex((q) => q.id === slug) - 1];
  const places: [string, number][] = lessons.flatMap((l) => l.stops.flatMap((s, i): [string, number][] => (s.note === slug ? [[l.id, i]] : [])));
  const stopTitles = places.map(([id, i]) => lessons.find((l) => l.id === id)!.stops[i]!.title);
  const map = rd(PATHS.map)!, parts = splitQuestLines(map);
  const sameRegion = parts.quests.map((q) => JSON.parse(q.raw) as Entry).filter((q) => q.region === region.n && q.id !== slug);
  const prevPos = sameRegion.at(-1)?.pos, dataRegions = (JSON.parse(/<script type="application\/json" id="qm-data">([\s\S]*?)<\/script>/.exec(map)![1]!).regions ?? []) as { n: number; c: [number, number] }[];
  const base = region.n === 1 ? [0, 0] : prevPos ? [prevPos[0] + 8, prevPos[1] + 4] : (dataRegions.find((d) => d.n === region.n)?.c ?? [0, 0]);
  const entry: Entry = {
    id: slug, region: region.n, title: quest.title, short: opts.short ?? shortOf(quest.title), level: quest.level, aud: quest.audience, min: quest.minutes, pos: [base[0]!, base[1]!],
    stops: stopTitles, learn: learnOf(noteText), lesson: places[0]![0], li: places.filter(([id]) => id === places[0]![0]).map(([, i]) => i),
    ...(new Set(places.map(([id]) => id)).size > 1 ? { ls: places } : {}), ...(quest.draft ? { draft: true as const } : {}),
  };
  const fresh = !parts.quests.some((q) => q.id === slug);
  let mapNext = upsertQuestLine(map, entry, before?.id ?? null, !opts.short);
  mapNext = renderMap(mapNext, quests, regionsNext);
  const put = (rel: string, next: string, said: string) => { if (rd(rel) !== next) { r.writes[rel] = next; r.done.push(said); } };
  put(PATHS.map, mapNext, `${fresh ? "added" : "refreshed"} the quest line, the path and the route in view/learn-map/map.html`);
  put(PATHS.index, serialize(quests), "regenerated content/quests/index.json");
  for (const l of lessons) put(`${PATHS.out}/${l.id}.json`, serializeLesson(l), `wrote the lesson JSON for ${l.id}`);
  if (opts.taskTitle && opts.taskText) { const js = rd(PATHS.tasks); if (js !== null) put(PATHS.tasks, setTask(js, slug, [opts.taskTitle, opts.taskText], before?.id ?? null), "set the project task in quest-tasks.js"); }
  else if (!(rd(PATHS.tasks) ?? "").includes(`'${slug}':`)) r.todo.push("optional: a project task for the end of the quest. Run again with --task-title and --task-text, or leave it: the book shows none.");
  if (!r.done.length) r.done.push("nothing to change: the quest is already placed and everything generated is current");
  const bare = lessons.flatMap((l) => l.stops.flatMap((s, i) => (s.runes.length ? [] : [`${l.id} stop ${i + 1}`])));
  if (bare.length) r.todo.push(`advice: no rune in ${bare.join(", ")}; the plan asks for one to three a stop, but some shipped lessons have none, so it does not block.`);
  r.todo.push(...voiceTodo(lessons.map((l) => l.id), root));
  const kept = JSON.parse(splitQuestLines(mapNext).quests.find((q) => q.id === slug)!.raw) as Entry;
  r.todo.push(`check the pin label "${kept.short}" and, outside the Harbor, the pin position ${JSON.stringify(kept.pos)} in the book; they are guesses until you have looked.`);
  return r;
}

/** What is left for the AI voice. The generator lives outside the repo (~/Local/voice-env), is slow, and must never run twice at once, so this
 *  only reports: it never starts it. A lesson with a takes.json already has takes; a run still in progress is one whose log has no LOOPEND. */
export function voiceTodo(ids: string[], root = ROOT, env = process.env.VOICE_ENV ?? join(homedir(), "Local", "voice-env")): string[] {
  const bare = ids.filter((id) => !existsSync(join(root, "view/learn-map/audio", id, "takes.json")));
  if (!bare.length) return [];
  const log = join(env, "gen.log"), running = existsSync(log) && !readFileSync(log, "utf8").includes("LOOPEND");
  if (!existsSync(join(env, "tools/run.sh"))) return [`no AI voice yet for ${bare.join(", ")}, and the generator (${env}) is not on this machine. Record it with tools/lesson-recorder.ts instead.`];
  return [`no AI voice yet for ${bare.join(", ")}. ${running ? "A generator run is in progress (its log has no LOOPEND): wait for it to finish, then" : "Run"} \`bash ${env}/tools/run.sh\` once, never twice at once. About 10 to 14 lines an hour, and it only reads the lesson JSON this tool just wrote. Tjakoen decides whether the voice is final.`];
}

/** Take a quest back out: its region entry, map line, task and generated lesson JSON, and the lesson files nobody else shares. */
export function unquest(slug: string, root = ROOT): Result {
  const r: Result = { writes: {}, done: [], todo: [], errors: [] };
  const rd = (rel: string) => (existsSync(join(root, rel)) ? readFileSync(join(root, rel), "utf8") : null);
  const regionsText = rd(PATHS.regions)!, parsed = JSON.parse(regionsText) as { regions: Region[] };
  if (JSON.stringify(parsed, null, 2) + "\n" !== regionsText) { r.errors.push("content/quests/regions.json is not in the 2-space JSON form this tool writes back"); return r; }
  const regionsNext = parsed.regions.map((g) => ({ ...g, notes: g.notes.filter((n) => n !== slug) }));
  r.writes[PATHS.regions] = JSON.stringify({ ...parsed, regions: regionsNext }, null, 2) + "\n";
  const { quests, errors } = buildIndex(regionsNext, (s) => { const t = rd(`${PATHS.notes}/${s}.md`); return t === null ? null : readNote(s, t); });
  if (errors.length) { r.errors.push(...errors); return r; }
  const map = rd(PATHS.map)!;
  r.writes[PATHS.map] = renderMap(dropQuestLine(map, slug), quests, regionsNext);
  r.writes[PATHS.index] = serialize(quests);
  const js = rd(PATHS.tasks); if (js !== null && js.includes(`'${slug}':`)) r.writes[PATHS.tasks] = setTask(js, slug, null, null);
  for (const f of existsSync(join(root, PATHS.lessons)) ? readdirSync(join(root, PATHS.lessons)).filter((x) => x.endsWith(".yml")) : []) {
    const y = Bun.YAML.parse(rd(`${PATHS.lessons}/${f}`)!) as { note?: string; stops: { note?: string }[] }, id = f.slice(0, -4);
    const notes = new Set(y.stops.map((s) => s.note ?? y.note));
    if (!notes.has(slug)) continue;
    if (notes.size === 1) { for (const rel of [`${PATHS.lessons}/${id}.yml`, `${PATHS.lessons}/${id}.script.md`, `${PATHS.out}/${id}.json`]) if (rd(rel) !== null) r.writes[rel] = null; }
    else r.todo.push(`${id} also carries ${[...notes].filter((n) => n !== slug).join(", ")}, so its files stay: take this note's stops out by hand`);
  }
  r.done.push(`removed ${slug} from the region, the map, the index${r.writes[PATHS.tasks] !== undefined ? ", the tasks" : ""} and its own lesson files`);
  return r;
}

export function apply(r: Result, root = ROOT) {
  for (const [rel, text] of Object.entries(r.writes)) {
    const file = join(root, rel);
    if (text === null) { rmSync(file, { force: true }); continue; }
    mkdirSync(dirname(file), { recursive: true }); writeFileSync(file, text);
  }
}

if (import.meta.main) {
  const args = process.argv.slice(2), flag = (n: string) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : undefined; };
  const dry = args.includes("--dry-run"), pos = args.filter((a, i) => !a.startsWith("--") && !args[i - 1]?.startsWith("--"));
  const remove = pos[0] === "remove", slug = remove ? pos[1] : pos[0];
  if (!slug) { console.error('usage: bun tools/note-to-quest.ts <slug> [--region id] [--preview] [--short "Label"] [--task-title T --task-text X] [--dry-run] | remove <slug>'); process.exit(2); }
  const r = remove ? unquest(slug) : convert(slug, { preview: args.includes("--preview"), region: flag("region"), short: flag("short"), taskTitle: flag("task-title"), taskText: flag("task-text") });
  for (const e of r.errors) console.error(`refused: ${e}`);
  if (r.errors.length) process.exit(1);
  if (!dry) apply(r);
  console.log(`${dry ? "would write" : "wrote"} ${Object.keys(r.writes).length} files for ${slug}`);
  for (const k of Object.keys(r.writes)) console.log(`  ${r.writes[k] === null ? "delete" : "write"} ${k}`);
  for (const d of r.done) console.log(`done: ${d}`);
  for (const t of r.todo) console.log(`left: ${t}`);
  if (!remove && !r.todo.length) console.log("left: nothing for a machine. The quest is placed; record the lesson and read it in the book.");
}
