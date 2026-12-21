# CONTEXT

Shared language for this project. Use these terms exactly. UI text is Spanish (voseo, as in the mockups); code and identifiers are English.

## Terms
- **Subject** (UI: *materia*): a course a teacher runs, e.g. Matemática, in a cohort ("Ingreso 2027"). Students are enrolled per Subject.
- **Exam** (UI: *examen*): a timed set of questions in one Subject. The teacher gives it its own name when building it ("Examen 1 · 1.er parcial", "Simulacro de julio", anything). There is no separate kind called simulacro or prueba. (Decided by the human 2026-12-20.)
- **Instance** (UI: *instancia*): the stage an Exam or Question belongs to, e.g. "1.er parcial", "2.º parcial". (unverified: fixed list vs free text)
- **Topic** (UI: *tema*): a unit of a Subject, e.g. "T4 · Límites". Questions belong to one Topic. Free text typed by the teacher; the editor only suggests topics the subject already has. Same for Instance.
- **Free content**: a teacher loads any questions they want and builds Exams freely. Subjects only keep things in order; they do not limit what an Exam may contain. (Decided by the human 2026-12-20.)
- **Question**: multiple choice, between 2 and 5 options (a–e), exactly one correct, optional explanation, math stored as LaTeX between `$…$` (the teacher edits it visually, never as code). Tagged *Teórica* or *Práctica*. (unverified: only this type) Decided by the human 2026-12-20: the number of options is dynamic (2 for true/false).
- **Attempt**: one student's run of one Exam. Has answers, a start time and a status. Not "exam" (the Exam is the thing the teacher runs).
- **Play**: the teacher action that enables an Exam for the enrolled students. No scheduled dates.
- **Room**: students who have entered the Exam screen before Play ("En la sala"). Mock simulates it.
- **Close**: ends an Exam. Irreversible. Done by the teacher, or by itself once every enrolled student has finished (sent, or time ran out).
- **Publish**: the teacher action that makes grades, correct answers and explanations visible to students, for the whole Exam at once. Only on a closed Exam; irreversible.
- **Bank**: the Questions of a Subject, teacher-only. A Question is saved validated by the teacher; only validated Questions can be part of an Exam. A Question can always be edited in the Bank. An Exam keeps its own copy of its Questions from Play on, so editing the Bank never changes an Exam that already started, nor its Grades (decided by the human 2026-12-20; a ready or draft Exam still follows the Bank).
- **Exam states**: draft (being built), ready, live (after Play), closed (after Close), published (after Publish). A draft or ready Exam can be edited until Play; after that one way only. Students never see a draft.
- **Grade** (UI: *nota*): percentage of correct answers over the total number of questions.
- **Level** (UI: *nivel*): Destacado, En camino or Necesita apoyo, from the average Grade over all closed Exams.
- **Standings** (UI: *posiciones*): teacher-only view of a closed or published Exam's Grades, ranked from highest to lowest, with each student's Level. Ties share a position (1, 2, 2, 4) and are ordered by name. Students who did not take the Exam are listed last, without position or Level. Aim: see who needs the most help and what to reinforce; not a contest. Students never see standings. (Decided by the human 2026-12-20.)
- **General standings**: the same view over all closed Exams of a Subject. A student's average is the mean of the Grades of the Exams they took; a missed Exam is not a zero. Their Level comes from that average. (Decided by the assistant 2026-12-20, revisable.)
- **Did not take** (UI: *no rindió*): enrolled student with no Attempt in a closed Exam. Excluded from averages.

## Core rules
- Exams are enabled by Play only; there are no start dates.
- The timer runs per student from the moment they confirm the start, for the full Exam duration. (revisable: "por ahora")
- Every answer is saved when chosen. Re-entering resumes the same Attempt; the timer kept running while away; no extra time.
- When time runs out, the Attempt is submitted automatically with the answers given. The student sees "Se terminó el tiempo" and no Grade.
- Blank answers count as incorrect. Wrong and blank score the same, no penalty. Submitting is final.
- An Exam closes by itself as soon as every enrolled student has finished. If someone never started, it stays live until the teacher closes it. Automatic and manual Close have the same effects. (revisable: the human's reading of "all students finished")
- Close: Attempts in progress are submitted as they stand; students who never started get no Attempt ("did not take"). A closed Exam is never reopened; another Exam is created instead.
- Until Publish, the student sees no result, and the data sent to the student never contains correct answers or explanations (also in the mock).
- The teacher sees every student's Grade as soon as the Exam is closed, before Publish, to decide when to publish.
- After Publish, the student sees their Grade, the correct answers and the explanations. A student who did not take the Exam sees "no rendiste este examen" and no Grade.
- Question order is shuffled per student when the Exam says so.
- Level thresholds (unverified, revisable; fixed constants for now, configurable only if the client asks): Destacado >= 70 %, En camino 30 % to < 70 %, Necesita apoyo < 30 %.
- Topics are released to students manually by the teacher; students only see released Topics. Automatic release is a later phase.
- Word import: no Question enters the bank without the teacher validating it.

## Actors and roles
- **Teacher**: signs in with Google, must be authorized. Picks a Subject among several. Builds the question bank, builds Exams, runs Play/Close/Publish, enrolls students by email, releases Topics, sees standings. Desktop-first screens.
- **Student**: signs in with Google using the email the teacher enrolled. Sees their Subjects, takes Exams, reviews after Publish. Uses laptop, tablet or phone: responsive, no preferred device.
- **Not enrolled**: a signed-in email that is neither an authorized teacher nor enrolled. Sees "Tu email todavía no está inscripto".
- Role comes from the email. One email is never teacher and student at once.
- No backend exists yet: login, API and users are mocked, with a test-user selector in place of Google.

## Avoid
- Don't say "prueba" or "simulacro" for the thing, say "Exam" (UI: *examen*). A teacher may put those words in an Exam's name; the product does not.
- Don't say "exam" for a student's run, say "Attempt".
- Don't hard-code the product name: the official name is still undecided ("Batata" is only the repo folder, "Entrenador de ingreso" only the mockup brand).
- Don't say "mobile-only": screens are responsive.
