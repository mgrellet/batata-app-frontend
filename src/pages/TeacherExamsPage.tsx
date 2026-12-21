import { ChevronRight, Plus } from 'lucide-react'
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
  closed: 'Cerrado',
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

  if (state.kind === 'loading') return <main className="ei-page"><p role="status">Cargando exámenes…</p></main>

  return (
    <main className="ei-page">
      {state.kind === 'denied' ? (
        <h1 className="ei-page-title">No tenés acceso a esta materia</h1>
      ) : (
        <>
          <header className="ei-page-header">
            <div>
              <h1 className="ei-page-title">Exámenes</h1>
              <h2 className="mt-1 text-muted-foreground">{state.subjectName}</h2>
            </div>
            <Link to={`/docente/materia/${subjectId}/examen/nuevo`} className={buttonVariants()}>
              <Plus aria-hidden /> Armar examen
            </Link>
          </header>
          {state.exams.length > 0 && (
            <ul aria-label="Exámenes de la materia" className="ei-card mt-6 divide-y py-0">
              {state.exams.map((exam) => (
                <li
                  key={exam.id}
                  className="grid gap-3 py-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center"
                >
                  <div>
                    <h2 className="font-semibold wrap-anywhere">{exam.title}</h2>
                    <p className="text-muted-foreground">
                      {plural(exam.questionCount, 'pregunta', 'preguntas')} · {plural(exam.durationMinutes, 'minuto', 'minutos')}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                    <Badge variant={examStatusTone[exam.status]}>{examStatusLabel[exam.status]}</Badge>
                    {exam.built && (exam.status === 'draft' || exam.status === 'ready') && (
                      <Link
                        to={`/docente/materia/${subjectId}/examen/${exam.id}`}
                        className={buttonVariants({ variant: 'outline', size: 'sm' })}
                      >
                        Editar
                      </Link>
                    )}
                    {exam.status !== 'draft' && (
                      <Link
                        to={`/docente/examen/${exam.id}`}
                        className={buttonVariants({ variant: exam.status === 'live' ? 'default' : 'outline', size: 'sm' })}
                      >
                        Abrir <ChevronRight aria-hidden />
                      </Link>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
          {state.exams.length === 0 && (
            <p className="ei-card mt-6 text-muted-foreground">Esta materia todavía no tiene exámenes.</p>
          )}
        </>
      )}
    </main>
  )
}
