// tools/map-freshness.test.ts: the stale map, seen both ways.
//
// The failure that matters is the quiet one: a check that says ok while a skill carries yesterday's
// standard, or while the graph predates the file the session is about to ask it about. Each case
// pairs the state that must warn with the one that must not, over a throwaway repo on disk.
import { afterEach, expect, test } from 'bun:test';
import { mkdirSync, mkdtempSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  checkAll,
  derivedFile,
  format,
  frontmatterValue,
  graph,
  isStale,
  skills,
  slugCandidates,
  splitFrontmatter,
  whenInputHash,
  whenLines,
  type WhenInput,
  type WhenRecorded,
} from './map-freshness.ts';

const dirs: string[] = [];
afterEach(() => {
  while (dirs.length) rmSync(dirs.pop()!, { recursive: true, force: true });
});

function repo(): string {
  const dir = mkdtempSync(join(tmpdir(), 'freshness-'));
  dirs.push(dir);
  spawnSync('git', ['init', '-q'], { cwd: dir });
  return dir;
}

function put(dir: string, path: string, text: string) {
  const file = join(dir, path);
  mkdirSync(join(file, '..'), { recursive: true });
  writeFileSync(file, text);
}

const VOICE = `---
title: "VOICE.md: voice and tone"
summary: How it reads.
when: >
  Read this BEFORE writing prose: docs, READMEs,
  commit messages. Don't skip because it is short.
---

# Voice

No em-dashes.
`;

/** What the pantry sync writes: name, JSON-encoded description, then the body unchanged. */
function synced(slug: string, when: string, body: string): string {
  return `---\nname: ${slug}\ndescription: ${JSON.stringify(when)}\n---\n${body}`;
}

const WHEN = "Read this BEFORE writing prose: docs, READMEs, commit messages. Don't skip because it is short.";
const BODY = '\n# Voice\n\nNo em-dashes.\n';

test('frontmatter: folded, quoted and plain values', () => {
  const { head, body } = splitFrontmatter(VOICE);
  expect(frontmatterValue(head, 'when')).toBe(WHEN);
  expect(frontmatterValue(head, 'title')).toBe('VOICE.md: voice and tone');
  expect(frontmatterValue(head, 'summary')).toBe('How it reads.');
  expect(frontmatterValue(head, 'skill')).toBeNull();
  expect(body.trim().startsWith('# Voice')).toBe(true);
});

test('slugs: the skill key wins, else the lowercased filename', () => {
  expect(slugCandidates('LOOP.md', 'skill: loop-standard')[0]).toBe('loop-standard');
  expect(slugCandidates('NOTE-STANDARD.md', '')).toEqual(['note-standard']);
  expect(slugCandidates('CLAUDE.starter.md', '')).toEqual(['claude.starter', 'claude-starter']);
});

test('skills: the first look baselines and is fresh, whatever the sync did to the text', () => {
  const dir = repo();
  put(dir, 'standards/VOICE.md', VOICE);
  // A sync that rewrites the text on the way in: a direct comparison would call this stale forever.
  put(dir, '.claude/skills/voice/SKILL.md', synced('voice', 'Rewritten by the sync.', '\n# Voice (synced)\n'));
  const findings = skills.check(dir);
  expect(findings).toHaveLength(1);
  expect(findings[0].state).toBe('fresh');
  expect(findings[0].detail).toContain('baselined');
  expect(skills.check(dir)[0].state).toBe('fresh');
});

test('skills: a standard edited after the stamp, under an unchanged skill, is stale and stays stale', () => {
  const dir = repo();
  put(dir, 'standards/VOICE.md', VOICE);
  put(dir, '.claude/skills/voice/SKILL.md', synced('voice', WHEN, BODY));
  skills.check(dir);
  put(dir, 'standards/VOICE.md', VOICE.replace('No em-dashes.', 'No em-dashes. One console exception.'));
  const [finding] = skills.check(dir);
  expect(finding.state).toBe('stale');
  expect(finding.detail).toBe('standards/VOICE.md changed since the sync');
  expect(skills.check(dir)[0].state).toBe('stale');
});

