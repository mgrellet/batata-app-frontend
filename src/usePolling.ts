import { useEffect, useRef } from 'react'

/** Calls `poll` every `ms` milliseconds while `enabled`. The mock has no push, so screens ask again. */
export function usePolling(poll: () => void, ms: number, enabled = true) {
  const pollRef = useRef(poll)

  useEffect(() => {
    pollRef.current = poll
  })

  useEffect(() => {
    if (!enabled) return
    const timer = setInterval(() => pollRef.current(), ms)
    return () => clearInterval(timer)
  }, [ms, enabled])
}
