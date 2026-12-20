import type { Api, Session, Subject } from '../types'
import { seed } from './seed'

const SESSION_KEY = 'app:v1:session'

const normalize = (email: string) => email.trim().toLowerCase()

function resolveSession(rawEmail: string): Session {
  const email = normalize(rawEmail)
  const teacher = seed.teachers.find((t) => t.email === email)
  if (teacher) return { email, name: teacher.name, role: 'teacher' }
  const student = seed.students.find((s) => s.email === email)
  if (student) return { email, name: student.name, role: 'student' }
  const known = seed.notEnrolled.find((p) => p.email === email)
  return { email, name: known?.name ?? email, role: 'none' }
}

const toSubject = ({ id, name, teacherName }: (typeof seed.subjects)[number]): Subject => ({
  id,
  name,
  teacherName,
})

export function createLocalApi(storage: Storage): Api {
  const readSession = (): Session | null => {
    const raw = storage.getItem(SESSION_KEY)
    if (!raw) return null
    try {
      const { email } = JSON.parse(raw) as { email?: unknown }
      return typeof email === 'string' ? resolveSession(email) : null
    } catch {
      return null
    }
  }

  return {
    async signIn(email) {
      const session = resolveSession(email)
      storage.setItem(SESSION_KEY, JSON.stringify(session))
      return session
    },

    async getSession() {
      return readSession()
    },

    async signOut() {
      storage.removeItem(SESSION_KEY)
    },

    async listSubjects() {
      const session = readSession()
      if (!session) return []
      if (session.role === 'teacher') {
        return seed.subjects.filter((s) => s.teacherEmail === session.email).map(toSubject)
      }
      if (session.role === 'student') {
        return seed.subjects.filter((s) => s.studentEmails.includes(session.email)).map(toSubject)
      }
      return []
    },
  }
}
