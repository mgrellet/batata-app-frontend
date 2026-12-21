import { describe, expect, it } from 'vitest'
import type { ExamStandings, QuestionStat, StandingsEntry } from '../../src/api/types'
import { buildOverall, buildStandings, filterByLevel, levelOf, weakestQuestions, weakestTopics } from '../../src/lib/standings'

const entry = (name: string, score: number | null, status: StandingsEntry['status'] = 'submitted'): StandingsEntry => ({
  email: `${name.toLowerCase().replace(/\s/g, '.')}@mail.test`,
  name,
  status,
  score,
  correctCount: score === null ? 0 : Math.round(score / 5),
  total: 20,
})

describe('levelOf', () => {
  it('uses 70 and 30 as the edges', () => {
    expect(levelOf(100)).toBe('outstanding')
    expect(levelOf(70)).toBe('outstanding')
    expect(levelOf(69)).toBe('on-track')
    expect(levelOf(30)).toBe('on-track')
    expect(levelOf(29)).toBe('needs-support')
    expect(levelOf(0)).toBe('needs-support')
  })
})

describe('buildStandings', () => {
  it('orders from the highest score to the lowest and gives each row its level', () => {
    const { ranked } = buildStandings([entry('Bruno', 40), entry('Ana', 90), entry('Carla', 20)])
    expect(ranked.map((r) => [r.position, r.entry.name, r.level])).toEqual([
      [1, 'Ana', 'outstanding'],
      [2, 'Bruno', 'on-track'],
      [3, 'Carla', 'needs-support'],
    ])
  })

  it('gives ties the same position, skips the next one, and orders the tie by name', () => {
    const { ranked } = buildStandings([entry('Zoe', 80), entry('Ana', 90), entry('Mateo', 80), entry('Luz', 50)])
    expect(ranked.map((r) => [r.position, r.entry.name])).toEqual([
      [1, 'Ana'],
      [2, 'Mateo'],
      [2, 'Zoe'],
      [4, 'Luz'],
    ])
  })

  it('orders names the Spanish way, accents included', () => {
    const { ranked } = buildStandings([entry('Zoe', 50), entry('Álvaro', 50), entry('Bruno', 50)])
    expect(ranked.map((r) => r.entry.name)).toEqual(['Álvaro', 'Bruno', 'Zoe'])
  })

  it('leaves students who did not take the exam out of the ranking, averages and counts', () => {
    const s = buildStandings([entry('Ana', 80), entry('Bruno', 40), entry('Dani', null, 'did-not-take')])
    expect(s.ranked).toHaveLength(2)
    expect(s.unranked.map((e) => e.name)).toEqual(['Dani'])
    expect(s.summary).toEqual({ sent: 2, enrolled: 3, average: 60, needsSupport: 0 })
  })

  it('lists the students who did not take it by name', () => {
    const { unranked } = buildStandings([entry('Zoe', null, 'did-not-take'), entry('Ana', null, 'did-not-take')])
    expect(unranked.map((e) => e.name)).toEqual(['Ana', 'Zoe'])
  })

  it('rounds the average and counts who needs support', () => {
    const { summary } = buildStandings([entry('Ana', 85), entry('Bruno', 20), entry('Carla', 10)])
    expect(summary).toEqual({ sent: 3, enrolled: 3, average: 38, needsSupport: 2 })
  })

  it('has no average when nobody took the exam', () => {
    const s = buildStandings([entry('Ana', null, 'did-not-take')])
    expect(s.ranked).toEqual([])
    expect(s.summary).toEqual({ sent: 0, enrolled: 1, average: null, needsSupport: 0 })
  })

  it('does not break on an empty roster', () => {
    const s = buildStandings([])
    expect(s).toEqual({ ranked: [], unranked: [], summary: { sent: 0, enrolled: 0, average: null, needsSupport: 0 } })
  })

  it('treats a missing or NaN grade as not ranked (an exam with no questions)', () => {
    const s = buildStandings([entry('Ana', Number.NaN), entry('Bruno', null)])
    expect(s.ranked).toEqual([])
    expect(s.unranked).toHaveLength(2)
    expect(s.summary.average).toBeNull()
    expect(s.summary.sent).toBe(0)
  })
})

describe('filterByLevel', () => {
  const { ranked } = buildStandings([entry('Ana', 90), entry('Bruno', 50), entry('Carla', 10), entry('Dani', 75)])

  it('keeps everything for "all"', () => {
    expect(filterByLevel(ranked, 'all')).toHaveLength(4)
  })

  it('keeps one level and the original positions', () => {
    expect(filterByLevel(ranked, 'outstanding').map((r) => [r.position, r.entry.name])).toEqual([
      [1, 'Ana'],
      [2, 'Dani'],
    ])
    expect(filterByLevel(ranked, 'needs-support').map((r) => [r.position, r.entry.name])).toEqual([[4, 'Carla']])
  })
})

