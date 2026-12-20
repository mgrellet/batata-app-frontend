---
name: grill
description: Interview the human until goal, scope and acceptance criteria are clear, reusing existing specs or plans when there are any. Use for new projects after start, for large or unclear features, or when the user says "grill".
---

# Grill

Shared understanding before any code. You find the facts; the human makes the decisions.

## 1. Read what exists (if anything)
Look for specs, plans or design notes: `docs/specs/`, `specs/`, `docs/plan*`, `docs/features/`, loose `*.md` at the root, anything the human points to. Also `CONTEXT.md`, `docs/adr/`, `docs/company-stack.md`.
- **Found some:** summarize in 10 lines or fewer: the goal as you understand it, what is already decided, contradictions, gaps. Confirm the summary, then ask only about the gaps and contradictions. Do not re-ask what they settle.
- **Found none:** full interview, starting at step 2.

## 2. Start from the objective, not the solution
Who has what problem, what changes for them when this is done, how we will know (something observable or measurable). If the human describes a solution, ask what it is for. If the goal is better served another way, propose it.

## 3. One question at a time
Keep a decision tree: each answer unlocks the next decisions. Ask only questions whose prerequisites are settled.
- Recommended answer first, worded so "yes" accepts it. Offer options when the choice branches.
- Never ask what you can look up (repo, specs, docs, web): look it up.
- Order: objective → users and roles → scope and out of scope → rules and edge cases → data → integrations → non-functional (security, performance, cost) → risk.
- Stack and infrastructure: if a plan already decides them, list those decisions for `stack-and-infra` to record; otherwise note preferences and leave the decision to it.

## 4. Done when
Nothing is silently assumed. Every unknown is written as an open question with an owner. Show a summary; the human confirms it.

## 5. Write (after confirmation)
- `CONTEXT.md`: terms, core rules, actors. Mark guesses `(unverified)`.
- One `docs/features/<YYYY-MM-DD>-<slug>.md` per capability; at most 8 acceptance criteria each, split otherwise. First slice: the thinnest end-to-end path. If a plan already orders the work, keep its order.
- Never edit the original specs or plans: link them from the feature docs. If a source and a decision disagree, record which one wins and why.
- Hard-to-reverse decisions: propose an ADR.

Next: `stack-and-infra` for new projects (only the gaps, if a plan already decides the stack), otherwise `build`.
