import { Check, Timer } from 'lucide-react'
import { cn } from '@/lib/utils'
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

export function ClosedScreen({
  status,
  closedByTeacher = false,
}: {
  status: Exclude<AttemptStatus, 'in-progress'>
  closedByTeacher?: boolean
}) {
  const timedOut = status === 'timed-out'
  const Icon = timedOut ? Timer : Check

  return (
    <main className="ei-page flex min-h-svh max-w-md items-center">
      <section className="w-full ei-card text-center">
        <span className={cn(
          'mx-auto mb-4 grid size-12 place-items-center rounded-full',
          timedOut ? 'bg-ei-warning-soft text-ei-warning-soft-foreground' : 'bg-ei-success-soft text-ei-success-soft-foreground',
        )}>
          <Icon aria-hidden className="size-6" />
        </span>
        <h1 className="ei-page-title">{copy[status].title}</h1>
        <p className="mt-3 text-muted-foreground">{copy[status].body}</p>
        {closedByTeacher && (
          <p role="status" className="mt-3 font-semibold">
            Tu docente cerró el examen. Enviamos tus respuestas hasta ese momento.
          </p>
        )}
        <Link to="/alumno" className={buttonVariants({ className: 'mt-6 h-11 w-full' })}>
          Volver a mis materias
        </Link>
      </section>
    </main>
  )
}
