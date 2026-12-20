import { useEffect, useRef, useState } from 'react'

/** Milliseconds left until the deadline, refreshed every second. Calls onExpire once it reaches zero. */
export function useCountdown(deadlineIso: string, onExpire: () => void): number {
  const deadline = Date.parse(deadlineIso)
  const [remaining, setRemaining] = useState(() => deadline - Date.now())
  const onExpireRef = useRef(onExpire)

  useEffect(() => {
    onExpireRef.current = onExpire
  })

  useEffect(() => {
    const timer = setInterval(() => {
      const left = deadline - Date.now()
      setRemaining(left)
      if (left <= 0) {
        clearInterval(timer)
        onExpireRef.current()
      }
    }, 1000)
    return () => clearInterval(timer)
  }, [deadline])

  return Math.max(0, remaining)
}

export function formatRemaining(ms: number): string {
  const totalSeconds = Math.ceil(ms / 1000)
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  return `${minutes}:${String(seconds).padStart(2, '0')}`
}
