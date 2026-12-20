---
name: bug
description: Fix a bug with a red test first. Use when the user reports something broken, throwing, failing, wrong or slow.
---

# Bug

Redact secrets in every command and output you show: write `<REDACTED>`.

## 1. Pin the symptom
Expected vs actual, how to trigger it, since when, how often. Ask for what you cannot find (logs, input, environment). Check `docs/learnings.md` and `AGENTS.md` Traps for this area.

## 2. Build a red loop
One command that fails because of this bug, run at least once, output shown. In order of preference:
1. A failing test at the closest public seam.
2. A script (curl, CLI with a fixture input) that asserts on the symptom.
3. A throwaway harness that calls the failing code path directly.

Flaky bug: raise the reproduction rate (loop it, pin time and seeds) until the loop is reliable. No loop after real effort: stop, list what you tried, ask the human for access or a captured artifact. Do not guess fixes without a loop.

## 3. Find the cause
Form 2 or 3 hypotheses, each with a check that would rule it out. Run the cheapest check first. Narrow by bisecting inputs, code paths or commits (`git bisect run`). Write down the root cause in one sentence: why it happened, not where.

## 4. Fix
Smallest change that addresses the root cause, not the symptom. Legacy code: characterization tests around the area before changing it. If the fix needs a design change, show it to the human first.

## 5. Prove it
- The red loop is now green. Keep the test as a regression test.
- Revert the fix on purpose: the test fails again. Restore it.
- `bash .agents/verify.sh`, cite the exit code.
- Remove temporary logging and harnesses.

## 6. Close
- Report: symptom, root cause, fix, evidence, what you did not verify.
- If this kind of bug can recur: prefer a test, lint rule or hook; otherwise one line in `AGENTS.md` Traps.
- One line in `docs/learnings.md` with evidence.
- Security or data-loss bug: status `Needs your decision`, the human reviews the diff.
