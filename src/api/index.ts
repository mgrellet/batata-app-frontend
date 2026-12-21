import { createLocalApi } from './local/localApi'
import { seed } from './local/seed'
import type { Role } from './types'

export type {
  Api,
  AttemptStatus,
  AttemptView,
  BankCatalog,
  BankQuestion,
  BankQuestionInput,
  ExamDraft,
  ExamInput,
  ExamResult,
  ExamStandings,
  ExamStatus,
  ExamSummary,
  LiveBoard,
  QuestionKind,
  QuestionStat,
  QuestionStats,
  ReviewItem,
  Role,
  RosterEntry,
  RosterStatus,
  Session,
  StandingsEntry,
  StudentOption,
  StudentQuestion,
  Subject,
} from './types'

/** The one place that chooses the implementation. Swap for an HTTP client when a backend exists. */
export const api = createLocalApi(localStorage)

/** Mock only: forgets everything the app stored (exams, attempts, questions, session) and goes back to the seed. */
export function resetDemoData(): void {
  for (const key of Object.keys(localStorage)) {
    if (key.startsWith('app:v1:')) localStorage.removeItem(key)
  }
}

/** Mock only: accounts offered by the simulated Google sign-in. Remove with the mock. */
export const testAccounts: { email: string; name: string; role: Role }[] = [
  ...seed.teachers.map((p) => ({ ...p, role: 'teacher' as const })),
  ...seed.students.map((p) => ({ ...p, role: 'student' as const })),
  ...seed.notEnrolled.map((p) => ({ ...p, role: 'none' as const })),
]
