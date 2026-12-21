import { ArrowLeft, ChevronRight, Timer } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { api, type ExamSummary } from '@/api'
import { Badge } from '@/components/ui/badge'
import { buttonVariants } from '@/components/ui/button'
import { plural } from '@/lib/plural'

type State =
  | { kind: 'loading' }
  | { kind: 'denied' }
  | { kind: 'ready'; subjectName: string; liveExam: ExamSummary | null; published: ExamSummary[] }

export default function StudentSubjectPage() {
  const { subjectId = '' } = useParams()
  const [state, setState] = useState<State>({ kind: 'loading' })

  useEffect(() => {
    let active = true
    ;(async () => {
      try {
        const [subjects, liveExam, published] = await Promise.all([
          api.listSubjects(),
          api.getLiveExam(subjectId),
          api.listPublishedExams(subjectId),
        ])
        const subject = subjects.find((s) => s.id === subjectId)
        if (!active) return
        setState(
          subject ? { kind: 'ready', subjectName: subject.name, liveExam, published } : { kind: 'denied' },
        )
      } catch {
        if (active) setState({ kind: 'denied' })
      }
    })()
    return () => {
      active = false
    }
  }, [subjectId])

  if (state.kind === 'loading') return <main className="ei-page"><p role="status">Cargando la materia…</p></main>

  return (
    <main className="ei-page max-w-2xl">
      <Link to="/alumno" className={buttonVariants({ variant: 'ghost', size: 'sm' })}>
        <ArrowLeft aria-hidden /> Mis materias
      </Link>
      {state.kind === 'denied' ? (
        <h1 className="mt-4 text-2xl font-bold">No tenés acceso a esta materia</h1>
      ) : (
        <>
          <h1 className="mt-4 ei-page-title">{state.subjectName}</h1>
          {state.liveExam ? (
            <section className="ei-card mt-5 border-sidebar bg-sidebar text-sidebar-foreground">
              <Badge variant="success" className="mb-2">En vivo</Badge>
              <h2 className="ei-section-title wrap-anywhere">{state.liveExam.title}</h2>
              <p className="mt-1 text-sm">
                {plural(state.liveExam.questionCount, 'pregunta', 'preguntas')} · {plural(state.liveExam.durationMinutes, 'minuto', 'minutos')}
              </p>
              <Link
                to={`/alumno/examen/${state.liveExam.id}`}
                className={buttonVariants({ variant: 'highlight', className: 'mt-4 w-full sm:w-auto' })}
              >
                Entrar al examen
              </Link>
            </section>
          ) : (
            <section className="ei-card mt-5">
              <span className="mb-3 grid size-10 place-items-center rounded-full bg-accent text-primary">
                <Timer aria-hidden className="size-6" />
              </span>
              <h2 className="ei-section-title">Ningún examen habilitado todavía</h2>
              <p className="mt-1 text-muted-foreground">Cuando tu docente lo habilite, vas a poder entrar desde acá.</p>
            </section>
          )}
          {state.published.length > 0 && (
            <>
              <h2 className="ei-section-title mt-7 mb-3">Resultados</h2>
              <ul className="ei-card divide-y py-0">
                {state.published.map((exam) => (
                  <li
                    key={exam.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-3"
                  >
                    <h3 className="font-semibold wrap-anywhere">{exam.title}</h3>
                    <Link
                      to={`/alumno/examen/${exam.id}/nota`}
                      className={buttonVariants({ variant: 'ghost' })}
                    >
                      Ver mi nota <ChevronRight aria-hidden />
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          )}
        </>
      )}
    </main>
  )
}
