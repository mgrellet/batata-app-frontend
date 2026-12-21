import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, Navigate, useParams } from 'react-router'
import { api, type AttemptView, type ExamSummary } from '@/api'
import { buttonVariants } from '@/components/ui/button'
import { usePolling } from '@/usePolling'
import { ClosedScreen } from './exam/ClosedScreen'
import { ConfirmStart } from './exam/ConfirmStart'
import { TakeExam } from './exam/TakeExam'

const POLL_MS = 3000

interface Loaded {
  exam: ExamSummary
  attempt: AttemptView | null
}

function Message({ title, body }: { title: string; body: string }) {
  return (
    <main className="ei-page flex min-h-svh max-w-md items-center">
      <section className="w-full ei-card text-center">
        <h1 className="text-2xl font-bold">{title}</h1>
        <p className="mt-3 text-muted-foreground">{body}</p>
        <Link to="/alumno" className={buttonVariants({ className: 'mt-6 h-11 w-full' })}>
          Volver a mis materias
        </Link>
      </section>
    </main>
  )
}

export default function ExamPage() {
  const { examId = '' } = useParams()
  const [loaded, setLoaded] = useState<Loaded | null>(null)
  const [denied, setDenied] = useState(false)
  const [starting, setStarting] = useState(false)
  const [closedByTeacher, setClosedByTeacher] = useState(false)

  useEffect(() => {
    let active = true
    ;(async () => {
      try {
        const [exam, attempt] = await Promise.all([api.getExam(examId), api.getAttempt(examId)])
        if (!active) return
        setLoaded({ exam, attempt })
        // The student is now looking at this exam: the teacher sees them in the room.
        if (!attempt && (exam.status === 'ready' || exam.status === 'live')) await api.enterRoom(examId)
      } catch {
        if (active) setDenied(true)
      }
    })()
    return () => {
      active = false
    }
  }, [examId])

  // Once the attempt is over (sent by the student, timed out or closed), a late check must not rewrite it.
  const over = useRef(false)

  const setAttempt = useCallback((attempt: AttemptView) => {
    if (attempt.status !== 'in-progress') over.current = true
    setLoaded((current) => current && { ...current, attempt })
  }, [])

  const refreshExam = useCallback(() => {
    api
      .getExam(examId)
      .then((exam) => setLoaded((current) => current && { ...current, exam }))
      .catch(() => {}) // keep what is on screen; the next tick tries again
  }, [examId])

  const refreshAttempt = useCallback(() => {
    api
      .getAttempt(examId)
      .then((attempt) => attempt && setAttempt(attempt))
      .catch(() => setDenied(true))
  }, [examId, setAttempt])

  // The teacher may close the exam while the student answers: look at the attempt again.
  const checkAttempt = useCallback(() => {
    api
      .getAttempt(examId)
      .then((attempt) => {
        if (!attempt || attempt.status === 'in-progress' || over.current) return
        if (attempt.status === 'submitted') setClosedByTeacher(true)
        setAttempt(attempt)
      })
      .catch(() => {}) // keep the exam on screen; the next tick tries again
  }, [examId, setAttempt])

  const onClosed = useCallback(
    (attempt: AttemptView) => {
      setClosedByTeacher(true)
      setAttempt(attempt)
    },
    [setAttempt],
  )

  usePolling(checkAttempt, POLL_MS, loaded?.attempt?.status === 'in-progress')

  // Waiting for the teacher's Play: ask again until the exam is live.
  usePolling(refreshExam, POLL_MS, loaded !== null && !loaded.attempt && loaded.exam.status === 'ready')

  const start = async () => {
    setStarting(true)
    try {
      setAttempt(await api.startAttempt(examId))
    } catch (error) {
      if (error instanceof Error && error.message === 'exam-not-live') refreshExam()
      else setDenied(true)
    } finally {
      setStarting(false)
    }
  }

  if (denied) {
    return <Message title="No tenés acceso a este examen" body="Pedile ayuda a tu docente si creés que es un error." />
  }
  if (!loaded) return <main className="ei-page"><p role="status">Cargando el examen…</p></main>

  const { exam, attempt } = loaded
  if (exam.status === 'published') return <Navigate to={`/alumno/examen/${examId}/nota`} replace />
  if (attempt?.status === 'in-progress') {
    return <TakeExam exam={exam} attempt={attempt} onChange={setAttempt} onExpire={refreshAttempt} onClosed={onClosed} />
  }
  if (attempt) return <ClosedScreen status={attempt.status} closedByTeacher={closedByTeacher} />
  if (exam.status === 'closed') {
    return <Message title="Este examen ya terminó" body="Tu docente lo cerró. Consultale por tu resultado." />
  }
  if (exam.status === 'ready') {
    return <Message title="Este examen todavía no está habilitado" body="Tu docente lo va a habilitar cuando empiece. Esta pantalla se actualiza sola." />
  }
  return <ConfirmStart exam={exam} onStart={start} starting={starting} />
}
