import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { api, type ExamStatus, type ExamSummary } from '@/api'
import { Badge } from '@/components/ui/badge'
import { buttonVariants } from '@/components/ui/button'
import { plural } from '@/lib/plural'
import { cn } from '@/lib/utils'

type State =
  | { kind: 'loading' }
  | { kind: 'denied' }
  | { kind: 'ready'; subjectName: string; exams: ExamSummary[] }

const examStatusLabel: Record<ExamStatus, string> = {
  ready: 'Lista para iniciar',
  live: 'En vivo',
  closed: 'Cerrada',
  published: 'Notas publicadas',
}

const examStatusTone: Record<ExamStatus, string> = {
  ready: 'bg-secondary text-secondary-foreground',
  live: 'bg-green-100 text-green-800',
  closed: 'bg-muted text-muted-foreground',
  published: 'bg-primary/10 text-primary',
}

export default function TeacherExamsPage() {
  const { subjectId = '' } = useParams()
  const [state, setState] = useState<State>({ kind: 'loading' })

  useEffect(() => {
    let active = true
    ;(async () => {
      try {
        const [subjects, exams] = await Promise.all([api.listSubjects(), api.listExams(subjectId)])
        const subject = subjects.find((s) => s.id === subjectId)
        if (!active) return
        setState(subject ? { kind: 'ready', subjectName: subject.name, exams } : { kind: 'denied' })
      } catch {
        if (active) setState({ kind: 'denied' })
      }
    })()
    return () => {
      active = false
    }
  }, [subjectId])

  if (state.kind === 'loading') return null

  return (
    <main className="mx-auto max-w-4xl p-6">
      <Link to="/docente" className={buttonVariants({ variant: 'ghost', size: 'sm' })}>
        Volver a mis materias
      </Link>
      {state.kind === 'denied' ? (
        <h1 className="mt-4 text-2xl font-bold">No tenés acceso a esta materia</h1>
      ) : (
        <>
          <h1 className="mt-4 text-3xl font-bold">{state.subjectName}</h1>
          <h2 className="mt-1 text-muted-foreground">Exámenes</h2>
          <ul className="mt-6 flex flex-col gap-3">
            {state.exams.map((exam) => (
              <li
                key={exam.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-card p-4"
              >
                <div>
                  <p className="text-xl font-bold">{exam.title}</p>
                  <p className="text-muted-foreground">
                    {plural(exam.questionCount, 'pregunta', 'preguntas')} · {plural(exam.durationMinutes, 'minuto', 'minutos')}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <Badge className={cn(examStatusTone[exam.status])}>{examStatusLabel[exam.status]}</Badge>
                  <Link
                    to={`/docente/prueba/${exam.id}`}
                    className={buttonVariants({ variant: exam.status === 'live' ? 'default' : 'outline' })}
                  >
                    Abrir
                  </Link>
                </div>
              </li>
            ))}
          </ul>
          {state.exams.length === 0 && (
            <p className="mt-6 text-muted-foreground">Esta materia todavía no tiene exámenes.</p>
          )}
        </>
      )}
    </main>
  )
}