test('skills: a re-sync after the edit clears it', () => {
  const dir = repo();
  put(dir, 'standards/VOICE.md', VOICE);
  put(dir, '.claude/skills/voice/SKILL.md', synced('voice', WHEN, BODY));
  skills.check(dir);
  put(dir, 'standards/VOICE.md', VOICE.replace('No em-dashes.', 'No em-dashes. Ever.'));
  expect(skills.check(dir)[0].state).toBe('stale');
  put(dir, '.claude/skills/voice/SKILL.md', synced('voice', WHEN, '\n# Voice\n\nNo em-dashes. Ever.\n'));
  expect(skills.check(dir)[0].state).toBe('fresh');
  expect(skills.check(dir)[0].state).toBe('fresh');
});

test('skills: an unmounted standard is missing; a file with no when line is ignored', () => {
  const dir = repo();
  put(dir, 'standards/VOICE.md', VOICE);
  put(dir, 'standards/README.md', '---\ntitle: index\n---\n# Index\n');
  mkdirSync(join(dir, '.claude/skills'), { recursive: true });
  const findings = skills.check(dir);
  expect(findings).toEqual([
    { artifact: 'skills', subject: 'voice', state: 'missing', detail: 'standards/VOICE.md is not mounted' },
  ]);
});

test('skills: no mount at all is a skip, never a warning', () => {
  const dir = repo();
  put(dir, 'standards/VOICE.md', VOICE);
  const findings = skills.check(dir);
  expect(findings[0].state).toBe('skip');
  expect(isStale(findings)).toBe(false);
});

test('graph: older than a code file is stale and names it; newer is ok', () => {
  const dir = repo();
  put(dir, 'src/server.ts', 'export {};\n');
  put(dir, 'notes.md', 'prose does not count\n');
  put(dir, 'graphify-out/graph.json', '{}');
  put(dir, '.gitignore', 'graphify-out/\n');
  const past = new Date(Date.now() - 3 * 3600_000);
  utimesSync(join(dir, 'graphify-out/graph.json'), past, past);

  const [stale] = graph.check(dir);
  expect(stale.state).toBe('stale');
  expect(stale.detail).toContain('src/server.ts');
  expect(stale.detail).toContain('3 hours');

  const older = new Date(Date.now() - 5 * 3600_000);
  utimesSync(join(dir, 'src/server.ts'), older, older);
  expect(graph.check(dir)[0].state).toBe('fresh');
});

test('graph: no graph built is a skip', () => {
  const dir = repo();
  put(dir, 'src/server.ts', 'export {};\n');
  expect(graph.check(dir)[0].state).toBe('skip');
});

test('derivedFile: the extension point compares bytes, both ways', () => {
  const dir = repo();
  let expected: string | null = '{"standards":["voice"]}\n';
  const index = derivedFile({
    name: 'standards index',
    path: 'standards/INDEX.json',
    fix: 'regenerate the index',
    expected: () => expected,
  });
  expect(index.check(dir)[0].state).toBe('missing');
  put(dir, 'standards/INDEX.json', expected);
  expect(index.check(dir)[0].state).toBe('fresh');
  expected = '{"standards":["voice","figures"]}\n';
  expect(index.check(dir)[0].state).toBe('stale');
  expected = null;
  expect(index.check(dir)[0].state).toBe('skip');
});

test('format: a stale artifact names its subject and the fix; a check that throws is an error, not a skip', () => {
  const dir = repo();
  put(dir, 'standards/VOICE.md', VOICE);
  put(dir, '.claude/skills/voice/SKILL.md', synced('voice', 'old', BODY));
  skills.check(dir);
  put(dir, 'standards/VOICE.md', VOICE + '\nEdited.\n');
  const broken = { name: 'broken', fix: 'n/a', check: () => { throw new Error('boom'); } };
  const artifacts = [skills, graph, broken];
  const findings = checkAll(dir, artifacts);
  const lines = format(findings, artifacts);
  expect(lines[0]).toBe('freshness: WARNING skills: 1 of 1 behind their source: voice (stale)');
  expect(lines.some((line) => line.includes('fix: bun cli.ts skills sync'))).toBe(true);
  expect(lines).toContain('freshness: graph skipped, no graph built in this checkout');
  expect(lines).toContain('freshness: ERROR broken: 1 check(s) failed, so freshness is unknown');
  expect(lines).toContain('  broken: check failed: boom');
  // Strict mode must fail on an unmeasured check: an error is not a clean bill of health.
  expect(isStale(findings)).toBe(true);
});

// The when lines the second-reader pass has not covered: free to compute, so it can run at session start.
const entry = (slug: string, heading = 'One'): WhenInput => ({ slug, when: 'Read this BEFORE testing.', summary: 'A fixture.', sections: [{ heading }] });

