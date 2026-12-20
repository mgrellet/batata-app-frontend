import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { api, type ExamStatus, type ExamSummary } from '@/api'
import { Badge } from '@/components/ui/badge'
import { buttonVariants } from '@/components/ui/button'
import { plural } from '@/lib/plural'
import type { ComponentProps } from 'react'

type State =
  | { kind: 'loading' }
  | { kind: 'denied' }
  | { kind: 'ready'; subjectName: string; exams: ExamSummary[] }

const examStatusLabel: Record<ExamStatus, string> = {
  draft: 'Borrador',
  ready: 'Lista para iniciar',
  live: 'En vivo',
  closed: 'Cerrada',
  published: 'Notas publicadas',
}

const examStatusTone: Record<ExamStatus, ComponentProps<typeof Badge>['variant']> = {
  draft: 'warning',
  ready: 'secondary',
  live: 'success',
  closed: 'secondary',
  published: 'info',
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
    <main className="max-w-4xl p-2">
      <Link to="/docente" className={buttonVariants({ variant: 'ghost', size: 'sm' })}>
        Volver a mis materias
      </Link>
      {state.kind === 'denied' ? (
        <h1 className="mt-4 text-2xl font-bold">No tenés acceso a esta materia</h1>
      ) : (
        <>
          <div className="mt-4 flex flex-wrap items-start justify-between gap-3">
            <div>
              <h1 className="text-3xl font-bold">{state.subjectName}</h1>
              <h2 className="mt-1 text-muted-foreground">Exámenes</h2>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link to={`/docente/materia/${subjectId}/banco`} className={buttonVariants({ variant: 'outline' })}>
                Banco de preguntas
              </Link>
              <Link to={`/docente/materia/${subjectId}/examen/nuevo`} className={buttonVariants()}>
                Armar examen
              </Link>
            </div>
          </div>
          <ul className="mt-6 flex flex-col gap-3">
            {state.exams.map((exam) => (
              <li
                key={exam.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-[1.5rem] border bg-card p-4"
              >
                <div>
                  <p className="text-xl font-bold">{exam.title}</p>
                  <p className="text-muted-foreground">
                    {plural(exam.questionCount, 'pregunta', 'preguntas')} · {plural(exam.durationMinutes, 'minuto', 'minutos')}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <Badge variant={examStatusTone[exam.status]}>{examStatusLabel[exam.status]}</Badge>
                  {exam.built && (exam.status === 'draft' || exam.status === 'ready') && (
                    <Link
                      to={`/docente/materia/${subjectId}/examen/${exam.id}`}
                      className={buttonVariants({ variant: 'outline' })}
                    >
                      Editar
                    </Link>
                  )}
                  {exam.status !== 'draft' && (
                    <Link
                      to={`/docente/examen/${exam.id}`}
                      className={buttonVariants({ variant: exam.status === 'live' ? 'default' : 'outline' })}
                    >
                      Abrir
                    </Link>
                  )}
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
