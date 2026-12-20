---
name: start
description: Set up this project for the engineering kit and pick a route. Use once per project, when the user says "start", or when AGENTS.md still has <placeholders>.
---

# Start

Look first, ask only what you cannot see, write only after the human confirms.

## 1. Look (read-only)
- `git status`, `git log --oneline -5`, top-level files, manifests (`package.json`, `pyproject.toml`, `pom.xml`, ...), test folders, CI config.
- `AGENTS.md`, `CONTEXT.md`, `docs/`: which still have `<placeholders>`.
- Does a `README.md` exist? Are there tests? Do they run?
- Existing specs, plans or design notes, if any (`docs/specs/`, `specs/`, `docs/plan*`, loose `*.md`): list them. Not every project has them. If they answer a question below, state the answer instead of asking.

## 2. Ask, one question at a time, recommended answer first
1. New or existing code? If existing: do you understand it, or is it legacy?
2. Company or personal? (Company: fill `docs/company-stack.md` from docs or the owner; write "unknown", never guess.)
3. Risk: low, medium or high (see PLAYBOOK section 3 escalators).
4. What it is and who uses it, in one or two sentences.
5. Docs language, only if existing docs do not already show it: recommend the language the human is writing in.

## 3. Write (after confirming)
- `AGENTS.md`: Project, Route, Risk, Docs language, Run and Test commands. Legacy: run the checks once and record what already fails under Known baseline.
- `.agents/verify.sh`: put the commands you detected in the `steps` block at the top, `""` for the rest. Show them to the human.
- **README.md, new projects only, and only if none exists.** Use [readme-template.md](readme-template.md), written in the Docs language. It describes the project (purpose, architecture, how to run, test, configure), never the kit or its skills. Mark unknowns `TBD`; `build` fills them in. Never touch an existing README.

## 4. Prove the gate
Run `bash .agents/verify.sh`. If tests exist: break one on purpose, confirm exit code 1, revert, confirm it passes again. Show the commands and exit codes. Exit code 2 means steps are not configured: say so, it is not a pass. New project with no tests yet: say the gate gets proven in `build` ticket 0.

## 5. Route
| Route | Next |
|---|---|
| company-new / personal-new | `grill` → `stack-and-infra` → `build` ticket 0 (walking skeleton). With specs or plans, `grill` and `stack-and-infra` cover only the gaps. |
| existing, understood | `build` or `bug` |
| legacy | `map-codebase` → `build` or `bug` (characterize first) |

If the next skill is not installed, say so and do the step inline: `stack-and-infra` = record choices as ADRs in `docs/adr/`; `map-codebase` = write `docs/map.md` (modules, entry points, data flow, risky areas, unknowns).

End with status `Ready` or `Needs your decision`.
