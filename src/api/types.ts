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

/** The only door screens use to get data. A real HTTP client implements the same interface. */
export interface Api {
  signIn(email: string): Promise<Session>
  getSession(): Promise<Session | null>
  signOut(): Promise<void>
  /** Subjects of the current session: taught (teacher) or enrolled (student). */
  listSubjects(): Promise<Subject[]>
}
