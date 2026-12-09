# Audit lane 6: pantry and batch (2026-12-09)

Read-only audit of `/Users/tjakoenstolk/Local/Development/bread-repos/pantry` and
`/Users/tjakoenstolk/Local/Development/bread-repos/batch`, against AUDIT-STANDARD section 2 (nine
dimensions) and each repo's own `AUDIT.md`. Nothing was edited or committed in either repo. Counterfactual
scripts live in the session scratchpad, not in the repos.

Both `AUDIT.md` files say `audited: never`. This is the first pass for each.

## Verdict first

- **pantry: one red gate.** `bun run lint` exits 1 on two `error` findings in `theme-sync.js:18` and
  `:19`. Typecheck is green, the suite is green (982 pass, 0 fail).
- **pantry: one security-shaped blocker.** The hub's `POST /mcp` accepts a cross-origin `text/plain`
  body and runs tools that write claim files, write plan files and spawn a process. Proven below.
- **batch: all gates green** (typecheck 0, 63 pass, 0 fail, 0 lint errors, 6 warnings). Its blockers are
  behaviour, not gates: a self-including component hangs the process, and the style bundle publishes
  absolute filesystem paths in public CSS. Both proven below.
- **Contract with the portfolio holds.** Every `@tjakoen/batch/*` import in the portfolio resolves, and
  the portfolio imports nothing from `@tjakoen/pantry`.

## 1. Gate output, verbatim

### pantry (`/Users/tjakoenstolk/Local/Development/bread-repos/pantry`)

```
$ bun run check
$ tsc --noEmit
exit=0
```

```
$ bun test            (tail)
 982 pass
 0 fail
 2617 expect() calls
Ran 982 tests across 49 files. [21.01s]
```

`bun test` also printed an unhandled `ENOENT: no such file or directory, watch '.../host/plans'` from
`tools/package-smoke.test.ts:29` (see finding P-14). It did not fail the run.

```
$ bun run lint        (errors only; the full run printed 38 warnings)
theme-sync.js:18:13: error eslint(no-unused-expressions): Expected expression to be used
theme-sync.js:19:7: error eslint(no-unused-expressions): Expected expression to be used
error: script "lint" exited with code 1
```

**RED GATE: the lint gate fails.** The `AUDIT.md` section 1 pass bar is "the lint grep prints nothing".
It prints the two lines above. FINDING P-1.

Warnings by rule, for the fix wave: 21 `unicorn(no-array-sort)`, 3 `eslint(no-shadow)`
(`pantry-review.js:405`, `cli.ts:180`, `orchestrator.ts:119`), 3 `eslint(no-unused-vars)` in `.ts`
(`home-page.ts:6` unused import `nav`, `answers.ts:209` unused parameter `env`, `pantry-map.js:17` and `:208`),
2 `unicorn(prefer-array-find)` (`session-client.ts:24`, `cli.ts:164`), 2 `oxc(no-map-spread)` (`mcp.ts:157`,
`design.ts:259`), `promise(no-multiple-resolved)` at `session-door.ts:130`, `promise(always-return)` at
`pantry-map.js:41`, `eslint(no-unmodified-loop-condition)` at `answers.ts:512` (`settleMs`).

### batch (`/Users/tjakoenstolk/Local/Development/bread-repos/batch`)

```
$ bun run check
$ tsc --noEmit
exit=0
```

```
$ bun test
bun test v1.3.14 (0d9b296a)

http/modules.test.ts:
[modules] refused grain/ai/leaky.ts: server-only imports ["node:fs"] (not client-safe)

 63 pass
 0 fail
 140 expect() calls
Ran 63 tests across 7 files. [110.00ms]
```

```
$ bun run lint
export/rewrite.test.ts:9:70: warning unicorn(no-array-sort) ...
export/rewrite.test.ts:112:30: warning unicorn(no-array-sort) ...
http/sitemap.ts:35:22: warning unicorn(no-array-sort) ...
http/modules.test.ts:13:39: warning unicorn(no-array-sort) ...
export/export.ts:203:139: warning unicorn(no-array-sort) ...
audit/audit.ts:136:7: warning eslint(no-unused-vars): Variable 'endpointLine' is declared but never used.
```

0 errors, 6 warnings. Green.

## 2. AUDIT.md runbook results

### pantry `AUDIT.md` (11 checks)

| # | Check | Result |
|---|---|---|
| 1 | green gate | RED, lint (P-1) |
| 2 | package smoke (`bun test tools/package-smoke.test.ts`) | green inside the full run (0 fail), with the unhandled watch error (P-14) |
| 3 | `bun cli.ts check` | green: `19 pages, 0 problems`, `OK` |
| 4 | front-door links resolve | green, no `missing:` line |
| 5 | no sibling-path layer imports | green, no output |
| 6 | no layer source copied | green, no output |
| 7 | pins | green: count `5`; portfolio pin is `github:tjakoen/tjakoen.github.io#aa9334d` (seven-character sha) |
| 8 | no `.npmrc` | green |
| 9 | `AGENTS.md` links to `CLAUDE.md` | green |
| 10 | no tracked secrets | green, no output |
| 11 | no AI attribution in history | **RED: `10`, pass bar is `0`** (P-2) |

Also at the time of the run: `main...origin/main [ahead 1]`, commit `e49e5ba Bump the stack packages to
their latest releases`. Not pushed.

### batch `AUDIT.md` (15 checks)

All 15 are green: 2 no upward imports, 3 `"dependencies"` count `0`, 4 no `RenderOp`, 5 modules guard
test passes, 6 zero tracked `.css`, 7 no `app`/`e2e`/`tests`, 8 all export subpaths are real directories,
9 no `enum`/`namespace`, 10 no `.npmrc` (checked with a plain `find`; the first attempt used `-not`, which
the shell wrapper rejected, then re-run), 11 no secrets, 12 `AGENTS.md` link `ok`, 13 every plan carries the
six frontmatter keys, 14 `badged`, 15 `0` co-author lines. Tree is clean and level with `origin/main`.

The runbook is aligned but narrow: it checks nothing about error handling, resource limits or
documentation-versus-code, which is where this audit found the batch blockers.

## 3. pantry findings

Sorted by severity. `file:line` is the line in the repo at HEAD of the audit.

