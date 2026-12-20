# ADR-002: Mock API in localStorage behind a replaceable contract

**Status:** Proposed (provisional: valid only until a real backend contract exists)

## Context
There is no backend. Login, API calls and users must be simulated (decided in grill, 2026-12-19). State that must survive a reload, such as the exam Attempt and its timer, has to be stored somewhere. The mock must be replaceable by official endpoints later without rewriting screens.

## Decision
- One module, `src/api/`, is the only place screens and hooks get data from. It exposes a typed `Api` interface in `src/api/types.ts` (functions return Promises, as real HTTP calls would).
- The first implementation, `src/api/local/`, stores data in `localStorage` under a versioned key, loaded from seed data the first time. A real implementation, `src/api/http/`, will implement the same interface; switching is one line where the API is created.
- Screens never import `localStorage`, seed data or the local implementation directly.
- Time comes from one `now()` function inside the API layer, so the server clock replaces it later. Remaining exam time is always computed from the stored start time.
- Types sent to the student (`StudentExam`, `StudentQuestion`) have no `correct` and no `explanation` until the Exam is published. A test fails if they appear.
- Sign-in is simulated by a test-user selector that returns the same session shape a real sign-in would; the role comes from the email (see `CONTEXT.md`).
- No new dependency for this decision.

## Alternatives considered
- MSW (mock HTTP at the network layer): closest to real endpoints, but adds a dependency and a service worker for little gain while the contract is still moving. Can be adopted later behind the same interface.
- json-server or a local Node server: extra process to run, not worth it for a front-end-only phase.
- Plain in-memory state: lost on reload, breaks the resume rule.

## Consequences and risks
- `localStorage` is readable by anyone on the device, so "the student never gets the correct answers before Publish" is enforced only at the contract level in the mock. The real guarantee needs the server.
- Two tabs of the same browser share one mock "server"; real-time presence ("En la sala") is simulated, not real.
- Seed data versioning is needed so a changed seed does not collide with stored data.
- The interface is our guess of the real API. Expect it to change when the backend team or the client gives a contract.

## Revisit when
A backend exists or its contract (OpenAPI or similar) is agreed: write the HTTP implementation, then supersede this ADR.
