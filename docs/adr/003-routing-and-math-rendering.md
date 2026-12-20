# ADR-003: Routing and math rendering

**Status:** Proposed (provisional)

## Context
Screens are split by role (teacher, student) and by Subject, and an open Attempt must survive a reload, so each screen needs a URL. Questions are written in LaTeX (the editor mockup stores `$\lim_{x \to 2} \frac{x^2 - 4}{x - 2}$`) and must render in the exam, the review and the editor preview.

## Decision
- Routing: React Router, installed in `build` ticket 0 (the walking skeleton).
- Math: KaTeX, installed in slice 2, rendered client-side in one `<MathText>` component; no other component calls KaTeX directly.
- Server state and forms: no extra library yet; plain hooks over the `Api` interface (ADR-002). Add one only when a slice shows a concrete need.

## Alternatives considered
- TanStack Router: stronger typing, more setup than this phase needs.
- MathJax: heavier and slower to render long exams; KaTeX covers the notation in the mockups.
- Storing questions as images or pre-rendered HTML: breaks editing and the "as the student sees it" preview.

## Consequences and risks
- Two new dependencies: React Router arrived in ticket 0; KaTeX arrives with the first slice that renders a formula (slice 2).
- KaTeX supports a subset of LaTeX; Word imports with unusual formulas land in "Fórmula a revisar" (mockup) and need the teacher.
- Rendering untrusted question text must not allow raw HTML injection: KaTeX output only, no `dangerouslySetInnerHTML` on teacher text.

## Revisit when
A needed formula does not render in KaTeX, or routes need data loading or guards that React Router makes awkward.
