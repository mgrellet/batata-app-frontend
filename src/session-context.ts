import { createContext, useContext } from 'react'
import type { Role, Session } from '@/api'

export interface SessionState {
  session: Session | null
  loading: boolean
  signIn: (email: string) => Promise<Session>
  signOut: () => Promise<void>
}

export const SessionContext = createContext<SessionState | null>(null)

export function useSession(): SessionState {
  const state = useContext(SessionContext)
  if (!state) throw new Error('useSession must be used inside <SessionProvider>')
  return state
}

export const roleHome: Record<Role, string> = {
  teacher: '/docente',
  student: '/alumno',
  none: '/no-inscripto',
}
