---
title: BUILD-TEST.md — build a change together with its tests
summary: The order of work for building a change with its tests in a repo that already has a test runner - learn how the repo tests, test first when the shape is known, run every gate, and report the real counts.
when: >
  Read this BEFORE building, adding or fixing something that needs tests, or before writing tests for
  existing code, in any repo that already has a test runner. It owns the order of work and what the
  report must say; each repo owns its own commands. Don't skip because the change is small - a test that
  never failed proves nothing, and a partial run reported as a pass is the failure this exists to stop.
---

# Build with tests

A change is not built until a test says it works and the repo's own gates agree. This standard is the
order of work. It does not name a framework, because every repo already has one.

## Learn how the repo tests

Read the repo's instruction file (CLAUDE.md or AGENTS.md) and its scripts. Find the unit runner, the end-to-end runner,
the lint and typecheck gates, and where tests sit beside code. Find the tests that already cover what the
change will touch. Match the repo's file naming, helpers and fixtures. Do not add a framework.

## Say what done means

State the behaviour in one or two lines and the test that will prove it. If the request has no observable
behaviour to test, say so and ask what would count.

## Test first when the shape is known

Write the test, run it, and watch it fail for the right reason. Then write the least code that makes it
pass. When the shape is not known yet, build first and add the test before calling the change done.

A test that never failed proves nothing. When adding tests to existing code, break the code briefly, or
assert a wrong value once, and see the test notice.

Cover the edge the change adds, and the case that motivated the work, not only the happy path. Keep tests
deterministic: no network, clock or ordering dependence unless the repo's end-to-end layer owns it.

## Run the gates

Run the smallest relevant test first, then the repo's full set: lint, typecheck, unit and, when routes or
interfaces changed, end-to-end. Run long commands in the background. A failure that also reproduces on the
parent commit is reported as pre-existing and is not fixed in the same change unless asked.

## Report

Open with whether the gates are green. List each test added and what it proves, each gate run with its real
counts (passed, failed, skipped), and anything not exercised and why. A partial run is reported as partial,
never as a pass. Commit only when asked, following COMMIT-STANDARD, and push only on the owner's say.
