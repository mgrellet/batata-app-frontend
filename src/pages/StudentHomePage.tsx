import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { api, type Subject } from '@/api'
import { Badge } from '@/components/ui/badge'
import { Button, buttonVariants } from '@/components/ui/button'
import { useSession } from '@/session-context'

interface SubjectWithExam extends Subject {
  hasLiveExam: boolean
}

export default function StudentHomePage() {
  const { session, signOut } = useSession()
  const [subjects, setSubjects] = useState<SubjectWithExam[] | null>(null)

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
        if (active) setSubjects([])
      }
    })()
    return () => {
      active = false
    }
  }, [])

  const firstName = session?.name.split(' ')[0]

  return (
    <main className="mx-auto max-w-2xl p-4">
      <header className="flex items-start justify-between gap-4">
        <h1 className="text-3xl font-bold">Hola, {firstName}</h1>
        <Button variant="ghost" onClick={signOut}>
          Salir
        </Button>
      </header>
      <h2 className="mt-6 mb-3 font-semibold text-muted-foreground">Tus materias</h2>
      <ul className="flex flex-col gap-3">
        {subjects?.map((subject) => (
          <li key={subject.id} className="rounded-2xl border bg-card p-4">
            <div className="flex items-start justify-between gap-3">
              <p className="text-xl font-bold">{subject.name}</p>
              {subject.hasLiveExam ? (
                <Badge className="bg-green-100 text-green-800">Examen en vivo</Badge>
              ) : (
                <Badge variant="secondary">En espera</Badge>
              )}
            </div>
            <p className="text-muted-foreground">Docente: {subject.teacherName}</p>
            <Link
              to={`/alumno/materia/${subject.id}`}
              aria-label={`Entrar a ${subject.name}`}
              className={buttonVariants({
                variant: subject.hasLiveExam ? 'default' : 'outline',
                className: 'mt-3 h-10',
              })}
            >
              Entrar
            </Link>
          </li>
        ))}
      </ul>
      <p className="mt-6 text-muted-foreground">
        Las materias aparecen cuando tu docente te inscribe con tu email.
      </p>
    </main>
  )
}
