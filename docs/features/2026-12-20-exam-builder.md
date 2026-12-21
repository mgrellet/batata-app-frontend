# Exam builder
Status: Ready for human review in the browser (both slices built)

## Goal
A teacher builds an Exam from the validated Questions of the bank: name, Instance, duration, how many Questions, whether the order is shuffled for each student. They save a draft and later leave it ready to play. Look: mockup `Docente · Armar examen.png`.

## Acceptance criteria
1. The teacher of a Subject creates an Exam draft with name, Instance, duration in minutes, quantity of Questions, the shuffle flag and the chosen Questions, and saves it.
2. Only validated Questions of that Subject's bank can be chosen; an unvalidated one, one from another Subject, a duplicate, or more than the quantity is refused.
3. "Leave ready" needs a name, a positive duration and exactly the quantity chosen; otherwise it is refused and says what is missing. A draft can be saved incomplete.
4. A draft or ready Exam can be edited until Play. After Play (live, closed, published) it cannot.
5. A draft is invisible to students and cannot be played; a ready Exam works as the seeded ones do (room, Play, attempt, Close, Publish, grades) with exactly the chosen Questions.
6. With shuffle off every student gets the Questions in the Exam's order; with shuffle on, each student their own stable order (as today).
7. The bank shows which Exams use each Question (drafts included); an Exam keeps its own copy of its Questions from Play on (see `CONTEXT.md`, Bank); the bank shows which started Exams used a Question.
8. The exam list of the Subject shows drafts ("Borrador") with a way to edit them, a button to build a new Exam, and the builder screen follows the mockup (form on the left, Question table with checkboxes, topic filter, counters, "Guardar borrador" and "Dejar listo para iniciar").

## Rules and edge cases
- New Exam state `draft` before `ready` (CONTEXT.md). The builder only edits Exams made in the builder; the seeded ones cannot be edited (`exam-not-editable`).
- The Exam keeps the Questions by id; an edit to a Question before Play shows in the Exam (as today for ready Exams).
- Created Exams live in `localStorage` like the rest of the mock; the seed is not modified.

## Out of scope
- Deleting or duplicating Exams, picking Questions at random, the Topic schedule, per-Question points.

## Design
- Api: `getExamDraft(examId)`, `saveExam(subjectId, input, { examId?, ready })`. New errors: `invalid-exam`, `exam-incomplete`, `question-not-validated`, `exam-not-editable`, `exam-not-ready`.
- `ExamStatus` gains `draft`; `ExamSummary` gains `built` (true if made in the builder, so the list knows it can offer Edit).
- Screens: `/docente/materia/:subjectId/examen/nuevo` and `/examen/:examId`.

## Slices
- [x] 1 (AFK) Exams in the mock API, no screens: draft state, save, ready, shuffle flag, bank usage, tests. Done 2026-12-20: 18 tests; mutation-checked validated-only, ready needs the full quantity, a draft cannot be played or seen by students, the shuffle flag.
- [x] 2 (HITL, built, awaiting browser review) Builder screen and the list changes (Armar examen, Borrador badge, Editar). 9 UI tests; mutation-checked that unvalidated questions are not offered. `verify.sh` exit 0 with 207 tests.

## Decisions and notes
- 2026-12-20: "Cantidad" in the mockup is read as the number of Questions the Exam must have ("4 de 20 elegidas"). Decided by Claude, revisable.
- Seeded Exams stay as they are and get shuffle on.
