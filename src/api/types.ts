/** 'none' = signed in with an email that is neither an authorized teacher nor enrolled. */
export type Role = 'teacher' | 'student' | 'none'

export interface Session {
  email: string
  name: string
  role: Role
}

export interface Subject {
  id: string
  name: string
  teacherName: string
}

/** ready -> live (Play) -> closed (Close, by the teacher or by itself) -> published (Publish). One way only. */
export type ExamStatus = 'ready' | 'live' | 'closed' | 'published'

export interface ExamSummary {
  id: string
  subjectId: string
  title: string
  durationMinutes: number
  questionCount: number
  status: ExamStatus
}

export interface StudentOption {
  /** Also the label shown to the student: "a", "b", ... */
  id: string
  /** May contain LaTeX between $...$. */
  text: string
}

/** What a student may see of a question. It never has the correct option or the explanation. */
export interface StudentQuestion {
  id: string
  topic: string
  kind: 'theory' | 'practice'
  /** May contain LaTeX between $...$. */
  text: string
  options: StudentOption[]
}

export type AttemptStatus = 'in-progress' | 'submitted' | 'timed-out'

/** A student's run of one exam. Times are ISO strings; the deadline is the only clock the UI follows. */
export interface AttemptView {
  examId: string
  status: AttemptStatus
  startedAt: string
  deadline: string
  /** In this student's own order, stable across reloads. */
  questions: StudentQuestion[]
  /** questionId -> option id */
  answers: Record<string, string>
  /** Question ids marked for review. */
  marked: string[]
}

/**
 * Where a student stands in an exam, as the teacher sees it.
 * 'submitted' covers sent by the student, sent by time running out, and cut by Close.
 */
export type RosterStatus = 'not-entered' | 'in-room' | 'in-progress' | 'submitted' | 'did-not-take'

export interface RosterEntry {
  email: string
  name: string
  status: RosterStatus
  /** Percentage of correct answers; null while the exam is not over or if the student never took it. */
  score: number | null
}

/** One question of a published result: what the student chose, and what the teacher marked as right. */
export interface ReviewItem {
  question: StudentQuestion
  /** Option id the student chose; null if left blank. */
  chosen: string | null
  correct: string
  explanation: string
  isCorrect: boolean
}

/** Only exists once the teacher publishes. Items follow the student's own question order. */
export interface ExamResult {
  examId: string
  /** Percentage of correct answers over all questions, rounded. Blank answers count as wrong. */
  score: number
  correctCount: number
  total: number
  items: ReviewItem[]
}

export interface LiveBoard {
  exam: ExamSummary
  /** Every student enrolled in the subject of the exam. */
  students: RosterEntry[]
}

/**
 * The only door screens use to get data. A real HTTP client implements the same interface.
 * Methods reject with an Error whose message is a stable code: 'forbidden', 'exam-not-found',
 * 'exam-not-live', 'exam-closed', 'exam-not-closed', 'not-published', 'no-attempt', 'invalid-answer'.
 */
export interface Api {
  signIn(email: string): Promise<Session>
  getSession(): Promise<Session | null>
  signOut(): Promise<void>
  /** Subjects of the current session: taught (teacher) or enrolled (student). */
  listSubjects(): Promise<Subject[]>

  /** Teacher: the exams of a subject they teach. */
  listExams(subjectId: string): Promise<ExamSummary[]>
  /** Teacher: Play. Enables a ready exam for the students; pressing it on a live exam changes nothing. */
  playExam(examId: string): Promise<ExamSummary>
  /**
   * Teacher: Close. Attempts in progress are sent as they stand (or marked timed out if their time was
   * already over); students who never started get none. Irreversible; pressing it again changes nothing.
   */
  closeExam(examId: string): Promise<ExamSummary>
  /** Teacher: Publish. Makes grades, correct answers and explanations visible to the students. Only a closed exam; irreversible. */
  publishExam(examId: string): Promise<ExamSummary>
  /** Teacher: the exam and where each enrolled student stands. */
  getLiveBoard(examId: string): Promise<LiveBoard>

  /** Student: "I opened the exam screen". Shows them in the room to the teacher; safe to call repeatedly. */
  enterRoom(examId: string): Promise<void>
  /** Student: their grade and review. Rejects with 'not-published' until the teacher publishes, 'no-attempt' if they never took it. */
  getResult(examId: string): Promise<ExamResult>
  /** Student: the published exams of one of their subjects. */
  listPublishedExams(subjectId: string): Promise<ExamSummary[]>
  /** Student: title, duration and size of an exam of one of their subjects, live or not. */
  getExam(examId: string): Promise<ExamSummary>
  /** Student: the exam the teacher has enabled in this subject, or null while it is waiting. */
  getLiveExam(subjectId: string): Promise<ExamSummary | null>
  /** Student: "confirm start". Creates the attempt, or returns the existing one without extra time. */
  startAttempt(examId: string): Promise<AttemptView>
  /** Student: the attempt to resume, or null if never started. Closes it if the time is over. */
  getAttempt(examId: string): Promise<AttemptView | null>
  /** Student: writes on an attempt that is no longer in progress are ignored and return it as is. */
  saveAnswer(examId: string, questionId: string, optionId: string): Promise<AttemptView>
  setMarked(examId: string, questionId: string, marked: boolean): Promise<AttemptView>
  /** Final. Already-closed attempts are returned unchanged. */
  submitAttempt(examId: string): Promise<AttemptView>
}
