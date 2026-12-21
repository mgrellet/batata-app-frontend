import { ChevronRight, Layers } from 'lucide-react'
import { useEffect, useState } from 'react'
import { api, type Subject } from '@/api'
import { Link } from 'react-router'
import { buttonVariants } from '@/components/ui/button'
import { useSession } from '@/session-context'

export default function TeacherSubjectsPage() {
  const { session } = useSession()
  const [subjects, setSubjects] = useState<Subject[] | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    api.listSubjects().then(setSubjects, () => setFailed(true))
  }, [])

  const firstName = session?.name.split(' ')[0]

  return (
    <main className="ei-page">
      <header>
        <h1 className="ei-page-title">Elegí una materia</h1>
        <p className="text-muted-foreground">
          Hola, {firstName}. Podés cambiar de materia desde cualquier pantalla.
        </p>
      </header>
      {failed && (
        <p role="alert" className="mt-6 rounded-[1rem] bg-ei-danger-soft p-4 font-semibold text-ei-danger-soft-foreground">
          No pudimos cargar tus materias. Recargá la página para intentar de nuevo.
        </p>
      )}
      {subjects === null && !failed && <p role="status" className="mt-5 text-muted-foreground">Cargando materias…</p>}
      {subjects?.length === 0 && <p className="ei-card mt-5 text-muted-foreground">Todavía no tenés materias.</p>}
      <ul className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {subjects?.map((subject) => (
          <li key={subject.id} className="min-w-0">
            <Link
              to={`/docente/materia/${subject.id}`}
              aria-label={`Entrar a ${subject.name}`}
              className={buttonVariants({
                variant: 'outline',
                className: 'h-auto min-h-16 w-full justify-start gap-3 rounded-ei-card p-3 text-left whitespace-normal',
              })}
            >
              <span className="grid size-9 shrink-0 place-items-center rounded-md bg-accent text-accent-foreground">
                <Layers aria-hidden />
              </span>
              <span className="flex-1 wrap-anywhere">{subject.name}</span>
              <ChevronRight aria-hidden className="text-muted-foreground" />
            </Link>
          </li>
        ))}
      </ul>
    </main>
  )
}
