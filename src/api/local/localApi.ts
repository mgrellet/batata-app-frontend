import type {
  Api,
  AttemptStatus,
  AttemptView,
  ExamResult,
  ExamStatus,
  ExamSummary,
  RosterStatus,
  Session,
  StudentQuestion,
  Subject,
} from '../types'
import { seed } from './seed'
import { shuffleWithSeed } from './shuffle'

const SESSION_KEY = 'app:v1:session'
const ATTEMPTS_KEY = 'app:v1:attempts'
const EXAM_STATUS_KEY = 'app:v1:exam-status'
const ROOM_KEY = 'app:v1:room'
const MINUTE = 60_000

type SeedExam = (typeof seed.exams)[number]

interface StoredAttempt {
  examId: string
  studentEmail: string
  startedAt: number
  status: AttemptStatus
  /** Question ids in this student's own order, fixed when the attempt starts. */
  order: string[]
  answers: Record<string, string>
  marked: string[]
}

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

const toSummary = (exam: SeedExam, status: ExamStatus): ExamSummary => ({
  id: exam.id,
  subjectId: exam.subjectId,
  title: exam.title,
  durationMinutes: exam.durationMinutes,
  questionCount: exam.questions.length,
  status,
})

/** Field by field on purpose: whatever else a seed question has (correct, explanation) cannot leak. */
const toStudentQuestion = (q: SeedExam['questions'][number]): StudentQuestion => ({
  id: q.id,
  topic: q.topic,
  kind: q.kind,
  text: q.text,
  options: q.options.map(({ id, text }) => ({ id, text })),
})

const deadlineOf = (attempt: StoredAttempt, exam: SeedExam) =>
  attempt.startedAt + exam.durationMinutes * MINUTE

function toView(attempt: StoredAttempt, exam: SeedExam): AttemptView {
  const byId = new Map(exam.questions.map((q) => [q.id, q]))
  return {
    examId: exam.id,
    status: attempt.status,
    startedAt: new Date(attempt.startedAt).toISOString(),
    deadline: new Date(deadlineOf(attempt, exam)).toISOString(),
    // Once delivered, the questions only come back through the published result.
    questions: attempt.status === 'in-progress' ? attempt.order.map((id) => toStudentQuestion(byId.get(id)!)) : [],
    answers: attempt.answers,
    marked: attempt.marked,
  }
}

const forbidden = () => new Error('forbidden')

const isOver = (status: ExamStatus) => status === 'closed' || status === 'published'

const correctCountOf = (attempt: StoredAttempt, exam: SeedExam) =>
  exam.questions.filter((q) => attempt.answers[q.id] === q.correct).length

const scoreOf = (attempt: StoredAttempt, exam: SeedExam) =>
  Math.round((100 * correctCountOf(attempt, exam)) / exam.questions.length)

