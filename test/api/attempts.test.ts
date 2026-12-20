import { beforeEach, describe, expect, it } from 'vitest'
import type { Api } from '@/api'
import { createLocalApi } from '@/api/local/localApi'

const MATH_EXAM = 'mat-examen-1' // live in the seed, 90 minutes
const PHYSICS_EXAM = 'fis-examen-1' // ready, not live
const MINUTE = 60_000

const SANTIAGO = 'santiago.paz@example.com' // Matemática + Física
const CAMILA = 'camila.rojas@example.com' // Matemática + Física
const MATEO = 'mateo.benitez@example.com' // Matemática only
const TEACHER = 'jose.m@example.com'
const NOT_ENROLLED = 'valeria.gomez@example.com'

let clock: number
const now = () => clock
const newApi = (): Api => createLocalApi(localStorage, now)

async function asStudent(email: string, api: Api = newApi()) {
  await api.signIn(email)
  return api
}

beforeEach(() => {
  clock = Date.UTC(2026, 11, 20, 12, 0, 0)
})

describe('live exam of a subject', () => {
  it('shows the enabled exam to an enrolled student and nothing when none is enabled', async () => {
    const api = await asStudent(SANTIAGO)
    expect((await api.getLiveExam('matematica'))?.id).toBe(MATH_EXAM)
    expect(await api.getLiveExam('fisica')).toBeNull()
  })

  it('refuses a student who is not enrolled in the subject, a teacher, and no session', async () => {
    const mateo = await asStudent(MATEO)
    await expect(mateo.getLiveExam('fisica')).rejects.toThrow('forbidden')
    const teacher = await asStudent(TEACHER)
    await expect(teacher.getLiveExam('matematica')).rejects.toThrow('forbidden')
    await expect(newApi().getLiveExam('matematica')).rejects.toThrow('forbidden')
  })
})

describe('exam summary', () => {
  it('gives an enrolled student the title, duration and size of an exam, live or not', async () => {
    const api = await asStudent(SANTIAGO)
    expect(await api.getExam(MATH_EXAM)).toMatchObject({
      id: MATH_EXAM,
      subjectId: 'matematica',
      durationMinutes: 90,
      questionCount: 6,
    })
    expect((await api.getExam(PHYSICS_EXAM)).subjectId).toBe('fisica')
  })

  it('refuses users who are not enrolled in its subject and unknown exams', async () => {
    await expect(asStudent(MATEO).then((a) => a.getExam(PHYSICS_EXAM))).rejects.toThrow('forbidden')
    await expect(asStudent(TEACHER).then((a) => a.getExam(MATH_EXAM))).rejects.toThrow('forbidden')
    await expect(asStudent(SANTIAGO).then((a) => a.getExam('nope'))).rejects.toThrow('exam-not-found')
  })
})

describe('starting an attempt', () => {
  it('starts with the exam duration, no answers and every question', async () => {
    const api = await asStudent(SANTIAGO)
    const attempt = await api.startAttempt(MATH_EXAM)
    expect(attempt.status).toBe('in-progress')
    expect(Date.parse(attempt.deadline) - Date.parse(attempt.startedAt)).toBe(90 * MINUTE)
    expect(attempt.startedAt).toBe(new Date(clock).toISOString())
    expect(attempt.answers).toEqual({})
    expect(attempt.marked).toEqual([])
    expect(attempt.questions).toHaveLength(6)
  })

  it('never sends correct answers or explanations to the student', async () => {
    const api = await asStudent(SANTIAGO)
    await api.startAttempt(MATH_EXAM)
    const attempt = await api.submitAttempt(MATH_EXAM)
    const json = JSON.stringify(attempt)
    expect(json).not.toMatch(/correct|explanation/i)
    expect(json).not.toContain('Factorizá el numerador')
  })

  it('gives no extra time when starting again: same start, same deadline', async () => {
    const api = await asStudent(SANTIAGO)
    const first = await api.startAttempt(MATH_EXAM)
    clock += 10 * MINUTE
    const again = await api.startAttempt(MATH_EXAM)
    expect(again.startedAt).toBe(first.startedAt)
    expect(again.deadline).toBe(first.deadline)
  })

  it('refuses an exam that is not live, and a user who is not an enrolled student', async () => {
    const santiago = await asStudent(SANTIAGO)
    await expect(santiago.startAttempt(PHYSICS_EXAM)).rejects.toThrow('exam-not-live')
    await expect(asStudent(NOT_ENROLLED).then((a) => a.startAttempt(MATH_EXAM))).rejects.toThrow('forbidden')
    await expect(asStudent(TEACHER).then((a) => a.startAttempt(MATH_EXAM))).rejects.toThrow('forbidden')
    await expect(asStudent(MATEO).then((a) => a.startAttempt(PHYSICS_EXAM))).rejects.toThrow('forbidden')
  })

  it('has no attempt before the student confirms the start', async () => {
    const api = await asStudent(SANTIAGO)
    expect(await api.getAttempt(MATH_EXAM)).toBeNull()
  })

  it('keeps attempts private to each student', async () => {
    const santiago = await asStudent(SANTIAGO)
    await santiago.startAttempt(MATH_EXAM)
    const camila = await asStudent(CAMILA)
    expect(await camila.getAttempt(MATH_EXAM)).toBeNull()
  })
})

