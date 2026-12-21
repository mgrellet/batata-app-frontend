import { beforeEach, describe, expect, it } from 'vitest'
import type { Api } from '@/api'
import { createLocalApi } from '@/api/local/localApi'

const MATH_EXAM = 'mat-examen-1' // live in the seed, 6 questions
const PHYSICS_EXAM = 'fis-examen-1' // ready in the seed

const JOSE = 'jose.m@example.com'
const LUCIA = 'lucia.r@example.com'
const SANTIAGO = 'santiago.paz@example.com'
const CAMILA = 'camila.rojas@example.com'
const MATEO = 'mateo.benitez@example.com'

// Correct options of the seed exam: q1 c, q2 b, q3 b, q4 b, q5 b, q6 b.
const ALL_CORRECT = { q1: 'c', q2: 'b', q3: 'b', q4: 'b', q5: 'b', q6: 'b' }

let clock: number
const api: Api = createLocalApi(localStorage, () => clock)

async function as(email: string): Promise<Api> {
  await api.signIn(email)
  return api
}

async function take(email: string, answers: Record<string, string>) {
  await (await as(email)).startAttempt(MATH_EXAM)
  for (const [question, option] of Object.entries(answers)) await api.saveAnswer(MATH_EXAM, question, option)
  await api.submitAttempt(MATH_EXAM)
}

/** Santiago gets 2 of 6 right, Camila all; Mateo never starts. */
async function runAndCloseTheExam() {
  await take(SANTIAGO, { q1: 'c', q2: 'a', q4: 'b' })
  await take(CAMILA, ALL_CORRECT)
  await (await as(JOSE)).closeExam(MATH_EXAM)
}

beforeEach(() => {
  clock = Date.UTC(2026, 11, 20, 12, 0, 0)
})

describe('getExamStandings', () => {
  it('gives the teacher every enrolled student with grade and counts once the exam is closed', async () => {
    await runAndCloseTheExam()
    const { exam, students } = await (await as(JOSE)).getExamStandings(MATH_EXAM)
    expect(exam.id).toBe(MATH_EXAM)
    expect(exam.status).toBe('closed')
    const byEmail = Object.fromEntries(students.map((s) => [s.email, s]))
    expect(byEmail[SANTIAGO]).toMatchObject({ name: 'Santiago Paz', status: 'submitted', score: 33, correctCount: 2, total: 6 })
    expect(byEmail[CAMILA]).toMatchObject({ status: 'submitted', score: 100, correctCount: 6, total: 6 })
    expect(byEmail[MATEO]).toMatchObject({ status: 'did-not-take', score: null, correctCount: 0, total: 6 })
  })

  it('still works after Publish', async () => {
    await runAndCloseTheExam()
    await api.publishExam(MATH_EXAM)
    const { exam, students } = await api.getExamStandings(MATH_EXAM)
    expect(exam.status).toBe('published')
    expect(students).toHaveLength(3)
  })

  it('refuses an exam that is not closed yet', async () => {
    const jose = await as(JOSE)
    await expect(jose.getExamStandings(MATH_EXAM)).rejects.toThrow('exam-not-closed') // live
    await expect(jose.getExamStandings(PHYSICS_EXAM)).rejects.toThrow('exam-not-closed') // ready
  })

  it('refuses students, a teacher of another subject and no session', async () => {
    await runAndCloseTheExam()
    await expect((await as(SANTIAGO)).getExamStandings(MATH_EXAM)).rejects.toThrow('forbidden')
    await expect((await as(LUCIA)).getExamStandings(MATH_EXAM)).rejects.toThrow('forbidden')
    await api.signOut()
    await expect(api.getExamStandings(MATH_EXAM)).rejects.toThrow('forbidden')
  })

  it('rejects an exam that does not exist', async () => {
    await expect((await as(JOSE)).getExamStandings('nope')).rejects.toThrow('exam-not-found')
  })
})

describe('getExamQuestionStats', () => {
  it('counts, per question in the exam order, how many of those who took it got it right', async () => {
    await runAndCloseTheExam()
    const { exam, questions } = await (await as(JOSE)).getExamQuestionStats(MATH_EXAM)
    expect(exam.id).toBe(MATH_EXAM)
    expect(questions.map((q) => [q.questionId, q.number, q.correctCount, q.attempts])).toEqual([
      ['q1', 1, 2, 2],
      ['q2', 2, 1, 2], // Santiago chose a wrong option, Camila the right one
      ['q3', 3, 1, 2], // Santiago left it blank
      ['q4', 4, 2, 2],
      ['q5', 5, 1, 2],
      ['q6', 6, 1, 2],
    ])
    expect(questions.every((q) => q.topic.length > 0)).toBe(true)
  })

  it('has the same rules as the standings: teacher of the subject, exam closed', async () => {
    const jose = await as(JOSE)
    await expect(jose.getExamQuestionStats(MATH_EXAM)).rejects.toThrow('exam-not-closed')
    await runAndCloseTheExam()
    await expect((await as(SANTIAGO)).getExamQuestionStats(MATH_EXAM)).rejects.toThrow('forbidden')
    await expect((await as(LUCIA)).getExamQuestionStats(MATH_EXAM)).rejects.toThrow('forbidden')
    await expect((await as(JOSE)).getExamQuestionStats('nope')).rejects.toThrow('exam-not-found')
  })
})
