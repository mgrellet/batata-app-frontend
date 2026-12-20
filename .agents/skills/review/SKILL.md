---
name: review
description: Review a diff (since a commit, branch or uncommitted work) or audit existing code, at a depth set by risk. Use when the user asks for a review or audit, or at the end of build and bug.
---

# Review

## 1. Scope
- **Diff**: `git diff --merge-base <base>` plus untracked files (`git ls-files --others --exclude-standard`). No base given: uncommitted work, else ask.
- **Audit**: the folder or module the human names. Read `docs/map.md` if it exists.
- Find the spec: the active `docs/features/*` doc, the ticket, or ask. No spec: skip the spec lens and say so.

## 2. Depth by risk
| Depth | When | How |
|---|---|---|
| Light | Small, low risk | Read your own diff with the checklists below |
| Standard | Medium | Spec lens, then quality lens |
| Deep | Risk escalators (auth, money, personal data, migrations, uploads, new deps, public interfaces) | A subagent with fresh context runs all lenses; the human reviews the diff |

## 3. Lenses, in this order
1. **Spec**: every acceptance criterion is met and has a test; nothing out of scope slipped in.
2. **Correctness**: edge cases, error paths, null and empty inputs, concurrency, time zones, off-by-one.
3. **Tests**: they test behavior at public seams; they fail without the change (revert and check if in doubt); no tautological asserts; no weakened or deleted tests.
4. **Simplicity**: dead code, duplication, speculative generality, shallow wrappers, unclear names, unrelated changes. Terms match `CONTEXT.md`.
5. **Security** (Deep, or when the diff touches it): input validation, authz on every path, injection (SQL, shell, template), secrets in code or logs, unsafe deserialization, file paths from user input, new dependency trusted and pinned.
6. **Fit**: respects ADRs and `docs/company-stack.md`.

## 4. Report
One line per finding, most severe first:
`[blocker|major|minor] path:line what is wrong → suggested fix`
Then: `bash .agents/verify.sh` exit code, and what you did not check. No findings is a valid result; do not invent any.

## 5. One correction round
Fix blockers and majors (or have the author fix them), run verify, review the fixes only. Anything still open after that round goes to the human: status `Needs your decision`.
