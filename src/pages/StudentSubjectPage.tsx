import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { api, type ExamSummary } from '@/api'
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

  if (state.kind === 'loading') return null

  return (
    <main className="mx-auto max-w-2xl p-4">
      <Link to="/alumno" className={buttonVariants({ variant: 'ghost', size: 'sm' })}>
        Volver a mis materias
      </Link>
      {state.kind === 'denied' ? (
        <h1 className="mt-4 text-2xl font-bold">No tenés acceso a esta materia</h1>
      ) : (
        <>
          <h1 className="mt-4 text-3xl font-bold">{state.subjectName}</h1>
          {state.liveExam ? (
            <section className="mt-6 rounded-[1.5rem] border bg-card p-4">
              <p className="text-xl font-bold">{state.liveExam.title}</p>
              <p className="text-muted-foreground">
                {plural(state.liveExam.questionCount, 'pregunta', 'preguntas')} · {plural(state.liveExam.durationMinutes, 'minuto', 'minutos')}
              </p>
              <Link
                to={`/alumno/prueba/${state.liveExam.id}`}
                className={buttonVariants({ className: 'mt-4 h-11 w-full sm:w-auto' })}
              >
                Entrar a la prueba
              </Link>
            </section>
          ) : (
            <p className="mt-6 text-muted-foreground">Ningún examen habilitado todavía</p>
          )}
          {state.published.length > 0 && (
            <>
              <h2 className="mt-8 mb-3 font-semibold text-muted-foreground">Resultados</h2>
              <ul className="flex flex-col gap-3">
                {state.published.map((exam) => (
                  <li
                    key={exam.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-[1.5rem] border bg-card p-4"
                  >
                    <p className="text-lg font-bold">{exam.title}</p>
                    <Link
                      to={`/alumno/prueba/${exam.id}/nota`}
                      className={buttonVariants({ variant: 'outline' })}
                    >
                      Ver mi nota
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
