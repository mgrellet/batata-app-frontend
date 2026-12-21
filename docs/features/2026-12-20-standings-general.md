# Standings general
Status: Ready

## Goal
Slice 2 of the standings (first slice: `2026-12-20-standings-by-exam.md`). The teacher sees who is struggling across all the closed Exams of a Subject, not only in one. Teacher-only. Mockup: `docs/design/v1/Docente · Posiciones generales.png`.

## Acceptance criteria
1. On the standings screen a "Por examen / General" switch (shown when the Subject has a closed or published Exam) opens the general view.
2. The indicators show: students with an Exam ("2 de 3 inscriptos"), general average, how many Need support, and closed Exams.
3. The table ranks students by their average over the Exams they took, with one grade column per Exam (from `md` up), the average and the Level of that average.
4. A missed Exam is not a zero: it is left out of that student's average. A student who took none is listed last as "No rindió", without position or Level.
5. Ties share a position and are ordered by name; the level filter works as in the per-exam view.
6. A side panel gives each Exam's average and how many took it.
7. It fits 390, 768 and 1440 px wide; on a phone each row is a card with name, average and Level. The headers exposed to assistive technology match the cells of each row at every width (the Exam columns are hidden below `md`, header included); an e2e checks it.

## Rules and edge cases
- General average = rounded mean of the students' averages. Per-student average = rounded mean of their grades.
- No new API method: it asks `getExamStandings` for every closed Exam. Fine for the mock; a real backend should offer one aggregate call (open point).
- With many Exams the table scrolls horizontally inside its own box, never the page.

## Out of scope
Export, trends over time, weighting Exams differently.

## Design
`buildOverall` in `src/lib/standings.ts` (pure, tested); `src/pages/OverallStandings.tsx`; the switch in `StandingsPage`; `LevelFilter` and `LevelBadge` shared in `src/components/LevelFilter.tsx`.

## Slices
- [x] 1 (AFK) `buildOverall` and tests.
- [x] 2 (HITL) General view and switch; e2e at the three widths. The human's own look in the browser is still pending.

## Decisions and notes
- Decided by the assistant 2026-12-20, revisable (the human asked to go on without further questions): the general average is the plain mean of the students' averages; no weighting by number of questions.
- Open question (owner: human): with a real backend, one aggregate endpoint instead of one call per Exam.
