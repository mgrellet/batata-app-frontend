import { ChevronRight, LogOut } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { api, type Subject } from '@/api'
import { Badge } from '@/components/ui/badge'
import { Button, buttonVariants } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { useSession } from '@/session-context'

interface SubjectWithExam extends Subject {
  hasLiveExam: boolean
}

export default function StudentHomePage() {
  const { session, signOut } = useSession()
  const [subjects, setSubjects] = useState<SubjectWithExam[] | null>(null)

  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let active = true
    ;(async () => {
      try {
        const list = await api.listSubjects()
        const withExam = await Promise.all(
          list.map(async (subject) => ({
            ...subject,
            hasLiveExam: (await api.getLiveExam(subject.id)) !== null,
          })),
        )
        if (active) setSubjects(withExam)
      } catch {
        if (active) setFailed(true)
      }
    })()
    return () => {
      active = false
    }
  }, [])

  const firstName = session?.name.split(' ')[0]

  return (
    <main className="ei-page max-w-4xl">
      <header className="ei-page-header items-center">
        <h1 className="ei-page-title">Hola, {firstName}</h1>
        <Button variant="ghost" onClick={signOut}>
          <LogOut aria-hidden /> Salir
        </Button>
      </header>
      <h2 className="ei-section-title mt-5 mb-3">Tus materias</h2>
      {failed && <p role="alert" className="ei-card text-destructive">No pudimos cargar tus materias. Recargá la página para intentar de nuevo.</p>}
      {!subjects && !failed && <p role="status" className="text-muted-foreground">Cargando materias…</p>}
      {subjects?.length === 0 && <p className="ei-card text-muted-foreground">Todavía no tenés materias.</p>}
      <ul className="grid gap-3 sm:grid-cols-2">
        {subjects?.map((subject) => (
          <li key={subject.id} className={cn(
            'ei-card flex flex-col items-start gap-4',
            subject.hasLiveExam && 'border-sidebar bg-sidebar text-sidebar-foreground',
          )}>
            <div className="flex w-full flex-wrap items-start justify-between gap-x-3 gap-y-2">
              <h3 className="ei-section-title wrap-anywhere">{subject.name}</h3>
              {subject.hasLiveExam ? (
                <Badge variant="success">Examen en vivo</Badge>
              ) : (
                <Badge variant="secondary">En espera</Badge>
              )}
            </div>
            <p className={cn('text-sm', !subject.hasLiveExam && 'text-muted-foreground')}>Docente: {subject.teacherName}</p>
            <Link
              to={`/alumno/materia/${subject.id}`}
              aria-label={`Entrar a ${subject.name}`}
              className={buttonVariants({
                variant: subject.hasLiveExam ? 'highlight' : 'outline',
                className: 'mt-auto',
              })}
            >
              Entrar <ChevronRight aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
      <p className="mt-5 text-sm text-muted-foreground">
        Las materias aparecen cuando tu docente te inscribe con tu email.
      </p>
    </main>
  )
}
