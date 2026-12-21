# EI responsive refinement

Status: Ready

## Initial audit

The working tree already includes an EI v1 pass. Use that state as the comparison baseline and preserve the design assets and local changes. The Tailwind 4 stylesheet already imports the attached EI token sheet. The original EI mockup CSS supplies layout and density references. React Router and Base UI already provide the existing entry points and control semantics.

Chrome baseline at 1440 × 900, 768 × 1024, and 390 × 844 passed 24 existing scenarios. The expanded baseline passed 25 of 27 runs. The new Bank viewport regression failed on tablet and mobile because the validation status was entirely outside the viewport. The project gate passed with 280 tests and one todo.

| Priority | Finding | Planned change |
| --- | --- | --- |
| 1 | The teacher rail depends on tooltips and icons. The tablet builder spends width on the rail while stacking its full form underneath. | Label the navigation on every viewport and place it above content at tablet and mobile widths. |
| 1 | The narrow Bank table shows the question and Topic but pushes validation and Edit offscreen. Large counters and stacked filters delay the first row. | Keep the desktop table and expose metadata and Edit in a compact narrow layout. Group totals and keep filters separate from any overflow. |
| 2 | Configuration, policy notes and selection compete in the builder. The live board uses large controls and inconsistent row alignment. | Group configuration, give the selection column more room, show the selection state on the row, and align the roster and controls. |
| 2 | Muted foreground over the main background measured 4.43:1. | Mix the muted palette value with foreground in the semantic token. The resulting ratio is approximately 4.76:1 on the main background. |
| 2 | The student home repeats status copy, and the Attempt uses separate surfaces for the heading, question, and each option. | Surface the live Exam with one clear action, group the question and answers, and improve keyboard focus and non-color state markers. |
| 3 | An existing screenshot of the result does not require a submitted Attempt, and the design includes standings without an implemented route or API. | Capture the actual Attempt, Close, Publish, and review flow. Keep standings and new statistics outside the existing UI scope. |

## Acceptance criteria

- Keep the same routes, mock contract, limits and workflow. Reuse the existing forms and math renderers.
- Keep teacher actions, translated status labels, and student feedback readable at the three target widths.
- Use the EI palette and semantic height, border, and focus tokens. Keep lime for student emphasis and the existing brand mark.
- Keep horizontal scrolling local to content that requires it, such as unusually wide formulas.
- Capture matching before and after screens and verify keyboard, formula editing, and the complete mock Attempt and Publish cycle.

## Slices

- [x] Responsive teacher navigation and Bank.
- [x] Exam builder and teacher results.
- [x] Student home, Attempt, and review.
- [x] Browser evidence and project gate.

## Implementation

- `src/styles/theme.css` defines the shared page header and locally scrollable math content, plus the contrast adjustment. `src/components/ui/button.tsx`, `src/components/ui/input.tsx`, and `src/components/OptionSelect.tsx` share the control dimensions and strengthen focus styling.
- `TeacherShell`, `TeacherSubjectsPage`, `TeacherExamsPage`, `BankPage`, `ExamBuilderPage`, and `LiveExamPage` cover the teacher journey. `QuestionEditorPage` and `ImportPage` use the shared header.
- `StudentHomePage`, `StudentSubjectPage`, `ExamPage`, `ConfirmStart`, `TakeExam`, and `ResultPage` cover the student journey. Indigo indicates primary actions in the formal Attempt. Lime highlights the available Exam entry and the published score.
- `playwright.config.ts` and `test/e2e/screens.spec.ts` define the three viewports and exercise the display and mock workflows. The browser suite uses a generated .docx file. The existing Word auto-numbering todo remains open.

## Visual evidence

The local [comparison gallery](../../e2e-screens/comparativa/index.html) pairs captures from the starting working tree and the refactor. It contains 21 pairs per viewport and four additional final states per viewport. Every image opens at full size. Screenshots use CSS pixel scaling and preserve full page content where applicable.

Generate a fresh set with `E2E_SCREEN_DIR=e2e-screens/comparativa/despues npx playwright test`. The baseline is a local artifact because it was captured from an already modified working tree.

## Verification

- `bash .agents/verify.sh` exited 0 (lint, TypeScript, and Vitest). Vitest reported 280 passing tests and one existing todo.
- `E2E_SCREEN_DIR=e2e-screens/comparativa/despues npx playwright test` exited 0 with 30 passing Chrome runs across 390 × 844, 768 × 1024, and 1440 × 900. Assertions covered document width against the viewport, Bank actions, keyboard focus, hover, selected and disabled controls, validation and no-match states, and the start loading state. The browser exercised Play, saving and resuming an Attempt, submitting, closing, publishing, and reviewing the grade. It also edited with MathLive and rendered KaTeX from the published Exam and a generated Word file.
- The stricter viewport check found 394 px of content in a 390 px viewport in Word import. The file header can now shrink and wrap the filename. Preview content containing wide formulas scrolls locally.
- `npm run build` and `git diff --check` exited 0. Vite still reports its existing chunk size warning.
- No manual screen-reader or physical-device session was run. Standings, ranking, and a separate analytics screen have no implementation or route in the current project.
