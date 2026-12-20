import { Link } from 'react-router'
import type { ExamSummary } from '@/api'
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
    <main className="mx-auto flex min-h-svh max-w-lg flex-col justify-center gap-4 p-4">
      <section className="rounded-3xl border bg-card p-6 shadow-sm">
        <h1 className="text-2xl font-bold">Confirmar inicio</h1>
        <p className="mt-1 text-muted-foreground">{exam.title}</p>
        <ul className="mt-4 list-disc space-y-1 pl-5">
          <li>
            {plural(exam.questionCount, 'pregunta', 'preguntas')}, {plural(exam.durationMinutes, 'minuto', 'minutos')}.
          </li>
          <li>El tiempo empieza a correr cuando tocás "Empezar prueba".</li>
          <li>Si cerrás la pestaña, el tiempo sigue corriendo. Podés volver a entrar y seguir.</li>
          <li>Tus respuestas se guardan solas. Al enviar ya no se puede cambiar nada.</li>
        </ul>
        <Button className="mt-6 h-12 w-full" disabled={starting} onClick={onStart}>
          Empezar prueba
        </Button>
        <Link
          to={`/alumno/materia/${exam.subjectId}`}
          className={buttonVariants({ variant: 'ghost', className: 'mt-2 w-full' })}
        >
          Volver
        </Link>
      </section>
    </main>
  )
}
