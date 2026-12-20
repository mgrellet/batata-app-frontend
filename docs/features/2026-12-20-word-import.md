# Word import
Status: Ready for human review (reader and screen built; reader never tried on a real Word file)

## Goal
The teacher uploads a Word file (.docx) of questions, reviews each detected question against the original, validates the good ones and adds them to the bank. Look: mockup `Docente · Importar desde Word.png`. Input material: `docs/official-exam-notes.md`.

## Acceptance criteria
1. The reader turns a .docx into questions: number, statement, options a to e, the answer key (the all-bold option) and flags (no answer marked, formula to review, incomplete options).
2. Word equations become LaTeX inside `$...$`; underlined words are kept; plain text and numbers are never altered.
3. A file that is not a valid .docx is rejected with `invalid-docx`.
4. The teacher uploads a file and sees the list of detected questions with their state (Lista, Sin respuesta marcada, Fórmula a revisar) and counters.
5. For each question, the original text next to how the student sees it; the teacher can mark the correct option, edit, discard, or validate.
6. "Agregar N al banco" adds only the validated questions; nothing enters the bank without validation.
7. Imported questions arrive as Questions of the bank (same rules as the editor: five options, correct marked).

## Out of scope
- Italics, tables and images; several options on one line; per-row ("fila") handling (see the open questions in the official exam notes).
- Rendering `<u>…</u>` in student screens (needs the same change in `MathText`).

## Slices
- [x] 1 (AFK) `parseWordQuestions` in `src/lib/docx/` with 22 tests, no new dependency (zip read by hand with `DecompressionStream`). Built by a subagent 2026-12-20; red first, then green. Not covered: options on one line, options wrapping onto unlabeled paragraphs, bold set only inside a formula, OMML beyond fractions, scripts, radicals, delimiters, n-ary, functions and limits (those keep their text and flag the question).
- [x] 2 (HITL, built, awaiting browser review) Upload and review screen `/docente/materia/:id/banco/importar`: file, topic and instance, list with state per question, original next to the student view, mark the answer, edit, discard, validate one or all the ready ones, "Agregar N al banco". 11 tests; mutation-checked: validate needs the answer, bulk validate skips flagged ones, only validated ones are added, topic required. Checked in real Chrome with a .docx built in memory.
- [ ] 3 (AFK) Underline (and later bold and italics) in `MathText` and in the editor.

## Decisions and notes
- The answer key must be exactly one all-bold option; zero or several count as "no answer marked".
- The human has no real .docx. The reader was tested against XML shaped like real Word output (`test/lib/docx/wordFaithful.test.ts`: questions 1, 2, 3, 12, 13 of the captures, split runs, spell-check marks, bookmarks, nested equations, KaTeX renders every formula). That fixture is our best guess of Word's XML, not Word's output. One fix came out of it: digits glued to a fraction (a mixed number) now go inside the formula.
- Not covered, to confirm with a real Word file: labels or numbers that exist only as Word auto-numbering with no typed text (`it.todo`; would need `numbering.xml`), `w:br` inside a stem (words would join), `mc:AlternateContent` at paragraph level, whether question numbers are typed or automatic.
- Questions are added as *Práctica* unless the teacher changes the type under Editar; the explanation starts empty. Topic and instance are chosen once for the whole file.
