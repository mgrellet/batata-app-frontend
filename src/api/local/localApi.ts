import type {
  Api,
  AttemptStatus,
  AttemptView,
  BankCatalog,
  BankQuestion,
  BankQuestionInput,
  ExamDraft,
  ExamInput,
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
/** A question has at least this many options; the ids a to e also cap it at five. */
const MIN_OPTIONS = 2

const BANK_KEY = 'app:v1:bank'
const EXAMS_KEY = 'app:v1:exams'
/** The questions of each exam as they were when it started: later edits to the bank do not reach it. */
const EXAM_QUESTIONS_KEY = 'app:v1:exam-questions'
const MINUTE = 60_000

type BankEntry = (typeof seed.bank)[number]

/** An exam as the API works with it: its questions already resolved from the bank. */
interface SeedExam {
  id: string
  subjectId: string
  title: string
  durationMinutes: number
  /** Where it starts; Play, Close and Publish live in storage. */
  status: Extract<ExamStatus, 'draft' | 'ready' | 'live'>
  shuffle: boolean
  questions: BankEntry[]
  /** Made in the builder (and so editable until Play). */
  built: boolean
}

/** What the builder saves; questions are kept by id. */
interface StoredExam {
  id: string
  subjectId: string
  title: string
  instance: string
  durationMinutes: number
  quantity: number
  shuffle: boolean
  questionIds: string[]
  status: 'draft' | 'ready'
}

const isBankEntry = (value: unknown): value is BankEntry =>
  typeof value === 'object' &&
  value !== null &&
  typeof (value as BankEntry).id === 'string' &&
  typeof (value as BankEntry).subjectId === 'string' &&
  Array.isArray((value as BankEntry).options)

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
  built: exam.built,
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

  /** Questions the teacher created or edited, by `subject:id`. The seed is never modified. */
  const readStoredBank = () => readMap<BankEntry>(BANK_KEY)

  /** The bank of a subject as it is now: seed questions with their edits, then the created ones. */
  const bankOf = (subjectId: string): BankEntry[] => {
    const stored = readStoredBank()
    const fromSeed = seed.bank
      .filter((q) => q.subjectId === subjectId)
      .map((q) => (isBankEntry(stored[`${subjectId}:${q.id}`]) ? stored[`${subjectId}:${q.id}`] : q))
    const seedIds = new Set(fromSeed.map((q) => q.id))
    const created = Object.values(stored).filter(
      (q) => isBankEntry(q) && q.subjectId === subjectId && !seedIds.has(q.id),
    )
    return [...fromSeed, ...created]
  }

  const readStoredExams = (): Record<string, StoredExam> => readMap<StoredExam>(EXAMS_KEY)

  /** Seeded exams, then the ones built by teachers. Questions come from the bank as it is now. */
  const allExams = (): SeedExam[] => {
    const bySubject = new Map<string, Map<string, BankEntry>>()
    const bankFor = (subjectId: string) => {
      if (!bySubject.has(subjectId)) bySubject.set(subjectId, new Map(bankOf(subjectId).map((q) => [q.id, q])))
      return bySubject.get(subjectId)!
    }
    const storedStatus = readMap<ExamStatus>(EXAM_STATUS_KEY)
    const frozenQuestions = readMap<unknown>(EXAM_QUESTIONS_KEY)
    /** Once an exam started it keeps its own copy of the questions (a seeded live one keeps the seed's). */
    const startedWith = (id: string, base: ExamStatus): BankEntry[] | null | undefined => {
      const status = storedStatus[id] ?? base
      if (status === 'draft' || status === 'ready') return undefined
      const copy = frozenQuestions[id]
      return Array.isArray(copy) && copy.every(isBankEntry) ? copy : null
    }
    const seeded = seed.exams.map((e) => ({
      ...e,
      built: false,
      questions: (() => {
        const started = startedWith(e.id, e.status)
        if (started === undefined) return e.questions.map((q) => bankFor(e.subjectId).get(q.id) ?? q)
        return started ?? e.questions
      })(),
    }))
    const built = Object.values(readStoredExams()).map((e) => ({
      id: e.id,
      subjectId: e.subjectId,
      title: e.title,
      durationMinutes: e.durationMinutes,
      status: e.status,
      shuffle: e.shuffle,
      built: true,
      questions: startedWith(e.id, e.status) ?? e.questionIds.flatMap((id) => bankFor(e.subjectId).get(id) ?? []),
    }))
    return [...seeded, ...built]
  }

  const findExam = (examId: string): SeedExam => {
    const exam = allExams().find((e) => e.id === examId)
    if (!exam) throw new Error('exam-not-found')
    return exam
  }

  const toBankQuestion = (q: BankEntry): BankQuestion => {
    const users = allExams().filter((e) => e.subjectId === q.subjectId && e.questions.some((x) => x.id === q.id))
    return {
      id: q.id,
      topic: q.topic,
      instance: q.instance,
      kind: q.kind,
      text: q.text,
      options: q.options.map(({ id, text }) => ({ id, text })),
      correct: q.correct,
      explanation: q.explanation,
      validated: q.validated,
      usedIn: users.map((e) => e.title),
      startedIn: users.filter((e) => !['draft', 'ready'].includes(statusOf(e))).map((e) => e.title),
    }
  }

  const isValidInput = (input: BankQuestionInput) =>
    input.text.trim() !== '' &&
    input.topic.trim() !== '' &&
    input.instance.trim() !== '' &&
    (input.kind === 'theory' || input.kind === 'practice') &&
    input.options.length >= MIN_OPTIONS &&
    input.options.every((o, i) => o.id === 'abcde'[i] && o.text.trim() !== '') &&
    input.options.some((o) => o.id === input.correct)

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
      return allExams()
        .filter((e) => e.subjectId === subjectId)
        .map((e) => toSummary(e, statusOf(e)))
    },

    async playExam(examId) {
      const exam = findExam(examId)
      requireTeacherOf(exam.subjectId)
      const status = statusOf(exam)
      if (status === 'draft') throw new Error('exam-not-ready')
      if (isOver(status)) throw new Error('exam-closed')
      if (status === 'ready') {
        // From now on the exam keeps these questions, whatever happens to the bank.
        writeMap(EXAM_QUESTIONS_KEY, { ...readMap<unknown>(EXAM_QUESTIONS_KEY), [exam.id]: exam.questions })
        setStatus(exam, 'live')
      }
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

    async getExamStandings(examId) {
      const exam = findExam(examId)
      requireTeacherOf(exam.subjectId)
      const status = statusOf(exam)
      if (!isOver(status)) throw new Error('exam-not-closed')
      const subject = seed.subjects.find((s) => s.id === exam.subjectId)!
      const attempts = readAttempts()
      const students = subject.studentEmails.map((email) => {
        const attempt = attempts[`${examId}:${email}`]
        return {
          email,
          name: seed.students.find((s) => s.email === email)?.name ?? email,
          status: attempt ? ('submitted' as const) : ('did-not-take' as const),
          score: attempt ? scoreOf(attempt, exam) : null,
          correctCount: attempt ? correctCountOf(attempt, exam) : 0,
          total: exam.questions.length,
        }
      })
      return { exam: toSummary(exam, status), students }
    },

    async getExamQuestionStats(examId) {
      const exam = findExam(examId)
      requireTeacherOf(exam.subjectId)
      const status = statusOf(exam)
      if (!isOver(status)) throw new Error('exam-not-closed')
      const attempts = Object.values(readAttempts()).filter((a) => a.examId === examId)
      return {
        exam: toSummary(exam, status),
        questions: exam.questions.map((q, i) => ({
          questionId: q.id,
          number: i + 1,
          topic: q.topic,
          correctCount: attempts.filter((a) => a.answers[q.id] === q.correct).length,
          attempts: attempts.length,
        })),
      }
    },

    async enterRoom(examId) {
      const exam = findExam(examId)
      const student = requireEnrolledStudent(exam.subjectId)
      if (statusOf(exam) === 'draft') throw new Error('exam-not-found')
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
      return allExams()
        .filter((e) => e.subjectId === subjectId && statusOf(e) === 'published')
        .map((e) => toSummary(e, 'published'))
    },

    async getExamDraft(examId) {
      const exam = findExam(examId)
      requireTeacherOf(exam.subjectId)
      const stored = readStoredExams()[examId]
      if (!stored) throw new Error('exam-not-editable')
      const draft: ExamDraft = {
        id: stored.id,
        subjectId: stored.subjectId,
        title: stored.title,
        instance: stored.instance,
        durationMinutes: stored.durationMinutes,
        quantity: stored.quantity,
        shuffle: stored.shuffle,
        questionIds: [...stored.questionIds],
        status: statusOf(exam),
      }
      return draft
    },

    async saveExam(subjectId, input: ExamInput, options) {
      requireTeacherOf(subjectId)
      const storedExams = readStoredExams()
      if (options.examId) {
        const existing = allExams().find((e) => e.id === options.examId && e.subjectId === subjectId)
        if (!existing) throw new Error('exam-not-found')
        if (!storedExams[existing.id] || !['draft', 'ready'].includes(statusOf(existing))) {
          throw new Error('exam-not-editable')
        }
      }

      const ids = input.questionIds
      const wholeNumber = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n) && n > 0
      if (
        typeof input.title !== 'string' ||
        input.title.trim() === '' ||
        typeof input.instance !== 'string' ||
        input.instance.trim() === '' ||
        !wholeNumber(input.durationMinutes) ||
        !wholeNumber(input.quantity) ||
        !Array.isArray(ids) ||
        new Set(ids).size !== ids.length ||
        ids.length > input.quantity
      ) {
        throw new Error('invalid-exam')
      }
      const bank = new Map(bankOf(subjectId).map((q) => [q.id, q]))
      if (ids.some((id) => !bank.has(id))) throw new Error('invalid-exam')
      if (ids.some((id) => !bank.get(id)!.validated)) throw new Error('question-not-validated')
      if (options.ready && ids.length !== input.quantity) throw new Error('exam-incomplete')

      const taken = Object.keys(storedExams).map((key) => Number(/^x(\d+)$/.exec(key)?.[1] ?? 0))
      const id = options.examId ?? `x${Math.max(0, ...taken) + 1}`
      const record: StoredExam = {
        id,
        subjectId,
        title: input.title.trim(),
        instance: input.instance.trim(),
        durationMinutes: input.durationMinutes,
        quantity: input.quantity,
        shuffle: input.shuffle === true,
        questionIds: [...ids],
        status: options.ready ? 'ready' : 'draft',
      }
      writeMap(EXAMS_KEY, { ...storedExams, [id]: record })
      return toSummary(findExam(id), statusOf(findExam(id)))
    },

    async getBankCatalog(subjectId) {
      requireTeacherOf(subjectId)
      const catalog = seed.catalogs[subjectId] ?? { topics: [], instances: ['1.er parcial', '2.º parcial'] }
      const used = bankOf(subjectId)
      // Suggestions only: the teacher may write any topic or instance.
      const result: BankCatalog = {
        topics: [...new Set([...catalog.topics, ...used.map((q) => q.topic)])],
        instances: [...new Set([...catalog.instances, ...used.map((q) => q.instance)])],
      }
      return result
    },

    async listBankQuestions(subjectId) {
      requireTeacherOf(subjectId)
      return bankOf(subjectId).map(toBankQuestion)
    },

    async getBankQuestion(subjectId, questionId) {
      requireTeacherOf(subjectId)
      const question = bankOf(subjectId).find((q) => q.id === questionId)
      if (!question) throw new Error('question-not-found')
      return toBankQuestion(question)
    },

    async saveBankQuestion(subjectId, input, questionId) {
      requireTeacherOf(subjectId)
      const current = questionId ? bankOf(subjectId).find((q) => q.id === questionId) : undefined
      if (questionId && !current) throw new Error('question-not-found')
      if (!isValidInput(input)) throw new Error('invalid-question')

      const stored = readStoredBank()
      const taken = Object.values(stored)
        .filter((q) => isBankEntry(q) && q.subjectId === subjectId)
        .map((q) => Number(/^n(\d+)$/.exec(q.id)?.[1] ?? 0))
      const id = current?.id ?? `n${Math.max(0, ...taken) + 1}`
      const entry: BankEntry = {
        id,
        subjectId,
        topic: input.topic.trim(),
        instance: input.instance.trim(),
        kind: input.kind,
        text: input.text,
        options: input.options.map(({ id: optionId, text }) => ({ id: optionId, text })),
        correct: input.correct,
        explanation: input.explanation,
        validated: true,
      }
      writeMap(BANK_KEY, { ...stored, [`${subjectId}:${id}`]: entry })
      return toBankQuestion(entry)
    },

    async getExam(examId) {
      const exam = findExam(examId)
      requireEnrolledStudent(exam.subjectId)
      if (statusOf(exam) === 'draft') throw new Error('exam-not-found')
      return toSummary(exam, statusOf(exam))
    },

    async getLiveExam(subjectId) {
      requireEnrolledStudent(subjectId)
      const live = allExams().find((e) => e.subjectId === subjectId && statusOf(e) === 'live')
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
        order: exam.shuffle
          ? shuffleWithSeed(
              exam.questions.map((q) => q.id),
              key,
            )
          : exam.questions.map((q) => q.id),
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
