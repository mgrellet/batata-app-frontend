import { Play } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { api, type LiveBoard, type RosterStatus } from '@/api'
import { Badge } from '@/components/ui/badge'
import { Button, buttonVariants } from '@/components/ui/button'
import { plural } from '@/lib/plural'
import { cn } from '@/lib/utils'
import { usePolling } from '@/usePolling'

const POLL_MS = 3000

const rosterLabel: Record<RosterStatus, string> = {
  'not-entered': 'Sin entrar',
  'in-room': 'En la sala',
  'in-progress': 'Rindiendo',
  submitted: 'Entregó',
  'did-not-take': 'No rindió',
}

const rosterTone: Record<RosterStatus, string> = {
  'not-entered': 'bg-secondary text-secondary-foreground',
  'in-room': 'bg-green-100 text-green-800',
  'in-progress': 'bg-blue-100 text-blue-800',
  submitted: 'bg-emerald-100 text-emerald-900',
  'did-not-take': 'bg-red-100 text-red-800',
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
      <main className="mx-auto max-w-4xl p-6">
        <h1 className="text-2xl font-bold">No tenés acceso a esta prueba</h1>
        <Link to="/docente" className={buttonVariants({ variant: 'ghost', className: 'mt-4' })}>
          Volver a mis materias
        </Link>
      </main>
    )
  }
  if (!board) return null

  const { exam, students } = board
  const inRoom = students.filter((s) => s.status !== 'not-entered' && s.status !== 'did-not-take').length

  return (
    <main className="mx-auto max-w-5xl p-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold">{exam.title}</h1>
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

      <div className="mt-6 grid gap-4 md:grid-cols-[1fr_1.2fr]">
        <section className="flex flex-col items-center gap-3 self-start rounded-3xl border bg-card p-6 text-center">
          {exam.status === 'ready' && (
            <>
              <Badge variant="secondary">Listo para iniciar</Badge>
              <Button
                aria-label="Iniciar examen"
                className="size-24 rounded-full"
                onClick={() => change(() => api.playExam(examId))}
              >
                <Play className="size-10 fill-current" />
              </Button>
              <h2 className="text-xl font-bold">Iniciar examen</h2>
              <p className="text-muted-foreground">
                Al darle play, los alumnos ven el examen habilitado y pueden empezar.
              </p>
            </>
          )}
          {exam.status === 'live' && (
            <>
              <Badge className="bg-green-100 text-green-800">Examen en vivo</Badge>
              <p className="text-muted-foreground">Los alumnos ya pueden rendir.</p>
              {confirmingClose ? (
                <div className="w-full rounded-2xl bg-muted p-4 text-left" role="group" aria-label="Confirmar cierre">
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
                La prueba terminó y ya no se puede volver a abrir. Las notas las publicás vos.
              </p>
              {confirmingPublish ? (
                <div className="w-full rounded-2xl bg-muted p-4 text-left" role="group" aria-label="Confirmar publicación">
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
              <Badge className="bg-primary/10 text-primary">Notas publicadas</Badge>
              <p className="text-muted-foreground">Los alumnos ya pueden ver su nota y la revisión.</p>
            </>
          )}
          {(exam.status === 'ready' || exam.status === 'live') && (
            <div className="flex flex-wrap justify-center gap-2">
              <Badge className="bg-green-100 text-green-800">{inRoom} en la sala</Badge>
              <Badge variant="secondary">{students.length} inscriptos</Badge>
            </div>
          )}
          {error && (
            <p role="alert" className="text-destructive">
              {error}
            </p>
          )}
        </section>

        <section className="rounded-3xl border bg-card p-6">
          <h2 className="text-xl font-bold">Alumnos</h2>
          <ul className="mt-3 divide-y">
            {students.map((student) => (
              <li key={student.email} className="flex items-center gap-3 py-3">
                <span
                  aria-hidden
                  className="flex size-9 items-center justify-center rounded-full bg-primary/10 text-sm font-bold text-primary"
                >
                  {initials(student.name)}
                </span>
                <span className="flex-1 font-medium">{student.name}</span>
                {student.score !== null && (
                  <span className="font-semibold tabular-nums">{student.score} %</span>
                )}
                <Badge className={cn(rosterTone[student.status])}>{rosterLabel[student.status]}</Badge>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </main>
  )
}
