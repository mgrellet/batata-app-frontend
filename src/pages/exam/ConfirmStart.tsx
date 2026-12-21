import { Link } from 'react-router'
import type { ExamSummary } from '@/api'
import { Badge } from '@/components/ui/badge'
import { Button, buttonVariants } from '@/components/ui/button'
import { plural } from '@/lib/plural'

export function ConfirmStart({
  exam,
  onStart,
  starting,
}: {
  exam: ExamSummary
  onStart: () => void
  starting: boolean
}) {
  return (
    <main className="ei-page flex max-w-lg flex-col gap-4 sm:pt-12">
      <section className="ei-card">
        <Badge variant="success">Disponible</Badge>
        <h1 className="ei-page-title mt-3">Confirmar inicio</h1>
        <p className="ei-section-title mt-1">{exam.title}</p>
        <dl className="mt-4 divide-y">
          <div className="flex justify-between gap-4 py-3">
            <dt className="text-muted-foreground">Preguntas</dt>
            <dd className="font-semibold tabular-nums">{exam.questionCount}</dd>
          </div>
          <div className="flex justify-between gap-4 py-3">
            <dt className="text-muted-foreground">Duración</dt>
            <dd className="font-semibold tabular-nums">{plural(exam.durationMinutes, 'minuto', 'minutos')}</dd>
          </div>
        </dl>
      </section>
      <section className="rounded-ei-card bg-ei-warning-soft p-4 text-ei-warning-soft-foreground">
        <h2 className="font-semibold">Antes de empezar</h2>
        <p className="mt-1">
          El tiempo empieza cuando tocás «Empezar examen» y sigue corriendo si cerrás la pestaña.
          Tus respuestas se guardan solas. Una vez que envíes el examen, ya no vas a poder cambiarlas.
        </p>
      </section>
      <div className="grid gap-2">
        <Button className="h-12" disabled={starting} onClick={onStart}>
          {starting ? 'Iniciando examen…' : 'Empezar examen'}
        </Button>
        <Link
          to={`/alumno/materia/${exam.subjectId}`}
          className={buttonVariants({ variant: 'secondary' })}
        >
          Volver
        </Link>
      </div>
    </main>
  )
}
