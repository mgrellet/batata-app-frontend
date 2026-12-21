# Standings by exam
Status: Ready

## Goal
The teacher sees who needs the most help and who is struggling, to decide how to reinforce the Subject. Teacher-only; students never see standings. This is slice 1 of three (see Slices); the mockups are `docs/design/v1/Docente · Posiciones por examen.png`, `Docente · Posiciones generales.png` and `Docente · Posiciones (celular).png`.

## Acceptance criteria
1. A teacher of the Subject opens "Posiciones" from the teacher navigation (`/docente/materia/:subjectId/posiciones`) and picks an Exam from a selector that lists only closed and published Exams of that Subject.
2. The indicators show: how many sent ("Enviaron X de N inscriptos"), the average Grade, and how many Need support. All of them ignore students who did not take the Exam.
3. The table lists each student who took the Exam from the highest Grade to the lowest, with position, name, score ("19 / 20") and Level.
4. Ties share a position (1, 2, 2, 4) and are ordered by name inside the tie.
5. Students who did not take the Exam appear at the end, without position or Level, labelled "No rindió".
6. A filter by Level (Todos, Necesitan apoyo, En camino, Destacados) narrows the table. Every Level also shows its text, never only a color.
7. `getExamStandings(examId)` rejects with `'forbidden'` for a non-teacher or a teacher of another Subject, and with `'exam-not-closed'` for an Exam that is not closed or published.
8. The screen fits 390, 768 and 1440 px wide with no page-level horizontal scroll; on a phone each row becomes a card, as in the mobile mockup.

## Rules and edge cases
- Level from the Exam's own Grade: >= 70 Destacado, 30 to < 70 En camino, < 30 Necesita apoyo. Fixed constants in one place, revisable (`CONTEXT.md`).
- An Exam with 0 questions gives a NaN Grade today (known leftover in the first-slice doc). Standings must not break on it: treat it as no Grade and list nobody ranked.
- An Exam with no Attempts shows the empty state "Nadie rindió este examen", with the indicators at zero or "—".
- Standings are visible from Close, before Publish, like the Grades (`CONTEXT.md`).
- UI says "Examen", never "Prueba" as in the mockups.

## Out of scope
- Slice 2 (general ranking across Exams) and slice 3 (most-missed questions, by Topic or by question).
- Time spent, "Cómo entregaron", the Niveles side panel, Export to Excel, and a "Publicar notas" button on this screen (Publish already lives in the live Exam screen).
- Configurable Level thresholds. Showing standings to students.

## Design
- `src/api/types.ts`: new `StandingsEntry` (email, name, status, score, correctCount, total) and `getExamStandings(examId): Promise<{ exam: ExamSummary; students: StandingsEntry[] }>` in `Api`; implemented in `src/api/local/`. Same teacher check as `getLiveBoard`. No new dependency.
- A pure function (new module under `src/lib/`) takes the entries and returns the ranked rows (position with ties, Level, filter, indicators). It carries the unit tests.
- New `StandingsPage` under `src/pages/`, a route in `src/App.tsx` and a "Posiciones" entry in `TeacherShell`. Reuse `Badge`, shared page header and tokens from the EI pass.
- ADR-002 covers the contract change; no new ADR.

## Slices
- [x] 1 (AFK) Pure ranking function and tests: order, ties, Level, did not take, 0 questions, indicators.
- [x] 2 (AFK) `getExamStandings` in the contract and the local API, with tests for `'forbidden'` and `'exam-not-closed'`.
- [x] 3 (HITL) Page, route and navigation, responsive; browser check at the three widths. Built in `src/pages/StandingsPage.tsx`; the e2e `standings rank the closed exam and fit the viewport` passes at 390, 768 and 1440 px (captures in `e2e-screens/posiciones/`). The human's own look in the browser is still pending.
- Done after this one: `2026-12-20-standings-general.md` and `2026-12-20-standings-weak-questions.md`.

## Decisions and notes
- Decided by the human 2026-12-20: goal as above; three slices in this order; ties, "No rindió" and Level rules as above; the API method and route as above; fixed thresholds.
- Open questions (owner: human): validate the 70 and 30 thresholds with the client (`(unverified)`); will students ever see standings (today no); slice 3 grouping by Topic or by question (answered by the assistant, revisable: both).
