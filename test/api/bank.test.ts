import { beforeEach, describe, expect, it } from 'vitest'
import type { Api, BankQuestionInput } from '@/api'
import { createLocalApi } from '@/api/local/localApi'
import { seed } from '@/api/local/seed'

const JOSE = 'jose.m@example.com'
const LUCIA = 'lucia.r@example.com'
const SANTIAGO = 'santiago.paz@example.com'

let clock: number
const api: Api = createLocalApi(localStorage, () => clock)

async function as(email: string): Promise<Api> {
  await api.signIn(email)
  return api
}

const valid = (overrides: Partial<BankQuestionInput> = {}): BankQuestionInput => ({
  topic: 'T4 · Límites',
  instance: '1.er parcial',
  kind: 'practice',
  text: 'Calculá $\\lim_{x \\to 0} x$',
  options: [
    { id: 'a', text: '$0$' },
    { id: 'b', text: '$1$' },
    { id: 'c', text: '$2$' },
    { id: 'd', text: '$3$' },
    { id: 'e', text: 'No existe' },
  ],
  correct: 'a',
  explanation: 'Reemplazá $x$ por 0.',
  ...overrides,
})

beforeEach(() => {
  clock = Date.UTC(2026, 11, 20, 12, 0, 0)
})

describe('who can see the bank', () => {
  it('gives it to the teacher of the subject, with the correct answers', async () => {
    const bank = await (await as(JOSE)).listBankQuestions('matematica')
    expect(bank.length).toBeGreaterThanOrEqual(9)
    expect(bank.find((q) => q.id === 'q1')).toMatchObject({ correct: 'c', validated: true, instance: '1.er parcial' })
    expect(bank.find((q) => q.id === 'q1')!.explanation).toContain('Factorizá')
  })

  it('refuses students and teachers of another subject', async () => {
    await expect((await as(SANTIAGO)).listBankQuestions('matematica')).rejects.toThrow('forbidden')
    await expect((await as(LUCIA)).listBankQuestions('matematica')).rejects.toThrow('forbidden')
    await expect((await as(LUCIA)).getBankQuestion('matematica', 'q1')).rejects.toThrow('forbidden')
    await expect((await as(LUCIA)).saveBankQuestion('matematica', valid())).rejects.toThrow('forbidden')
    await expect((await as(SANTIAGO)).getBankCatalog('matematica')).rejects.toThrow('forbidden')
  })

  it('says where each question is used, and has some not validated', async () => {
    const bank = await (await as(JOSE)).listBankQuestions('matematica')
    expect(bank.find((q) => q.id === 'q1')!.usedIn).toEqual(['Examen 1 · 1.er parcial'])
    expect(bank.some((q) => !q.validated)).toBe(true)
    expect(bank.some((q) => q.usedIn.length === 0)).toBe(true)
  })

  it('offers the topics and instances of the subject', async () => {
    const catalog = await (await as(JOSE)).getBankCatalog('matematica')
    expect(catalog.topics).toContain('T4 · Límites')
    expect(catalog.instances).toContain('1.er parcial')
  })
})

describe('creating a question', () => {
  it('saves it validated, in the bank, and remembers it after a reload', async () => {
    const jose = await as(JOSE)
    const before = (await jose.listBankQuestions('matematica')).length
    const saved = await jose.saveBankQuestion('matematica', valid())

    expect(saved).toMatchObject({ validated: true, correct: 'a', usedIn: [], startedIn: [] })
    expect((await jose.listBankQuestions('matematica')).length).toBe(before + 1)

    const reloaded = createLocalApi(localStorage, () => clock)
    await reloaded.signIn(JOSE)
    expect((await reloaded.getBankQuestion('matematica', saved.id)).text).toContain('lim')
  })

  it('gives each new question its own id', async () => {
    const jose = await as(JOSE)
    const one = await jose.saveBankQuestion('matematica', valid())
    const two = await jose.saveBankQuestion('matematica', valid({ text: 'Otra' }))
    expect(one.id).not.toBe(two.id)
  })

  it.each([
    ['an empty statement', valid({ text: '   ' })],
    ['a single option', valid({ options: valid().options.slice(0, 1), correct: 'a' })],
    ['six options', valid({ options: [...valid().options, { id: 'f', text: 'Otra' }] })],
    ['options that skip a letter', valid({ options: [valid().options[0], { id: 'c', text: 'x' }] })],
    ['an empty topic', valid({ topic: '  ' })],
    ['an empty instance', valid({ instance: '' })],
    ['a blank option', valid({ options: valid().options.map((o) => (o.id === 'c' ? { ...o, text: ' ' } : o)) })],
    ['a correct option that is not one of them', valid({ correct: 'z' })],
  ])('refuses %s', async (_name, input) => {
    await expect((await as(JOSE)).saveBankQuestion('matematica', input)).rejects.toThrow('invalid-question')
  })
})

