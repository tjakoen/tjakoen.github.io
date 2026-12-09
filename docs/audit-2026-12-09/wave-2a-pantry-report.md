# Wave 2a: pantry fixes (2026-12-09)

Two local commits on `main` in pantry, author Tjakoen Stolk, nothing pushed:

- `822eaa3` 🔒 Guard the hub's browser-reachable POST routes and harden MCP
- `b061826` 🐛 Clear the red lint gate and validate port and config input

## Fixed

| Row | What changed | Failed first? |
|---|---|---|
| P-1 | `theme-sync.js` ternary statements became if/else; `bun run lint` now has 0 errors. Five more `no-unsafe-optional-chaining` errors in `mcp.test.ts`, missed by the audit, were fixed too. | Lint showed 7 errors before |
| P-3, P-7 | New `loopback-guard.ts`: non-loopback Origin or Host refused (403) and non-JSON body refused (415) on `POST /mcp`; Origin and Host refused on `POST /launch`. `/theme.json` CORS reuses the same Origin test. | `mcp-transport.test.ts` and `hub-guard.test.ts`: 9 failed, then 0 failed |
| P-4 | `null`, number, string and empty-batch bodies give JSON-RPC -32600 (400); a throwing tool gives -32603 with its id. | same run |
| P-5 | `pantry_release` with half a card replies `explainer: skipped: missing ...` or `card: skipped: missing ...`. | 2 failed, then passed |
| P-6 | `unreadAnswers` returns `answersNote: "answers unavailable: <message>"` and logs; `unreadAnswerIds` logs. | 1 failed, then passed |
| P-8 | `/report` reads git logs with `Bun.spawn` and claim files with `readFile`, no `spawnSync`. | no test: not unit-testable without a timing harness |
| P-10 | `--port=` uses `numberFlag`. | failed against HEAD `cli.ts`, passed after |
| P-11 | `validateConfig` names the file and key for invalid JSON, non-object config, non-string path keys, bad `docsDirs` and `surfaces`. | 4 failed, then passed |
| P-12 | Comments in `app.ts` and `decisions-page.ts` now say the answer log is the only route that writes it, and name the other writes. | comment only |
| P-18 | Dead `startsWith("pantry_")` clause removed. | covered by existing tests |
| P-20 | JSON-RPC batch runs entries in order. | `mcp-transport.test.ts` batch-order test |
| P-21 | Malformed `/open/%` gives 400; stray space removed. | not tested |
| P-25 (nav) | Unused `nav` import removed. | lint |
| P-27 | `mcp-transport.test.ts` covers `handleMcpRequest`: text/plain, foreign Origin and Host, loopback and no-Origin pass, bad bodies, throwing tool, batch order, 202, 405. | n/a |

## Deferred

- **P-9** (split the 852-line `runDoctor`): refactor of the largest function, done last and only if all else is green. All else is green, but it was not started in this wave; it needs its own pass behind `doctor.test.ts` with a before and after diff of the doctor output.
- **P-2** (Co-Authored-By history): the owner's history rewrite session handles it.
- **M-4** (`isLoopbackRequest` env parameter): `hub.test.ts` passes an `env` argument on purpose to assert it is ignored, so removing the parameter changes a test's meaning. Left for a judgment call.
- **M-9** (21 `no-array-sort` warnings): each needs a check that the sort is not relied on in place.
- **P-13 to P-17, P-19, P-22 to P-24, P-26, P-28, P-29**: judgment, design or larger tests; not touched.
- **P-14**: not touched. `app.ts:461` watch guard still pending.

## Gate output (last lines, verbatim)

```
$ bun run check
$ tsc --noEmit

$ bun test
 1004 pass
 0 fail
 2649 expect() calls
Ran 1004 tests across 51 files. [31.65s]

$ bun run lint     -> 0 lines containing " error " (warnings only)

$ bun cli.ts check
19 pages, 0 problems
OK

$ bun test tools/package-smoke.test.ts
 1 pass
 0 fail
```

`loopback-guard.ts` was added to the `files` allowlist in `package.json`, so the package smoke test covers it.

Note: the first run of `hub-guard.test.ts` before the fix reached `openPantry` once, because the unguarded `/launch` answered. That opened the desktop app on the test machine and changed nothing else.
