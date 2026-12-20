import { Link } from 'react-router'
import type { AttemptStatus } from '@/api'
import { buttonVariants } from '@/components/ui/button'

const copy: Record<Exclude<AttemptStatus, 'in-progress'>, { title: string; body: string }> = {
  submitted: {
    title: 'Examen enviado',
    body: 'Tu docente va a publicar la nota. Cuando lo haga, la vas a ver en tu materia.',
  },
  'timed-out': {
    title: 'Se terminó el tiempo',
    body: 'Tu examen se envió solo con las respuestas que alcanzaste a marcar. Tu docente va a publicar la nota.',
  },
}

export function ClosedScreen({ status }: { status: Exclude<AttemptStatus, 'in-progress'> }) {
  return (
    <main className="mx-auto flex min-h-svh max-w-md items-center p-4">
      <section className="w-full rounded-3xl border bg-card p-6 text-center shadow-sm">
        <h1 className="text-2xl font-bold">{copy[status].title}</h1>
        <p className="mt-3 text-muted-foreground">{copy[status].body}</p>
        <Link to="/alumno" className={buttonVariants({ className: 'mt-6 h-11 w-full' })}>
          Volver a mis materias
        </Link>
      </section>
    </main>
  )
}