describe('buildOverall', () => {
  const exam = (id: string, students: StandingsEntry[]): ExamStandings => ({
    exam: { id, subjectId: 'm', title: `Examen ${id}`, durationMinutes: 60, questionCount: 20, status: 'closed', built: true },
    students,
  })
  const none = (name: string) => entry(name, null, 'did-not-take')

  it('averages each student over the exams they took and ranks by it, with one grade per exam', () => {
    const overall = buildOverall([
      exam('1', [entry('Ana', 80), entry('Bruno', 60), entry('Carla', 20)]),
      exam('2', [entry('Ana', 100), entry('Bruno', 40), entry('Carla', 10)]),
    ])
    expect(overall.ranked.map((r) => [r.position, r.entry.name, r.grades, r.average, r.level])).toEqual([
      [1, 'Ana', [80, 100], 90, 'outstanding'],
      [2, 'Bruno', [60, 40], 50, 'on-track'],
      [3, 'Carla', [20, 10], 15, 'needs-support'],
    ])
  })

  it('does not count an exam the student did not take as a zero', () => {
    const overall = buildOverall([exam('1', [entry('Ana', 80), none('Bruno')]), exam('2', [entry('Ana', 60), entry('Bruno', 50)])])
    const bruno = overall.ranked.find((r) => r.entry.name === 'Bruno')!
    expect(bruno.grades).toEqual([null, 50])
    expect(bruno.average).toBe(50)
  })

  it('gives ties the same position and orders them by name', () => {
    const overall = buildOverall([exam('1', [entry('Zoe', 50), entry('Ana', 50), entry('Luz', 90)])])
    expect(overall.ranked.map((r) => [r.position, r.entry.name])).toEqual([[1, 'Luz'], [2, 'Ana'], [2, 'Zoe']])
  })

  it('leaves out who took none of the exams', () => {
    const overall = buildOverall([exam('1', [entry('Ana', 80), none('Dani')]), exam('2', [entry('Ana', 60), none('Dani')])])
    expect(overall.ranked).toHaveLength(1)
    expect(overall.unranked.map((e) => e.name)).toEqual(['Dani'])
  })

  it('sums up the exams and the students', () => {
    const overall = buildOverall([
      exam('1', [entry('Ana', 90), entry('Bruno', 20), none('Carla')]),
      exam('2', [entry('Ana', 70), entry('Bruno', 10), none('Carla')]),
    ])
    expect(overall.summary).toEqual({ withExam: 2, enrolled: 3, average: 48, needsSupport: 1, closedExams: 2 })
    expect(overall.exams).toEqual([
      { id: '1', title: 'Examen 1', taken: 2, average: 55 },
      { id: '2', title: 'Examen 2', taken: 2, average: 40 },
    ])
  })

  it('has no average for an exam nobody took, and copes with no exams at all', () => {
    expect(buildOverall([exam('1', [none('Ana')])]).exams[0]).toMatchObject({ taken: 0, average: null })
    const empty = buildOverall([])
    expect(empty.ranked).toEqual([])
    expect(empty.summary).toEqual({ withExam: 0, enrolled: 0, average: null, needsSupport: 0, closedExams: 0 })
  })

  it('filters by level like the per-exam table', () => {
    const { ranked } = buildOverall([exam('1', [entry('Ana', 90), entry('Bruno', 10)])])
    expect(filterByLevel(ranked, 'needs-support').map((r) => r.entry.name)).toEqual(['Bruno'])
  })
})

describe('weakestQuestions and weakestTopics', () => {
  const q = (number: number, topic: string, correctCount: number, attempts = 10): QuestionStat => ({
    questionId: `q${number}`,
    number,
    topic,
    correctCount,
    attempts,
  })
  const stats = [q(1, 'T1 · Límites', 9), q(2, 'T1 · Límites', 3), q(3, 'T2 · Derivadas', 3), q(4, 'T2 · Derivadas', 8), q(5, 'T3 · Integrales', 0, 0)]

  it('lists the questions with the lowest share of right answers first, ties by number, and skips those nobody answered', () => {
    expect(weakestQuestions(stats, 3).map((s) => [s.number, s.rate])).toEqual([
      [2, 30],
      [3, 30],
      [4, 80],
    ])
  })

  it('does not call a question failed when everybody got it right', () => {
    expect(weakestQuestions([q(1, 'T1', 10)], 3)).toEqual([])
  })

  it('cuts the list at the limit', () => {
    expect(weakestQuestions(stats, 1)).toHaveLength(1)
  })

  it('groups by topic, weakest first, counting every answer of the topic', () => {
    expect(weakestTopics(stats)).toEqual([
      { topic: 'T2 · Derivadas', questions: 2, rate: 55 },
      { topic: 'T1 · Límites', questions: 2, rate: 60 },
    ])
  })

  it('has nothing to show when nobody took the exam', () => {
    expect(weakestQuestions([q(1, 'T1', 0, 0)], 3)).toEqual([])
    expect(weakestTopics([q(1, 'T1', 0, 0)])).toEqual([])
  })
})
