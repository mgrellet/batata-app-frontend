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

/**
 * draft (being built) -> ready -> live (Play) -> closed (Close, by the teacher or by itself) -> published (Publish).
 * One way only after ready; a draft or ready exam can still be edited.
 */
export type ExamStatus = 'draft' | 'ready' | 'live' | 'closed' | 'published'

export interface ExamSummary {
  id: string
  subjectId: string
  title: string
  durationMinutes: number
  questionCount: number
  status: ExamStatus
  /** Made in the builder, so the teacher can edit it until Play. */
  built: boolean
}

/** What the teacher types in the builder. */
export interface ExamInput {
  title: string
  instance: string
  durationMinutes: number
  /** How many questions the exam must have to be left ready. */
  quantity: number
  /** Each student gets their own order when true; the exam's order when false. */
  shuffle: boolean
  questionIds: string[]
}

export interface ExamDraft extends ExamInput {
  id: string
  subjectId: string
  status: ExamStatus
}

export interface StudentOption {
  /** Also the label shown to the student: "a", "b", ... */
  id: string
  /** May contain LaTeX between $...$. */
  text: string
}

export type QuestionKind = 'theory' | 'practice'

/** What a student may see of a question. It never has the correct option or the explanation. */
export interface StudentQuestion {
  id: string
  topic: string
  kind: QuestionKind
  /** May contain LaTeX between $...$. */
  text: string
  options: StudentOption[]
}

/** What the teacher types in the editor. */
export interface BankQuestionInput {
  topic: string
  instance: string
  kind: QuestionKind
  text: string
  /** Exactly five, a to e. */
  options: StudentOption[]
  /** Id of the right option. */
  correct: string
  explanation: string
}

/** A question of the bank. Teacher-only: it carries the correct option and the explanation. */
export interface BankQuestion extends BankQuestionInput {
  id: string
  validated: boolean
  /** Titles of the exams that use it. */
  usedIn: string[]
  /** Titles of the exams that use it and already started. They keep the version they started with. */
  startedIn: string[]
}

export interface BankCatalog {
  topics: string[]
  instances: string[]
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

/** One enrolled student in the standings of a closed exam. `score` is null if they never took it. */
export interface StandingsEntry {
  email: string
  name: string
  status: RosterStatus
  /** Percentage of correct answers; null if the student did not take the exam. */
  score: number | null
  correctCount: number
  total: number
}

export interface ExamStandings {
  exam: ExamSummary
  /** Every student enrolled in the subject of the exam, in no particular order. */
  students: StandingsEntry[]
}

/** How one question of a closed exam went: right answers over the students who took the exam. */
export interface QuestionStat {
  questionId: string
  /** Position in the exam's own order, from 1. */
  number: number
  topic: string
  correctCount: number
  attempts: number
}

export interface QuestionStats {
  exam: ExamSummary
  questions: QuestionStat[]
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
 * 'exam-not-live', 'exam-closed', 'exam-not-closed', 'not-published', 'no-attempt', 'invalid-answer', 'question-not-found', 'invalid-question', 'invalid-exam', 'exam-incomplete', 'question-not-validated', 'exam-not-editable', 'exam-not-ready'.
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
  /** Teacher: an exam made in the builder, to edit it. */
  getExamDraft(examId: string): Promise<ExamDraft>
  /** Teacher: create an exam, or edit one until Play. `ready` leaves it ready to play; it needs the full quantity of questions. */
  saveExam(subjectId: string, input: ExamInput, options: { examId?: string; ready: boolean }): Promise<ExamSummary>
  /** Teacher: the options offered by the editor for a subject. */
  getBankCatalog(subjectId: string): Promise<BankCatalog>
  /** Teacher: every question of the subject's bank. */
  listBankQuestions(subjectId: string): Promise<BankQuestion[]>
  getBankQuestion(subjectId: string, questionId: string): Promise<BankQuestion>
  /** Teacher: create a question, or edit one if an id is given. It is saved validated. */
  saveBankQuestion(subjectId: string, input: BankQuestionInput, questionId?: string): Promise<BankQuestion>
  /** Teacher: the exam and where each enrolled student stands. */
  getLiveBoard(examId: string): Promise<LiveBoard>
  /** Teacher: every enrolled student's grade in a closed or published exam. Rejects with 'exam-not-closed' before that. */
  getExamStandings(examId: string): Promise<ExamStandings>
  /** Teacher: how each question of a closed or published exam went. Same rules as `getExamStandings`. */
  getExamQuestionStats(examId: string): Promise<QuestionStats>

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