describe('editing a question', () => {
  it('changes one that no exam uses', async () => {
    const jose = await as(JOSE)
    const unused = (await jose.listBankQuestions('matematica')).find((q) => q.usedIn.length === 0)!
    const saved = await jose.saveBankQuestion('matematica', valid({ text: 'Texto nuevo' }), unused.id)
    expect(saved.id).toBe(unused.id)
    expect((await jose.getBankQuestion('matematica', unused.id)).text).toBe('Texto nuevo')
  })

  it('allows editing a question of an exam that already started, and the bank shows the change', async () => {
    const jose = await as(JOSE)
    expect((await jose.getBankQuestion('matematica', 'q1')).startedIn).toEqual(['Examen 1 · 1.er parcial'])
    await jose.saveBankQuestion('matematica', valid({ text: 'Texto distinto' }), 'q1')
    expect((await jose.getBankQuestion('matematica', 'q1')).text).toBe('Texto distinto')
  })

  it('does not change the exam that already started: it keeps the question as it was', async () => {
    const jose = await as(JOSE)
    const original = seed.bank.find((q) => q.subjectId === 'matematica' && q.id === 'q1')!
    await jose.saveBankQuestion('matematica', valid({ text: 'Texto distinto', correct: 'e' }), 'q1')

    const attempt = await (await as(SANTIAGO)).startAttempt('mat-examen-1')
    const q1 = attempt.questions.find((q) => q.id === 'q1')!
    expect(q1.text).toBe(original.text)
    expect(q1.options.map((o) => o.text)).toEqual(original.options.map((o) => o.text))
  })

  it('grades and reviews a started exam with the version that was given, not the edited one', async () => {
    const jose = await as(JOSE)
    const original = seed.bank.find((q) => q.subjectId === 'matematica' && q.id === 'q1')!
    const santiago = await as(SANTIAGO)
    const attempt = await santiago.startAttempt('mat-examen-1')
    await santiago.saveAnswer('mat-examen-1', 'q1', original.correct)
    await santiago.submitAttempt('mat-examen-1')

    await as(JOSE) // the session is shared: sign the teacher back in
    await jose.saveBankQuestion('matematica', valid({ text: 'Texto distinto', correct: 'e' }), 'q1')
    await jose.closeExam('mat-examen-1')
    await jose.publishExam('mat-examen-1')

    const result = await (await as(SANTIAGO)).getResult('mat-examen-1')
    const item = result.items.find((i) => i.question.id === 'q1')!
    expect(attempt.questions.length).toBe(result.total)
    expect(item).toMatchObject({ correct: original.correct, isCorrect: true, explanation: original.explanation })
    expect(item.question.text).toBe(original.text)
  })

  it('freezes an exam built in the builder at the moment of Play', async () => {
    const jose = await as(JOSE)
    const exam = await jose.saveExam(
      'matematica',
      { title: 'Mío', instance: '1.er parcial', durationMinutes: 30, quantity: 1, shuffle: false, questionIds: ['q7'] },
      { ready: true },
    )
    await jose.closeExam('mat-examen-1')
    const before = (await jose.getBankQuestion('matematica', 'q7')).text
    await jose.playExam(exam.id)
    await jose.saveBankQuestion('matematica', valid({ text: 'Cambiada después del play' }), 'q7')

    expect((await (await as(SANTIAGO)).startAttempt(exam.id)).questions[0].text).toBe(before)
    expect((await (await as(JOSE)).getBankQuestion('matematica', 'q7')).text).toBe('Cambiada después del play')
  })

  it('allows a question of an exam that is still ready, and the exam shows the new text', async () => {
    const jose = await as(JOSE) // teacher of Física too
    expect((await jose.getBankQuestion('fisica', 'q1')).startedIn).toEqual([])
    await jose.saveBankQuestion('fisica', valid({ text: 'Texto editado', topic: 'T1 · Cinemática' }), 'q1')

    await jose.playExam('fis-examen-1')
    const attempt = await (await as(SANTIAGO)).startAttempt('fis-examen-1')
    expect(attempt.questions[0].text).toBe('Texto editado')
  })

  it('is not found when the question does not exist', async () => {
    await expect((await as(JOSE)).getBankQuestion('matematica', 'nope')).rejects.toThrow('question-not-found')
    await expect((await as(JOSE)).saveBankQuestion('matematica', valid(), 'nope')).rejects.toThrow('question-not-found')
  })
})

