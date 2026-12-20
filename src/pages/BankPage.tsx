import { Plus } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { api, type BankCatalog, type BankQuestion } from '@/api'
import { MathText } from '@/components/MathText'
import { Badge } from '@/components/ui/badge'
import { buttonVariants } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'

type State =
  | { kind: 'loading' }
  | { kind: 'denied' }
  | { kind: 'ready'; subjectName: string; questions: BankQuestion[]; catalog: BankCatalog }

const kindLabel = { theory: 'Teórica', practice: 'Práctica' } as const

const selectClass =
  'h-12 min-w-0 rounded-xl border border-input bg-card px-4 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50'

function Counter({ label, value, note, badge }: { label: string; value: number; note: string; badge?: string }) {
  return (
    <section aria-label={label} className="rounded-[1.5rem] border bg-card p-5">
      <p className="font-semibold text-muted-foreground">{label}</p>
      <p className="mt-2 flex flex-wrap items-baseline gap-2">
        <span className="text-4xl font-bold tabular-nums">{value}</span>
        <span className="text-muted-foreground">{note}</span>
        {badge && <Badge variant="warning">{badge}</Badge>}
      </p>
    </section>
  )
}

export default function BankPage() {
  const { subjectId = '' } = useParams()
  const [state, setState] = useState<State>({ kind: 'loading' })
  const [query, setQuery] = useState('')
  const [topic, setTopic] = useState('')
  const [instance, setInstance] = useState('')
  const [kind, setKind] = useState('')

  useEffect(() => {
    let active = true
    ;(async () => {
      try {
        const [subjects, questions, catalog] = await Promise.all([
          api.listSubjects(),
          api.listBankQuestions(subjectId),
          api.getBankCatalog(subjectId),
        ])
        const subject = subjects.find((s) => s.id === subjectId)
        if (active) setState(subject ? { kind: 'ready', subjectName: subject.name, questions, catalog } : { kind: 'denied' })
      } catch {
        if (active) setState({ kind: 'denied' })
      }
    })()
    return () => {
      active = false
    }
  }, [subjectId])

  if (state.kind === 'loading') return null
  if (state.kind === 'denied') {
    return (
      <main className="max-w-4xl p-2">
        <h1 className="text-2xl font-bold">No tenés acceso a esta materia</h1>
      </main>
    )
  }

  const { questions, catalog, subjectName } = state
  const needle = query.trim().toLowerCase()
  const shown = questions.filter(
    (q) =>
      (!needle || q.text.toLowerCase().includes(needle)) &&
      (!topic || q.topic === topic) &&
      (!instance || q.instance === instance) &&
      (!kind || q.kind === kind),
  )
  const notValidated = questions.filter((q) => !q.validated).length

  return (
    <main className="max-w-6xl p-2">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold">Banco de preguntas</h1>
          <p className="text-muted-foreground">{subjectName}</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link to={`/docente/materia/${subjectId}/banco/importar`} className={buttonVariants({ variant: 'outline', size: 'lg' })}>
            Importar desde Word
          </Link>
          <Link to={`/docente/materia/${subjectId}/banco/nueva`} className={buttonVariants({ size: 'lg' })}>
            <Plus /> Nueva pregunta
          </Link>
        </div>
      </header>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Counter label="Preguntas" value={questions.length} note="en total" />
        <Counter label="Sin validar" value={notValidated} note="" badge={notValidated > 0 ? 'Revisar' : undefined} />
        <Counter
          label="Teóricas"
          value={questions.filter((q) => q.kind === 'theory').length}
          note={`de ${questions.length}`}
        />
        <Counter label="Sin usar" value={questions.filter((q) => q.usedIn.length === 0).length} note="en ningún examen" />
      </div>

      <section className="mt-4 rounded-[1.5rem] border bg-card p-5">
        <div className="flex flex-wrap gap-3">
          <Input
            type="search"
            aria-label="Buscar por enunciado"
            placeholder="Buscar por enunciado"
            className="min-w-48 flex-1"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <select aria-label="Tema" className={selectClass} value={topic} onChange={(e) => setTopic(e.target.value)}>
            <option value="">Tema: todos</option>
            {catalog.topics.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
          <select aria-label="Instancia" className={selectClass} value={instance} onChange={(e) => setInstance(e.target.value)}>
            <option value="">Instancia: todas</option>
            {catalog.instances.map((i) => (
              <option key={i}>{i}</option>
            ))}
          </select>
          <select aria-label="Tipo" className={selectClass} value={kind} onChange={(e) => setKind(e.target.value)}>
            <option value="">Tipo: todos</option>
            <option value="theory">Teórica</option>
            <option value="practice">Práctica</option>
          </select>
        </div>

        {shown.length === 0 ? (
          <p className="mt-6 text-center text-muted-foreground">Ninguna pregunta coincide con los filtros.</p>
        ) : (
          <Table className="mt-4">
            <TableHeader>
              <TableRow className="bg-muted/60">
                <TableHead>Enunciado</TableHead>
                <TableHead>Tema</TableHead>
                <TableHead>Instancia</TableHead>
                <TableHead>Tipo</TableHead>
                <TableHead>Usada en</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead className="w-24" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {shown.map((q) => (
                <TableRow key={q.id} className="h-14">
                  <TableCell className="max-w-md whitespace-normal font-medium">
                    <Link to={`/docente/materia/${subjectId}/banco/${q.id}`} className="hover:underline">
                      <MathText text={q.text} />
                    </Link>
                  </TableCell>
                  <TableCell>{q.topic}</TableCell>
                  <TableCell>{q.instance}</TableCell>
                  <TableCell>{kindLabel[q.kind]}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {q.usedIn.length > 0 ? q.usedIn.join(', ') : 'Sin usar'}
                  </TableCell>
                  <TableCell>
                    <Badge variant={q.validated ? 'success' : 'warning'}>{q.validated ? 'Validada' : 'Sin validar'}</Badge>
                  </TableCell>
                  <TableCell>
                    <Link
                      to={`/docente/materia/${subjectId}/banco/${q.id}`}
                      className={buttonVariants({ variant: 'outline', size: 'sm' })}
                    >
                      Editar
                    </Link>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
        <p className="mt-3 text-sm text-muted-foreground">
          {shown.length} de {questions.length}
        </p>
      </section>
    </main>
  )
}
