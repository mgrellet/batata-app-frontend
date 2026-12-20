import { beforeEach, describe, expect, it } from 'vitest'
import type { Api, RosterStatus } from '@/api'
import { createLocalApi } from '@/api/local/localApi'

const MATH_EXAM = 'mat-prueba-1' // live in the seed, 90 minutes
const PHYSICS_EXAM = 'fis-prueba-1' // ready in the seed
const MINUTE = 60_000

const JOSE = 'jose.m@example.com' // teaches everything except Geografía
const LUCIA = 'lucia.r@example.com' // teaches only Geografía
const SANTIAGO = 'santiago.paz@example.com'
const CAMILA = 'camila.rojas@example.com'
const MATEO = 'mateo.benitez@example.com' // Matemática only
const NOT_ENROLLED = 'valeria.gomez@example.com'

let clock: number
const api: Api = createLocalApi(localStorage, () => clock)

/** One storage means one session: whoever acts signs in first. */
async function as(email: string): Promise<Api> {
  await api.signIn(email)
  return api
}

async function statusOf(examId: string, email: string): Promise<RosterStatus | undefined> {
  const board = await (await as(JOSE)).getLiveBoard(examId)
  return board.students.find((s) => s.email === email)?.status
}

beforeEach(() => {
  clock = Date.UTC(2026, 11, 20, 12, 0, 0)
})

describe('exams of a subject', () => {
  it('lists the exams of a subject with their state', async () => {
    const jose = await as(JOSE)
    expect((await jose.listExams('matematica')).map((e) => [e.id, e.status])).toEqual([[MATH_EXAM, 'live']])
    expect((await jose.listExams('fisica')).map((e) => [e.id, e.status])).toEqual([[PHYSICS_EXAM, 'ready']])
  })

  it('refuses students, a user not enrolled, no session, and a teacher of another subject', async () => {
    await expect((await as(SANTIAGO)).listExams('matematica')).rejects.toThrow('forbidden')
    await expect((await as(NOT_ENROLLED)).listExams('matematica')).rejects.toThrow('forbidden')
    await expect((await as(LUCIA)).listExams('matematica')).rejects.toThrow('forbidden')
    await expect((await as(JOSE)).listExams('geografia')).rejects.toThrow('forbidden')
    await api.signOut()
    await expect(api.listExams('matematica')).rejects.toThrow('forbidden')
  })
})

describe('Play', () => {
  it('enables a ready exam for the students of its subject', async () => {
    expect(await (await as(SANTIAGO)).getLiveExam('fisica')).toBeNull()
    await (await as(JOSE)).playExam(PHYSICS_EXAM)
    expect((await (await as(SANTIAGO)).getLiveExam('fisica'))?.id).toBe(PHYSICS_EXAM)
    expect((await api.startAttempt(PHYSICS_EXAM)).status).toBe('in-progress')
  })

  it('is remembered after a reload', async () => {
    await (await as(JOSE)).playExam(PHYSICS_EXAM)
    const reloaded = createLocalApi(localStorage, () => clock)
    await reloaded.signIn(JOSE)
    expect((await reloaded.listExams('fisica'))[0].status).toBe('live')
  })

  it('can be pressed again on a live exam without harm', async () => {
    const jose = await as(JOSE)
    const again = await jose.playExam(MATH_EXAM)
    expect(again.status).toBe('live')
  })

  it('is refused to students and to a teacher of another subject', async () => {
    await expect((await as(SANTIAGO)).playExam(PHYSICS_EXAM)).rejects.toThrow('forbidden')
    await expect((await as(LUCIA)).playExam(PHYSICS_EXAM)).rejects.toThrow('forbidden')
    await expect((await as(JOSE)).playExam('nope')).rejects.toThrow('exam-not-found')
  })
})

