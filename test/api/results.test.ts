import { beforeEach, describe, expect, it } from 'vitest'
import type { Api } from '@/api'
import { createLocalApi } from '@/api/local/localApi'

const MATH_EXAM = 'mat-examen-1' // live in the seed, 6 questions
const PHYSICS_EXAM = 'fis-examen-1'

const JOSE = 'jose.m@example.com'
const LUCIA = 'lucia.r@example.com'
const SANTIAGO = 'santiago.paz@example.com'
const CAMILA = 'camila.rojas@example.com'
const MATEO = 'mateo.benitez@example.com'
const NOT_ENROLLED = 'valeria.gomez@example.com'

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

/** Santiago gets 2 of 6 right (q1, q4), one wrong (q2) and the rest blank; Camila gets all; Mateo never starts. */
async function runAndCloseTheExam() {
  await take(SANTIAGO, { q1: 'c', q2: 'a', q4: 'b' })
  await take(CAMILA, ALL_CORRECT)
  await (await as(JOSE)).closeExam(MATH_EXAM)
}

beforeEach(() => {
  clock = Date.UTC(2026, 11, 20, 12, 0, 0)
})

describe('grades for the teacher, before publishing', () => {
  it('shows each student their grade as a percentage of correct answers once the exam is over', async () => {
    await runAndCloseTheExam()
    const board = await (await as(JOSE)).getLiveBoard(MATH_EXAM)
    const scoreOf = (email: string) => board.students.find((s) => s.email === email)?.score
    expect(scoreOf(SANTIAGO)).toBe(33) // 2 of 6, rounded
    expect(scoreOf(CAMILA)).toBe(100)
    expect(scoreOf(MATEO)).toBeNull() // did not take it
  })

  it('has no grades while the exam is still live', async () => {
    await take(SANTIAGO, ALL_CORRECT)
    const board = await (await as(JOSE)).getLiveBoard(MATH_EXAM)
    expect(board.students.every((s) => s.score === null)).toBe(true)
  })
})

describe('Publish', () => {
  it('is only possible once the exam is closed', async () => {
    const jose = await as(JOSE)
    await expect(jose.publishExam(MATH_EXAM)).rejects.toThrow('exam-not-closed') // live
    await expect(jose.publishExam(PHYSICS_EXAM)).rejects.toThrow('exam-not-closed') // ready
    await jose.closeExam(MATH_EXAM)
    expect((await jose.publishExam(MATH_EXAM)).status).toBe('published')
  })

  it('is remembered after a reload and can be pressed again without harm', async () => {
    await runAndCloseTheExam()
    const jose = await as(JOSE)
    await jose.publishExam(MATH_EXAM)
    expect((await jose.publishExam(MATH_EXAM)).status).toBe('published')
    const reloaded = createLocalApi(localStorage, () => clock)
    await reloaded.signIn(JOSE)
    expect((await reloaded.listExams('matematica'))[0].status).toBe('published')
  })

  it('is refused to students and to a teacher of another subject', async () => {
    await runAndCloseTheExam()
    await expect((await as(SANTIAGO)).publishExam(MATH_EXAM)).rejects.toThrow('forbidden')
    await expect((await as(LUCIA)).publishExam(MATH_EXAM)).rejects.toThrow('forbidden')
  })

  it('leaves the exam closed for good: it cannot be played again, and Close does not undo it', async () => {
    await runAndCloseTheExam()
    const jose = await as(JOSE)
    await jose.publishExam(MATH_EXAM)
    await expect(jose.playExam(MATH_EXAM)).rejects.toThrow('exam-closed')
    expect((await jose.closeExam(MATH_EXAM)).status).toBe('published')
    expect(await (await as(CAMILA)).getLiveExam('matematica')).toBeNull()
  })
})

describe('what the student can see before publishing', () => {
  it('nothing with the correct answers or the explanations', async () => {
    await runAndCloseTheExam()
    const santiago = await as(SANTIAGO)
    await expect(santiago.getResult(MATH_EXAM)).rejects.toThrow('not-published')
    expect(await santiago.listPublishedExams('matematica')).toEqual([])

    const everything = JSON.stringify([
      await santiago.getExam(MATH_EXAM),
      await santiago.getAttempt(MATH_EXAM),
      await santiago.getLiveExam('matematica'),
    ])
    expect(everything).not.toMatch(/correct|explanation|score/i)
    expect(everything).not.toContain('Factorizá el numerador')
  })
})

describe('a student who already delivered', () => {
  it('gets no questions back from the attempt until the grade is published', async () => {
    await runAndCloseTheExam()
    const santiago = await as(SANTIAGO)
    expect((await santiago.getAttempt(MATH_EXAM))!.questions).toEqual([])
    expect((await santiago.submitAttempt(MATH_EXAM)).questions).toEqual([])
  })
})

describe('the student result after publishing', () => {
  async function publish() {
    await runAndCloseTheExam()
    await (await as(JOSE)).publishExam(MATH_EXAM)
  }

  it('gives the grade, the counts and one review item per question in the student own order', async () => {
    const started = await (await as(SANTIAGO)).startAttempt(MATH_EXAM)
    await api.saveAnswer(MATH_EXAM, 'q1', 'c')
    await api.saveAnswer(MATH_EXAM, 'q2', 'a')
    await api.saveAnswer(MATH_EXAM, 'q4', 'b')
    await api.submitAttempt(MATH_EXAM)
    await take(CAMILA, ALL_CORRECT)
    await (await as(JOSE)).closeExam(MATH_EXAM)
    await api.publishExam(MATH_EXAM)

    const result = await (await as(SANTIAGO)).getResult(MATH_EXAM)
    expect(result).toMatchObject({ examId: MATH_EXAM, score: 33, correctCount: 2, total: 6 })
    expect(result.items.map((i) => i.question.id)).toEqual(started.questions.map((q) => q.id))
  })

  it('tells right from wrong from blank, with the correct option and the explanation', async () => {
    await publish()
    const result = await (await as(SANTIAGO)).getResult(MATH_EXAM)
    const item = (id: string) => result.items.find((i) => i.question.id === id)!

    expect(item('q1')).toMatchObject({ chosen: 'c', correct: 'c', isCorrect: true })
    expect(item('q2')).toMatchObject({ chosen: 'a', correct: 'b', isCorrect: false })
    expect(item('q3')).toMatchObject({ chosen: null, correct: 'b', isCorrect: false })
    expect(item('q1').explanation).toContain('Factorizá el numerador')
  })

  it('gives a perfect grade to a perfect attempt', async () => {
    await publish()
    const result = await (await as(CAMILA)).getResult(MATH_EXAM)
    expect(result).toMatchObject({ score: 100, correctCount: 6, total: 6 })
  })

  it('has nothing for a student who did not take the exam, and nothing for who is not enrolled', async () => {
    await publish()
    await expect((await as(MATEO)).getResult(MATH_EXAM)).rejects.toThrow('no-attempt')
    await expect((await as(NOT_ENROLLED)).getResult(MATH_EXAM)).rejects.toThrow('forbidden')
    await expect((await as(JOSE)).getResult(MATH_EXAM)).rejects.toThrow('forbidden')
  })

  it('lists the published exams of a subject, only to its students', async () => {
    await publish()
    expect((await (await as(SANTIAGO)).listPublishedExams('matematica')).map((e) => e.id)).toEqual([MATH_EXAM])
    await expect((await as(MATEO)).listPublishedExams('fisica')).rejects.toThrow('forbidden')
    await expect((await as(JOSE)).listPublishedExams('matematica')).rejects.toThrow('forbidden')
  })
})