| # | file:line | sev | dimension | problem | fix |
|---|---|---|---|---|---|
| P-1 | `theme-sync.js:18`, `:19` | blocker | lint gate (red) | Two ternary expression statements (`v ? localStorage.setItem(...) : ...`, `v ? html.setAttribute(...) : ...`) are the only two `error`-level lint findings. `bun run lint` exits 1, so the runbook's own gate is red. | Replace each with `if (v) {...} else {...}`. Exact edit in MECHANICAL M-1. |
| P-2 | git history: `4fcc1fe`, `d6cb7bf`, `365f805`, `b076b17`, `25b8b2d`, `eaef3dd`, `dd2659f`, `b961474`, `a6c1cda`, `025d430` | blocker | alignment (AUDIT 11) | 10 commits carry `Co-Authored-By: Claude <noreply@anthropic.com>` (confirmed on `4fcc1fe`). The standing rule is no AI in commit metadata, and the runbook pass bar is `0`. | Decision for Tjakoen: rewriting history means a force-push of a public repo, so this audit does not do it. Record it as accepted-deferred with the commit list, or rewrite with `git filter-repo --message-callback` after Tjakoen's say. Either way mark `AUDIT.md` check 11 with the decision. |
| P-3 | `hub.ts:177-180`, `mcp.ts:311-324` | blocker | input validation (trust boundary) | `POST /mcp` has no `Content-Type` check and no `Origin` or `Host` check. Counterfactual run in-process: a request with `content-type: text/plain` and `origin: https://evil.example` returned HTTP 200 and executed the tool. A browser page the owner visits can send exactly that as a "simple" request with no preflight. Reachable tools include `pantry_claim`, `pantry_release` (writes explainer or resume card into the plan file, `mcp.ts:259`, `:268`), `pantry_doctor` (spawns `bun cli.ts doctor` in the project, `mcp.ts:275`) and `pantry_act`. The answers route solved this exact problem at `decisions-page.ts:231-242` (require `application/json`); the hub did not copy it. DNS rebinding also works because `Host` is never checked. | In `handleMcpRequest`, before `req.json()`: reject unless `/^application\/json\b/i` matches the content type (415), reject any request carrying an `Origin` header that is not loopback (403), and reject a `Host` header that is not `127.0.0.1`, `localhost` or `[::1]` with the hub port (403). Add a test that sends `text/plain` and a foreign Origin. |
| P-4 | `mcp.ts:285-324` | major | error handling, input validation | `handleRpc` has no guard. Counterfactual: body `null` throws `TypeError: null is not an object (evaluating 'msg.id')` out of `handleMcpRequest` (unhandled, so a bare 500 instead of a JSON-RPC error). Bodies `5` and `"x"` return `202` with no body, a silent success. Any exception inside `callTool` (for example `loadProjectWork` failing, or `writeExplainer` throwing at `mcp.ts:259`) is also uncaught and surfaces as a non-JSON-RPC 500. | In `handleMcpRequest`: if `body` is not a non-null object or array of objects, return a JSON-RPC `-32600 Invalid Request` with status 400. Wrap `handleRpc` in `try/catch` that returns `{ jsonrpc, id, error: { code: -32603, message } }`. |
| P-5 | `mcp.ts:255`, `:263` | major | error handling (silent no-op) | A `pantry_release` with `outcome: done` that carries `changed` but not `why` and `remember` writes no explainer and replies exactly like success (`reply(released)` at `:272`). Same for `released` with `stopped` but no `next`. The caller cannot tell the card was dropped. AI-DEVELOPMENT section 5 says no-op and report. | When any of the explainer or card fields is present but the set is incomplete, return `isError` text naming the missing fields, or include `explainer: "skipped: missing why, remember"` in the reply. |
| P-6 | `mcp.ts:141-149`, `:151-171` | major | error handling | Both answer readers wrap everything in `try { ... } catch { return [] }` / `{}`. A corrupt `pantry.config.ts`, an unreadable log or a bad import makes `pantry_claim` and `pantry_heartbeat` silently report "no owner answers", which is the one thing those replies exist to deliver. The memory note on the answer channel already records dropped answers as a defect class. | Return `{ answersNote: "answers unavailable: <message>" }` from the catch so the agent sees the failure, and log it. |
| P-7 | `hub.ts:202-208` | major | input validation | `POST /launch` has no Origin check. Any web page can fire it (no body, no preflight) and make the hub open the desktop app on a chosen root-relative path. Low blast radius, same root cause as P-3. | Share one `requireLoopbackBrowserOrigin(req)` guard between `/mcp`, `/launch` and `/theme.json` (which already has a hand-rolled version at `hub.ts:280-284`). |
| P-8 | `hub.ts:239-242` | major | efficiency | `/report` calls `Bun.spawnSync(["git","log",...], { timeout: 5_000 })` once per project inside a request handler. `spawnSync` blocks the hub's event loop for every project in turn, so every other hub route (including `/mcp` and `/health`, which the desktop app polls) stalls while a report builds. Also `readFileSync` in the same handler at `hub.ts:253`. | Use `Bun.spawn` with `await proc.exited` and `Promise.all` across projects; use `readFile` from `node:fs/promises`. |
| P-9 | `runDoctor` in `doctor.ts:402-1254` | major | clean code | One function is 852 lines. `doctor.ts` is 1270 lines with 12 top-level functions; the one that matters holds 26 checks inline. The file is the largest in the repo and `runDoctor` cannot be held in one head. | Split into one function per check returning a row, and have `runDoctor` map over a list of them. Pure refactor, covered by `doctor.test.ts` (1534 lines). |
| P-10 | `cli.ts:98` | major | input validation | `--port=abc` yields `NaN` (counterfactual: `parseArgs(["serve","--port=abc"]).port` returned `NaN`) while `--port abc` falls back to 4400, because line 97 uses `numberFlag` and line 98 uses bare `Number`. The function's own comment at `cli.ts:64-67` describes the NaN hang this causes. | `port = numberFlag(a.slice("--port=".length), port)`. Exact edit in MECHANICAL M-2. |
| P-11 | `config.ts:216-227`, `:230-298` | major | input validation, types | `pantry.config.json` is `JSON.parse`d with no guard and cast `as PantryConfig` (`:225`), and a `.ts` config is cast the same way (`:221`). A malformed file throws a raw `SyntaxError` with no file name. A wrong type (`"plansDir": 5`, `"docsDirs": "docs"`) throws `TypeError` deep inside `isAbsolute` or `.map` at `:233`/`:238`. Other repos' configs reach this through the hub (`mcp.ts:145`). | Wrap the parse in try/catch that rethrows `pantry.config.json is not valid JSON: <path>: <message>`, and validate each field's type (string, string array, boolean map) with a message naming the key. |
| P-12 | `app.ts:545-547`, `decisions-page.ts:214`, `hub.ts:288`, `mcp.ts:259`, `orchestrator.ts` claims file | major | readability (comment contradicts code) | Comments say the answer log is "the ONE channel" and "PANTRY's ONLY write". PANTRY also writes the theme file (`hub.ts:288`), claim files (`orchestrator.ts`), plan files via explainers and resume cards (`mcp.ts:259`, `:268`), hub registry, run reports and more. A security argument is built on that sentence. | Reword to "the only write a browser page can reach", and verify it stays true once P-3 is fixed. |
| P-13 | `app.ts:559-599` | minor | DRY, efficiency | Ten near-identical `if (path === "/x.js") return new Response(await bunRuntime.readFile(join(MODULE_DIR, "x.js")), ...)` routes, each re-reading the file on every request with no cache header. | One `Map<string,string>` of path to file and a loop; `Cache-Control: no-cache` plus an ETag, or read once at boot. |
| P-14 | `tools/package-smoke.test.ts:29`, `app.ts:461`, `proof/live.ts:84` | minor | error handling, tests | In the packed host with no `plans/` directory, `createPantryHandler` calls `fs.watch` on a missing path and the failure appears as an unhandled `ENOENT` in the test output. The test passes, so the failure is invisible to the gate. A user running `pantry` in a fresh project hits the same call. | Guard `app.ts:461` with `existsSync(plansDir)` and say "no plans directory, board is static" in the log, or create the folder; make the smoke test assert on stderr being free of `ENOENT`. |
| P-15 | `theme-sync.js:17`, `:25`, `:29` | minor | error handling | `catch {}` and `.catch(() => {})` swallow storage and fetch failures with no comment. Line 29 posts the theme as `text/plain` to the hub on purpose (no preflight), which is the same trick P-3 abuses. | Add the reason in a comment per catch; keep the `text/plain` post only for `/theme.json`, whose handler validates the allowed values (`hub.ts:287-288`). |
| P-16 | `hub.ts:51`, `orchestrator.ts:186`, `cli.ts:186` | minor | input validation | `pantry register --name ../../x` sets a project name that `claimsFile(home, name)` joins into a path (`claims/../../x.jsonl`). `--name` with no value becomes the string `"true"`. Owner-only CLI, so low impact. | In `registerProject`, reject names not matching `/^[A-Za-z0-9._-]+$/` or equal to `.`/`..`. |
| P-17 | `hub.ts:81` | minor | correctness (portability) | `projectFor` tests `abs.startsWith(p.path + "/")`. On Windows `resolve()` returns backslashes, so no project matches and every MCP tool answers "No registered PANTRY project". `worktreeMain` at `hub.ts:65` already handles `\\`, so Windows is meant to work. | Use `path.relative(p.path, abs)` and check it does not start with `..` and is not absolute. |
| P-18 | `mcp.ts:222` | minor | clean code | `name.startsWith("pantry_") && [...].includes(name)`: the first clause is dead. | Drop it. |
| P-19 | `mcp.ts:295` | minor | readability | `serverInfo.version` hard-coded `"0.1.0"`, duplicating `package.json`. | Read it from `package.json`. |
| P-20 | `mcp.ts:319` | minor | correctness | A JSON-RPC batch runs `Promise.all` over `handleRpc`, so two `pantry_claim` calls in one batch run concurrently. `serialized()` in `orchestrator.ts:196` covers it, but the answer reads are not serialized. | Run batch entries sequentially (`for ... await`). |
| P-21 | `hub.ts:210`, `:302` | minor | error handling, readability | `decodeURIComponent` on a malformed `/open/%` throws `URIError` out of the handler (500). `url.pathname === "/" ` carries a stray space before the paren. | try/catch to a 400; tidy the space. |
| P-22 | `orchestrator.ts:100` | minor | error handling | A torn or foreign claim line is skipped with no count, so a corrupted claims file looks like an empty one. | Count skipped lines and surface it in `pantry_claims` output. |
| P-23 | `pantry.css:136-144`, `pantry-map.js:21-26` | minor | DRY, design-system | The dark palette block is pasted twice (`pantry.css:136-139` and `:142-144`, same six repo colours), and `pantry-map.js` repeats four hex fallbacks (`#0b0b0b`, `#898781`, `#fcfcfb`, `#2a78d6`) that already exist as `--pantry-map-*` tokens. `session-client.ts:89` carries a hex fallback `#c58b2b` for a GRAIN token. | Define the dark values once under a shared selector; make the JS read the token and fail loud (console warning) when it is missing instead of a second palette. |
| P-24 | `hub-home.ts:416`, `report.ts:364-365` | minor | clean code, DRY | Inline `<script>` strings with copy-to-clipboard logic duplicated in TS template literals (also `pantry-decisions.js:158` has a third copy). | One `pantry-copy.js` served like the other client scripts. |
| P-25 | `answers.ts:209`, `home-page.ts:6` | minor | clean code | Unused parameter `env` (`isLoopbackRequest`) and unused import `nav`. | Remove both. Exact edits in MECHANICAL M-3, M-4. |
| P-26 | package-wide: ~116 files, about 26 `as`-cast clusters; `capture.ts` (2 `any`), `doctor.ts` (1 `any`) | minor | types | Very little `any` (3 in the runtime code), which is good. The `as` count is high in `design.ts`, `brief.ts`, `report.ts`, `orchestrator.ts`, `hub-home.ts`, `timeline.ts`, `brief-routes.ts`, `graph.ts` (each 44-80 mentions of ` as <Type>`, including prose). The ones at trust boundaries are the real risk: `config.ts:221`, `:225`, `app.ts:608`, `app.ts:613` (`body as never`), `mcp.ts:304`. | Replace the boundary casts with a validating function; leave the internal ones. |

