# Official exam notes

Source (not edited): `docs/exams captures/`, 7 screenshots of Word documents titled "FILA 1", taken 2026-12-20. One shows a language exam, six show a mathematics exam. They are the real material the product must hold, import and run. Read 2026-12-20; facts below are what is visible, guesses are marked `(unverified)`.

## What the captures show
1. **The exams are Word files.** Questions and options are typed in Word. This is the input of "Importar desde Word" (mockup `Docente · Importar desde Word.png`).
2. **Two subjects, two kinds of content.** Comunicación y castellano (grammar: agreement, porque/por que, subject, hiatus) and Matemática (arithmetic, units, percentages, polynomials, algebraic fractions, equations).
3. **Formulas are Word equations**, not text: nested fractions, mixed numbers (`3 17/111`), exponents, negative exponents, parentheses products, periodic decimals written with an ellipsis (`0.244...`). The importer must read equation objects, not only text.
4. **Underline carries meaning in language questions.** "La oración con el sujeto correctamente subrayado es:" and "uso correcto de porque, por que..." depend on which words are underlined in each option. The question content needs underline, and likely bold and italics, not only plain text and LaTeX.
5. **The correct option is bold in the language document** (options b, d, c, a in questions 1 to 4). In the mathematics captures the marking is not reliably visible. This matches the mockup message "No se encontró la respuesta marcada". Bold used as the answer key means the importer must strip that bold from the content it keeps.
6. **Every question has five options, a to e**, in all 13 questions visible. No true/false.
7. **Numbering and option labels are messy.** Questions start as `1.`, `1 -`, `1 - `. Options appear as `a)`, `a )`, `c)c)`, `e) e)`, `c)480` (no space), `c )`. Questions can break across pages. The importer needs a tolerant parser and the teacher review step that the mockup already has.
8. **Locale.** Amounts in `Gs` (guaraníes) and `$`; thousands with dots (`2.000.000`), decimals with comma (`1,02 hectáreas`, `2,5%`) and also with a dot (`0.153153...`). Numbers inside questions are text and must never be parsed or reformatted. Voseo in the mockups and `Gs` suggest Paraguay `(unverified)`.
9. **"FILA 1"** implies there are other rows (fila 2, ...) of the same exam `(unverified)`: versions with the same questions in another order, or with different values.

## What this changes in the model (when the slices that need it come)
- Question and option text: today a string with `$...$` LaTeX. Needs inline underline, bold and italics too. All rendering goes through `src/components/MathText.tsx`, so the change is in one place plus the editor and the importer.
- Importer: Word equation (OMML) to LaTeX, bold option as answer key, tolerant numbering, a review list with "sin respuesta marcada" and "fórmula a revisar".
- Seed data should use real questions from these captures (as fixtures for tests) instead of invented ones.
- An exam with several rows, if confirmed, interacts with the per-student shuffle rule in `CONTEXT.md`.

## Open questions
| Question | Owner |
|---|---|
| What is a "fila"? Versions of the same exam, or something else? Does the app need to know about it? | Human |
| Is a "simulacro" (practice exam modeled on the official one) a different thing from a "prueba"? Which word does the UI use for what? | Human |
| Does one official exam mix subjects (language and mathematics) or is each subject its own exam? | Human |
| Which country and locale (Paraguay?) for currency and number formats | Human |
| Which marks must question text support: underline, bold, italics, anything else (tables, images)? | Human |
| Does every official question really have exactly five options? | Human |
