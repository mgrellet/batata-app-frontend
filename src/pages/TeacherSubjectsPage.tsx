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
    <main className="max-w-4xl p-2">
      <header>
        <h1 className="text-3xl font-bold">Elegí una materia</h1>
        <p className="text-muted-foreground">
          Hola, {firstName}. Podés cambiar de materia desde cualquier pantalla.
        </p>
      </header>
      {failed && (
        <p role="alert" className="mt-6 rounded-[1rem] bg-red-100 p-4 font-semibold text-red-800">
          No pudimos cargar tus materias. Recargá la página para intentar de nuevo.
        </p>
      )}
      <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {subjects?.map((subject) => (
          <li key={subject.id} className="rounded-[1.5rem] border bg-card p-5">
            <p className="text-xl font-bold">{subject.name}</p>
            <Link
              to={`/docente/materia/${subject.id}`}
              aria-label={`Entrar a ${subject.name}`}
              className={buttonVariants({ className: 'mt-3 h-10' })}
            >
              Entrar
            </Link>
          </li>
        ))}
      </ul>
    </main>
  )
}
