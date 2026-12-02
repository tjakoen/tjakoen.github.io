// tools/lesson-recorder.ts: a local page for recording the author's voice, one clip per beat of a lesson.
// Run `bun tools/lesson-recorder.ts` and open http://localhost:47321. It is a localhost page on purpose: a published
// artifact cannot reach the microphone, and a localhost origin can. It never runs in the deploy.
//
// A take is saved as view/learn-map/audio/<lesson>/<stop>-<beat>.webm, and view/learn-map/audio/<lesson>/takes.json
// records each file with its measured length in milliseconds. The lesson JSON itself is never edited, so the lesson data
// tests stay as they are. The book reads takes.json later and uses each clip's length as the beat's clock.
//
// Lessons are listed in the order the quest path walks them. The page shows a beat as a teleprompter: one sentence per row,
// the current one bright, pauses as chips. Marks you write (a / for a pause, *word* for emphasis) are kept per beat in
// view/learn-map/audio/<lesson>/script.json. Every take is cleaned with ffmpeg on save (rumble, hiss, edge silence, loudness);
// the untouched recording stays in .cache/lesson-raw, which git ignores.
import { mkdirSync, readdirSync, readFileSync, writeFileSync, existsSync, renameSync } from "node:fs";
import { join, resolve } from "node:path";

const ROOT = resolve(import.meta.dir, "..", "view", "learn-map");
const LESSONS = join(ROOT, "lessons");
const AUDIO = join(ROOT, "audio");
const PORT = Number(process.env.RECORDER_PORT ?? 47321);
const SAFE = /^[a-z0-9][a-z0-9-]*$/;

type Beat = { text: string; section?: string };
type Lesson = { id: string; title: string; stops: { title: string; beats: Beat[] }[] };
type Takes = Record<string, { file: string; ms: number }>;

// Lessons run in the order the quest path walks them: the map's own path and quest data say which lesson each quest uses,
// so a part-two lesson sits right after its part one and any lesson no quest names goes last.
type Placed = { id: string; stage: number; quest: string };
function questOrder(): Placed[] {
  const ids = readdirSync(LESSONS).filter((f) => f.endsWith(".json")).map((f) => f.slice(0, -5));
  const html = readFileSync(join(ROOT, "map.html"), "utf8");
  const grab = (id: string) => JSON.parse(html.match(new RegExp(`id="${id}">(.*?)</script>`, "s"))![1]);
  const path = grab("qm-path") as { stages: { n: number; quests: string[] }[] };
  const lessonOf = new Map((grab("qm-data").quests as { id: string; lesson?: string }[]).map((q) => [q.id, q.lesson]));
  const out: Placed[] = [];
  for (const stage of path.stages) {
    for (const quest of stage.quests) {
      const id = lessonOf.get(quest);
      if (id && ids.includes(id) && !out.some((p) => p.id === id)) out.push({ id, stage: stage.n, quest });
    }
  }
  for (const id of ids.filter((i) => !out.some((p) => p.id === i)).sort()) {
    const sibling = id.replace(/-\d+$/, "");
    let at = -1;
    out.forEach((p, i) => { if (p.id.replace(/-\d+$/, "") === sibling) at = i; });
    const placed = { id, stage: out[at]?.stage ?? 0, quest: out[at]?.quest ?? "" };
    if (at >= 0) out.splice(at + 1, 0, placed); else out.push(placed);
  }
  return out;
}
const lessonIds = () => questOrder().map((p) => p.id);
const RAW = resolve(import.meta.dir, "..", ".cache", "lesson-raw");
const scriptPath = (id: string) => join(AUDIO, id, "script.json");
const readScript = (id: string): Record<string, string> => (existsSync(scriptPath(id)) ? JSON.parse(readFileSync(scriptPath(id), "utf8")) : {});

// A clean-up pass on every saved take: cut rumble, reduce steady hiss, trim the silence at both ends, and level the loudness.
// The untouched recording stays in .cache/lesson-raw, which git ignores, so a take can be cleaned again with other settings.
const CLEAN = "highpass=f=90,afftdn=nr=24:nf=-55:tn=1,"
  + "agate=threshold=0.01:ratio=4:attack=10:release=400:range=0.03,"
  + "silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.15,areverse,"
  + "silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.25,areverse,"
  + "loudnorm=I=-18:TP=-1.5:LRA=11";
