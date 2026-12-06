#!/usr/bin/env bash
# PreToolUse on Bash: when the command is a `git commit`, say which portfolio surfaces have fallen
# behind the work (the desk feed, the "what shipped" letter, the calendar, plans, analytics, the
# résumé data) and point at the portfolio-freshness skill that updates them. It never blocks a commit:
# stale content is a reason to update the page in the same change, not a reason to lose the commit.
# Silent when nothing is stale, when the command is not a commit, or when bun or jq is missing.
# The check itself is tools/portfolio-freshness.ts.
set -uo pipefail
command -v bun >/dev/null 2>&1 || exit 0
command -v jq >/dev/null 2>&1 || exit 0
cmd="$(jq -r '.tool_input.command // empty' 2>/dev/null)"
case "$cmd" in *"git commit"*) ;; *) exit 0 ;; esac
root="$(git rev-parse --show-toplevel 2>/dev/null || pwd)"
[ -f "$root/tools/portfolio-freshness.ts" ] || exit 0
out="$(cd "$root" && bun tools/portfolio-freshness.ts --hook 2>/dev/null)"
[ -n "$out" ] || exit 0
jq -n --arg c "$out
Before committing, decide per surface: update it in this commit, or name it in the commit body as left stale on purpose." \
  '{hookSpecificOutput:{hookEventName:"PreToolUse",additionalContext:$c}}'
exit 0