describe('the room and the live board', () => {
  it('lists every enrolled student, all not entered at first', async () => {
    const board = await (await as(JOSE)).getLiveBoard(MATH_EXAM)
    expect(board.exam.id).toBe(MATH_EXAM)
    expect(board.students.map((s) => [s.email, s.status])).toEqual([
      [SANTIAGO, 'not-entered'],
      [CAMILA, 'not-entered'],
      [MATEO, 'not-entered'],
    ])
    expect(board.students[0].name).toBe('Santiago Paz')
  })

  it('shows a student in the room once they open the exam, in progress once they start, and delivered once they send', async () => {
    await (await as(SANTIAGO)).enterRoom(MATH_EXAM)
    expect(await statusOf(MATH_EXAM, SANTIAGO)).toBe('in-room')
    expect(await statusOf(MATH_EXAM, CAMILA)).toBe('not-entered')

    await (await as(SANTIAGO)).startAttempt(MATH_EXAM)
    expect(await statusOf(MATH_EXAM, SANTIAGO)).toBe('in-progress')

    await (await as(SANTIAGO)).submitAttempt(MATH_EXAM)
    expect(await statusOf(MATH_EXAM, SANTIAGO)).toBe('submitted')
  })

  it('counts a student whose time ran out as delivered', async () => {
    await (await as(SANTIAGO)).startAttempt(MATH_EXAM)
    clock += 91 * MINUTE
    await (await as(SANTIAGO)).getAttempt(MATH_EXAM)
    expect(await statusOf(MATH_EXAM, SANTIAGO)).toBe('submitted')
  })

  it('entering the room twice does not duplicate the student', async () => {
    await (await as(SANTIAGO)).enterRoom(MATH_EXAM)
    await api.enterRoom(MATH_EXAM)
    const board = await (await as(JOSE)).getLiveBoard(MATH_EXAM)
    expect(board.students.filter((s) => s.email === SANTIAGO)).toHaveLength(1)
  })

  it('lets a student wait in the room before Play', async () => {
    await (await as(CAMILA)).enterRoom(PHYSICS_EXAM)
    const board = await (await as(JOSE)).getLiveBoard(PHYSICS_EXAM)
    expect(board.exam.status).toBe('ready')
    expect(board.students.map((s) => [s.email, s.status])).toEqual([
      [SANTIAGO, 'not-entered'],
      [CAMILA, 'in-room'],
    ])
  })

  it('refuses the board to students and other teachers, and the room to who is not enrolled', async () => {
    await expect((await as(SANTIAGO)).getLiveBoard(MATH_EXAM)).rejects.toThrow('forbidden')
    await expect((await as(LUCIA)).getLiveBoard(MATH_EXAM)).rejects.toThrow('forbidden')
    await expect((await as(MATEO)).enterRoom(PHYSICS_EXAM)).rejects.toThrow('forbidden')
    await expect((await as(JOSE)).enterRoom(MATH_EXAM)).rejects.toThrow('forbidden')
  })
})

