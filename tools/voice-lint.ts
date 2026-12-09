// portfolio/tools/voice-lint.ts — lint prose against the *mechanical subset* of VOICE.md.
//
// The voice standard (standards/VOICE.md) is mostly judgment: cadence, the wink, honest limits, the
// texture-not-vocabulary tell. A machine can't grade those. But a real slice of it IS mechanical —
// backticks in prose, em-dashes, the "it's not just X, it's Y" shape, the word-tell family, eager
// sign-offs, nominalizations. This tool catches that slice so the human eye is spent on the half a
// linter can't reach. It flags; it never rewrites. Judgment stays human (see notes/ten-times-zero.md).
//
// The design is borrowed straight from ste-lint.py in woosal1337/blog (the ASD-STE100 "cure for AI
// slop" experiment): lint only the mechanical rules, and say plainly that you're only covering the
// mechanical rules. Everything else is the smell test in VOICE.md, run by a person.
//
//   bun run lint:voice                 # default: every prose surface in the repo, see SCOPE below
//   bun run lint:voice path/to/file.md # explicit files
//
// Exit code is nonzero when anything is flagged, so it can gate a publish/CI step like `bun run audit`.
// It targets PROSE only. standards/ used to be left out of the default on the theory that backticks
// there usually mark a literal token rather than a slop tell (VOICE.md says so) — but standards/ is
// published prose, written to the standard it defines, so leaving it unlinted by default was the
// bigger miss. It is in scope now. The resulting noise (mostly backtick and em-dash flags on
// legitimate literal tokens) is real and is not being fixed or suppressed here; it is exactly what
// tools/lint-baseline.json exists to absorb, so the turn-end gate in review-gate.sh complains only
// when a count rises above that baseline, not about the noise that was already there.
import { readFileSync } from "node:fs";
import { Glob } from "bun";

type Rule = { id: string; sev: "tell" | "warn"; re: RegExp; msg: string; test?: (line: string) => boolean };

