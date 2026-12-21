import type { ExamStandings, QuestionStat, StandingsEntry } from '../api/types'

export type Level = 'outstanding' | 'on-track' | 'needs-support'

/** Revisable (CONTEXT.md): Destacado from 70, Necesita apoyo under 30. */
const OUTSTANDING_FROM = 70
const NEEDS_SUPPORT_UNDER = 30

export const levelOf = (score: number): Level =>
  score >= OUTSTANDING_FROM ? 'outstanding' : score < NEEDS_SUPPORT_UNDER ? 'needs-support' : 'on-track'

export interface RankedRow {
  position: number
  entry: StandingsEntry
  level: Level
}

export interface StandingsSummary {
  /** Students with a grade in this exam. */
  sent: number
  enrolled: number
  /** Rounded mean of the grades; null when nobody has one. */
  average: number | null
  needsSupport: number
}

export interface Standings {
  ranked: RankedRow[]
  /** Students without a grade (did not take the exam), by name. They count in no average. */
  unranked: StandingsEntry[]
  summary: StandingsSummary
}

const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name, 'es')

const hasGrade = (e: StandingsEntry): e is StandingsEntry & { score: number } =>
  e.score !== null && Number.isFinite(e.score)

/** Highest score first; ties share a position (1, 2, 2, 4) and are ordered by name. */
function rank<T extends { name: string }>(items: T[], score: (item: T) => number): { position: number; item: T }[] {
  const sorted = [...items].sort((a, b) => score(b) - score(a) || byName(a, b))
  const ranked: { position: number; item: T }[] = []
  sorted.forEach((item, i) => {
    const tied = i > 0 && score(sorted[i - 1]) === score(item)
    ranked.push({ position: tied ? ranked[i - 1].position : i + 1, item })
  })
  return ranked
}

const mean = (values: number[]) => (values.length ? Math.round(values.reduce((sum, v) => sum + v, 0) / values.length) : null)

export function buildStandings(entries: StandingsEntry[]): Standings {
  const graded = entries.filter(hasGrade)
  const ranked = rank(graded, (e) => e.score).map(({ position, item }) => ({ position, entry: item, level: levelOf(item.score) }))
  return {
    ranked,
    unranked: entries.filter((e) => !hasGrade(e)).sort(byName),
    summary: {
      sent: graded.length,
      enrolled: entries.length,
      average: mean(graded.map((e) => e.score)),
      needsSupport: ranked.filter((r) => r.level === 'needs-support').length,
    },
  }
}

export interface OverallRow {
  position: number
  entry: StandingsEntry
  /** One per exam, in the order given; null where the student did not take it. */
  grades: (number | null)[]
  average: number
  level: Level
}

export interface Overall {
  exams: { id: string; title: string; taken: number; average: number | null }[]
  ranked: OverallRow[]
  /** Students who took none of the exams. */
  unranked: StandingsEntry[]
  summary: { withExam: number; enrolled: number; average: number | null; needsSupport: number; closedExams: number }
}

/** Every student's average over the exams they took (a missed exam is not a zero), ranked like one exam. */
export function buildOverall(list: ExamStandings[]): Overall {
  const students = new Map<string, StandingsEntry>()
  for (const { students: entries } of list) for (const e of entries) if (!students.has(e.email)) students.set(e.email, e)
  const gradeOf = (exam: ExamStandings, email: string) => {
    const e = exam.students.find((s) => s.email === email)
    return e && hasGrade(e) ? e.score : null
  }
  const rows = [...students.values()].map((entry) => {
    const grades = list.map((exam) => gradeOf(exam, entry.email))
    return { name: entry.name, entry, grades, average: mean(grades.filter((g) => g !== null)) }
  })
  const withAverage = rows.filter((r): r is typeof r & { average: number } => r.average !== null)
  const ranked = rank(withAverage, (r) => r.average).map(({ position, item }) => ({
    position,
    entry: item.entry,
    grades: item.grades,
    average: item.average,
    level: levelOf(item.average),
  }))
  return {
    exams: list.map((exam) => {
      const grades = exam.students.filter(hasGrade).map((e) => e.score)
      return { id: exam.exam.id, title: exam.exam.title, taken: grades.length, average: mean(grades) }
    }),
    ranked,
    unranked: rows.filter((r) => r.average === null).map((r) => r.entry).sort(byName),
    summary: {
      withExam: ranked.length,
      enrolled: rows.length,
      average: mean(ranked.map((r) => r.average)),
      needsSupport: ranked.filter((r) => r.level === 'needs-support').length,
      closedExams: list.length,
    },
  }
}

export const filterByLevel = <T extends { level: Level }>(rows: T[], level: Level | 'all') =>
  level === 'all' ? rows : rows.filter((r) => r.level === level)

const rateOf = (correct: number, attempts: number) => Math.round((100 * correct) / attempts)

/** The questions with the lowest share of right answers, ties by number. Skips those nobody answered and those everybody got right. */
export const weakestQuestions = (stats: QuestionStat[], limit: number) =>
  stats
    .filter((s) => s.correctCount < s.attempts)
    .map((s) => ({ ...s, rate: rateOf(s.correctCount, s.attempts) }))
    .sort((a, b) => a.rate - b.rate || a.number - b.number)
    .slice(0, limit)

/** Share of right answers per topic over all its questions, weakest first. */
export function weakestTopics(stats: QuestionStat[]) {
  const topics = new Map<string, { questions: number; correct: number; attempts: number }>()
  for (const s of stats.filter((s) => s.attempts > 0)) {
    const t = topics.get(s.topic) ?? { questions: 0, correct: 0, attempts: 0 }
    topics.set(s.topic, { questions: t.questions + 1, correct: t.correct + s.correctCount, attempts: t.attempts + s.attempts })
  }
  return [...topics]
    .map(([topic, t]) => ({ topic, questions: t.questions, rate: rateOf(t.correct, t.attempts) }))
    .sort((a, b) => a.rate - b.rate || a.topic.localeCompare(b.topic, 'es'))
}