describe('Close', () => {
  async function runExamWithThreeStudents() {
    await (await as(SANTIAGO)).startAttempt(MATH_EXAM)
    await api.saveAnswer(MATH_EXAM, 'q1', 'c')
    await (await as(CAMILA)).startAttempt(MATH_EXAM)
    await api.submitAttempt(MATH_EXAM)
    await (await as(MATEO)).enterRoom(MATH_EXAM)
  }

  it('sends the attempts in progress as they stand and marks who never started as did not take', async () => {
    await runExamWithThreeStudents()
    const closed = await (await as(JOSE)).closeExam(MATH_EXAM)
    expect(closed.status).toBe('closed')

    expect(await statusOf(MATH_EXAM, SANTIAGO)).toBe('submitted')
    expect(await statusOf(MATH_EXAM, CAMILA)).toBe('submitted')
    expect(await statusOf(MATH_EXAM, MATEO)).toBe('did-not-take')

    const santiago = await (await as(SANTIAGO)).getAttempt(MATH_EXAM)
    expect(santiago?.status).toBe('submitted')
    expect(santiago?.answers).toEqual({ q1: 'c' })
    expect(await (await as(MATEO)).getAttempt(MATH_EXAM)).toBeNull()
  })

  it('records a student whose time had already run out as timed out, not sent by the teacher', async () => {
    await (await as(SANTIAGO)).startAttempt(MATH_EXAM)
    clock += 100 * MINUTE
    await (await as(JOSE)).closeExam(MATH_EXAM)
    expect((await (await as(SANTIAGO)).getAttempt(MATH_EXAM))?.status).toBe('timed-out')
  })

  it('cannot be reopened, and nobody can start it any more', async () => {
    await (await as(JOSE)).closeExam(MATH_EXAM)
    await expect(api.playExam(MATH_EXAM)).rejects.toThrow('exam-closed')
    expect(await (await as(CAMILA)).getLiveExam('matematica')).toBeNull()
    await expect(api.startAttempt(MATH_EXAM)).rejects.toThrow('exam-not-live')
  })

  it('can be pressed twice, but not on an exam that was never played', async () => {
    const jose = await as(JOSE)
    await jose.closeExam(MATH_EXAM)
    expect((await jose.closeExam(MATH_EXAM)).status).toBe('closed')
    await expect(jose.closeExam(PHYSICS_EXAM)).rejects.toThrow('exam-not-live')
  })

  it('is refused to students and to a teacher of another subject', async () => {
    await expect((await as(SANTIAGO)).closeExam(MATH_EXAM)).rejects.toThrow('forbidden')
    await expect((await as(LUCIA)).closeExam(MATH_EXAM)).rejects.toThrow('forbidden')
  })
})

describe('automatic close', () => {
  const startAndSubmit = async (email: string, examId: string) => {
    await (await as(email)).startAttempt(examId)
    await api.submitAttempt(examId)
  }

  it('closes the exam by itself once every enrolled student has sent theirs', async () => {
    await (await as(JOSE)).playExam(PHYSICS_EXAM)
    await startAndSubmit(SANTIAGO, PHYSICS_EXAM)
    expect((await (await as(JOSE)).listExams('fisica'))[0].status).toBe('live')

    await startAndSubmit(CAMILA, PHYSICS_EXAM)
    expect((await (await as(JOSE)).listExams('fisica'))[0].status).toBe('closed')
  })

  it('counts a student whose time ran out as having finished', async () => {
    await startAndSubmit(SANTIAGO, MATH_EXAM)
    await startAndSubmit(CAMILA, MATH_EXAM)
    await (await as(MATEO)).startAttempt(MATH_EXAM)
    expect((await (await as(JOSE)).getLiveBoard(MATH_EXAM)).exam.status).toBe('live')

    clock += 91 * MINUTE
    const board = await (await as(JOSE)).getLiveBoard(MATH_EXAM)
    expect(board.exam.status).toBe('closed')
    expect(board.students.find((s) => s.email === MATEO)?.status).toBe('submitted')
    expect((await (await as(MATEO)).getAttempt(MATH_EXAM))?.status).toBe('timed-out')
  })

  it('stays live while someone has not started, until the teacher closes it', async () => {
    await startAndSubmit(SANTIAGO, MATH_EXAM)
    await startAndSubmit(CAMILA, MATH_EXAM)
    await (await as(MATEO)).enterRoom(MATH_EXAM)
    const jose = await as(JOSE)
    expect((await jose.getLiveBoard(MATH_EXAM)).exam.status).toBe('live')

    await jose.closeExam(MATH_EXAM)
    expect(await statusOf(MATH_EXAM, MATEO)).toBe('did-not-take')
  })

  it('cannot be reopened and nobody can start it afterwards', async () => {
    for (const email of [SANTIAGO, CAMILA, MATEO]) await startAndSubmit(email, MATH_EXAM)
    await expect((await as(JOSE)).playExam(MATH_EXAM)).rejects.toThrow('exam-closed')
    expect(await (await as(CAMILA)).getLiveExam('matematica')).toBeNull()
  })

  it('never closes a subject that has no students', async () => {
    const lucia = await as(LUCIA)
    expect(await lucia.listExams('geografia')).toEqual([])
  })
})
