# Exam trainer (front end)

Web front end for an entrance-exam trainer. Teachers build question banks and exams, run them live and publish grades; students take timed exams and review their grades. UI text is Spanish; code and docs are English. The official product name is not decided yet (`src/config.ts`).

There is no backend yet: sign-in, API calls and users are mocked in the browser (`localStorage`), behind an interface that a real HTTP client can replace later. See `docs/adr/002-mock-api-behind-a-contract.md`.

## Getting started
```bash
npm install
npm run dev        # http://localhost:5173
```
On the login screen press "Continuar con Google" and pick a test account: a teacher (José M.), students (Santiago Paz, Camila Rojas, Mateo Benítez) or an email that is not enrolled (Valeria Gómez). To go back to the sample data, press "Reiniciar datos de ejemplo" on the login screen (it asks first). The mock keeps everything in this browser's `localStorage`, so use two browsers (or one normal and one private window) to be the teacher and a student at the same time.

### Demo walkthrough
Accounts: teacher José M. (Matemática, Física, Química, Biología, Comunicación) and teacher Lucía R. (Geografía); students Santiago Paz, Camila Rojas (Matemática and Física) and Mateo Benítez (Matemática only); Valeria Gómez is not enrolled.

1. **Teacher, build a bank.** José → Matemática → "Banco de preguntas" → "Nueva pregunta". Write a statement, press "Fórmula" to add a formula visually, choose two to five options, mark the correct one, "Guardar y validar".
2. **Teacher, build an exam.** Back in the subject → "Armar examen": name, duration, quantity, pick validated questions, "Dejar listo para iniciar".
3. **Student, wait.** In the other browser, Santiago → Matemática. The sample exam "Examen 1 · 1.er parcial" is already live; a ready exam shows a waiting screen until the teacher presses Play.
4. **Teacher, run it live.** Open the exam: press the big play button ("Iniciar examen") if it is ready, watch students enter the room and answer, press "Cerrar examen" (or wait until every enrolled student finishes: it closes by itself).
5. **Student, take it.** Confirm the start, answer with the question grid, flag, "Finalizar y enviar". If the teacher closes meanwhile, the student is told.
6. **Teacher, publish.** "Publicar notas" (irreversible, asks first).
7. **Student, review.** "Ver mi nota": grade and the review with correct answers and explanations.

## Tests
```bash
npm test                     # Vitest, single run
bash .agents/verify.sh       # lint + types + tests; the exit code decides
npm run build                # type-check and production build
```

### Screenshots for design review

`npm run e2e` (needs the dev server on port 5173 and Chrome installed) walks the main teacher and student screens at 1280 px and 390 px and saves pictures to `e2e-screens/` (git-ignored). It is for looking, not for asserting behavior; behavior is covered by `npm test`.

## Architecture
- React 19, TypeScript, Vite, Tailwind 4, shadcn components (`src/components/ui`), React Router.
- `src/api/`: the only source of data for screens. `types.ts` is the contract, `local/` is the mock (seed data + `localStorage`). Swap the implementation in `src/api/index.ts`.
- `src/session-context.ts` and `src/SessionProvider.tsx`: current user; the role (teacher, student, not enrolled) comes from the email.
- `src/pages/`: screens. Routes and role guards are in `src/App.tsx`.
- `test/`: all tests, outside `src/`, mirroring its layout (`test/api`, `test/pages`, `test/components`), plus `test/setup.ts`. Import app code through the `@/` alias.
- Domain language: `CONTEXT.md`. Decisions: `docs/adr/`. Feature plans: `docs/features/`. Mockups: `docs/design/`.

## Configuration
None yet. The mock needs no environment variables.
