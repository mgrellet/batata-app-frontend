import { useState } from 'react'
import { api, type AttemptView, type ExamSummary } from '@/api'
import { MathText } from '@/components/MathText'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { plural } from '@/lib/plural'
import { cn } from '@/lib/utils'
import { formatRemaining, useCountdown } from './useCountdown'

const kindLabel = { theory: 'Teórica', practice: 'Práctica' } as const

function Timer({ deadline, onExpire }: { deadline: string; onExpire: () => void }) {
  const remaining = useCountdown(deadline, onExpire)
  return (
    <span
      className="rounded-full bg-primary/10 px-3 py-1 font-semibold text-primary tabular-nums"
      role="timer"
    >
      {formatRemaining(remaining)}
    </span>
  )
}

export function TakeExam({
  exam,
  attempt,
  onChange,
  onExpire,
  onClosed,
}: {
  exam: ExamSummary
  attempt: AttemptView
  onChange: (attempt: AttemptView) => void
  onExpire: () => void
  /** A save found the attempt already sent: the teacher closed the exam. */
  onClosed: (attempt: AttemptView) => void
}) {
  const { questions, answers, marked } = attempt
  const firstUnanswered = questions.findIndex((q) => !(q.id in answers))
  const [index, setIndex] = useState(Math.max(0, firstUnanswered))
  const [finishing, setFinishing] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const run = async (action: Promise<AttemptView>, sending = false) => {
    try {
      setError(null)
      const view = await action
      if (!sending && view.status === 'submitted') onClosed(view)
      else onChange(view)
    } catch {
      setError('No pudimos guardar el cambio. Probá de nuevo.')
    }
  }

  const answeredCount = questions.filter((q) => q.id in answers).length
  const header = (
    <div className="rounded-[1.5rem] border bg-card p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm text-muted-foreground">{exam.title}</p>
          <h1 className="text-xl font-bold">
            {finishing ? '¿Enviar el examen?' : `Pregunta ${index + 1} de ${questions.length}`}
          </h1>
        </div>
        <Timer deadline={attempt.deadline} onExpire={onExpire} />
      </div>
      {!finishing && (
        <>
          <div
            role="progressbar"
            aria-label="Preguntas respondidas"
            aria-valuemin={0}
            aria-valuemax={questions.length}
            aria-valuenow={answeredCount}
            className="mt-3 h-2 overflow-hidden rounded-full bg-muted"
          >
            <div
              className="h-full bg-primary"
              style={{ width: `${(answeredCount / questions.length) * 100}%` }}
            />
          </div>
          <div className="mt-1 flex justify-between text-sm text-muted-foreground">
            <span>{plural(answeredCount, 'respondida', 'respondidas')}</span>
            <span>{questions.length - answeredCount} por responder</span>
          </div>
        </>
      )}
    </div>
  )

  if (finishing) {
    const numbered = questions.map((q, i) => ({ id: q.id, number: i + 1 }))
    const blank = numbered.filter((q) => !(q.id in answers))
    const flagged = numbered.filter((q) => marked.includes(q.id))
    const goTo = (i: number) => {
      setIndex(i)
      setFinishing(false)
    }
    const chips = (items: typeof numbered, label: string, tone: string) => (
      <ul aria-label={label} className="mt-2 flex flex-wrap gap-2">
        {items.map(({ id, number }) => (
          <li key={id}>
            <Button
              size="sm"
              variant="ghost"
              className={cn('rounded-full', tone)}
              aria-label={`Ir a la pregunta ${number}`}
              onClick={() => goTo(number - 1)}
            >
              {number}
            </Button>
          </li>
        ))}
      </ul>
    )

    return (
      <main className="mx-auto flex min-h-svh max-w-2xl flex-col gap-4 p-4">
        {header}
        <section className="grid grid-cols-3 gap-3 text-center">
          {[
            [answeredCount, 'respondidas'],
            [blank.length, 'en blanco'],
            [flagged.length, 'a revisar'],
          ].map(([n, label]) => (
            <div key={label} className="rounded-[1.5rem] border bg-card p-3">
              <p className="text-2xl font-bold">{n}</p>
              <p className="text-sm text-muted-foreground">{label}</p>
            </div>
          ))}
        </section>
        <section className="rounded-[1.5rem] border bg-card p-4">
          {blank.length > 0 && (
            <>
              <h2 className="font-semibold">En blanco</h2>
              {chips(blank, 'Preguntas en blanco', 'bg-muted')}
            </>
          )}
          {flagged.length > 0 && (
            <>
              <h2 className="mt-4 font-semibold">Marcadas para revisar</h2>
              {chips(flagged, 'Marcadas para revisar', 'bg-amber-100 text-amber-900')}
            </>
          )}
          {blank.length === 0 && flagged.length === 0 && (
            <p className="text-muted-foreground">Respondiste todas las preguntas.</p>
          )}
        </section>
        <p className="text-muted-foreground">
          Las preguntas en blanco cuentan como incorrectas. Una vez enviado no se puede cambiar.
        </p>
        {error && <p role="alert" className="text-destructive">{error}</p>}
        <div className="mt-auto flex flex-col gap-2">
          <Button className="h-12" onClick={() => run(api.submitAttempt(attempt.examId), true)}>
            Enviar ahora
          </Button>
          <Button variant="secondary" className="h-11" onClick={() => setFinishing(false)}>
            Seguir respondiendo
          </Button>
        </div>
      </main>
    )
  }

  const question = questions[index]
  const isMarked = marked.includes(question.id)


  const navigator = (
    <aside className="hidden rounded-[1.5rem] border bg-card p-5 lg:block">
      <h2 className="text-lg font-bold">Preguntas</h2>
      <ul className="mt-3 grid grid-cols-5 gap-2">
        {questions.map((q, i) => {
          const current = i === index
          const flagged = marked.includes(q.id)
          const answered = q.id in answers
          return (
            <li key={q.id}>
              <button
                type="button"
                aria-label={`Ir a la pregunta ${i + 1}`}
                aria-current={current ? 'step' : undefined}
                onClick={() => setIndex(i)}
                className={cn(
                  'h-12 w-full rounded-[0.75rem] border font-semibold tabular-nums',
                  current
                    ? 'border-slate-900 bg-slate-900 text-white'
                    : flagged
                      ? 'border-transparent bg-amber-100 text-amber-900'
                      : answered
                        ? 'border-transparent bg-accent text-primary'
                        : 'bg-card',
                )}
              >
                {i + 1}
              </button>
            </li>
          )
        })}
      </ul>
      <p className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <i className="size-3 rounded bg-accent" />
          Respondida
        </span>
        <span className="flex items-center gap-1.5">
          <i className="size-3 rounded bg-amber-100" />
          A revisar
        </span>
        <span className="flex items-center gap-1.5">
          <i className="size-3 rounded border" />
          En blanco
        </span>
      </p>
    </aside>
  )

  return (
    <main className="mx-auto flex min-h-svh max-w-5xl flex-col gap-4 p-4">
      {header}
      <div className="flex flex-1 flex-col gap-4 lg:grid lg:grid-cols-[1fr_20rem] lg:items-start">
        <div className="flex flex-1 flex-col gap-4 lg:min-h-[calc(100svh-12rem)]">
          <section className="rounded-[1.5rem] border bg-card p-4">
            <div className="flex flex-wrap gap-2">
              <Badge variant="secondary">{question.topic}</Badge>
              <Badge variant="secondary">{kindLabel[question.kind]}</Badge>
            </div>
            <MathText text={question.text} className="mt-3 block text-lg" />
          </section>
          <div role="radiogroup" aria-label="Opciones" className="flex flex-col gap-2">
            {question.options.map((option) => {
              const selected = answers[question.id] === option.id
              return (
                <label
                  key={option.id}
                  className={cn(
                    'flex cursor-pointer items-center gap-3 rounded-[1rem] border-2 bg-card p-3 has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/50',
                    selected && 'border-primary bg-primary/5',
                  )}
                >
                  <input
                    type="radio"
                    name={question.id}
                    className="sr-only"
                    checked={selected}
                    onChange={() => run(api.saveAnswer(attempt.examId, question.id, option.id))}
                  />
                  <span
                    aria-hidden
                    className={cn(
                      'flex size-8 shrink-0 items-center justify-center rounded-full bg-muted font-bold',
                      selected && 'bg-primary text-primary-foreground',
                    )}
                  >
                    {option.id}
                  </span>
                  <MathText text={option.text} />
                </label>
              )
            })}
          </div>
          {error && <p role="alert" className="text-destructive">{error}</p>}
          <div className="mt-auto flex flex-col gap-2">
            <Button
              variant="outline"
              className="h-11"
              aria-pressed={isMarked}
              onClick={() => run(api.setMarked(attempt.examId, question.id, !isMarked))}
            >
              Marcar para revisar
            </Button>
            <div className="grid grid-cols-2 gap-2">
              <Button variant="secondary" className="h-12" disabled={index === 0} onClick={() => setIndex(index - 1)}>
                Anterior
              </Button>
              <Button className="h-12" disabled={index === questions.length - 1} onClick={() => setIndex(index + 1)}>
                Siguiente
              </Button>
            </div>
            <Button variant="link" onClick={() => setFinishing(true)}>
              Finalizar y enviar
            </Button>
          </div>
        </div>
        {navigator}
      </div>
    </main>
  )
}