### pantry test audit (dimension 8)

Production files with no test file of their own (heuristic: no `<name>.test.ts`; "referenced by" says
whether any other test names the module):

| file | lines | other tests that reference it |
|---|---|---|
| `runs-page.ts` | 179 | none |
| `map-page.ts` | 51 | none |
| `home-page.ts` | 134 | none |
| `artifact-opens.ts` | 38 | none |
| `theme-sync.js` | 31 | none (and it is the file with the red lint gate) |
| `brief-routes.ts` | 363 | 1 |
| `design-page.ts`, `control-page.ts`, `timeline-page.ts`, `usage-page.ts`, `chrome.ts`, `session-client.ts` | 278, 180, 141, 54, 148, 100 | 1 each |
| `pantry-review.js` (558), `pantry-map.js`, `pantry-decisions.js`, `pantry-review-client.js`, `pantry-cmdk.js`, `pantry-control.js` | | covered only through `app.test.ts` and similar route tests |

Findings:

| # | file:line | sev | dimension | problem | fix |
|---|---|---|---|---|---|
| P-27 | `mcp.ts:311` (`handleMcpRequest`) | major | tests | No test imports `handleMcpRequest` (`mcp.test.ts` imports `handleRpc` and `TOOLS` only). The transport, the batch path and the method guard are untested; P-3 and P-4 live exactly there. Delete `handleMcpRequest` and the suite stays green. | Add `mcp-transport.test.ts`: text/plain refused, foreign Origin refused, `null` body gives a JSON-RPC error, batch of two claims is ordered. |
| P-28 | `runs-page.ts`, `map-page.ts`, `home-page.ts`, `artifact-opens.ts`, `theme-sync.js` | minor | tests | Five production files have no test that names them. Whether `app.test.ts` renders the pages through the router could not be confirmed without reading 962 lines; the name search says no. | Add one render test per page asserting visible text, per AUDIT-STANDARD section 5. |
| P-29 | `app.test.ts` (962 lines), `doctor.test.ts` (1534 lines) | minor | tests | The two largest test files exercise one big handler and one 852-line function; failures will not localise. Not proven decoration. | Split alongside P-9. |

