import { beforeEach, describe, expect, it } from 'vitest'
import type { Api, ExamInput } from '@/api'
import { createLocalApi } from '@/api/local/localApi'

const JOSE = 'jose.m@example.com'
const LUCIA = 'lucia.r@example.com'
const SANTIAGO = 'santiago.paz@example.com'
const CAMILA = 'camila.rojas@example.com'

let clock: number
const api: Api = createLocalApi(localStorage, () => clock)

async function as(email: string): Promise<Api> {
  await api.signIn(email)
  return api
}

// Validated and not used by the live seeded exam: q7 and q8. Not validated: q9, q10.
const input = (overrides: Partial<ExamInput> = {}): ExamInput => ({
  title: 'Examen 2 · 2.º parcial',
  instance: '2.º parcial',
  durationMinutes: 45,
  quantity: 2,
  shuffle: true,
  questionIds: ['q7', 'q8'],
  ...overrides,
})

beforeEach(() => {
  clock = Date.UTC(2026, 11, 20, 12, 0, 0)
})

describe('saving a draft', () => {
  it('keeps it for the teacher with its questions and flags, and lists it as a draft', async () => {
    const jose = await as(JOSE)
    const saved = await jose.saveExam('matematica', input({ questionIds: ['q7'] }), { ready: false })
    expect(saved).toMatchObject({ status: 'draft', built: true, questionCount: 1, durationMinutes: 45 })

    expect(await jose.getExamDraft(saved.id)).toMatchObject({
      title: 'Examen 2 · 2.º parcial',
      instance: '2.º parcial',
      quantity: 2,
      shuffle: true,
      questionIds: ['q7'],
      status: 'draft',
    })
    const exams = await jose.listExams('matematica')
    expect(exams.map((e) => e.id)).toContain(saved.id)
    expect(exams.find((e) => e.id === 'mat-examen-1')!.built).toBe(false)
  })

  it('is remembered after a reload', async () => {
    const saved = await (await as(JOSE)).saveExam('matematica', input(), { ready: false })
    const reloaded = createLocalApi(localStorage, () => clock)
    await reloaded.signIn(JOSE)
    expect((await reloaded.getExamDraft(saved.id)).questionIds).toEqual(['q7', 'q8'])
  })

  it('refuses students and teachers of another subject', async () => {
    await expect((await as(SANTIAGO)).saveExam('matematica', input(), { ready: false })).rejects.toThrow('forbidden')
    await expect((await as(LUCIA)).saveExam('matematica', input(), { ready: false })).rejects.toThrow('forbidden')
    const saved = await (await as(JOSE)).saveExam('matematica', input(), { ready: false })
    await expect((await as(LUCIA)).getExamDraft(saved.id)).rejects.toThrow('forbidden')
  })

  it.each([
    ['an empty name', input({ title: '  ' }), 'invalid-exam'],
    ['a zero duration', input({ durationMinutes: 0 }), 'invalid-exam'],
    ['a zero quantity', input({ quantity: 0 }), 'invalid-exam'],
    ['more questions than the quantity', input({ quantity: 1 }), 'invalid-exam'],
    ['a duplicated question', input({ questionIds: ['q7', 'q7'] }), 'invalid-exam'],
    ['a question that does not exist', input({ questionIds: ['q7', 'zz'] }), 'invalid-exam'],
    ['a question that is not validated', input({ questionIds: ['q7', 'q9'] }), 'question-not-validated'],
  ])('refuses %s', async (_name, bad, code) => {
    await expect((await as(JOSE)).saveExam('matematica', bad, { ready: false })).rejects.toThrow(code)
  })

  it('refuses a question of another subject', async () => {
    // Física has q1 (validated) but it is not in the Matemática bank under that subject.
    await expect(
      (await as(JOSE)).saveExam('fisica', input({ quantity: 1, questionIds: ['q7'] }), { ready: false }),
    ).rejects.toThrow('invalid-exam')
  })
})