function whenRepo(entries: WhenInput[], recorded?: WhenRecorded): string {
  const dir = repo();
  put(dir, 'standards/INDEX.json', JSON.stringify({ standards: entries }));
  if (recorded) put(dir, 'docs/WHEN-CHECK-hashes.json', JSON.stringify(recorded));
  return dir;
}

test('when lines: with no pass recorded there is nothing to compare, and it says so rather than warning', () => {
  const found = whenLines.check(whenRepo([entry('a')]));
  expect(found.map((f) => f.state)).toEqual(['skip']);
  expect(isStale(found)).toBe(false);
});

test('when lines: a recorded hash that still matches is fresh, and a moved heading is due', () => {
  const dir = whenRepo([entry('a'), entry('b', 'Renamed')], { a: whenInputHash(entry('a')), b: whenInputHash(entry('b', 'Old')) });
  const found = whenLines.check(dir);
  expect(found.map((f) => `${f.subject}:${f.state}`)).toEqual(['a:fresh', 'b:stale']);
  expect(found[1]!.detail).toBe('changed since the last pass');
});

test('when lines: a standard no pass has ever covered is due, and one with no when line is not counted', () => {
  const dir = whenRepo([entry('a'), entry('new'), { ...entry('index'), when: null }], { a: whenInputHash(entry('a')) });
  const found = whenLines.check(dir);
  expect(found.map((f) => `${f.subject}:${f.state}`)).toEqual(['a:fresh', 'new:stale']);
  expect(found[1]!.detail).toBe('no pass has covered it');
});

test('when lines: the hash moves with the when line and the summary, not with whitespace', () => {
  const base = whenInputHash(entry('a'));
  expect(whenInputHash({ ...entry('a'), when: 'Read this  BEFORE\ntesting.' })).toBe(base);
  expect(whenInputHash({ ...entry('a'), when: 'Read this BEFORE building.' })).not.toBe(base);
  expect(whenInputHash({ ...entry('a'), summary: 'Another.' })).not.toBe(base);
});

test('when lines: a due standard is named in the session-start line with its fix', () => {
  const dir = whenRepo([entry('a'), entry('b', 'Renamed')], { a: whenInputHash(entry('a')), b: 'old' });
  const lines = format(checkAll(dir, [whenLines]), [whenLines]);
  expect(lines[0]).toContain('WARNING when-lines: 1 of 2 behind their source: b (stale)');
  expect(lines.join('\n')).toContain('bun tools/when-check.ts --run --only');
});

test('when lines: a moved when line shows the covered line over the line as it stands', () => {
  const was: WhenInput = { ...entry('a'), when: 'Read this BEFORE building a tool.' };
  const now: WhenInput = { ...entry('a'), when: 'Read this BEFORE building.' };
  const found = whenLines.check(whenRepo([now], { a: { hash: whenInputHash(was), when: was.when! } }));
  expect(found[0]!.state).toBe('stale');
  expect(found[0]!.detail).toContain('was: Read this BEFORE building a tool.');
  expect(found[0]!.detail).toContain('now: Read this BEFORE building.');
});

test('when lines: with the when line unchanged it says the summary or headings moved, and prints no lines', () => {
  const was = entry('a', 'Old');
  const found = whenLines.check(whenRepo([entry('a', 'New')], { a: { hash: whenInputHash(was), when: was.when! } }));
  expect(found[0]!.detail).toContain('the when line is unchanged; its summary or headings moved');
  expect(found[0]!.detail).not.toContain('was:');
});

test('when lines: a bare recorded hash still works, with no old line to show', () => {
  const found = whenLines.check(whenRepo([entry('a', 'New')], { a: whenInputHash(entry('a', 'Old')) }));
  expect(found[0]!.state).toBe('stale');
  expect(found[0]!.detail).toBe('changed since the last pass');
});

test('when lines: a record with a matching hash is fresh, and the old and new lines reach the session-start text', () => {
  const was: WhenInput = { ...entry('b'), when: 'Read this BEFORE one.' };
  const now: WhenInput = { ...entry('b'), when: 'Read this BEFORE two.' };
  const dir = whenRepo([entry('a'), now], { a: { hash: whenInputHash(entry('a')), when: entry('a').when! }, b: { hash: whenInputHash(was), when: was.when! } });
  expect(whenLines.check(dir).map((f) => f.state)).toEqual(['fresh', 'stale']);
  expect(format(checkAll(dir, [whenLines]), [whenLines]).join('\n')).toContain('was: Read this BEFORE one.');
});