### pantry run-ledger and doctor flags (carried, not new)

The session-start doctor already reports: 47 of 113 run reports missing evidence, 116 commits since the
newest run report (2026-12-02), `merged-graph.json` older than the extraction, and 2 live sessions on 1
worktree. These are LOOP section 8 items and are not re-listed as findings. The tokensave graph for pantry
was last synced 16 days before this audit, so symbol queries were cross-checked with reads and greps.

### pantry per-dimension status

| Dimension | Status |
|---|---|
| 1 clean code | Findings: P-9, P-18, P-24, P-25, 3 `no-shadow` warnings |
| 2 DRY | Findings: P-13, P-23, P-24 |
| 3 design-system | Findings: P-23. Otherwise tokens are used: no inline `style="...color..."` in the page modules |
| 4 efficiency | Findings: P-8, P-13. Sync fs calls are concentrated in `doctor.ts` (11), `hub.ts` (9), `design.ts` (9), `certify.ts` (9); only the `hub.ts` ones sit in a request path |
| 5 error handling | Findings: P-4, P-5, P-6, P-14, P-15, P-21, P-22. About 16 empty catches in total; most carry an honest comment |
| 6 input validation | Findings: P-3, P-7, P-10, P-11, P-16. Clean: `/answers` (`decisions-page.ts:227-260`: loopback socket, JSON content type, byte cap, allowlisted log extension, symlink refusal), `_session/*` (`app.ts:604-622`), `previewTarget` (`preview.ts:49-68`) |
| 7 types | Findings: P-26. Three `any` in runtime code |
| 8 tests | Findings: P-27, P-28, P-29. 982 tests pass |
| 9 readability | Findings: P-12, P-19, P-21. File-header comments are consistently present and long; the comments are accurate except P-12 |

## 4. batch findings

Package facts: 18 source files, about 1,900 lines of TypeScript, 7 test files, version `0.3.0`, no
`dependencies` block, devDependencies `@playwright/test`, `bun-types`, `oxlint`, `typescript`.

