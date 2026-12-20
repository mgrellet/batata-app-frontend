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
    title: 'No rendiste esta prueba',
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
            title: 'No tenés acceso a esta prueba',
            body: 'Pedile ayuda a tu docente si creés que es un error.',
          }
          if (active) setState({ kind: 'message', ...copy })
        }
      } catch {
        if (active) {
          setState({
            kind: 'message',
            title: 'No tenés acceso a esta prueba',
            body: 'Pedile ayuda a tu docente si creés que es un error.',
          })
        }
      }
    })()
    return () => {
      active = false
    }
  }, [examId])

  if (state.kind === 'loading') return null

  if (state.kind === 'message') {
    return (
      <main className="mx-auto flex min-h-svh max-w-md items-center p-4">
        <section className="w-full rounded-3xl border bg-card p-6 text-center shadow-sm">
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
    <main className="mx-auto flex min-h-svh max-w-2xl flex-col gap-4 p-4">
      <Link to={`/alumno/materia/${exam.subjectId}`} className={buttonVariants({ variant: 'ghost', size: 'sm', className: 'self-start' })}>
        Volver a la materia
      </Link>

      <section className="rounded-3xl border bg-card p-6 text-center">
        <h1 className="text-xl font-bold">Tu nota</h1>
        <p className="text-sm text-muted-foreground">{exam.title}</p>
        <p className="mt-2 text-5xl font-bold tabular-nums">{result.score} %</p>
        <p className="mt-1 text-muted-foreground">
          {result.correctCount} de {result.total} correctas
        </p>
      </section>

      <p className="rounded-2xl bg-green-100 px-4 py-2 text-sm font-semibold text-green-800">
        Podés ver las correctas porque tu docente publicó la nota
      </p>

      <div className="flex flex-wrap gap-2">
        {filters.map((f) => (
          <Button
            key={f.id}
            variant={filter === f.id ? 'default' : 'secondary'}
            className="rounded-full"
            aria-pressed={filter === f.id}
            onClick={() => choose(f.id)}
          >
            {`${f.label} (${f.items.length})`}
          </Button>
        ))}
      </div>

      {!current ? (
        <p className="rounded-2xl border bg-card p-6 text-center text-muted-foreground">
          No hay preguntas en esta categoría.
        </p>
      ) : (
        <>
          <section className="rounded-2xl border bg-card p-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-bold">
                Pregunta {current.number} de {result.total}
              </h2>
              <div className="flex gap-2">
                <Badge variant="secondary">{current.item.question.topic}</Badge>
                <Badge variant="secondary">{kindLabel[current.item.question.kind]}</Badge>
              </div>
            </div>
            <MathText text={current.item.question.text} className="mt-3 block text-lg" />
          </section>

          <ul className="flex flex-col gap-2">
            {current.item.question.options.map((option) => {
              const isRight = option.id === current.item.correct
              const isChosen = option.id === current.item.chosen
              return (
                <li
                  key={option.id}
                  className={cn(
                    'flex items-center gap-3 rounded-2xl border-2 bg-card p-3',
                    isRight && 'border-green-700 bg-green-50',
                    isChosen && !isRight && 'border-red-700 bg-red-50',
                  )}
                >
                  <span
                    aria-hidden
                    className={cn(
                      'flex size-8 shrink-0 items-center justify-center rounded-full bg-muted font-bold',
                      isRight && 'bg-green-700 text-white',
                      isChosen && !isRight && 'bg-red-700 text-white',
                    )}
                  >
                    {option.id}
                  </span>
                  <MathText text={option.text} className="flex-1" />
                  {isChosen && (
                    <Badge className={isRight ? 'bg-green-700 text-white' : 'bg-red-700 text-white'}>Tu respuesta</Badge>
                  )}
                  {isRight && <Badge className="bg-green-700 text-white">Correcta</Badge>}
                </li>
              )
            })}
          </ul>

          <p className="rounded-2xl bg-amber-100 p-4 text-amber-900">
            <strong>Explicación. </strong>
            <MathText text={current.item.explanation} />
          </p>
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
