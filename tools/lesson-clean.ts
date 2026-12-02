// tools/lesson-clean.ts: the clean-up pass for a recorded lesson take. tools/lesson-recorder.ts runs it on every save, and
// `bun tools/lesson-clean.ts <lesson>` runs it again over every raw take of a lesson, for when the settings have improved.
//
// The raw recording stays in .cache/lesson-raw (git ignores it), so a take can always be cleaned again. The steps are:
//   1. mono: some microphones arrive as stereo with one dead side, which plays in one ear. Keep the live side, else mix both.
//   2. rumble, a moderate noise reduction and a noise gate: the gate closes between words. The reduction is deliberately mild (a fixed
//      12 dB with no noise tracking): measured on a real take, stronger settings bought only a few dB more floor in the pauses. It sits before the loudness step on purpose, because
//      levelling the whole take lifted a quiet room's floor by about 6 dB and made a clean take sound ambient.
//   3. a key-press opening: the Space press that starts a take is heard as a thump and a second small bump before the voice.
//      It is cut only when it has that shape: a sharp attack that decays within 60 ms at the very start, then either 240 ms of
//      quiet or a fall under -58 dB followed by a jump to voice level. Anything else is left alone.
//   4. edge silence trimmed to 60 ms before the voice and 100 ms after it, so lines follow each other closely, loudness levelled, encoded as 48 kbit/s Opus.
import { existsSync, readdirSync, readFileSync, renameSync, writeFileSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";

const RAW = resolve(import.meta.dir, "..", ".cache", "lesson-raw");
const AUDIO = resolve(import.meta.dir, "..", "view", "learn-map", "audio");
const WINDOW_MS = 20;
const QUIET_DB = -66;

const NICE = ["nice", "-n", "10"];
async function run(cmd: string[]): Promise<{ out: string; err: string }> {
  const p = Bun.spawn([...NICE, ...cmd], { stdout: "pipe", stderr: "pipe" });
  const [out, err] = await Promise.all([new Response(p.stdout).text(), new Response(p.stderr).text()]);
  if ((await p.exited) !== 0) throw new Error(err.trim() || `${cmd[0]} failed`);
  return { out, err };
}
const ffmpeg = (...args: string[]) => run(["ffmpeg", "-nostdin", "-hide_banner", "-loglevel", "error", "-y", ...args]);

/** Which side of a stereo take to keep: the live one when the other is silent, otherwise both mixed. */
async function monoStage(raw: string): Promise<string> {
  const { err } = await run(["ffmpeg", "-nostdin", "-hide_banner", "-i", raw, "-af", "astats=metadata=0", "-f", "null", "-"]).catch((e) => ({ out: "", err: String(e) }));
  const rms = [...err.matchAll(/Channel: (\d+)[\s\S]*?RMS level dB: (-?[\d.]+|-inf)/g)].map((m) => Number(m[2]));
  if (rms.length < 2) return "pan=mono|c0=c0";
  const [l, r] = rms;
  if (l - r > 40) return "pan=mono|c0=c0";
  if (r - l > 40) return "pan=mono|c0=c1";
  return "pan=mono|c0=0.5*c0+0.5*c1";
}

/** The level of each 20 ms window of a file, in dB. */
async function levels(file: string): Promise<number[]> {
  const samples = (48000 * WINDOW_MS) / 1000;
  const { out } = await run(["ffmpeg", "-nostdin", "-hide_banner", "-i", file, "-af", `asetnsamples=n=${samples},astats=metadata=1:reset=1,ametadata=print:key=lavfi.astats.Overall.RMS_level:file=-`, "-f", "null", "-"]);
  return [...out.matchAll(/RMS_level=(\S+)/g)].map((m) => (m[1].includes("inf") ? -120 : Number(m[1])));
}

/**
 * Where the voice starts, in seconds, when the take opens with a key press; 0 when it does not.
 * Pure on the window levels so the rule can be tested without audio.
 */
export function keyPressOpening(s: number[]): number {
  return openingWithGap(s) || openingWithJump(s);
}

/** The opening is a thump, a quiet gap of at least 240 ms, and then the voice. */
function openingWithGap(s: number[]): number {
  const w = WINDOW_MS / 1000, gap = 12;                        // 12 windows = 240 ms of quiet
  const islands: { a: number; b: number }[] = [];
  let i = 0;
  while (i < s.length) {
    if (s[i] < QUIET_DB) { i++; continue; }
    const a = i;
    let last = i, j = i;
    while (j < s.length && j - last <= gap) { if (s[j] >= QUIET_DB) last = j; j++; }
    islands.push({ a, b: last + 1 });
    i = last + 1;
  }
  if (islands.length < 2) return 0;
  const [first, next] = islands;
  const sharpDecay = decaysFast(s, first.a);
  const short = (first.b - first.a) * w <= 0.8;
  const atStart = first.a * w < 0.4;
  const quietAfter = next.a - first.b >= gap;
  if (!(sharpDecay && short && atStart && quietAfter)) return 0;
  return Math.max(first.b * w + 0.05, next.a * w - 0.25);    // keep a quarter second of room before the voice
}

/**
 * The voice comes in right behind the thump, so no gap separates them. The thump and its key-up bump never rise past -26 dB
 * after their first 120 ms. The first window at -16 dB or louder after that is the voice; walking back from it over its own
 * ramp finds where it left the quiet, and the cut goes 150 ms before that. A bump never reaches -16 dB.
 */
function openingWithJump(s: number[]): number {
  const w = WINDOW_MS / 1000;
  const a = s.findIndex((x) => x >= QUIET_DB);
  if (a < 0 || a * w >= 0.4 || !decaysFast(s, a)) return 0;
  const u = s.findIndex((x, i) => i >= a + 10 && x >= -16);       // the first loud voice-level window
  if (u < 0 || u > a + 120) return 0;
  let r = u;                                                        // walk back over the voice's own ramp to where it left the quiet
  while (r - 1 > a + 9 && s[r - 1] > -50) r--;
  if (s[r - 1] > -50) return 0;                                     // no quiet before the voice: not a thump followed by speech
  if (Math.max(...s.slice(a + 6, r)) >= -26) return 0;              // something speech-loud sits in between: leave it alone
  return Math.max(a * w + 0.2, r * w - 0.15);
}

/** A thump falls at least 8 dB within 60 ms of its peak (the loudest of its first six windows); a spoken word holds its level. */
function decaysFast(s: number[], a: number): boolean {
  const head = s.slice(a, a + 6);
  if (head.length < 6) return false;
  const pk = a + head.indexOf(Math.max(...head));
  return s[pk + 3] !== undefined && s[pk + 3] <= s[pk] - 8;
}

export type Cleaned = { ms: number; trimmedStartMs: number };

export async function cleanTake(raw: string, out: string): Promise<Cleaned> {
  const tmp = `${out}.tmp.webm`, stage = `${out}.stage.wav`;
  try {
    const mono = await monoStage(raw);
    await ffmpeg("-i", raw, "-af", `${mono},highpass=f=90,afftdn=nr=12:nf=-55,agate=threshold=0.01:ratio=4:attack=5:release=400:range=0.03`, stage);
    const start = keyPressOpening(await levels(stage));
    const trim = start > 0 ? `atrim=start=${start.toFixed(3)},asetpts=PTS-STARTPTS,` : "";
    const edge = "silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.06,areverse,"
      + "silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.10,areverse";
    await ffmpeg("-i", stage, "-af", `${trim}${edge},loudnorm=I=-18:TP=-1.5:LRA=11`, "-c:a", "libopus", "-b:a", "48k", tmp);
    const { out: dur } = await run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", tmp]);
    const ms = Math.round(Number(dur.trim()) * 1000);
    if (!(ms > 0)) throw new Error("clean-up produced an empty file");
    renameSync(tmp, out);
    return { ms, trimmedStartMs: Math.round(start * 1000) };
  } finally {
    rmSync(tmp, { force: true });
    rmSync(stage, { force: true });
  }
}

if (import.meta.main) {
  const lesson = process.argv[2];
  if (!lesson || !/^[a-z0-9][a-z0-9-]*$/.test(lesson) || !existsSync(join(RAW, lesson))) {
    console.error("usage: bun tools/lesson-clean.ts <lesson>   (needs raw takes in .cache/lesson-raw/<lesson>)");
    process.exit(1);
  }
  const takesFile = join(AUDIO, lesson, "takes.json");
  const files = readdirSync(join(RAW, lesson)).filter((f) => f.endsWith(".webm")).sort((x, y) => x.localeCompare(y, undefined, { numeric: true }));
  for (const file of files) {
    const key = file.slice(0, -5), started = Date.now();
    try {
      const { ms, trimmedStartMs } = await cleanTake(join(RAW, lesson, file), join(AUDIO, lesson, file));
      const takes = existsSync(takesFile) ? JSON.parse(readFileSync(takesFile, "utf8")) : {};   // read again: the recorder may have saved a take meanwhile
      takes[key] = { file, ms };
      writeFileSync(takesFile, JSON.stringify(takes, null, 1) + "\n");
      console.log(`${key}: ${(ms / 1000).toFixed(1)} s, cut ${trimmedStartMs} ms from the start (${((Date.now() - started) / 1000).toFixed(0)} s to clean)`);
    } catch (e) { console.error(`${key}: failed, left as it was: ${String(e)}`); }
  }
}
