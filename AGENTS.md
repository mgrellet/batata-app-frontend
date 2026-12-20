# AGENTS.md

## Project
Batata is a web front end for an exam platform. Teachers build question banks and exams, run them live, and publish grades; students enroll in subjects, take timed exams, and review their grades. Personal project, to be offered to a future client. UI text is in Spanish; mockups are in `docs/design/`.
Route: personal-new   Risk: medium
Docs language: English (project docs; code and identifiers stay in English)

## Read first
- `CONTEXT.md` (use these terms exactly), `docs/adr/`, `docs/company-stack.md` (company work), `docs/map.md` (legacy), active `docs/features/*`.

## Commands
- Verify everything: `bash .agents/verify.sh` (exit code decides; never claim pass without it)
- Run: `npm run dev`   Test: `npm test` (Vitest)

## Rules
- One-sentence change: just do it. Otherwise outline first; medium and large work gets a feature doc.
- Explore read-only before editing.
- Rules and bugs: failing test first. Legacy code: characterization test before changing behavior.
- Smallest change that works. No unrelated refactors, no speculative abstractions, no new dependency without a reason.
- Show evidence: the commands you ran and their results. Say what you did not verify.
- Read your own diff and remove slop before reporting.
- Ask the human before: architecture or stack changes, destructive migrations, security-sensitive changes, scope changes.
- Subagents only for: exploration, parallel work on disjoint files, independent review of risky changes, context relief.
- Language: talk to the human in the language they write in (Spanish in, Spanish out; English in, English out), including questions, summaries and reports. Project docs use the Docs language above.
- Commits follow Conventional Commits: `type(scope): subject`, imperative, lowercase, no final period, subject up to 72 chars. Types: feat, fix, docs, style, test, refactor, perf, chore, build, ci, revert. Git hooks (husky) enforce this: pre-commit runs ESLint on staged files, commit-msg runs commitlint, pre-push checks the branch name and runs the gate. A breaking change adds `!` after the type. One logical change per commit.
- Concise replies. End every turn with a status: Working | Checking | Ready | Needs your decision.

## Known baseline (legacy)
<Checks that already fail before any change, so you do not make them worse or blame yourself.>

## Traps
<One line per repeated mistake. If it can be a test or lint rule, make it one instead.>