export function createLocalApi(storage: Storage, now: () => number = () => Date.now()): Api {
  const readMap = <T>(key: string): Record<string, T> => {
    try {
      const parsed: unknown = JSON.parse(storage.getItem(key) ?? '{}')
      return typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed) ? (parsed as Record<string, T>) : {}
    } catch {
      return {}
    }
  }
  const writeMap = (key: string, value: unknown) => storage.setItem(key, JSON.stringify(value))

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

  const readAttempts = () => readMap<StoredAttempt>(ATTEMPTS_KEY)
  const writeAttempts = (attempts: Record<string, StoredAttempt>) => writeMap(ATTEMPTS_KEY, attempts)

  const setStatus = (exam: SeedExam, status: ExamStatus) =>
    writeMap(EXAM_STATUS_KEY, { ...readMap<ExamStatus>(EXAM_STATUS_KEY), [exam.id]: status })

  /**
   * Current state of an exam. Exams start as the seed says; Play and Close are kept in storage.
   * A live exam also ends by itself as soon as every enrolled student has finished (sent, or time
   * ran out). Someone who never started keeps it live until the teacher closes it. With no server
   * to notice, this runs whenever the state is read.
   */
  const statusOf = (exam: SeedExam): ExamStatus => {
    const stored = readMap<ExamStatus>(EXAM_STATUS_KEY)[exam.id] ?? exam.status
    if (stored !== 'live') return stored

    const students = seed.subjects.find((s) => s.id === exam.subjectId)!.studentEmails
    const attempts = readAttempts()
    let expired = false
    for (const email of students) {
      const attempt = attempts[`${exam.id}:${email}`]
      if (attempt?.status === 'in-progress' && now() >= deadlineOf(attempt, exam)) {
        attempt.status = 'timed-out'
        expired = true
      }
    }
    if (expired) writeAttempts(attempts)

    const everyoneFinished =
      students.length > 0 &&
      students.every((email) => {
        const attempt = attempts[`${exam.id}:${email}`]
        return attempt !== undefined && attempt.status !== 'in-progress'
      })
    if (!everyoneFinished) return 'live'
    setStatus(exam, 'closed')
    return 'closed'
  }

  /** The signed-in student, if enrolled in the subject. Anyone else is refused. */
  const requireEnrolledStudent = (subjectId: string): Session => {
    const session = readSession()
    const subject = seed.subjects.find((s) => s.id === subjectId)
    if (!session || session.role !== 'student' || !subject?.studentEmails.includes(session.email)) {
      throw forbidden()
    }
    return session
  }

  /** The signed-in teacher, if they teach the subject. Anyone else is refused. */
  const requireTeacherOf = (subjectId: string): Session => {
    const session = readSession()
    const subject = seed.subjects.find((s) => s.id === subjectId)
    if (!session || session.role !== 'teacher' || subject?.teacherEmail !== session.email) {
      throw forbidden()
    }
    return session
  }

  const findExam = (examId: string): SeedExam => {
    const exam = seed.exams.find((e) => e.id === examId)
    if (!exam) throw new Error('exam-not-found')
    return exam
  }

  /** Loads the caller's attempt and closes it if its time is over. Only students of the exam's subject. */
  const loadAttempt = (examId: string) => {
    const exam = findExam(examId)
    const student = requireEnrolledStudent(exam.subjectId)
    const attempts = readAttempts()
    const key = `${examId}:${student.email}`
    const attempt = attempts[key]
    if (attempt?.status === 'in-progress' && now() >= deadlineOf(attempt, exam)) {
      attempt.status = 'timed-out'
      writeAttempts(attempts)
    }
    return { exam, student, attempts, key, attempt }
  }

  const loadExistingAttempt = (examId: string) => {
    const loaded = loadAttempt(examId)
    if (!loaded.attempt) throw new Error('no-attempt')
    return { ...loaded, attempt: loaded.attempt }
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

    async listExams(subjectId) {
      requireTeacherOf(subjectId)
      return seed.exams.filter((e) => e.subjectId === subjectId).map((e) => toSummary(e, statusOf(e)))
    },

    async playExam(examId) {
      const exam = findExam(examId)
      requireTeacherOf(exam.subjectId)
      const status = statusOf(exam)
      if (isOver(status)) throw new Error('exam-closed')
      if (status === 'ready') setStatus(exam, 'live')
      return toSummary(exam, 'live')
    },

    async closeExam(examId) {
      const exam = findExam(examId)
      requireTeacherOf(exam.subjectId)
      const status = statusOf(exam)
      if (status === 'ready') throw new Error('exam-not-live')
      if (status === 'live') {
        const attempts = readAttempts()
        for (const attempt of Object.values(attempts)) {
          if (attempt.examId === examId && attempt.status === 'in-progress') {
            attempt.status = now() >= deadlineOf(attempt, exam) ? 'timed-out' : 'submitted'
          }
        }
        writeAttempts(attempts)
        setStatus(exam, 'closed')
        return toSummary(exam, 'closed')
      }
      return toSummary(exam, status)
    },

    async publishExam(examId) {
      const exam = findExam(examId)
      requireTeacherOf(exam.subjectId)
      const status = statusOf(exam)
      if (status === 'ready' || status === 'live') throw new Error('exam-not-closed')
      if (status === 'closed') setStatus(exam, 'published')
      return toSummary(exam, 'published')
    },

    async getLiveBoard(examId) {
      const exam = findExam(examId)
      requireTeacherOf(exam.subjectId)
      const status = statusOf(exam)
      const subject = seed.subjects.find((s) => s.id === exam.subjectId)!
      const attempts = readAttempts()
      const inRoom = readMap<string[]>(ROOM_KEY)[examId] ?? []
      const students = subject.studentEmails.map((email) => {
        const attempt = attempts[`${examId}:${email}`]
        let rosterStatus: RosterStatus
        if (attempt) rosterStatus = attempt.status === 'in-progress' ? 'in-progress' : 'submitted'
        else if (isOver(status)) rosterStatus = 'did-not-take'
        else rosterStatus = inRoom.includes(email) ? 'in-room' : 'not-entered'
        return {
          email,
          name: seed.students.find((s) => s.email === email)?.name ?? email,
          status: rosterStatus,
          score: attempt && isOver(status) ? scoreOf(attempt, exam) : null,
        }
      })
      return { exam: toSummary(exam, status), students }
    },

    async enterRoom(examId) {
      const exam = findExam(examId)
      const student = requireEnrolledStudent(exam.subjectId)
      if (isOver(statusOf(exam))) return
      const room = readMap<string[]>(ROOM_KEY)
      const present = room[examId] ?? []
      if (!present.includes(student.email)) {
        writeMap(ROOM_KEY, { ...room, [examId]: [...present, student.email] })
      }
    },

    async getResult(examId) {
      const exam = findExam(examId)
      const student = requireEnrolledStudent(exam.subjectId)
      if (statusOf(exam) !== 'published') throw new Error('not-published')
      const attempt = readAttempts()[`${examId}:${student.email}`]
      if (!attempt) throw new Error('no-attempt')
      const byId = new Map(exam.questions.map((q) => [q.id, q]))
      const items = attempt.order.map((id) => {
        const question = byId.get(id)!
        const chosen = attempt.answers[id] ?? null
        return {
          question: toStudentQuestion(question),
          chosen,
          correct: question.correct,
          explanation: question.explanation,
          isCorrect: chosen === question.correct,
        }
      })
      const result: ExamResult = {
        examId,
        score: scoreOf(attempt, exam),
        correctCount: correctCountOf(attempt, exam),
        total: exam.questions.length,
        items,
      }
      return result
    },

    async listPublishedExams(subjectId) {
      requireEnrolledStudent(subjectId)
      return seed.exams
        .filter((e) => e.subjectId === subjectId && statusOf(e) === 'published')
        .map((e) => toSummary(e, 'published'))
    },

    async getExam(examId) {
      const exam = findExam(examId)
      requireEnrolledStudent(exam.subjectId)
      return toSummary(exam, statusOf(exam))
    },

    async getLiveExam(subjectId) {
      requireEnrolledStudent(subjectId)
      const live = seed.exams.find((e) => e.subjectId === subjectId && statusOf(e) === 'live')
      return live ? toSummary(live, 'live') : null
    },

    async startAttempt(examId) {
      const { exam, student, attempts, key, attempt } = loadAttempt(examId)
      if (attempt) return toView(attempt, exam)
      if (statusOf(exam) !== 'live') throw new Error('exam-not-live')
      const created: StoredAttempt = {
        examId,
        studentEmail: student.email,
        startedAt: now(),
        status: 'in-progress',
        order: shuffleWithSeed(
          exam.questions.map((q) => q.id),
          key,
        ),
        answers: {},
        marked: [],
      }
      attempts[key] = created
      writeAttempts(attempts)
      return toView(created, exam)
    },

    async getAttempt(examId) {
      const { exam, attempt } = loadAttempt(examId)
      return attempt ? toView(attempt, exam) : null
    },

    async saveAnswer(examId, questionId, optionId) {
      const { exam, attempts, attempt } = loadExistingAttempt(examId)
      if (attempt.status !== 'in-progress') return toView(attempt, exam)
      const valid = exam.questions
        .find((q) => q.id === questionId)
        ?.options.some((o) => o.id === optionId)
      if (!valid) throw new Error('invalid-answer')
      attempt.answers[questionId] = optionId
      writeAttempts(attempts)
      return toView(attempt, exam)
    },

    async setMarked(examId, questionId, marked) {
      const { exam, attempts, attempt } = loadExistingAttempt(examId)
      if (attempt.status !== 'in-progress') return toView(attempt, exam)
      if (!exam.questions.some((q) => q.id === questionId)) throw new Error('invalid-answer')
      const others = attempt.marked.filter((id) => id !== questionId)
      attempt.marked = marked ? [...others, questionId] : others
      writeAttempts(attempts)
      return toView(attempt, exam)
    },

    async submitAttempt(examId) {
      const { exam, attempts, attempt } = loadExistingAttempt(examId)
      if (attempt.status === 'in-progress') {
        attempt.status = 'submitted'
        writeAttempts(attempts)
      }
      return toView(attempt, exam)
    },
  }
}
