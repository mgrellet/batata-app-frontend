import { ArrowLeft } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { api, type ExamResult, type ExamSummary, type ReviewItem } from '@/api'
import { MathText } from '@/components/MathText'
import { Badge } from '@/components/ui/badge'
import { Button, buttonVariants } from '@/components/ui/button'
import { cn } from '@/lib/utils'

type State =
  | { kind: 'loading' }
  | { kind: 'message'; title: string; body: string }
  | { kind: 'ready'; exam: ExamSummary; result: ExamResult }

type Filter = 'all' | 'incorrect' | 'blank'

const kindLabel = { theory: 'Teórica', practice: 'Práctica' } as const

const failureCopy: Record<string, { title: string; body: string }> = {
  'not-published': {
    title: 'Todavía no hay nota publicada',
    body: 'Tu docente la va a publicar cuando termine de corregir. Volvé a entrar más tarde.',
  },
  'no-attempt': {
    title: 'No rendiste este examen',
    body: 'No hay nota porque no la empezaste.',
  },
}

const isBlank = (item: ReviewItem) => item.chosen === null
const isIncorrect = (item: ReviewItem) => item.chosen !== null && !item.isCorrect

export default function ResultPage() {
  const { examId = '' } = useParams()
  const [state, setState] = useState<State>({ kind: 'loading' })
  const [filter, setFilter] = useState<Filter>('all')
  const [position, setPosition] = useState(0)

  useEffect(() => {
    let active = true
    ;(async () => {
      try {
        const exam = await api.getExam(examId)
        try {
          const result = await api.getResult(examId)
          if (active) setState({ kind: 'ready', exam, result })
        } catch (error) {
          const code = error instanceof Error ? error.message : ''
          const copy = failureCopy[code] ?? {
            title: 'No tenés acceso a este examen',
            body: 'Pedile ayuda a tu docente si creés que es un error.',
          }
          if (active) setState({ kind: 'message', ...copy })
        }
      } catch {
        if (active) {
          setState({
            kind: 'message',
            title: 'No tenés acceso a este examen',
            body: 'Pedile ayuda a tu docente si creés que es un error.',
          })
        }
      }
    })()
    return () => {
      active = false
    }
  }, [examId])

  if (state.kind === 'loading') return <main className="ei-page"><p role="status">Cargando el resultado…</p></main>

  if (state.kind === 'message') {
    return (
      <main className="ei-page flex min-h-svh max-w-md items-center">
        <section className="w-full ei-card text-center">
          <h1 className="text-2xl font-bold">{state.title}</h1>
          <p className="mt-3 text-muted-foreground">{state.body}</p>
          <Link to="/alumno" className={buttonVariants({ className: 'mt-6 h-11 w-full' })}>
            Volver a mis materias
          </Link>
        </section>
      </main>
    )
  }

  const { exam, result } = state
  const numbered = result.items.map((item, i) => ({ item, number: i + 1 }))
  const filters: { id: Filter; label: string; items: typeof numbered }[] = [
    { id: 'all', label: 'Todas', items: numbered },
    { id: 'incorrect', label: 'Incorrectas', items: numbered.filter(({ item }) => isIncorrect(item)) },
    { id: 'blank', label: 'En blanco', items: numbered.filter(({ item }) => isBlank(item)) },
  ]
  const shown = filters.find((f) => f.id === filter)!.items
  const current = shown[position]

  const choose = (next: Filter) => {
    setFilter(next)
    setPosition(0)
  }

  return (
    <main className="ei-page flex max-w-3xl flex-col gap-4">
      <Link to={`/alumno/materia/${exam.subjectId}`} className={buttonVariants({ variant: 'ghost', size: 'sm', className: 'self-start' })}>
        <ArrowLeft aria-hidden /> Volver a la materia
      </Link>

      <section className="ei-card flex flex-wrap items-end justify-between gap-4 border-sidebar bg-sidebar text-sidebar-foreground">
        <div>
          <h1 className="ei-page-title text-sidebar-accent-foreground">Tu nota</h1>
          <p className="mt-1 text-sm wrap-anywhere">{exam.title}</p>
          <p className="mt-3 text-sm">{result.correctCount} de {result.total} correctas</p>
        </div>
        <p className="text-5xl leading-none font-bold tracking-tight text-ei-lime tabular-nums">{result.score} %</p>
      </section>

      <div>
        <h2 className="ei-section-title">Revisión de respuestas</h2>
        <p className="mt-1 text-sm text-muted-foreground">Podés ver las correctas porque tu docente publicó la nota.</p>
      </div>
      <div className="flex flex-wrap gap-2">
        {filters.map((f) => (
          <Button
            key={f.id}
            variant={filter === f.id ? 'default' : 'secondary'}
            className="rounded-ei-button"
            aria-pressed={filter === f.id}
            onClick={() => choose(f.id)}
          >
            {`${f.label} (${f.items.length})`}
          </Button>
        ))}
      </div>

      {!current ? (
        <p className="ei-card text-center text-muted-foreground">
          No hay preguntas en esta categoría.
        </p>
      ) : (
        <>
          <section className="ei-card">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-semibold">
                Pregunta {current.number} de {result.total}
              </h3>
              <div className="flex flex-wrap gap-2">
                <Badge variant="secondary">{current.item.question.topic}</Badge>
                <Badge variant="secondary">{kindLabel[current.item.question.kind]}</Badge>
              </div>
            </div>
            <MathText text={current.item.question.text} className="ei-math-content ei-question-title mt-3 block" />
          </section>

          <ul className="flex flex-col gap-2">
            {current.item.question.options.map((option) => {
              const isRight = option.id === current.item.correct
              const isChosen = option.id === current.item.chosen
              return (
                <li
                  key={option.id}
                  className={cn(
                    'flex min-h-(--ei-option-height) flex-wrap items-center gap-2 rounded-ei-option border bg-card p-3',
                    isRight && 'border-ei-success bg-ei-success-soft',
                    isChosen && !isRight && 'border-destructive bg-ei-danger-soft',
                  )}
                >
                  <span
                    aria-hidden
                    className={cn(
                      'flex size-8 shrink-0 items-center justify-center rounded-full bg-muted font-bold',
                      isRight && 'bg-ei-success-soft-foreground text-white',
                      isChosen && !isRight && 'bg-destructive text-white',
                    )}
                  >
                    {option.id}
                  </span>
                  <MathText text={option.text} className="ei-math-content min-w-16 flex-1" />
                  {isChosen && (
                    <Badge variant={isRight ? 'success' : 'danger'}>Tu respuesta</Badge>
                  )}
                  {isRight && <Badge variant="success">Correcta</Badge>}
                </li>
              )
            })}
          </ul>

          {current.item.explanation && (
            <section className="rounded-ei-option bg-accent p-4 text-accent-foreground">
              <h3 className="font-semibold">Explicación</h3>
              <MathText text={current.item.explanation} className="ei-math-content mt-1 block" />
            </section>
          )}
        </>
      )}

      <div className="mt-auto grid grid-cols-2 gap-2">
        <Button variant="secondary" className="h-12" disabled={position === 0} onClick={() => setPosition(position - 1)}>
          Anterior
        </Button>
        <Button className="h-12" disabled={position >= shown.length - 1} onClick={() => setPosition(position + 1)}>
          Siguiente
        </Button>
      </div>
    </main>
  )
}
