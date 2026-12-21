import { Play } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { api, type LiveBoard, type RosterStatus } from '@/api'
import { Badge } from '@/components/ui/badge'
import { Button, buttonVariants } from '@/components/ui/button'
import { plural } from '@/lib/plural'
import type { ComponentProps } from 'react'
import { usePolling } from '@/usePolling'

const POLL_MS = 3000

const rosterLabel: Record<RosterStatus, string> = {
  'not-entered': 'Sin entrar',
  'in-room': 'En la sala',
  'in-progress': 'Rindiendo',
  submitted: 'Entregó',
  'did-not-take': 'No rindió',
}

const rosterTone: Record<RosterStatus, ComponentProps<typeof Badge>['variant']> = {
  'not-entered': 'secondary',
  'in-room': 'success',
  'in-progress': 'info',
  submitted: 'success',
  'did-not-take': 'danger',
}

const initials = (name: string) =>
  name
    .split(' ')
    .map((part) => part[0])
    .slice(0, 2)
    .join('')

export default function LiveExamPage() {
  const { examId = '' } = useParams()
  const [board, setBoard] = useState<LiveBoard | null>(null)
  const [subjectName, setSubjectName] = useState('')
  const [denied, setDenied] = useState(false)
  const [confirmingClose, setConfirmingClose] = useState(false)
  const [confirmingPublish, setConfirmingPublish] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    ;(async () => {
      try {
        const [loaded, subjects] = await Promise.all([api.getLiveBoard(examId), api.listSubjects()])
        if (!active) return
        setSubjectName(subjects.find((s) => s.id === loaded.exam.subjectId)?.name ?? '')
        setBoard(loaded)
      } catch {
        if (active) setDenied(true)
      }
    })()
    return () => {
      active = false
    }
  }, [examId])

  const refresh = useCallback(() => {
    api
      .getLiveBoard(examId)
      .then(setBoard)
      .catch(() => {}) // keep showing the last list; the next tick tries again
  }, [examId])

  usePolling(refresh, POLL_MS, board !== null && (board.exam.status === 'ready' || board.exam.status === 'live'))

  const change = async (action: () => Promise<unknown>) => {
    try {
      setError(null)
      await action()
      setBoard(await api.getLiveBoard(examId))
      setConfirmingClose(false)
      setConfirmingPublish(false)
    } catch {
      setError('No pudimos hacer el cambio. Probá de nuevo.')
    }
  }

  if (denied) {
    return (
      <main className="ei-page">
        <h1 className="text-2xl font-bold">No tenés acceso a este examen</h1>
        <Link to="/docente" className={buttonVariants({ variant: 'ghost', className: 'mt-4' })}>
          Volver a mis materias
        </Link>
      </main>
    )
  }
  if (!board) return <main className="ei-page"><p role="status">Cargando el examen…</p></main>

  const { exam, students } = board
  const inRoom = students.filter((s) => s.status !== 'not-entered' && s.status !== 'did-not-take').length

  return (
    <main className="ei-page">
      <header className="ei-page-header">
        <div>
          <h1 className="ei-page-title">{exam.title}</h1>
          <p className="text-muted-foreground">
            {subjectName} · {plural(exam.questionCount, 'pregunta', 'preguntas')} · {plural(exam.durationMinutes, 'minuto', 'minutos')}
          </p>
        </div>
        <Link
          to={`/docente/materia/${exam.subjectId}`}
          className={buttonVariants({ variant: 'outline' })}
        >
          Volver a exámenes
        </Link>
      </header>

      <div className="mt-5 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)]">
        <section className="ei-card flex flex-col items-start gap-3 self-start" aria-label="Estado y acciones del examen">
          {exam.status === 'ready' && (
            <>
              <Badge variant="secondary">Listo para iniciar</Badge>
              <p className="text-muted-foreground">
                Al darle play, los alumnos ven el examen habilitado y pueden empezar.
              </p>
              <Button onClick={() => change(() => api.playExam(examId))}>
                <Play aria-hidden /> Iniciar examen
              </Button>
            </>
          )}
          {exam.status === 'live' && (
            <>
              <Badge variant="success">Examen en vivo</Badge>
              <p className="text-muted-foreground">Los alumnos ya pueden rendir.</p>
              {confirmingClose ? (
                <div className="w-full rounded-[1rem] bg-muted p-4 text-left" role="group" aria-label="Confirmar cierre">
                  <p className="font-semibold">¿Cerrar el examen?</p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Los alumnos que estén rindiendo envían sus respuestas como están. Quienes no empezaron
                    quedan como "no rindió". No se puede volver a abrir.
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button variant="destructive" onClick={() => change(() => api.closeExam(examId))}>
                      Sí, cerrar examen
                    </Button>
                    <Button variant="outline" onClick={() => setConfirmingClose(false)}>
                      Cancelar
                    </Button>
                  </div>
                </div>
              ) : (
                <Button variant="outline" className="h-11" onClick={() => setConfirmingClose(true)}>
                  Cerrar examen
                </Button>
              )}
            </>
          )}
          {exam.status === 'closed' && (
            <>
              <Badge variant="outline">Examen cerrado</Badge>
              <p className="text-muted-foreground">
                El examen terminó y ya no se puede volver a abrir. Las notas las publicás vos.
              </p>
              {confirmingPublish ? (
                <div className="w-full rounded-[1rem] bg-muted p-4 text-left" role="group" aria-label="Confirmar publicación">
                  <p className="font-semibold">¿Publicar las notas?</p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Los alumnos van a ver su nota, las respuestas correctas y las explicaciones. No se puede deshacer.
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button onClick={() => change(() => api.publishExam(examId))}>Sí, publicar notas</Button>
                    <Button variant="outline" onClick={() => setConfirmingPublish(false)}>
                      Cancelar
                    </Button>
                  </div>
                </div>
              ) : (
                <Button className="h-11" onClick={() => setConfirmingPublish(true)}>
                  Publicar notas
                </Button>
              )}
            </>
          )}
          {exam.status === 'published' && (
            <>
              <Badge variant="info">Notas publicadas</Badge>
              <p className="text-muted-foreground">Los alumnos ya pueden ver su nota y la revisión.</p>
            </>
          )}
          {(exam.status === 'ready' || exam.status === 'live') && (
            <div className="flex w-full flex-wrap gap-2 border-t pt-3">
              <Badge variant="success">{inRoom} en la sala</Badge>
              <Badge variant="secondary">{students.length} inscriptos</Badge>
            </div>
          )}
          {error && (
            <p role="alert" className="text-destructive">
              {error}
            </p>
          )}
        </section>

        <section className="ei-card">
          <h2 className="ei-section-title">Alumnos</h2>
          {students.length === 0 && <p className="mt-2 text-muted-foreground">Todavía no hay alumnos inscriptos.</p>}
          <ul className="mt-3 divide-y">
            {students.map((student) => (
              <li key={student.email} className="flex flex-wrap items-center gap-x-2 gap-y-1 py-2.5 sm:gap-x-3">
                <span
                  aria-hidden
                  className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-bold text-primary"
                >
                  {initials(student.name)}
                </span>
                <span className="min-w-24 flex-1 font-medium wrap-anywhere">{student.name}</span>
                {student.score !== null && (
                  <span className="font-semibold tabular-nums">{student.score} %</span>
                )}
                <Badge variant={rosterTone[student.status]}>{rosterLabel[student.status]}</Badge>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </main>
  )
}
