import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { api, type Session } from '@/api'
import { SessionContext, type SessionState } from './session-context'

export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    api
      .getSession()
      .catch(() => null)
      .then((current) => {
        if (!active) return
        setSession(current)
        setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  const value = useMemo<SessionState>(
    () => ({
      session,
      loading,
      async signIn(email) {
        const next = await api.signIn(email)
        setSession(next)
        return next
      },
      async signOut() {
        await api.signOut()
        setSession(null)
      },
    }),
    [session, loading],
  )

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
}
