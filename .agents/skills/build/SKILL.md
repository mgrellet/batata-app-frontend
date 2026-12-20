---
name: build
description: Build a feature or change in small verified slices. Use when the user asks to add, change or implement behavior, or for ticket 0 (walking skeleton) of a new project.
---

# Build

## 0. Size it (PLAYBOOK section 3)
- **Small** (one sentence, understood, reversible): outline in chat, go to step 2.
- **Medium**: copy `docs/features/_template.md` to `docs/features/<YYYY-MM-DD>-<slug>.md`.
- **Large / unclear** (more than 8 criteria, two capabilities, unknown territory): stop, run `grill`, split into several feature docs.
- Risk escalators (auth, permissions, money, personal data, uploads, migrations, new dependencies, public interfaces, hard rollback): one size up, human reviews the diff.

## 1. Define
Goal, acceptance criteria (observable, testable), out of scope. Use `CONTEXT.md` terms. Confirm with the human before coding anything medium or larger.

## 2. Explore (read-only)
Find the modules, patterns, callers and side effects you will touch. Note them in the feature doc.

## 3. Design
Types, signatures, module boundaries, data changes. Show the human if the interface is public or the change is not trivial. Prefer one deep module over several shallow ones.

## 4. Implement, one slice at a time
- Thinnest end-to-end path first. Mark each slice AFK (agent can finish) or HITL (needs the human).
- Rules: failing test first, then the minimum code to pass. Legacy: characterization test before changing behavior.
- After each slice: `bash .agents/verify.sh`, tick it in the feature doc.

## 5. Deslop
Read your own diff. Remove dead code, debug output, needless comments, speculative parameters, unrelated changes.

## 6. Review
Run `review` at the depth the risk calls for.

## 7. Close
- `bash .agents/verify.sh` once more; cite the command and exit code. Say what you did not verify.
- Durable changes: new term → `CONTEXT.md`; hard-to-reverse decision → ADR; feature doc status.
- New project: keep `README.md` true (how to run, architecture, configuration). Never add kit or skill instructions to it.
- 0 to 3 lines in `docs/learnings.md`, only with evidence.

## Ticket 0: walking skeleton (new projects)
Smallest thing that runs end to end on the chosen stack: one entry point, one real test, `verify.sh` steps filled, the gate proven (break a test, exit 1, revert), README "Getting started" and "Tests" filled. Optional: CI running `bash .agents/verify.sh`.

Status every turn: Working | Checking | Ready | Needs your decision.
