# Word import
Status: Working (reader built; screens not started)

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
- [ ] 2 (HITL) Upload and review screen on top of the reader.
- [ ] 3 (AFK) Underline (and later bold and italics) in `MathText` and in the editor.

## Decisions and notes
- The answer key must be exactly one all-bold option; zero or several count as "no answer marked".
- The reader has not been tried on the real official files (only on documents it builds itself); try it with a real `.docx` before slice 2.
