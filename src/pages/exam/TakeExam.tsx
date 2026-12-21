import { Check, ChevronLeft, ChevronRight, Flag, Minus, Timer as TimerIcon } from 'lucide-react'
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
      className="inline-flex shrink-0 items-center gap-1.5 rounded-ei-button border bg-card px-3 py-2 text-base font-semibold tabular-nums"
      role="timer"
    >
      <TimerIcon aria-hidden className="size-4 text-primary" />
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
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-3">
      <div>
        <p className="text-sm wrap-anywhere text-muted-foreground">{exam.title}</p>
        <h1 className="ei-section-title" aria-live="polite">
          {finishing ? '¿Enviar el examen?' : `Pregunta ${index + 1} de ${questions.length}`}
        </h1>
      </div>
      <div className="justify-self-end">
        <Timer deadline={attempt.deadline} onExpire={onExpire} />
      </div>
      {!finishing && (
        <div className="col-span-2">
          <div
            role="progressbar"
            aria-label="Preguntas respondidas"
            aria-valuemin={0}
            aria-valuemax={questions.length}
            aria-valuenow={answeredCount}
            className="h-(--ei-progress-height) overflow-hidden rounded-full bg-border"
          >
            <div
              className="h-full bg-primary"
              style={{ width: `${(answeredCount / questions.length) * 100}%` }}
            />
          </div>
          <div className="mt-1.5 flex flex-wrap justify-between gap-x-2 text-sm text-muted-foreground">
            <span>{plural(answeredCount, 'respondida', 'respondidas')}</span>
            <span>{questions.length - answeredCount} por responder</span>
          </div>
        </div>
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
      <main className="ei-page flex max-w-2xl flex-col gap-4">
        {header}
        <section className="ei-card grid grid-cols-3 gap-2 text-center">
          {[
            [answeredCount, 'respondidas'],
            [blank.length, 'en blanco'],
            [flagged.length, 'a revisar'],
          ].map(([n, label]) => (
            <div key={label} className="rounded-ei-option bg-background px-1 py-3">
              <p className="text-2xl font-bold">{n}</p>
              <p className="text-sm text-muted-foreground">{label}</p>
            </div>
          ))}
        </section>
        <section className="ei-card">
          {blank.length > 0 && (
            <>
              <h2 className="font-semibold">En blanco</h2>
              {chips(blank, 'Preguntas en blanco', 'bg-muted')}
            </>
          )}
          {flagged.length > 0 && (
            <>
              <h2 className="mt-4 font-semibold">Marcadas para revisar</h2>
              {chips(flagged, 'Marcadas para revisar', 'bg-ei-warning-soft text-ei-warning-soft-foreground')}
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

  const questionMap = (
    <aside className="ei-card hidden min-[801px]:block">
      <h2 className="text-lg font-bold">Preguntas</h2>
      <ul className="mt-3 grid grid-cols-4 gap-2">
        {questions.map((q, i) => {
          const current = i === index
          const flagged = marked.includes(q.id)
          const answered = q.id in answers
          return (
            <li key={q.id}>
              <button
                type="button"
                aria-label={`Ir a la pregunta ${i + 1}`}
                aria-describedby={`question-map-state-${i}`}
                aria-current={current ? 'step' : undefined}
                onClick={() => setIndex(i)}
                className={cn(
                  'relative flex h-11 w-full items-center justify-center rounded-ei-button border font-semibold tabular-nums hover:border-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
                  current
                    ? 'border-ei-brand bg-ei-brand text-white'
                    : flagged
                      ? 'border-transparent bg-ei-warning-soft text-ei-warning-soft-foreground'
                      : answered
                        ? 'border-transparent bg-accent text-accent-foreground'
                        : 'bg-card',
                )}
              >
                {i + 1}
                {flagged && <Flag aria-hidden className="absolute top-0.5 right-0.5 size-3" />}
                {answered && <Check aria-hidden className="absolute right-0.5 bottom-0.5 size-3" />}
              </button>
              <span id={`question-map-state-${i}`} className="sr-only">
                {answered ? 'Respondida' : 'En blanco'}{flagged ? ', a revisar' : ''}
              </span>
            </li>
          )
        })}
      </ul>
      <p className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <Check aria-hidden className="size-3.5 text-accent-foreground" />
          Respondida
        </span>
        <span className="flex items-center gap-1.5">
          <Flag aria-hidden className="size-3.5 text-ei-warning-soft-foreground" />
          A revisar
        </span>
        <span className="flex items-center gap-1.5">
          <Minus aria-hidden className="size-3.5" />
          En blanco
        </span>
      </p>
    </aside>
  )

  return (
    <main className="ei-page flex max-w-5xl flex-col gap-4">
      {header}
      <div className="ei-exam-grid">
        <section className="ei-card flex min-w-0 flex-col gap-4">
          <div>
            <div className="flex flex-wrap gap-2">
              <Badge variant="secondary">{question.topic}</Badge>
              <Badge variant="secondary">{kindLabel[question.kind]}</Badge>
            </div>
            <div className="ei-question-title mt-2">
              <MathText text={question.text} className="ei-math-content block" />
            </div>
          </div>
          <div role="radiogroup" aria-label="Opciones" className="flex flex-col gap-2">
            {question.options.map((option) => {
              const selected = answers[question.id] === option.id
              return (
                <label
                  key={option.id}
                  data-selected={selected}
                  className="ei-option cursor-pointer gap-2 px-2.5 py-2 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ring sm:gap-3 sm:px-4"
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
                      'grid size-8 shrink-0 place-items-center rounded-full font-bold',
                      selected ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground',
                    )}
                  >
                    {option.id}
                  </span>
                  <MathText text={option.text} className="ei-math-content flex-1" />
                  <span aria-hidden className={cn(
                    'grid size-5 shrink-0 place-items-center rounded-full border',
                    selected ? 'border-primary bg-primary text-primary-foreground' : 'border-muted-foreground',
                  )}>
                    {selected && <Check className="size-3.5" />}
                  </span>
                </label>
              )
            })}
          </div>
          {error && <p role="alert" className="text-destructive">{error}</p>}
          <div className="flex flex-wrap items-center gap-2 border-t pt-3">
            <Button
              variant="outline"
              className="h-11 w-full aria-pressed:bg-ei-warning-soft aria-pressed:text-ei-warning-soft-foreground sm:mr-auto sm:w-auto"
              aria-pressed={isMarked}
              onClick={() => run(api.setMarked(attempt.examId, question.id, !isMarked))}
            >
              <Flag aria-hidden />
              Marcar para revisar
            </Button>
            <Button variant="secondary" className="h-11 flex-1 sm:flex-none" disabled={index === 0} onClick={() => setIndex(index - 1)}>
              <ChevronLeft aria-hidden /> Anterior
            </Button>
            <Button className="h-11 flex-1 sm:flex-none" disabled={index === questions.length - 1} onClick={() => setIndex(index + 1)}>
              Siguiente <ChevronRight aria-hidden />
            </Button>
          </div>
        </section>
        <div className="space-y-3">
          {questionMap}
          <Button
            variant="secondary"
            className="w-full"
            onClick={() => setFinishing(true)}
          >
            Finalizar y enviar
          </Button>
        </div>
      </div>
    </main>
  )
}
