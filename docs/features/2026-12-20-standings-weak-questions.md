# Standings: weakest questions and topics
Status: Ready

## Goal
Slice 3 of the standings. After an Exam, the teacher sees which questions and Topics went worst, to decide what to reinforce. Teacher-only. Mockup: the "Preguntas más falladas" card in `docs/design/v1/Docente · Posiciones por examen.png`.

## Acceptance criteria
1. The per-exam view shows "Preguntas más falladas": up to 5 questions with the lowest share of right answers, as "P{number} · {topic}" and the percentage.
2. A question that everybody answered right is not listed; if there are none, it says "Ninguna pregunta tuvo errores." If nobody took the Exam it says "Sin datos: nadie rindió este examen." in both panels, never that nothing failed (found in a UX review).
3. The per-exam view shows "Temas con menos aciertos": each Topic's share of right answers over all its questions, weakest first.
4. The share is right answers over the students who took the Exam; blank counts as wrong. Students who did not take it count nowhere.
5. `getExamQuestionStats(examId)` follows the standings rules: `'forbidden'` unless the teacher of the Subject, `'exam-not-closed'` before Close, `'exam-not-found'`.
6. Layout fits 390, 768 and 1440 px; the panels sit beside the table from `xl` and below it otherwise.

## Rules and edge cases
- `number` is the position in the Exam's own order, from 1 (not the Bank order). Question text is not shown, so formulas need no rendering here.
- An Exam nobody took has no stats: both panels are empty.

## Out of scope
Showing the question text, per-option answer distribution, a general (across Exams) topic view, Export.

## Design
`getExamQuestionStats` in `Api` (`QuestionStat`, `QuestionStats`) and the local API; `weakestQuestions` and `weakestTopics` in `src/lib/standings.ts`; two panels in `StandingsPage`. ADR-002 covers the contract change.

## Slices
- [x] 1 (AFK) Pure functions and tests.
- [x] 2 (AFK) API method and tests.
- [x] 3 (HITL) Panels in the page; e2e at the three widths. The human's own look in the browser is still pending.

## Decisions and notes
- Decided by the assistant 2026-12-20, revisable: both questions and Topics are shown (the open question was "by Topic or by question"); the limit of 5 questions is a guess.
