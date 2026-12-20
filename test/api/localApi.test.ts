import { describe, expect, it } from 'vitest'
import { createLocalApi } from '@/api/local/localApi'
import { seed } from '@/api/local/seed'

const TEACHER = 'jose.m@example.com'
const STUDENT_TWO_SUBJECTS = 'santiago.paz@example.com'
const STUDENT_ONE_SUBJECT = 'mateo.benitez@example.com'
const NOT_ENROLLED = 'valeria.gomez@example.com'

describe('sign-in: the role comes from the email', () => {
  it('signs in an authorized teacher as teacher', async () => {
    const api = createLocalApi(localStorage)
    expect((await api.signIn(TEACHER)).role).toBe('teacher')
  })

  it('signs in an enrolled email as student', async () => {
    const api = createLocalApi(localStorage)
    expect((await api.signIn(STUDENT_TWO_SUBJECTS)).role).toBe('student')
  })

  it('ignores case and surrounding spaces in the email', async () => {
    const api = createLocalApi(localStorage)
    const session = await api.signIn('  Santiago.Paz@Example.com ')
    expect(session.role).toBe('student')
    expect(session.email).toBe(STUDENT_TWO_SUBJECTS)
  })

  it('marks an email that is neither teacher nor enrolled as not enrolled', async () => {
    const api = createLocalApi(localStorage)
    const session = await api.signIn(NOT_ENROLLED)
    expect(session.role).toBe('none')
    expect(session.email).toBe(NOT_ENROLLED)
  })

  it('never lets one email be both teacher and student', () => {
    const teachers = seed.teachers.map((t) => t.email)
    const students = seed.students.map((s) => s.email)
    expect(teachers.filter((email) => students.includes(email))).toEqual([])
  })
})

describe('session', () => {
  it('survives a reload: a new api on the same storage sees the session', async () => {
    await createLocalApi(localStorage).signIn(STUDENT_TWO_SUBJECTS)
    const session = await createLocalApi(localStorage).getSession()
    expect(session?.email).toBe(STUDENT_TWO_SUBJECTS)
  })

  it('treats a corrupt stored session as signed out instead of failing', async () => {
    localStorage.setItem('app:v1:session', '{bad')
    expect(await createLocalApi(localStorage).getSession()).toBeNull()
    localStorage.setItem('app:v1:session', 'null')
    expect(await createLocalApi(localStorage).getSession()).toBeNull()
    localStorage.setItem('app:v1:session', JSON.stringify({ role: 'teacher' }))
    expect(await createLocalApi(localStorage).getSession()).toBeNull()
  })

  it('re-derives the role from the email instead of trusting the stored one', async () => {
    localStorage.setItem(
      'app:v1:session',
      JSON.stringify({ email: STUDENT_ONE_SUBJECT, name: 'x', role: 'admin' }),
    )
    const session = await createLocalApi(localStorage).getSession()
    expect(session?.role).toBe('student')
  })

  it('is empty before signing in and after signing out', async () => {
    const api = createLocalApi(localStorage)
    expect(await api.getSession()).toBeNull()
    await api.signIn(TEACHER)
    await api.signOut()
    expect(await api.getSession()).toBeNull()
  })
})

describe('subjects', () => {
  it('lists every subject a teacher teaches', async () => {
    const api = createLocalApi(localStorage)
    await api.signIn(TEACHER)
    const names = (await api.listSubjects()).map((s) => s.name)
    expect(names).toEqual([
      'Matemática',
      'Física',
      'Química',
      'Biología',
      'Comunicación y castellano',
    ])
  })

  it('lists only the subjects the student is enrolled in', async () => {
    const api = createLocalApi(localStorage)
    await api.signIn(STUDENT_TWO_SUBJECTS)
    expect((await api.listSubjects()).map((s) => s.name)).toEqual(['Matemática', 'Física'])
    await api.signIn(STUDENT_ONE_SUBJECT)
    expect((await api.listSubjects()).map((s) => s.name)).toEqual(['Matemática'])
  })

  it('lists nothing for a not-enrolled email or without a session', async () => {
    const api = createLocalApi(localStorage)
    expect(await api.listSubjects()).toEqual([])
    await api.signIn(NOT_ENROLLED)
    expect(await api.listSubjects()).toEqual([])
  })
})
