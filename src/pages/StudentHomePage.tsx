import { useEffect, useState } from 'react'
import { api, type Subject } from '@/api'
import { Button } from '@/components/ui/button'
import { useSession } from '@/session-context'

export default function StudentHomePage() {
  const { session, signOut } = useSession()
  const [subjects, setSubjects] = useState<Subject[] | null>(null)

  useEffect(() => {
    api.listSubjects().then(setSubjects)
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
            <p className="text-xl font-bold">{subject.name}</p>
            <p className="text-muted-foreground">Docente: {subject.teacherName}</p>
          </li>
        ))}
      </ul>
      <p className="mt-6 text-muted-foreground">
        Las materias aparecen cuando tu docente te inscribe con tu email.
      </p>
    </main>
  )
}