// VOICE's console exception: a slash command, a commit title quoted with its conventional prefix, and
// a short or ISO date may sit in inline code. Spans are paired left to right, so the text between two
// exempt spans is never mistaken for a span of its own.
const CONSOLE_SPAN = /^(?:\/[\w-]+|(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) \d{1,2}|\d{4}-\d{2}-\d{2}|[a-z]+(?:\([^)]+\))?: .+)$/;
const hasProseBacktick = (line: string) => [...line.matchAll(/`([^`]+)`/g)].some((m) => !CONSOLE_SPAN.test(m[1]));

// Ordered loudest-first. `sev: "tell"` = a top machine fingerprint (backtick, em-dash, the not-just-X
// shape); `sev: "warn"` = worth a look but sometimes legitimate in context (a lone "showcase", a three).
const EMOJI = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{2728}]/u;
// One or more emoji with their variation selectors and joiners, and nothing else.
const EMOJI_ONLY = /^(?:[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{2728}][\u{FE0F}\u{200D}]*)+$/u;
const RULES: Rule[] = [
  { id: "em-dash", sev: "tell", re: /—/, msg: "em-dash — now a top AI tell. Use a comma, period, colon, or parentheses." },
  { id: "backtick", sev: "tell", re: /`[^`]+`/, test: hasProseBacktick, msg: "backtick in prose — the loudest tell. Write the term as plain words, *italics*, or a link. (Slash commands, prefixed commit titles and dates are exempt; see VOICE's console exception.)" },
  { id: "not-just-x", sev: "tell", re: /\b(it'?s|is|isn'?t|not just|wasn'?t)\b[^.?!]*\bnot just\b|\bnot only\b[^.?!]*\bbut also\b/i, msg: "the \"it's not just X, it's Y\" / \"not only… but also\" cadence — the signature generated shape." },
  { id: "throat-clearing", sev: "tell", re: /\bin today'?s\b|\bin the world of\b|\bin the realm of\b|\bit'?s worth noting\b|\bit is worth noting\b|\bneedless to say\b/i, msg: "throat-clearing opener/filler — start with the stake, not the scenery." },
  { id: "eager-signoff", sev: "tell", re: /\bi hope this helps\b|\bfeel free to\b|\blet me know if\b|\bgreat question\b|\bcertainly[!,]/i, msg: "eager sign-off — cut it." },
  { id: "connective", sev: "warn", re: /^\s*(moreover|furthermore|additionally|in conclusion|overall|ultimately)\b/im, msg: "machine connective/wrap-up — end on a callback or a punch, not a book report." },
  { id: "word-tell", sev: "warn", re: /\b(delve|tapestry|realm|underscore|testament|showcase|boasts?|robust|seamless(ly)?|elevate|unlock|empower|foster|myriad|plethora|ever-evolving|cutting-edge|game-changing)\b/i, msg: "word came free with the model — cut or replace." },
  { id: "corporate-verb", sev: "warn", re: /\b(leverage|utilize|streamline)\b/i, msg: "corporate verb — use a plain strong one (build, prove, ship, use)." },
  { id: "nominalization", sev: "warn", re: /\b(perform|provide|conduct|carry out|make use of|offer support)\b\s+(an?\s+)?\w*(analysis|solution|review|assessment|evaluation|support|utili)/i, msg: "nominalization — collapse to the verb (analyze, solve, review, use)." },
  // A table cell holding nothing but an emoji is a palette entry, not prose: COMMIT-STANDARD's gitmoji table
  // defines each emoji by showing it, so those cells are skipped. Any emoji beside words still counts.
  { id: "emoji", sev: "warn", re: EMOJI, test: (line: string) => EMOJI.test(/^\s*\|.*\|\s*$/.test(line) ? line.split("|").map((cell) => (EMOJI_ONLY.test(cell.trim()) ? "" : cell)).join("|") : line), msg: "emoji in published prose — keep it clean." },
  // The four below are shapes rather than words, borrowed from petergyang/no-ai-slop (MIT) and
  // documented in VOICE.md under "Do not sound like the machine". All warn: each has a legitimate
  // use (a participle that carries a real consequence, a source genuinely worth naming), so a human
  // triages rather than a build failing.
  //
  // A fifth shape from that source, the colon reveal ("The detail that makes it work: it grades
  // itself"), was written, measured and pulled back out. The pattern is a *fragment* before the
  // colon, and telling a fragment from a clause needs a parser: the regex flagged 318 lines across
  // this repo and the sampled ones were ordinary sentence colons. It stays a smell-test row that a
  // person reads, which is the same call the src pass made below for the same reason.
  { id: "ing-clause", sev: "warn", re: /,\s+(highlight|underscor|reflect|showcas|demonstrat|emphasiz|signal|mark)ing\b/i, msg: "superficial-analysis clause — say the consequence, not what the fact supposedly means." },
  { id: "faux-insight", sev: "warn", re: /\b(what (nobody|no one) tells you|what most people get wrong|the part (that )?(everyone|most people|nobody) miss(es)?|most people (don'?t|do not) (realize|know)|here'?s what nobody)\b/i, msg: "faux-insight setup — it flatters the writer. Cut it and let the claim stand." },
  { id: "puffery", sev: "warn", re: /\b(stands? as a testament|marks? a (pivotal|defining|watershed) moment|plays? a (vital|crucial|key|pivotal) role|solidif\w+ its position|underscores? (its|the) (significance|importance))\b/i, msg: "importance puffery — state the fact and let the reader judge it." },
  { id: "metadiscourse", sev: "warn", re: /\b(this distinction matters|the key (point|thing|takeaway)( here)? is|as you can see|that (last )?part matters|in other words,)/i, msg: "interpretive metadiscourse — telling the reader what to notice. Show it or cut it." },
];

// The rules that are safe to run against a .ts file. A source file is mostly not prose, and most of
// these patterns match code as readily as writing: every template literal trips `backtick`, a route
// named "showcase" trips `word-tell`, a helper called `provideSupport` trips `nominalization`. The
// five below can only fire inside a string or a comment, which in a source file is exactly the prose
// this repo used to leave unlinted. Keeping the list short is the point: a src pass that cries wolf
// gets switched off, and then the page copy goes unread again.
const SRC_RULES = new Set(["em-dash", "emoji", "not-just-x", "throat-clearing", "eager-signoff"]);

type Finding = { file: string; line: number; sev: Rule["sev"]; id: string; msg: string };

// Walk a file line by line, skipping the frontmatter block, any fenced code block, and HTML comments
// (all three legitimately contain backticks, tokens, and author notes a reader never sees). Everything
// else is prose and gets linted.
function lintFile(file: string): Finding[] {
  const lines = readFileSync(file, "utf8").split("\n");
  const out: Finding[] = [];
  // A source file gets the reduced rule set and none of the Markdown structure handling: there is no
  // frontmatter to skip, and a ``` fence inside a template literal is HTML being emitted, not code
  // being quoted, so the toggle below would mute half the file.
  if (!file.endsWith(".md")) {
    for (let i = 0; i < lines.length; i++) {
      // Comment lines are skipped. What is worth linting in a source file is the copy that reaches a
      // page, and this estate's house comment style leans on the em-dash heavily enough that grading
      // comments would bury the page copy under several hundred flags nobody intends to act on.
      // Comments are still held to VOICE by a reader; they are not held to it by this tool.
      const t = lines[i].trimStart();
      if (t.startsWith("//") || t.startsWith("*") || t.startsWith("/*")) continue;
      for (const rule of RULES) {
        if (!SRC_RULES.has(rule.id)) continue;
        if (rule.test ? rule.test(lines[i]) : rule.re.test(lines[i])) out.push({ file, line: i + 1, sev: rule.sev, id: rule.id, msg: rule.msg });
      }
    }
    return out;
  }
  let inFence = false;
  let inFrontmatter = false;
  let inComment = false;
  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    const line = raw.trimEnd();
    // Frontmatter: a leading `---` on line 0 opens it, the next `---` closes it.
    if (i === 0 && line === "---") { inFrontmatter = true; continue; }
    if (inFrontmatter) { if (line === "---") inFrontmatter = false; continue; }
    // Fenced code blocks toggle on ``` (or ~~~) at line start.
    if (/^\s*(```|~~~)/.test(line)) { inFence = !inFence; continue; }
    if (inFence) continue;
    // HTML comments (<!-- author notes -->) are invisible to the reader, so they aren't prose. Strip
    // any inline `<!-- ... -->` spans, then track multi-line comment blocks and skip lines inside them.
    let scan = line;
    if (!inComment) scan = scan.replace(/<!--.*?-->/g, "");
    if (inComment) {
      const close = scan.indexOf("-->");
      if (close === -1) continue;      // still inside the comment
      scan = scan.slice(close + 3);    // resume linting after the close marker
      inComment = false;
    }
    const open = scan.lastIndexOf("<!--");
    if (open !== -1 && scan.indexOf("-->", open) === -1) { inComment = true; scan = scan.slice(0, open); }
    for (const rule of RULES) {
      if (rule.test ? rule.test(scan) : rule.re.test(scan)) out.push({ file, line: i + 1, sev: rule.sev, id: rule.id, msg: rule.msg });
    }
  }
  return out;
}

// SCOPE. Every surface in this repo that a person reads as prose. The default used to be
// content/notes plus standards, which was about a third of it: content/tours and content/events were
// unlinted, docs/ was unlinted and had accumulated over a thousand em-dashes, the README was
// unlinted, and the page copy that lives inside src/*.ts was unlinted even though it is the most
// public prose here. Tests are excluded because their strings are fixtures, not writing.
const SCOPE = [
  "content/notes/*.md",
  "content/tours/*.md",
  "content/events/*.md",
  "standards/*.md",
  "docs/**/*.md",
  "README.md",
  "CLAUDE.md",
  "src/**/*.ts",
];

import { PUBLISHED_DOCS, isDatedRecord } from "./voice-scope.ts";

const args = Bun.argv.slice(2);
// The default run also names PUBLISHED_DOCS outright, so they stay covered if the globs change, and it
// leaves dated audit reports out: they are records of a day's findings, not published prose.
const targets = args.length
  ? args
  : [...new Set([...SCOPE.flatMap((g) => Array.from(new Glob(g).scanSync("."))), ...PUBLISHED_DOCS])]
      .filter((f) => !f.endsWith(".test.ts") && !isDatedRecord(f))
      .toSorted();

if (!targets.length) { console.log("voice-lint: no files to check."); process.exit(0); }

const findings = targets.flatMap(lintFile);
const tells = findings.filter((f) => f.sev === "tell").length;

for (const f of findings) {
  const tag = f.sev === "tell" ? "TELL" : "warn";
  console.log(`${f.file}:${f.line}: ${tag} [${f.id}] ${f.msg}`);
}

console.log(
  `\nvoice-lint: ${findings.length} flag(s) across ${targets.length} file(s) ` +
    `(${tells} tell, ${findings.length - tells} warn).\n` +
    `This is the MECHANICAL subset of VOICE.md only. The judgment half — texture, the wink, honest ` +
    `limits, the formula tell — is the smell test in standards/VOICE.md, run by a human.`,
);

// A "tell" is a hard machine fingerprint; fail the run so it can gate publish. Warns don't fail.
process.exit(tells > 0 ? 1 : 0);
