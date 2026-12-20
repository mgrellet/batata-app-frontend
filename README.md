# Exam trainer (front end)

Web front end for an entrance-exam trainer. Teachers build question banks and exams, run them live and publish grades; students take timed exams and review their grades. UI text is Spanish; code and docs are English. The official product name is not decided yet (`src/config.ts`).

There is no backend yet: sign-in, API calls and users are mocked in the browser (`localStorage`), behind an interface that a real HTTP client can replace later. See `docs/adr/002-mock-api-behind-a-contract.md`.

## Getting started
```bash
npm install
npm run dev        # http://localhost:5173
```
On the login screen press "Continuar con Google" and pick a test account: a teacher (José M.), students (Santiago Paz, Camila Rojas, Mateo Benítez) or an email that is not enrolled (Valeria Gómez). Clear the site's `localStorage` to sign out of everything.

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