// The gate sits before the loudness step on purpose: levelling the whole take raised a quiet room's floor by about 6 dB, which
// is what made a clean take sound ambient. Measured on a real take, the floor went from -61 dB raw to -85 dB cleaned.
// Cleaning runs one take at a time in the background, so saving never waits on it and a busy machine only delays the polish.
const pending = new Set<string>();
let queue: Promise<void> = Promise.resolve();
function enqueue(id: string, key: string, raw: string, out: string) {
  const tag = `${id}/${key}`;
  pending.add(tag);
  queue = queue.then(async () => {
    try {
      const ms = await clean(raw, out);
      const takes = readTakes(id);
      takes[key] = { file: `${key}.webm`, ms };
      writeFileSync(takesPath(id), JSON.stringify(takes, null, 1) + "\n");
    } catch (e) { console.error(`clean-up failed for ${tag}, the raw take stays:`, String(e)); }
    finally { pending.delete(tag); }
  });
}
// Some microphones reach the browser as a stereo stream with one dead side, which plays in one ear. The take is always
// saved as mono: the live side when the other is silent, otherwise both mixed.
async function monoStage(raw: string): Promise<string> {
  const probe = Bun.spawn(["nice", "-n", "10", "ffmpeg", "-nostdin", "-hide_banner", "-i", raw, "-af", "astats=metadata=0", "-f", "null", "-"], { stderr: "pipe" });
  const text = await new Response(probe.stderr).text();
  await probe.exited;
  const rms = [...text.matchAll(/Channel: (\d+)[\s\S]*?RMS level dB: (-?[\d.]+|-inf)/g)].map((m) => Number(m[2]));
  if (rms.length < 2) return "pan=mono|c0=c0";
  const [l, r] = rms;
  if (l - r > 40) return "pan=mono|c0=c0";
  if (r - l > 40) return "pan=mono|c0=c1";
  return "pan=mono|c0=0.5*c0+0.5*c1";
}
async function clean(raw: string, out: string): Promise<number> {
  const mono = await monoStage(raw);
  const tmp = `${out}.tmp.webm`;
  const run = Bun.spawn(["nice", "-n", "10", "ffmpeg", "-nostdin", "-y", "-loglevel", "error", "-i", raw, "-af", `${mono},${CLEAN}`, "-c:a", "libopus", "-b:a", "48k", tmp], { stderr: "pipe" });
  if ((await run.exited) !== 0) throw new Error(await new Response(run.stderr).text());
  const probe = Bun.spawn(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", tmp], { stdout: "pipe" });
  await probe.exited;
  const ms = Math.round(Number((await new Response(probe.stdout).text()).trim()) * 1000);
  if (!(ms > 0)) throw new Error("clean-up produced an empty file");
  renameSync(tmp, out);
  return ms;
}
const readLesson = (id: string): Lesson => JSON.parse(readFileSync(join(LESSONS, `${id}.json`), "utf8"));
const takesPath = (id: string) => join(AUDIO, id, "takes.json");
const readTakes = (id: string): Takes => (existsSync(takesPath(id)) ? JSON.parse(readFileSync(takesPath(id), "utf8")) : {});
const json = (body: unknown, status = 200) => Response.json(body, { status });

const server = Bun.serve({
  port: PORT,
  hostname: "127.0.0.1",
  async fetch(req) {
    const url = new URL(req.url);
    const path = url.pathname;
    if (path === "/") return new Response(PAGE, { headers: { "content-type": "text/html; charset=utf-8" } });
    if (path === "/api/lessons") {
      return json(questOrder().map((p, i) => {
        const l = readLesson(p.id), total = l.stops.reduce((n, s) => n + s.beats.length, 0);
        return { id: p.id, n: i + 1, stage: p.stage, title: l.title, total, recorded: Object.keys(readTakes(p.id)).length };
      }));
    }
    const script = path.match(/^\/api\/script\/([^/]+)\/(\d+-\d+)$/);
    if (script && req.method === "POST" && SAFE.test(script[1]) && lessonIds().includes(script[1])) {
      const marked = (await req.text()).trim();
      const all = readScript(script[1]);
      if (marked) all[script[2]] = marked; else delete all[script[2]];
      mkdirSync(join(AUDIO, script[1]), { recursive: true });
      writeFileSync(scriptPath(script[1]), JSON.stringify(all, null, 1) + "\n");
      return json({ ok: true });
    }
    const lesson = path.match(/^\/api\/lesson\/([^/]+)$/);
    if (lesson && SAFE.test(lesson[1]) && lessonIds().includes(lesson[1])) {
      return json({ ...readLesson(lesson[1]), takes: readTakes(lesson[1]), script: readScript(lesson[1]), pending: [...pending].filter((t) => t.startsWith(`${lesson[1]}/`)).map((t) => t.split("/")[1]) });
    }
    const take = path.match(/^\/api\/take\/([^/]+)\/(\d+-\d+)$/);
    if (take && SAFE.test(take[1]) && lessonIds().includes(take[1])) {
      const [, id, key] = take;
      const [stop, beat] = key.split("-").map(Number);
      if (!readLesson(id).stops[stop]?.beats[beat]) return json({ error: "no such beat" }, 404);
      if (req.method === "POST") {
        const ms = Math.round(Number(url.searchParams.get("ms")));
        if (!(ms > 0)) return json({ error: "ms is required" }, 400);
        const bytes = new Uint8Array(await req.arrayBuffer());
        if (!bytes.length) return json({ error: "empty take" }, 400);
        mkdirSync(join(AUDIO, id), { recursive: true });
        mkdirSync(join(RAW, id), { recursive: true });
        const file = `${key}.webm`, raw = join(RAW, id, file);
        writeFileSync(raw, bytes);
        writeFileSync(join(AUDIO, id, file), bytes);
        const takes = readTakes(id);
        takes[key] = { file, ms };
        writeFileSync(takesPath(id), JSON.stringify(takes, null, 1) + "\n");
        const cleaning = url.searchParams.get("clean") !== "0";
        if (cleaning) enqueue(id, key, raw, join(AUDIO, id, file));
        return json({ ok: true, file, ms, cleaning });
      }
      const file = join(AUDIO, id, `${key}.webm`);
      if (req.method === "GET" && existsSync(file)) return new Response(Bun.file(file), { headers: { "content-type": "audio/webm" } });
    }
    return json({ error: "not found" }, 404);
  },
});

console.log(`lesson recorder: http://localhost:${server.port}  (clips go to view/learn-map/audio/)`);

const PAGE = /* html */ `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>Lesson recorder</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>
:root{color-scheme:light dark;font:17px/1.55 Georgia,serif}
body{max-width:46rem;margin:2rem auto;padding:0 1rem}
select,button{font:inherit;padding:.4rem .8rem}
button.rec{background:#b3261e;color:#fff;border:0;border-radius:.4rem}
button.rec[aria-pressed=true]{background:#1b6e3a}
:root{--em:#a24b00}@media (prefers-color-scheme:dark){:root{--em:#f0b44a}}
.line{border:1px solid #8886;border-radius:.5rem;padding:.6rem 1.2rem;margin:1rem 0}
.s{opacity:.35;font-size:1.55rem;line-height:1.7;margin:.5rem 0;cursor:pointer}
.s.on{opacity:1}
.s strong,.row strong{color:var(--em);text-decoration:underline;text-underline-offset:.2em}
.pause{display:inline-block;margin:0 .45em;padding:0 .4em;border-radius:3px;background:#8884;font-size:.8em;vertical-align:.1em}
.row{display:flex;gap:.5rem;flex-wrap:wrap;align-items:center;margin:.6rem 0}
.meta{opacity:.7;font-size:.9rem}
.dots{display:flex;flex-wrap:wrap;gap:3px;margin:.8rem 0}
.dots i{width:14px;height:14px;border-radius:3px;background:#8884;cursor:pointer}
.dots i.done{background:#1b6e3a}.dots i.cur{outline:2px solid currentColor}
#meter{height:8px;background:#8883;border-radius:4px;overflow:hidden}#meter b{display:block;height:100%;width:0;background:#b3261e}
</style></head><body>
<h1>Lesson recorder</h1>
<p class="meta">Local only. One clip per line; Space starts and stops; the clip saves when you stop.</p>
<div class="row"><label>Lesson <select id="lesson"></select></label></div>
<div class="dots" id="dots" aria-label="Beats"></div>
<div class="meta" id="where"></div>
<div class="line" id="text" aria-live="polite"></div>
<div class="row"><button id="edit">Edit marks</button><span class="meta">One sentence per line. <span class="pause">/</span> is a pause. <strong>*word*</strong> is emphasis. Up and Down move between sentences.</span></div>
<div id="editor" hidden><textarea id="marks" rows="8" style="width:100%;font:inherit"></textarea>
<div class="row"><button id="saveMarks">Save marks</button><button id="resetMarks">Back to automatic</button></div></div>
<div id="meter" aria-hidden="true"><b></b></div>
<div class="row">
<button class="rec" id="rec" aria-pressed="false">Record (Space)</button>
<button id="play">Listen</button>
<button id="prev">Previous</button><button id="next">Next</button>
<button id="nextTodo">Next unrecorded</button>
<span class="meta" id="status"></span>
</div>
<audio id="audio" hidden></audio>
<script>
const $ = (id) => document.getElementById(id);
let lesson, flat = [], takes = {}, cur = 0, rec = null, chunks = [], t0 = 0, stream, raf = 0, analyser;
const keyOf = (b) => b.stop + "-" + b.beat;
let focus = 0;
// With no marks of your own, each sentence gets its own line and a pause after a comma, semicolon, colon or dash.
const auto = (t) => t.split(/(?<=[.!?])\\s+/).map((s) => s.replace(/([,;:])\\s+/g, "$1 / ").replace(/\\s[\\u2014\\u2013]\\s/g, " / ")).join("\\n");
const marked = (b) => lesson.script[keyOf(b)] ?? auto(b.text);
function renderLine() {
  const box = $("text"); box.textContent = "";
  marked(flat[cur]).split("\\n").filter(Boolean).forEach((row, i) => {
    const p = document.createElement("p"); p.className = "s" + (i === focus ? " on" : "");
    p.onclick = () => { focus = i; renderLine(); };
    for (const part of row.split(/(\\*[^*]+\\*|\\s\\/\\s)/)) {
      if (!part) continue;
      if (part.trim() === "/") { const m = document.createElement("span"); m.className = "pause"; m.textContent = "/"; p.append(m); }
      else if (part.startsWith("*")) { const e = document.createElement("strong"); e.textContent = part.slice(1, -1); p.append(e); }
      else p.append(part);
    }
    box.append(p);
  });
}
$("edit").onclick = () => { $("marks").value = marked(flat[cur]); $("editor").hidden = !$("editor").hidden; };
async function saveMarks(text) {
  const b = flat[cur]; await fetch("/api/script/" + lesson.id + "/" + keyOf(b), { method: "POST", body: text });
  if (text.trim()) lesson.script[keyOf(b)] = text.trim(); else delete lesson.script[keyOf(b)];
  renderLine(); $("editor").hidden = true;
}
$("saveMarks").onclick = () => saveMarks($("marks").value);
$("resetMarks").onclick = () => saveMarks("");
const say = (m) => { $("status").textContent = m; };
async function loadLessons() {
  const list = await (await fetch("/api/lessons")).json();
  $("lesson").innerHTML = list.map((l) => '<option value="' + l.id + '">' + l.n + ". Stage " + l.stage + ": " + l.title + " (" + l.recorded + "/" + l.total + ")</option>").join("");
  await open($("lesson").value);
}
async function open(id) {
  lesson = await (await fetch("/api/lesson/" + id)).json(); takes = lesson.takes;
  flat = lesson.stops.flatMap((s, stop) => s.beats.map((b, beat) => ({ stop, beat, title: s.title, text: b.text })));
  cur = Math.max(0, flat.findIndex((b) => !takes[keyOf(b)])); show();
}
function show() {
  const b = flat[cur];
  focus = 0; renderLine(); $("editor").hidden = true;
  $("where").textContent = "Stop " + (b.stop + 1) + ": " + b.title + ". Line " + (b.beat + 1) + " of " + lesson.stops[b.stop].beats.length + ". " + (takes[keyOf(b)] ? "Recorded, " + (takes[keyOf(b)].ms / 1000).toFixed(1) + " s." : "Not recorded.");
  $("dots").innerHTML = flat.map((x, i) => '<i data-i="' + i + '" class="' + (takes[keyOf(x)] ? "done " : "") + (i === cur ? "cur" : "") + '" title="' + (i + 1) + '"></i>').join("");
  $("play").disabled = !takes[keyOf(b)];
}
$("dots").onclick = (e) => { if (e.target.dataset.i && !rec) { cur = +e.target.dataset.i; show(); } };
$("lesson").onchange = () => open($("lesson").value);
$("prev").onclick = () => { if (!rec && cur > 0) { cur--; show(); } };
$("next").onclick = () => { if (!rec && cur < flat.length - 1) { cur++; show(); } };
$("nextTodo").onclick = () => { const i = flat.findIndex((b, j) => j > cur && !takes[keyOf(b)]); if (!rec && i >= 0) { cur = i; show(); } };
$("play").onclick = () => { const b = flat[cur]; $("audio").src = "/api/take/" + lesson.id + "/" + keyOf(b) + "?t=" + Date.now(); $("audio").play(); };
let beatAtStart;
async function start() {
  try { stream = stream || await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: false, noiseSuppression: false } }); }
  catch (e) { say("Microphone blocked: " + e.message); return; }
  const ctx = new AudioContext(), src = ctx.createMediaStreamSource(stream); analyser = ctx.createAnalyser(); src.connect(analyser);
  const buf = new Uint8Array(analyser.fftSize);
  const tick = () => { analyser.getByteTimeDomainData(buf); let m = 0; for (const v of buf) m = Math.max(m, Math.abs(v - 128)); $("meter").firstElementChild.style.width = Math.min(100, m / 1.28) + "%"; raf = requestAnimationFrame(tick); };
  beatAtStart = flat[cur]; chunks = []; rec = new MediaRecorder(stream, { mimeType: "audio/webm;codecs=opus" });
  rec.ondataavailable = (e) => chunks.push(e.data);
  const mine = rec, b = beatAtStart;
  rec.onstop = async () => {
    cancelAnimationFrame(raf); $("meter").firstElementChild.style.width = "0"; ctx.close();
    const ms = Math.round(performance.now() - t0), blob = new Blob(chunks, { type: "audio/webm" });
    say("Saving...");
    const res = await fetch("/api/take/" + lesson.id + "/" + keyOf(b) + "?ms=" + ms, { method: "POST", body: blob });
    if (res.ok) { takes[keyOf(b)] = await res.json(); say("Saved " + (ms / 1000).toFixed(1) + " s. Cleaning in the background."); poll(); } else say("Save failed: " + (await res.text()));
    show();
  };
  t0 = performance.now(); rec.start(); tick(); $("rec").setAttribute("aria-pressed", "true"); $("rec").textContent = "Stop (Space)"; say("Recording...");
}
// The button and meter go back at the click, not after the save: stopping has to feel instant.
function stop() {
  const r = rec; rec = null;
  $("rec").setAttribute("aria-pressed", "false"); $("rec").textContent = "Record (Space)"; $("meter").firstElementChild.style.width = "0";
  r.stop();
}
let polling = false;
async function poll() {
  if (polling) return; polling = true;
  while (true) {
    await new Promise((r) => setTimeout(r, 2000));
    const fresh = await (await fetch("/api/lesson/" + lesson.id)).json();
    takes = fresh.takes;
    if (!fresh.pending.length) { say("All takes cleaned."); break; }
    say("Cleaning " + fresh.pending.length + " take" + (fresh.pending.length > 1 ? "s" : "") + " in the background...");
  }
  polling = false; show();
}
const toggle = () => (rec ? stop() : start());
$("rec").onclick = () => { toggle(); $("rec").blur(); };
addEventListener("keyup", (e) => { if (e.code === "Space" && !["SELECT", "TEXTAREA"].includes(e.target.tagName)) e.preventDefault(); });
addEventListener("keydown", (e) => {
  if (["SELECT", "TEXTAREA"].includes(e.target.tagName)) return;
  if (e.code === "Space") { e.preventDefault(); if (!e.repeat) toggle(); }
  const n = document.querySelectorAll(".s").length;
  if (e.code === "ArrowDown" && focus < n - 1) { e.preventDefault(); focus++; renderLine(); }
  if (e.code === "ArrowUp" && focus > 0) { e.preventDefault(); focus--; renderLine(); }
});
loadLessons();
</script></body></html>`;