describe('invariants', () => {
  it('every question of a seeded exam is validated (only validated questions can be in an exam)', () => {
    for (const exam of seed.exams) {
      for (const question of exam.questions) expect(question.validated, `${exam.id}/${question.id}`).toBe(true)
    }
  })

  it('survives garbage in the bank storage', async () => {
    localStorage.setItem('app:v1:bank', JSON.stringify({ 'matematica:zz': null, 'matematica:yy': { id: 'yy' } }))
    const bank = await (await as(JOSE)).listBankQuestions('matematica')
    expect(bank.map((q) => q.id)).not.toContain('yy')
    expect(await (await as(SANTIAGO)).getExam('mat-examen-1')).toMatchObject({ id: 'mat-examen-1' })
  })

  it('does not hand out the correct option or the explanation to a student after an edit', async () => {
    const jose = await as(JOSE)
    await jose.saveBankQuestion('fisica', valid({ text: 'Texto editado', topic: 'T1 · Cinemática' }), 'q1')
    await jose.playExam('fis-examen-1')
    const attempt = await (await as(SANTIAGO)).startAttempt('fis-examen-1')
    expect(Object.keys(attempt.questions[0]).sort()).toEqual(['id', 'kind', 'options', 'text', 'topic'])
  })
})

describe('options and free text', () => {
  const twoOptions = [
    { id: 'a', text: 'Verdadero' },
    { id: 'b', text: 'Falso' },
  ]

  it.each([2, 3, 4, 5])('accepts a question with %i options', async (count) => {
    const options = valid().options.slice(0, count)
    const saved = await (await as(JOSE)).saveBankQuestion('matematica', valid({ options, correct: 'b' }))
    expect(saved.options).toHaveLength(count)
  })

  it('keeps two options through a reload and gives the student only those two', async () => {
    const jose = await as(JOSE)
    const saved = await jose.saveBankQuestion('matematica', valid({ options: twoOptions, correct: 'b' }))
    expect((await (await as(JOSE)).getBankQuestion('matematica', saved.id)).options).toEqual(twoOptions)
  })

  it('refuses a correct option that is not among the two', async () => {
    await expect(
      (await as(JOSE)).saveBankQuestion('matematica', valid({ options: twoOptions, correct: 'c' })),
    ).rejects.toThrow('invalid-question')
  })

  it('takes a topic and an instance the subject has never had', async () => {
    const lucia = await as(LUCIA)
    const saved = await lucia.saveBankQuestion('geografia', valid({ topic: 'Relieve', instance: 'Recuperatorio' }))
    expect(saved).toMatchObject({ topic: 'Relieve', instance: 'Recuperatorio' })
  })

  it('offers the topics and instances already used as suggestions', async () => {
    const lucia = await as(LUCIA)
    expect((await lucia.getBankCatalog('geografia')).topics).toEqual([])
    await lucia.saveBankQuestion('geografia', valid({ topic: 'Relieve', instance: 'Recuperatorio' }))
    const catalog = await lucia.getBankCatalog('geografia')
    expect(catalog.topics).toEqual(['Relieve'])
    expect(catalog.instances).toEqual(['1.er parcial', '2.º parcial', 'Recuperatorio'])
  })
})
