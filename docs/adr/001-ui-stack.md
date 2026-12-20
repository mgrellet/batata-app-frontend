# ADR-001: UI stack: React, Vite, Tailwind 4, shadcn

**Status:** Accepted

## Context
The project was scaffolded by the human with Vite, React 19, TypeScript, Tailwind 4 and shadcn before this ADR. Mockups are in `docs/design/`. Screens must be responsive (student: laptop, tablet or phone; teacher: desktop-first).

## Decision
- React 19 + TypeScript + Vite 8, as already installed.
- Tailwind 4 through `@tailwindcss/vite` (no `tailwind.config`; theme lives in `src/index.css`).
- shadcn components, style `base-nova` on `@base-ui/react`, icons from `lucide-react`, imported through the `@/` alias. New components are added with the shadcn CLI into `src/components/ui/`.
- Generated files in `src/components/ui/` are not hand-edited beyond what the design needs; ESLint rule `react-refresh/only-export-components` is off there.

## Alternatives considered
None evaluated: the human chose this stack.

## Consequences and risks
- Fast to build the mockup screens; the design tokens come from shadcn CSS variables.
- `shadcn` is listed as a runtime dependency in `package.json` (it provides `shadcn/tailwind.css`); keep it.
- Version numbers in `package.json` are recent majors; check they resolve when installing on a clean machine.

## Revisit when
The client brings a design system or brand that does not map to these tokens.
