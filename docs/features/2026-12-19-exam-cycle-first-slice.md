# Exam cycle, first slice
Status: Working (slice 1 of 4 done)

## Goal
A teacher runs one Exam end to end and a student takes it and reviews it, against a mocked backend: prepare, Play, take, submit, Close, Publish, review. Proves the whole product loop before any bank, import, schedule, enrollment or standings screens exist.

Sources (not edited): `docs/design/` mockups, mainly `Alumno · *`, `Docente · Examen en vivo (play, cerrar, publicar).png`, `Docente · Exámenes.png`, `Docente · Armar examen.png`. Rules: `CONTEXT.md`. Where a mockup text disagrees with `CONTEXT.md` (for example "simulacro", "students enter from the phone"), `CONTEXT.md` wins: the human decided it in grill on 2026-12-19.

## Acceptance criteria
1. Mock sign-in: choosing a test user routes by role (teacher to Subject picker, student to their Subjects). An email that is neither shows the "not enrolled" screen with a way to pick another account.
2. The teacher picks a Subject, sees its Exams, and opens a seeded Exam that is ready to start, showing Subject, question count, duration and the list of enrolled students with "En la sala" / "Sin entrar".
3. Before Play the student sees the Subject as "En espera" with no Exam enabled. After the teacher presses Play the student sees "Examen en vivo" and can enter.
4. The student confirms the start; their timer starts then and counts down. Each chosen answer is saved immediately. Reloading the page resumes the same Attempt with the same answers and the remaining time computed from the original start.
5. The student can move between questions, mark for review, and open the submit summary (answered, blank, marked). Sending is final. Blank answers count as incorrect.
6. When the timer reaches zero the Attempt is submitted automatically and the student sees "Se terminó el tiempo" with no Grade.
7. The teacher closes the Exam: in-progress Attempts are submitted as they stand, students who never started get no Attempt (shown as "no rindió"), and the Exam cannot be reopened.
8. The teacher publishes: the student then sees their Grade (percentage) and a review (all / incorrect / blank) with their answer, the correct one and the explanation. Before publish, nothing the mock API returns to the student contains correct answers or explanations.

## Rules and edge cases
- Timer per student from confirm-start; revisable ("por ahora").
- Remaining time is derived from stored start time, never from a client counter alone, so reload and re-entry cannot add time.
- Grade is correct / total questions, no penalty. Shuffled order per student, stable across reloads.
- Student never sees other students' data.
- Student re-entering after the Exam is closed sees only their own Attempt state ("sent" or "did not take"), never the questions again before Publish.

## Out of scope
- Question bank, question editor, Word import, Exam builder (the Exam is seeded), Topic schedule, enrollment screen, standings and levels. Each is a later slice.
- Real Google sign-in, real backend, real-time presence (the Room is simulated).
- Anti-cheating measures (tab-switch logging is an open question for the client).
- The official product name and branding.

## Design
- Mock layer behind one API module so the screens call it as if it were a backend and a real one can replace it later. Mechanism (in-memory service, MSW, other) is decided in `stack-and-infra`, recorded as an ADR.
- Student-facing payload type has no `correct` or `explanation` fields until published; a test enforces it.
- Math (LaTeX) must render in the question and the review. Library chosen in `stack-and-infra`.
- Responsive layouts for student screens (laptop, tablet, phone); teacher screens desktop-first.

## Slices
- [x] 1 (AFK) Walking skeleton, `build` ticket 0: mock API and seed data, tests proving the gate, mock sign-in routing by role, "not enrolled" screen. Done 2026-12-20: criterion 1 met; `verify.sh` exit 0 with 16 tests; gate proven (broken test gave exit 1, reverted gave exit 0).
- [ ] 2 (AFK) Student takes an Exam: criteria 3 to 6, timer and resume rules covered by tests first.
- [ ] 3 (AFK) Teacher live screen: criteria 2, 3 and 7 (Play, Close).
- [ ] 4 (HITL) Publish and review: criterion 8, including the no-leak test on the student payload.

## Decisions and notes
- 2026-12-19: first slice is the full loop (human). Timer, resume, close, grade and level rules decided in grill, see `CONTEXT.md`.
- Open questions: official product name (client); level thresholds 30 % / 70 % (human and client); timer start rule "por ahora" (human); fix "Simulacro" and the "students from the phone" text in the mockups (human); real backend, auth and real-time (human, later); tab-switch logging (client); question types beyond a–e multiple choice (human).