describe('leaving it ready', () => {
  it('needs exactly the quantity chosen, and says it is incomplete otherwise', async () => {
    const jose = await as(JOSE)
    await expect(jose.saveExam('matematica', input({ questionIds: ['q7'] }), { ready: true })).rejects.toThrow('exam-incomplete')
    const ready = await jose.saveExam('matematica', input(), { ready: true })
    expect(ready.status).toBe('ready')
  })

  it('can come from an existing draft, and the draft id stays', async () => {
    const jose = await as(JOSE)
    const draft = await jose.saveExam('matematica', input({ questionIds: ['q7'] }), { ready: false })
    const ready = await jose.saveExam('matematica', input(), { examId: draft.id, ready: true })
    expect(ready.id).toBe(draft.id)
    expect((await jose.listExams('matematica')).filter((e) => e.id === draft.id)).toHaveLength(1)
  })

  it('can still be edited until Play, and not after', async () => {
    const jose = await as(JOSE)
    const ready = await jose.saveExam('matematica', input(), { ready: true })
    await jose.saveExam('matematica', input({ title: 'Otro nombre' }), { examId: ready.id, ready: true })
    expect((await jose.getExamDraft(ready.id)).title).toBe('Otro nombre')

    await jose.playExam(ready.id)
    await expect(jose.saveExam('matematica', input(), { examId: ready.id, ready: true })).rejects.toThrow('exam-not-editable')
  })

  it('cannot edit a seeded exam', async () => {
    await expect(
      (await as(JOSE)).saveExam('fisica', input({ quantity: 1, questionIds: ['q1'] }), { examId: 'fis-examen-1', ready: true }),
    ).rejects.toThrow('exam-not-editable')
  })
})

describe('what students see', () => {
  it('nothing of a draft, and it cannot be played', async () => {
    const draft = await (await as(JOSE)).saveExam('matematica', input(), { ready: false })
    await expect((await as(SANTIAGO)).getExam(draft.id)).rejects.toThrow('exam-not-found')
    await expect((await as(JOSE)).playExam(draft.id)).rejects.toThrow('exam-not-ready')
  })

  it('a ready exam runs the whole cycle with exactly the chosen questions', async () => {
    const jose = await as(JOSE)
    const exam = await jose.saveExam('matematica', input(), { ready: true })
    await jose.closeExam('mat-examen-1') // the seeded live exam of this subject is out of the way
    await jose.playExam(exam.id)

    const attempt = await (await as(SANTIAGO)).startAttempt(exam.id)
    expect(attempt.questions.map((q) => q.id).sort()).toEqual(['q7', 'q8'])
    expect(JSON.stringify(attempt)).not.toMatch(/correct|explanation/i)
    await api.saveAnswer(exam.id, 'q7', 'b')
    await api.submitAttempt(exam.id)
    await (await as(CAMILA)).startAttempt(exam.id)
    await api.submitAttempt(exam.id)
    await (await as('mateo.benitez@example.com')).startAttempt(exam.id)
    await api.submitAttempt(exam.id)

    await jose.signIn(JOSE)
    expect((await jose.listExams('matematica')).find((e) => e.id === exam.id)!.status).toBe('closed')
    await jose.publishExam(exam.id)
    const result = await (await as(SANTIAGO)).getResult(exam.id)
    expect(result).toMatchObject({ correctCount: 1, total: 2, score: 50 })
  })
})

describe('shuffle', () => {
  const sixQuestions = ['q1', 'q2', 'q3', 'q4', 'q5', 'q6']

  async function playBuilt(shuffle: boolean) {
    const jose = await as(JOSE)
    const exam = await jose.saveExam(
      'matematica',
      input({ shuffle, quantity: 6, questionIds: sixQuestions }),
      { ready: true },
    )
    await jose.closeExam('mat-examen-1') // the seeded live exam is out of the way
    await jose.playExam(exam.id)
    const ordersOf = async (email: string) => (await (await as(email)).startAttempt(exam.id)).questions.map((q) => q.id)
    return { one: await ordersOf(SANTIAGO), two: await ordersOf(CAMILA) }
  }

  it('off: every student gets the order of the exam', async () => {
    const { one, two } = await playBuilt(false)
    expect(one).toEqual(sixQuestions)
    expect(two).toEqual(sixQuestions)
  })

  it('on: students get their own order', async () => {
    const { one, two } = await playBuilt(true)
    expect(one).not.toEqual(two)
  })
})

describe('the bank knows about the exams', () => {
  it('lists drafts as users of a question, and marks it as started only after Play', async () => {
    const jose = await as(JOSE)
    const draft = await jose.saveExam('matematica', input(), { ready: false })
    const q7 = await jose.getBankQuestion('matematica', 'q7')
    expect(q7.usedIn).toContain('Examen 2 · 2.º parcial')
    expect(q7.startedIn).toEqual([])

    await jose.saveExam('matematica', input(), { examId: draft.id, ready: true })
    expect((await jose.getBankQuestion('matematica', 'q7')).startedIn).toEqual([])
    await jose.closeExam('mat-examen-1')
    await jose.playExam(draft.id)
    expect((await jose.getBankQuestion('matematica', 'q7')).startedIn).toEqual(['Examen 2 · 2.º parcial'])
  })
})
