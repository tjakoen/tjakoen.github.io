// tools/lesson-recorder.ts: a local page for recording the author's voice, one clip per beat of a lesson.
// Run `bun tools/lesson-recorder.ts` and open http://localhost:47321. It is a localhost page on purpose: a published
// artifact cannot reach the microphone, and a localhost origin can. It never runs in the deploy.
//
// A take is saved as view/learn-map/audio/<lesson>/<stop>-<beat>.webm, and view/learn-map/audio/<lesson>/takes.json
// records each file with its measured length in milliseconds. The lesson JSON itself is never edited, so the lesson data
// tests stay as they are. The book reads takes.json later and uses each clip's length as the beat's clock.
import { mkdirSync, readdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { join, resolve } from "node:path";

const ROOT = resolve(import.meta.dir, "..", "view", "learn-map");
const LESSONS = join(ROOT, "lessons");
const AUDIO = join(ROOT, "audio");
const PORT = Number(process.env.RECORDER_PORT ?? 47321);
const SAFE = /^[a-z0-9][a-z0-9-]*$/;

type Beat = { text: string; section?: string };
type Lesson = { id: string; title: string; stops: { title: string; beats: Beat[] }[] };
type Takes = Record<string, { file: string; ms: number }>;

const lessonIds = () => readdirSync(LESSONS).filter((f) => f.endsWith(".json")).map((f) => f.slice(0, -5)).sort();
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
      return json(lessonIds().map((id) => {
        const l = readLesson(id), total = l.stops.reduce((n, s) => n + s.beats.length, 0);
        return { id, title: l.title, total, recorded: Object.keys(readTakes(id)).length };
      }));
    }
    const lesson = path.match(/^\/api\/lesson\/([^/]+)$/);
    if (lesson && SAFE.test(lesson[1]) && lessonIds().includes(lesson[1])) {
      return json({ ...readLesson(lesson[1]), takes: readTakes(lesson[1]) });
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
        const file = `${key}.webm`;
        writeFileSync(join(AUDIO, id, file), bytes);
        const takes = readTakes(id);
        takes[key] = { file, ms };
        writeFileSync(takesPath(id), JSON.stringify(takes, null, 1) + "\n");
        return json({ ok: true, file, ms });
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
.line{border:1px solid #8886;border-radius:.5rem;padding:1rem 1.2rem;margin:1rem 0;font-size:1.15rem}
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
const say = (m) => { $("status").textContent = m; };
async function loadLessons() {
  const list = await (await fetch("/api/lessons")).json();
  $("lesson").innerHTML = list.map((l) => '<option value="' + l.id + '">' + l.title + " (" + l.recorded + "/" + l.total + ")</option>").join("");
  await open($("lesson").value);
}
async function open(id) {
  lesson = await (await fetch("/api/lesson/" + id)).json(); takes = lesson.takes;
  flat = lesson.stops.flatMap((s, stop) => s.beats.map((b, beat) => ({ stop, beat, title: s.title, text: b.text })));
  cur = Math.max(0, flat.findIndex((b) => !takes[keyOf(b)])); show();
}
function show() {
  const b = flat[cur];
  $("text").textContent = b.text;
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
async function start() {
  try { stream = stream || await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false } }); }
  catch (e) { say("Microphone blocked: " + e.message); return; }
  const ctx = new AudioContext(), src = ctx.createMediaStreamSource(stream); analyser = ctx.createAnalyser(); src.connect(analyser);
  const buf = new Uint8Array(analyser.fftSize);
  const tick = () => { analyser.getByteTimeDomainData(buf); let m = 0; for (const v of buf) m = Math.max(m, Math.abs(v - 128)); $("meter").firstElementChild.style.width = Math.min(100, m / 1.28) + "%"; raf = requestAnimationFrame(tick); };
  chunks = []; rec = new MediaRecorder(stream, { mimeType: "audio/webm;codecs=opus" });
  rec.ondataavailable = (e) => chunks.push(e.data);
  rec.onstop = async () => {
    cancelAnimationFrame(raf); $("meter").firstElementChild.style.width = "0"; ctx.close();
    const ms = Math.round(performance.now() - t0), b = flat[cur], blob = new Blob(chunks, { type: "audio/webm" });
    const res = await fetch("/api/take/" + lesson.id + "/" + keyOf(b) + "?ms=" + ms, { method: "POST", body: blob });
    if (res.ok) { takes[keyOf(b)] = await res.json(); say("Saved " + (ms / 1000).toFixed(1) + " s."); } else say("Save failed: " + (await res.text()));
    rec = null; $("rec").setAttribute("aria-pressed", "false"); $("rec").textContent = "Record (Space)"; show();
  };
  t0 = performance.now(); rec.start(); tick(); $("rec").setAttribute("aria-pressed", "true"); $("rec").textContent = "Stop (Space)"; say("Recording...");
}
const toggle = () => (rec ? rec.stop() : start());
$("rec").onclick = toggle;
addEventListener("keydown", (e) => { if (e.code === "Space" && e.target.tagName !== "SELECT") { e.preventDefault(); toggle(); } });
loadLessons();
</script></body></html>`;
