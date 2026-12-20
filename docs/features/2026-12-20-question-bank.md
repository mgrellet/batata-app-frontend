# Question bank and editor
Status: Ready for human review in the browser (all three slices built)

## Goal
A teacher keeps the Questions of their Subject in a bank, creates and edits them, and validates them. Only validated Questions can be used in an Exam. Source of truth for the look: mockups `Docente · Banco de preguntas.png` and `Docente · Editor de pregunta.png`. Word import is a separate feature (it needs a new dependency and the hard parts seen in `docs/official-exam-notes.md`).

## Acceptance criteria
1. The teacher of a Subject sees its bank: counters (total, not validated, theory, not used in any Exam), a search box and filters by Topic, Instance and kind, and a table with statement, Topic, Instance, kind, where it is used and its state (Validada / Sin validar).
2. Nobody else gets the bank: students and teachers of other Subjects are refused.
3. The teacher creates a Question with Topic, Instance, kind, statement (text with `$...$` formulas), two to five options (a to e, added and removed with buttons) with the correct one marked, and an optional explanation, and saves it validated. A live preview shows it as the student sees it.
4. A Question is refused if the statement is empty, if there are fewer than two or any is empty, if topic or instance is empty, or if the correct option is not one of them; the screen says what is missing.
5. The teacher edits a Question that is not used, or only used by an Exam that is still ready; the Exam shows the edited version.
6. A Question used by an Exam that already started can still be edited; that Exam keeps the version it started with (its own copy, taken at Play), so students, grades and reviews do not change. The editor says which started Exams used it. (Replaces the earlier lock, human decision 2026-12-20.)
7. Questions already used by the seeded Exams are in the bank as validated; the bank also has some not validated.
8. Only validated Questions can be part of an Exam. (The Exam builder arrives later; for now the rule is stated in `CONTEXT.md` and holds for seeded Exams.)

## Rules and edge cases
- A Question is identified by its Subject and id (ids repeat across Subjects; Exams keep using their own ids).
- The bank payload (with the correct answer and explanation) is teacher-only; the student payload never changes (the no-leak tests stay).
- Questions keep `$...$` LaTeX text for now. Underline, bold and italics (official exam notes) come with the Word import.
- Created Questions live in `localStorage` like the rest of the mock; the seed is not modified.

## Out of scope
- Word import, the Exam builder (choosing Questions for an Exam), the Topic schedule, deleting Questions, formatting beyond LaTeX.

## Design
- Seed: Questions move to a `bank`; Exams reference them (their shape does not change for the rest of the code). The bank gains Instance and validated.
- Api: `getBankCatalog(subjectId)` (Topics and Instances), `listBankQuestions(subjectId)`, `getBankQuestion(subjectId, id)`, `saveBankQuestion(subjectId, input, id?)`. New errors: `question-not-found`, `invalid-question`.
- Screens: `/docente/materia/:subjectId/banco`, `/banco/nueva`, `/banco/:questionId`.

## Slices
- [x] 1 (AFK) Bank in the mock API, no screens: seed, list, get, save with validation and locking, tests. Done 2026-12-20: 15 tests; mutation-checked locking, authorization and the five-option rule.
- [x] 2 (HITL, built, awaiting browser review) Bank list screen with counters, search and filters. Link from the exam list of the subject.
- [x] 3 (HITL, built, awaiting browser review) Editor screen with symbol bar, student preview and error messages. 13 UI tests for slices 2 and 3; `verify.sh` exit 0 with 150 tests; mutation-checked the search filter and saving with gaps.

## Decisions and notes
- 2026-12-20: split from the mockups into bank list, editor and (later) Word import. Locking rule and "validated only" decided by Claude on the human's "lo que quede mejor" pattern; revisable.
- Options are dynamic, 2 to 5 (human, 2026-12-20: some questions only have two). Topic and instance are free text with suggestions (a subject like Geografía starts without any topic). This replaces the earlier five-option rule and the catalog check.
- Review (2026-12-20): a guard against garbage in the bank storage, new ids by max suffix, a seed invariant test (every seeded exam question is validated) and a no-leak check after an edit were added. Topic and instance are now checked against the subject's catalog (`invalid-question`). Left open, minor: the editor does not reset when the route changes without remounting.
- Open: do Instances (1.er parcial, 2.º parcial...) and Topics (T1 to T6) belong to the Subject and get managed somewhere? For now a fixed list per Subject in the seed.