describe('question order', () => {
  const ids = (a: { questions: { id: string }[] }) => a.questions.map((q) => q.id)

  it('is a shuffle of the exam questions, stable across reloads', async () => {
    const api = await asStudent(SANTIAGO)
    const started = await api.startAttempt(MATH_EXAM)
    const reloaded = await asStudent(SANTIAGO, newApi()).then((a) => a.getAttempt(MATH_EXAM))
    expect(ids(reloaded!)).toEqual(ids(started))
    expect([...ids(started)].sort()).toEqual(['q1', 'q2', 'q3', 'q4', 'q5', 'q6'])
  })

  it('differs between students', async () => {
    const orders = []
    for (const email of [SANTIAGO, CAMILA, MATEO]) {
      const api = await asStudent(email)
      orders.push(ids(await api.startAttempt(MATH_EXAM)).join())
    }
    expect(new Set(orders).size).toBeGreaterThan(1)
  })
})

describe('answering', () => {
  it('saves each chosen answer immediately and lets the student change it', async () => {
    const api = await asStudent(SANTIAGO)
    await api.startAttempt(MATH_EXAM)
    await api.saveAnswer(MATH_EXAM, 'q1', 'b')
    const view = await api.saveAnswer(MATH_EXAM, 'q1', 'c')
    expect(view.answers).toEqual({ q1: 'c' })
  })

  it('marks and unmarks a question for review', async () => {
    const api = await asStudent(SANTIAGO)
    await api.startAttempt(MATH_EXAM)
    expect((await api.setMarked(MATH_EXAM, 'q2', true)).marked).toEqual(['q2'])
    expect((await api.setMarked(MATH_EXAM, 'q2', false)).marked).toEqual([])
  })

  it('rejects a question or option that does not exist', async () => {
    const api = await asStudent(SANTIAGO)
    await api.startAttempt(MATH_EXAM)
    await expect(api.saveAnswer(MATH_EXAM, 'nope', 'a')).rejects.toThrow('invalid-answer')
    await expect(api.saveAnswer(MATH_EXAM, 'q1', 'z')).rejects.toThrow('invalid-answer')
  })

  it('resumes after a reload with the same answers, marks and deadline', async () => {
    const api = await asStudent(SANTIAGO)
    const started = await api.startAttempt(MATH_EXAM)
    await api.saveAnswer(MATH_EXAM, 'q3', 'a')
    await api.setMarked(MATH_EXAM, 'q4', true)
    clock += 20 * MINUTE
    const resumed = await createLocalApi(localStorage, now).getAttempt(MATH_EXAM)
    expect(resumed?.answers).toEqual({ q3: 'a' })
    expect(resumed?.marked).toEqual(['q4'])
    expect(resumed?.deadline).toBe(started.deadline)
    expect(resumed?.status).toBe('in-progress')
  })
})

describe('submitting', () => {
  it('is final: later answers are ignored', async () => {
    const api = await asStudent(SANTIAGO)
    await api.startAttempt(MATH_EXAM)
    await api.saveAnswer(MATH_EXAM, 'q1', 'c')
    const sent = await api.submitAttempt(MATH_EXAM)
    expect(sent.status).toBe('submitted')
    const after = await api.saveAnswer(MATH_EXAM, 'q1', 'a')
    expect(after.status).toBe('submitted')
    expect(after.answers).toEqual({ q1: 'c' })
    expect((await api.setMarked(MATH_EXAM, 'q1', true)).marked).toEqual([])
  })
})

describe('time running out', () => {
  it('is still in progress one millisecond before the deadline and over exactly at it', async () => {
    const api = await asStudent(SANTIAGO)
    const { deadline } = await api.startAttempt(MATH_EXAM)
    clock = Date.parse(deadline) - 1
    expect((await api.getAttempt(MATH_EXAM))?.status).toBe('in-progress')
    clock = Date.parse(deadline)
    expect((await api.getAttempt(MATH_EXAM))?.status).toBe('timed-out')
  })

  it('submits by itself keeping the answers given, even if the student was away', async () => {
    const api = await asStudent(SANTIAGO)
    await api.startAttempt(MATH_EXAM)
    await api.saveAnswer(MATH_EXAM, 'q1', 'c')
    clock += 95 * MINUTE
    const view = await createLocalApi(localStorage, now).getAttempt(MATH_EXAM)
    expect(view?.status).toBe('timed-out')
    expect(view?.answers).toEqual({ q1: 'c' })
  })

  it('ignores answers and submissions that arrive after the deadline', async () => {
    const api = await asStudent(SANTIAGO)
    await api.startAttempt(MATH_EXAM)
    await api.saveAnswer(MATH_EXAM, 'q1', 'c')
    clock += 91 * MINUTE
    const late = await api.saveAnswer(MATH_EXAM, 'q2', 'a')
    expect(late.status).toBe('timed-out')
    expect(late.answers).toEqual({ q1: 'c' })
    expect((await api.submitAttempt(MATH_EXAM)).status).toBe('timed-out')
  })
})
