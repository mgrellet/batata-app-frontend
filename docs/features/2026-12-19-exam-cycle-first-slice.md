# Exam cycle, first slice
Status: Ready for human review in the browser (all four slices built; every criterion has tests)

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
7. The teacher closes the Exam, or it closes by itself once every enrolled student has finished (sent, or time ran out; someone who never started keeps it live): in-progress Attempts are submitted as they stand, students who never started get no Attempt (shown as "no rindió"), and the Exam cannot be reopened.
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
- [x] 2a (AFK) Student attempt logic in the mock API, no screens: `getLiveExam`, `startAttempt`, `getAttempt`, `saveAnswer`, `setMarked`, `submitAttempt`; deadline from stored start, auto-close on read, per-student stable shuffle, student payload without correct answers. Done 2026-12-20: 26 new tests, `verify.sh` exit 0 with 42 tests; mutation-checked the no-leak rule and the deadline boundary (`>=`). Always shuffles for now: the exam's shuffle flag arrives with the exam builder.
- [ ] 2b (HITL) Student screens: subject (waiting / enter), confirm start, take exam with countdown and mark-for-review, submit summary, sent and time-up screens. Adds KaTeX (`<MathText>` component, ADR-003). Reviewed in the browser with the human.
  Built 2026-12-20: 14 UI tests and 4 `MathText` tests, `verify.sh` exit 0 with 62 tests, `npm run build` ok; mutation-checked auto-expiry and answer saving. Also added `getExam(examId)` to the Api. **Still open: the human reviews it in the browser (layout, phone/tablet/laptop, formulas).** Known: the JS bundle is 580 kB because of KaTeX (lazy-load it later if it matters); answers sent in very quick succession are applied in arrival order, which is fine for the instant mock but needs a look with HTTP.
- [x] 3a (AFK) Teacher side of the mock API, no screens: `listExams`, `playExam`, `closeExam`, `getLiveBoard`, plus the student's `enterRoom`; exam state (ready, live, closed) and the room kept in storage; roster statuses not-entered, in-room, in-progress, submitted, did-not-take. Done 2026-12-20: 17 new tests, `verify.sh` exit 0 with 79 tests; mutation-checked Close, teacher authorization and no reopening. Seed gains a second teacher (Lucía R., Geografía) to test that a teacher cannot manage another's subject.
- [ ] 3b (HITL, built, awaiting browser review) Teacher screens: exam list of a subject, live screen (Play, room counter, student list refreshed by polling every 3 s, Close with confirmation); student screens call `enterRoom` while waiting. Reviewed in the browser with the human.
  Built 2026-12-20: exam list per subject, live screen (Play, room counter, student list refreshed every 3 s, Close with an inline confirmation instead of a dialog), student waiting screen enters the room and turns into the start screen by itself, "ya terminó" for late arrivals. 11 new UI tests; `verify.sh` exit 0 with 90 tests; mutation-checked room entry and the waiting poll. Tests moved to `test/` outside `src/` at the human's request. **Still open: the human reviews both teacher and student screens in the browser.**
- [x] 4 (HITL, built, awaiting browser review) Publish and review: criterion 8, including the no-leak test on the student payload. Built 2026-12-20: `publishExam`, `getResult`, `listPublishedExams` in the Api; exam state gains `published`; the teacher sees each student's grade once the exam is closed and publishes with a confirmation; the student sees grade, counts and a review (Todas / Incorrectas / En blanco, own answer next to the correct one, explanation); did-not-take sees a message. 23 new tests; `verify.sh` exit 0 with 120 tests; mutation-checked no result before publish, publish only when closed, and the grade formula.

## Decisions and notes
- 2026-12-19: first slice is the full loop (human). Timer, resume, close, grade and level rules decided in grill, see `CONTEXT.md`.
- Open questions: official product name (client); level thresholds 30 % / 70 % (human and client); timer start rule "por ahora" (human); fix "Simulacro" and the "students from the phone" text in the mockups (human); real backend, auth and real-time (human, later); tab-switch logging (client); question types beyond a–e multiple choice (human).

## Where we left off (2026-12-20)
- All four slices are built and committed on `main` and pushed (`verify.sh` exit 0, 121 tests, `npm run build` ok). Husky hooks are in place: pre-commit ESLint on staged files, commit-msg commitlint, pre-push branch name plus the gate.
- **Next, human:** review slices 2b, 3b and 4 in the browser (teacher and student in different browsers, since `localStorage` is per browser; check phone layout and formulas). Then tick 2b and 3b.
- **Next, open decisions:** (1) auto-close: it waits for every enrolled student, so someone who never started keeps the exam live until the teacher closes it; confirm or switch to "everyone who started" (`CONTEXT.md`, marked revisable). (2) Vocabulary: decided by the human 2026-12-20: the UI says "Examen" and the teacher names each exam; no "prueba" or "simulacro" kinds (done in the UI and routes: `/alumno/examen/:id`, `/docente/examen/:id`).
- **Next, from the official exam captures** (`docs/official-exam-notes.md`): question text needs underline, bold and italics besides LaTeX; the Word importer must read equations and the bold correct option; open questions there (what a "fila" is, mixed subjects, locale, marks).
- **Review leftovers (minor, not fixed):** the student screen does not learn that the teacher closed until it saves or time runs out; tests wait for the real 3 s poll; out-of-order responses and clock skew matter once there is a real backend; grade is NaN for an exam with zero questions; KaTeX makes the bundle 580 kB.
- **Later slices:** Word import (the bank and editor are built, see `2026-12-20-question-bank.md`), topic schedule, enrollment screen, standings and levels, exam builder (shuffle flag).