| # | file:line | sev | dimension | problem | fix |
|---|---|---|---|---|---|
| B-1 | `render/render.ts:243`, `:239` (`transform` calls `render` calls `template` calls `transform`) | blocker | efficiency (unbounded loop), error handling | A component whose template contains its own tag recurses forever. Counterfactual: `a-b.html` containing `<a-b></a-b>`, `renderPage("<a-b></a-b>")` never returned and starved the event loop (the 3 s `setTimeout` guard never fired; the process had to be killed). Any typo in a template, or a cycle between two components, takes down a dev server or a static export with no message. | Thread a `depth` counter and a `chain: string[]` through `render` and `transform`; throw `Error("component cycle: a-b > c-d > a-b")` at depth 32 or on repeat. Add a test with a self-including and a mutually-including component. |
| B-2 | `assets/style-bundle.ts:24` | blocker | error handling (silent leak) | Each file is prefixed with `/* ${f} */` where `f` is the absolute path. Counterfactual: the served bundle's first line was `/* /private/tmp/claude-501/.../b/c/a-b.css */`. In production this publishes the build machine's directory layout and username in the public stylesheet. The export copies it verbatim. | Use `relative(root, f)` (the matching root for each file) or drop the banner when `process.env.NODE_ENV === "production"`. Exact edit in MECHANICAL M-5. |
| B-3 | `http/pages.ts:42`, `:43` | major | error handling | `out.replace("</head>", injectBeforeHeadEnd + "</head>")` uses a string replacement, so `$&`, `` $` ``, `$'` and `$$` in the injected markup are interpreted. Counterfactual: injecting `<script>var a='$&';</script>` produced `<script>var a='</head>';</script>`. `render.ts:253` already documents this exact trap and uses a function replacer. | Use `out.replace("</head>", () => injectBeforeHeadEnd + "</head>")`, same for `</body>`. Exact edit in MECHANICAL M-6. |
| B-4 | `export/export.ts:109` | major | input validation (destructive write) | `rm(dist, { recursive: true, force: true })` runs on `cfg.distDir` with no check. `distDir: "."`, `"/"` or the repo root wipes it. | Refuse when `dist` equals `process.cwd()`, the filesystem root, `homedir()`, or an ancestor of `cwd`; require the basename to be non-empty. |
| B-5 | `export/export.ts:118`, `:135`, `:164` | major | error handling | `fetch(...)` has no timeout or `AbortSignal`. A route that never answers hangs the export. Also `exportSite` returns normally when pages fail (`:119`, `:136`, `:165`); only the caller's later `report.pages.filter(p => !p.ok)` (portfolio `tools/export.ts`) turns that into an exit code. A second consumer that forgets the check ships a partial site. | `AbortSignal.timeout(cfg.timeoutMs ?? 30_000)`; add `report.ok` (all pages and data routes ok) so the contract states the failure instead of relying on callers. |
| B-6 | `export/export.ts:103-210` | minor | clean code, atomicity | `exportSite` is a 108-line function doing five jobs (pages, data routes, modules, assets, dead-link check) with the same try/catch shape three times. | Extract `exportPages`, `exportDataRoutes`, `exportModules`, `findDeadLinks`; share one `fetchOk` helper. |
| B-7 | `audit/audit.ts:13`, `package.json:29` | major | docs vs code (dependency claim) | The package ships `audit/` (listed in `files` and `exports`) and `audit.ts` imports `@playwright/test`, which is only a devDependency and is not declared as a peer. A consumer importing `@tjakoen/batch/audit/audit.ts` fails with a module-not-found. `ARCHITECTURE.md:104` says "zero runtime dependencies (only Node-builtin `fs`/`path`...)". | Declare `@playwright/test` as an optional `peerDependency` with `peerDependenciesMeta.optional`, and say so in ARCHITECTURE. Decision for Tjakoen: or move `audit/` out of the published surface. |
| B-8 | `audit/audit.ts:118-127` | major | error handling | `chromium.launch()` and `browser.close()` have no `try/finally`. If `launch` throws (browsers not installed) the error is raw; if a page throws outside `auditPage`'s catch, Chromium leaks. | `try { ... } finally { await browser.close() }`, and catch the launch error with an actionable message ("run `bunx playwright install chromium`"). |
| B-9 | `audit/audit.ts:136`, `:138-153` | minor | readability, dead code | `endpointLine` is declared and never used (the one lint warning), and the `renderTables` doc comment promises "plus an endpoints list" but the function renders no endpoints, so probed endpoint statuses never reach the report. The comment contradicts the code. | Either render `report.endpoints` with `endpointLine` or delete the helper and fix the comment. |
| B-10 | `audit/audit.ts:61-83` | minor | types | Six `any` (`document`, `performance`, `qa`, `q`, `res`, attribute list) plus `r.perf!` at `:125`. The `globalThis as unknown as` casts exist to keep a non-DOM tsconfig green. | Add `/// <reference lib="dom" />` in this one file and type the callback; drop the casts. |
| B-11 | `audit/audit.ts:57`, `:130` | minor | error handling, tests | `waitForTimeout(200)` is a hard-coded sleep; the endpoint `fetch` has no timeout and its catch records `0`, indistinguishable from "refused". No test file exists for `audit/`. | Wait on `networkidle` or a stated signal; time-box the fetch; add a test against a tiny local server (Playwright is already a devDependency). |
| B-12 | `http/stream.ts:36-57` | major | efficiency (unbounded), input validation | `subscribe(sessionId)` takes any string and grows `sessions` without a cap on sessions or on controllers per session. The portfolio route passes `url.searchParams.get("session")` straight in (pantry does the same at `app.ts:625`). One client can open thousands of streams under random ids. There is also no keep-alive frame, so a proxy with an idle timeout drops quiet streams. | Cap total subscribers (for example 500) and per-session (for example 8), return 429 over the cap, validate `sessionId` against `/^[\w-]{1,64}$/`, and send `: ping` every 25 s. |
| B-13 | `http/stream.ts:32` | minor | error handling | On a failed enqueue the controller is removed from the set but an emptied set stays in `sessions`; only `cancel` deletes empty sets. Slow leak for tabs that die without cancel. Also `Connection: keep-alive` (`:63`) is a hop-by-hop header that is invalid under HTTP/2. | Delete the set when it empties in `emit`; drop the `Connection` header. |
| B-14 | `http/static.ts:9-28`, `:38` | major | error handling (silent wrong answer) | Unknown extensions fall back to `text/html` (the file's own comment says why that is wrong). Counterfactual: `site.webmanifest` served as `text/html`. Missing types include `.webmanifest`, `.wasm`, `.map`, `.mp4`, `.webm`, `.mp3`, `.ttf`, `.otf`, `.md`, `.csv`. The portfolio has two open PWA-related plans (`adopt-grain-native-pwa-v1`), where a manifest with the wrong type is ignored by the browser. | Add the missing types; for any unknown extension respond `application/octet-stream` and `X-Content-Type-Options: nosniff` instead of HTML. |
| B-15 | `http/static.ts:34-36`, `http/modules.ts:100` | minor | input validation | The containment guard compares resolved strings, not real paths. A symlink inside a root that points outside it is served. There is also no percent-decoding, so a file named with a space or a non-ASCII character cannot be reached. | `realpath` both sides before comparing (cache the root's), and `decodeURIComponent` the pathname inside a try/catch (400 on failure). |
| B-16 | `http/static.ts:39`, `:38` | minor | efficiency | Whole file read into memory per request, no `Cache-Control`, no `ETag`, no `Content-Length`, no charset on text types (`text/css`, `text/plain`, `application/json` go out without `; charset=utf-8`, so `llms.txt` with non-ASCII text can render as mojibake). | Add `; charset=utf-8` to the text types; return `Bun.file(path)` (streams, sets length and type) and an `ETag` from mtime and size. |
| B-17 | `render/render.ts:145`, `:111`, `:194`, `:225`; `http/modules.ts:56`, `:86`; `http/sitemap.ts:7`; `assets/style-bundle.ts:3` | major | docs vs code (native-web and port claim) | ARCHITECTURE section 1.3 and 7 describe a `Runtime` port that isolates the platform. In code the port has two methods (`fileExists`, `readFile`) and is bypassed: `render.ts:145` calls `Bun.file(...)` right under a comment that says "platform seam"; `render.ts`, `sitemap.ts` and `style-bundle.ts` use `readdirSync` directly; the composition engine itself is built on Bun's `HTMLRewriter` (not available in Node), and `modules.ts` on `Bun.Transpiler`. BATCH is a Bun framework with a port that covers about a third of its platform use. | Pick one: (a) widen `Runtime` with `readDir` and `readText` and route the four callers through it, or (b) state in ARCHITECTURE section 1.3 that BATCH is Bun-only and the port exists for tests. Option (b) is one paragraph and matches the code. |
| B-18 | `render/render.ts:253` | minor | efficiency | Placeholders are substituted with one `html.replace` per slot, so a page with k component instances does k full-string passes (quadratic in output size for a long `each` list). Child output containing the literal text `<!--slot:N-->` would also be re-substituted by a later pass. | Build the output in one pass with a single regex `/<!--slot:(\d+)-->/g` and a function replacer reading `parts[i]`. |
| B-19 | `render/render.ts:131` | minor | input validation | Component names come from file names and are joined into `new RegExp(...)` unescaped. A file `b-card.v2.html` makes `.` match any character, and `b-x(.html` makes the constructor throw at startup. | Escape each name with `n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")` and warn on names outside `/^[a-z][\w]*(-[\w]+)+$/`. |
| B-20 | `render/render.ts:73`, `:188`, `:257`, `:265`, `:196`, `:203`, `:212`, `:145` | minor | types | Four `any` (`resolvePath` obj, `transform` data, `render` data, `renderPage` data) and four non-null `!`. | `unknown` for data with `resolvePath` narrowing; guard the `getAttribute` calls. |
| B-21 | `http/llms.ts:33`, `:39` | minor | input validation | `summary`, link titles and notes are interpolated unescaped. A newline in `summary` ends the blockquote; a `]` in a title breaks the link. Inputs are host-supplied, so this is minor. | Collapse whitespace in `summary`, `title` and `note`; escape `[` and `]` in titles. |
| B-22 | `http/sitemap.ts:30`, `:44` | minor | input validation | Routes are not percent-encoded in `<loc>`; only XML-escaped. A route with a space or non-ASCII produces an invalid sitemap entry. No `lastmod`. | `encodeURI(p)` before `escXml`. |
| B-23 | `platform/watch.ts:5-13` | minor | error handling | `watch()` throws `ENOENT` when `dir` is missing (the same failure pantry's smoke test logs, P-14); the watcher handle is not returned, so it cannot be closed; an exception inside `onChange` runs in a timer and crashes the dev server. | Return `{ close }`, check `existsSync(dir)`, wrap `onChange` in try/catch. |
| B-24 | `assets/style-bundle.ts:18-27` | minor | efficiency | No in-flight dedupe: two concurrent first requests both walk the tree and read every file. `refresh()` during a build can store a stale result. | Cache the promise, not the string. |
| B-25 | `http/modules.ts:89`, `:104-109` | minor | efficiency, error handling | The transpile cache is unbounded and only cleared by `refresh()`. A non-client-safe module is answered with HTTP 200 and a throwing script (deliberate and documented), so a monitor sees success. | Bound the map or key it by file mtime; consider status 422 with the same body. |
| B-26 | `package.json:4` | minor | readability (docs vs code) | The description says "Bun · Addressable · TypeScript · CSS · htmx". BATCH neither ships nor requires htmx; the only trace in code is the `hx-*` entries in `URL_ATTRS` (`render.ts:92`). | Reword to "...CSS · works with htmx" or drop htmx from the description. |
| B-27 | `export/export.ts` vs published `@tjakoen/batch@0.3.0` | minor | alignment | The working tree has an unreleased behaviour change at the same version number: `copyAssetDir` now takes `warn` and reports unreadable asset directories (`export.ts:75-81`, `:178`), while the installed `0.3.0` in both `tjakoen.github.io/node_modules/@tjakoen/batch` and `pantry/node_modules/@tjakoen/batch` still logs `! asset dir not found`. Same version, two behaviours. | Bump to `0.3.1` and publish, or revert the change until release. |

### batch test audit (dimension 8)

Production files with no test that names them:

| file | lines | note |
|---|---|---|
| `audit/audit.ts` | 153 | no test at all |
| `http/stream.ts` | 78 | no test; the SSE hub is the stack's push channel (B-12, B-13 live here) |
| `assets/style-bundle.ts` | 32 | no test (B-2, B-24 live here) |
| `http/validate.ts`, `http/errors.ts` | 9, 7 | no test; trivial |
| `platform/watch.ts` | 13 | no test (B-23) |
| `http/sitemap.ts` | 51 | only touched through `export/export.test.ts` |

| # | file:line | sev | dimension | problem | fix |
|---|---|---|---|---|---|
| B-28 | `http/stream.ts`, `assets/style-bundle.ts`, `audit/audit.ts` | major | tests | Delete any of these three files' behaviour and the batch suite stays green (63 pass). They are exported, published subpaths. | Add `stream.test.ts` (subscribe gets `ready`, push reaches only its session, cancel removes it, cap refuses), `style-bundle.test.ts` (banner has no absolute path, refresh clears), `audit.test.ts` (against a local page). |
| B-29 | `render/render.test.ts` | minor | tests | 138 lines for a 272-line engine with six distinct behaviours (props, each, data, strip, URL guard, missing). No test for cycles, for `templates` precedence, or for `safeAttr` on `hx-*`. | Add the cycle test from B-1, and one test per URL attribute class in `URL_ATTRS`. |

### batch native-web adherence

**What holds.** No `dependencies` block. No stylesheet. No client framework. No bundler: TypeScript is
transpiled on request (`modules.ts`) and HTML is composed server-side. The export is a projection of the
running server, not a second renderer (`export.ts:118` fetches over HTTP). The binding vocabulary is
attributes on real HTML (`data-field`, `data-bind-*`, `each`, `prop-*`), so a template is valid HTML.
`stripHtmlComments` carves out raw-text elements correctly. `safeAttr` blocks `javascript:` and `data:`
in URL attributes (including `hx-*`).

**What the docs overstate.**

| Claim (source) | Code reality | Finding |
|---|---|---|
| Zero runtime dependencies, "only Node-builtin `fs`/`path`" (`ARCHITECTURE.md:104`) | `audit/audit.ts:13` imports `@playwright/test`; `render.ts` needs Bun's `HTMLRewriter`; `modules.ts` needs `Bun.Transpiler` | B-7, B-17 |
| A runtime port isolates the platform (ARCHITECTURE sections 1.3, 7) | Port has two methods and four files bypass it | B-17 |
| "htmx" in the package description | No htmx in the package | B-26 |
| Generic audit renders "plus an endpoints list" (`audit.ts:138`) | Not rendered | B-9 |

**Dependencies pulled** (installed, from `bun.lock` and `package.json`): runtime none. Dev: `@playwright/test`
^1.61.1, `bun-types`, `oxlint` 1.77.0, `typescript`. Verdict: as platform-native as claimed for the browser
side (no client JS shipped by BATCH itself); on the server side it is Bun-native and says so only in part.

**Capabilities listed in docs but not found in batch code** (ARCHITECTURE sections 3 to 8 describe the whole
former `/project` tree: domain, in-memory repository, SQL and REST repositories, services, view models,
`item-*.ts`, `routes.ts`, `server.ts`, `interaction-layer.ts`, `ai-routes.ts`, `reasoner.ts`, `contract.ts`,
`manifest.ts`, `catalog.ts`). None of those are in the batch repo; the doc says the app and GRAIN own
them now (section 3 update note), but the file tree and sections 5, 6, 8 still read as BATCH content. Also
section 11.3 (page transitions) describes `@view-transition` CSS, which BATCH cannot ship (it ships no
CSS), so it is a GRAIN capability documented under BATCH.

**Shipped in code but missing from docs** (`grep` of ARCHITECTURE.md and CONVENTIONS.md, zero hits each):

| symbol | where | note |
|---|---|---|
| `stripComments` option and `stripHtmlComments()` | `render/render.ts:27`, `:61` | shipped in `0.3.0`, only documented in the code comment and the plan |
| `allowBareImports` option | `http/modules.ts` (`makeModuleServer` opts) | changes the client-safe boundary, which section 19.2 calls "the whole safety story" |
| `renderTables()` | `audit/audit.ts:140` | |
| `scanModuleImports()` | `export/rewrite.ts` | used by `moduleEntries` freezing |
| `rewriteOrigin()` | `export/rewrite.ts:104` | the portfolio imports it directly (`tools/export.ts`) |
| `audit.ts` as a file | the layout lists no `audit/` directory entry | |

## 5. Contract between pantry/batch and the portfolio repo

| Check | Method | Result |
|---|---|---|
| Does the portfolio import anything from `@tjakoen/batch` that no longer exists? | Script scans every `.ts/.tsx/.js/.mjs` in `tjakoen.github.io` and `pantry` (skipping `node_modules`, `.agents`, `.claude`) for `import {..} from "@tjakoen/batch/<path>"`, checks the module file exists in `batch/` and each named export is declared there | `contract scan done`, 0 `MISSING MODULE`, 0 `MISSING EXPORT`. 16 distinct import sites across 13 batch modules (stream x3, sitemap x2, llms x2, rewrite x2, render, watch, bun-runtime, static, pages, modules, export, audit, style-bundle) |
| Does the portfolio import `@tjakoen/pantry`? | same scan | No import. The portfolio depends on pantry only through the CLI, the hub and `pantry.config.json` |
| Does pantry import batch the right way? | `AUDIT.md` pantry check 5 and the scan | Yes, as a package; `@tjakoen/batch ^0.3.0` |
| Is the installed batch the same as the sibling working copy? | `diff -rq` over source files | Differs only in `export/export.ts` and its test (B-27) |
| Does the portfolio guard against a partial export? | `tools/export.ts` after `exportSite` | Yes (`report.pages.filter(p => !p.ok)`), but only because the portfolio does; B-5 |
| Does pantry's pin of the portfolio resolve? | `package.json` | `github:tjakoen/tjakoen.github.io#aa9334d`, a seven-character sha; not verified against the portfolio's current HEAD, so it may lag |

The scan checks exported names by a regex over `export function|const|class|interface|type|enum` and
`export { ... }`, so a re-export through `export *` would pass without being named. It does not check
call signatures.

## 6. batch per-dimension status

| Dimension | Status |
|---|---|
| 1 clean code | Findings: B-6, B-9. Files are small (largest 272 lines) |
| 2 DRY | Clean for logic. Two near-duplicates worth noting: the recursive directory walk in `render.ts:110`, `sitemap.ts:13`, `style-bundle.ts:10` (three copies of the same `readdirSync` walk) |
| 3 design-system | Clean by construction: batch ships no CSS (runbook 6 green). The audit's own markdown tables carry no tokens |
| 4 efficiency | Findings: B-1, B-16, B-18, B-24, B-25 |
| 5 error handling | Findings: B-1, B-2, B-3, B-5, B-8, B-11, B-13, B-14, B-23. Most catches report something |
| 6 input validation | Findings: B-4, B-12, B-15, B-19, B-21, B-22. `modules.ts` containment and extension allowlist (`:100-101`) and `static.ts` containment are the good examples |
| 7 types | Findings: B-10, B-20. `bun run check` green |
| 8 tests | Findings: B-28, B-29. 63 pass; three published files unprotected |
| 9 readability | Findings: B-9, B-26. File headers are present and accurate; `render.ts` comments are unusually good |

## 7. MECHANICAL (exact fixes, no judgement)

All paths are relative to the named repo. Apply in the fix wave; none was applied here.

**M-1** `pantry/theme-sync.js`, lines 18 and 19 (clears the two lint errors, P-1):

```
old:
      try { v ? localStorage.setItem(key, v) : localStorage.removeItem(key); } catch {}
      v ? html.setAttribute(attr, v) : html.removeAttribute(attr);
new:
      try { if (v) localStorage.setItem(key, v); else localStorage.removeItem(key); } catch { /* storage blocked: the attribute below still applies */ }
      if (v) html.setAttribute(attr, v); else html.removeAttribute(attr);
```

**M-2** `pantry/cli.ts:98` (P-10):

```
old:    if (a.startsWith("--port=")) { port = Number(a.slice("--port=".length)); continue; }
new:    if (a.startsWith("--port=")) { port = numberFlag(a.slice("--port=".length), port); continue; }
```

**M-3** `pantry/home-page.ts:6`: remove the unused `nav` from the import list (P-25).

**M-4** `pantry/answers.ts:209`: change the signature to `export function isLoopbackRequest(address: string | null | undefined): boolean` and drop the unused `env` parameter and its default (P-25). Check callers pass one argument (`rg "isLoopbackRequest\("`).

**M-5** `batch/assets/style-bundle.ts:21-24` (B-2):

```
old:
    for (const root of ([] as string[]).concat(componentsDir)) collect(root, files);   // one or many roots
    files.sort();   // deterministic order across hosts
    const parts = await Promise.all(files.map(f =>
      rt.readFile(f).then(s => `/* ${f} */\n${s}`)));
new:
    const roots = ([] as string[]).concat(componentsDir);                               // one or many roots
    for (const root of roots) collect(root, files);
    files.sort();   // deterministic order across hosts
    const label = (f: string) => relative(roots.find((r) => f.startsWith(r)) ?? "", f);   // never an absolute path: this CSS is public
    const parts = await Promise.all(files.map(f =>
      rt.readFile(f).then(s => `/* ${label(f)} */\n${s}`)));
```

and change the import to `import { join, relative } from "node:path";`.

**M-6** `batch/http/pages.ts:42-43` (B-3):

```
old:
      if (injectBeforeHeadEnd && out.includes("</head>")) out = out.replace("</head>", injectBeforeHeadEnd + "</head>");
      if (injectBeforeBodyEnd && out.includes("</body>")) out = out.replace("</body>", injectBeforeBodyEnd + "</body>");
new:
      if (injectBeforeHeadEnd && out.includes("</head>")) out = out.replace("</head>", () => injectBeforeHeadEnd + "</head>");
      if (injectBeforeBodyEnd && out.includes("</body>")) out = out.replace("</body>", () => injectBeforeBodyEnd + "</body>");
```

Add a `pages.test.ts` case that injects a string containing `$&` and asserts it appears verbatim.

**M-7** `batch/http/static.ts:9-28` (B-14): add to `TYPES`: `".webmanifest": "application/manifest+json"`, `".wasm": "application/wasm"`, `".map": "application/json"`, `".mp4": "video/mp4"`, `".webm": "video/webm"`, `".mp3": "audio/mpeg"`, `".ttf": "font/ttf"`, `".otf": "font/otf"`, `".md": "text/markdown; charset=utf-8"`, `".csv": "text/csv; charset=utf-8"`; and change line 38 to `TYPES[extname(path).toLowerCase()] ?? "application/octet-stream"`. Add `; charset=utf-8` to `.css`, `.js`, `.mjs`, `.json`, `.txt`, `.xml`, `.html`, `.svg`.

**M-8** `pantry/mcp.ts:222` (P-18): `if (name.startsWith("pantry_") && [...].includes(name))` becomes `if (["pantry_next", "pantry_claim", "pantry_heartbeat", "pantry_release", "pantry_claims"].includes(name))`.

**M-9** the 21 `unicorn(no-array-sort)` warnings across both repos (pantry: `artifacts-page.ts:130`, `:204`, `activity.ts:143-157`, `session-door.ts:107`, `mcp.ts:166`, `orchestrator.ts:163`, `:303`, `retrieval.ts:76`, `design.ts:90`, `:363`, `decisions.ts:170`, `chrome.ts:24`, `:36`, `sessions.ts:391`, `answers.ts:351`; batch: `http/sitemap.ts:35`, `export/export.ts:203`): replace `.sort(` with `.toSorted(` where the array is not relied upon being mutated in place. Check each; `activity.ts` and `orchestrator.ts` may sort in place on purpose.

**M-10** `batch/package.json:4` (B-26): drop `· htmx` from `description` or reword it.

## 8. Not covered, named

- **Most of pantry's 116 source files were not read line by line.** Read in full or in the relevant
  region: `mcp.ts`, `hub.ts` (165-314), `app.ts` (540-650), `decisions-page.ts` (205-260), `answers.ts`
  (195-300), `config.ts` (205-330), `cli.ts` (60-250), `theme-sync.js`. Not read: `sessions.ts`
  (795), `capture.ts` (673), `preview.ts` (579, only the head comments), `graph.ts`, `skills.ts`, `runs.ts`,
  `design.ts`, `timeline.ts`, `brief.ts`, `report.ts`, `hooks.ts`, `init.ts`, `certify.ts`, `deps.ts`,
  `usage.ts`, `opencode-usage.ts`, `hub-sync.ts`, `hub-ensure.ts`, `cloud-hook.ts`, `owner.ts`, the Tauri
  desktop app under `app/` and `claude-plugin/`. The empty-catch, `any`, `JSON.parse` and sync-fs counts
  came from a regex pass over those files, not a read, so P-26 and the dimension-4 line are weaker than the
  rest.
- **The `as`-cast counts in P-26 are inflated** by the word "as" in prose; they rank files, they do not count
  casts.
- **Test quality was judged by names and structure**, not by deleting each feature and re-running. Only
  the `handleMcpRequest` claim (P-27) and the `audit.ts`, `stream.ts`, `style-bundle.ts` claims (B-28) were
  checked by searching every test file for the name.
- **tokensave for pantry was 16 days stale** (the tool said so), so it was used only to locate
  `recordAnswerRequest`. Graphify and `pantry_read map` were not used: the questions were about specific
  trust boundaries, which a direct read answered faster.
- **No browser or desktop run.** Nothing was rendered; the page modules (`*-page.ts`) were not viewed.
  The Tauri app, hooks wiring and `claude-plugin/` were not exercised.
- **The portfolio-side use of batch's output was not audited** beyond the import contract (lane scope
  was pantry and batch only). In particular the claim that the portfolio's `/stream` route passes the
  session query straight to `createStream().subscribe` (B-12) was inferred from pantry's `app.ts:625` and
  the batch API, and not checked in the portfolio's own `server.ts`.
- **P-17 (Windows path matching) was not run on Windows.** It is read from the code.
- **The MCP cross-origin counterfactual (P-3) was run in-process** against `handleMcpRequest` with a stub
  registry and the read-only `pantry_projects` tool, not against a live hub and not with a real browser.
  It proves the missing check; it does not prove a browser would send the request.
- **B-1 hang** was reproduced once with a one-file fixture and killed by hand.
- Dependencies were not audited for CVEs (`bun audit` not run).
