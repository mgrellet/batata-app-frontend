import { FileUp, Plus, Search } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { api, type BankCatalog, type BankQuestion } from '@/api'
import { MathText } from '@/components/MathText'
import { OptionSelect } from '@/components/OptionSelect'
import { Badge } from '@/components/ui/badge'
import { buttonVariants } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'

type State =
  | { kind: 'loading' }
  | { kind: 'denied' }
  | { kind: 'ready'; subjectName: string; questions: BankQuestion[]; catalog: BankCatalog }

const kindLabel = { theory: 'Teórica', practice: 'Práctica' } as const

const ALL = 'all' // the "no filter" choice of the dropdowns

function Counter({ label, value }: { label: string; value: number }) {
  return (
    <section aria-label={label} className="min-w-0 bg-card px-3 py-2.5 sm:px-4">
      <p className="text-sm font-medium text-muted-foreground">{label}</p>
      <p className="text-2xl font-semibold tracking-tight tabular-nums">{value}</p>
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

  if (state.kind === 'loading') return <main className="ei-page"><p role="status">Cargando preguntas…</p></main>
  if (state.kind === 'denied') {
    return (
      <main className="ei-page">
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
    <main className="ei-page">
      <header className="ei-page-header">
        <div>
          <h1 className="ei-page-title">Banco de preguntas</h1>
          <p className="text-muted-foreground">{subjectName}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to={`/docente/materia/${subjectId}/banco/importar`} className={buttonVariants({ variant: 'outline', className: 'max-sm:px-3' })}>
            <FileUp aria-hidden /> Importar desde Word
          </Link>
          <Link to={`/docente/materia/${subjectId}/banco/nueva`} className={buttonVariants({ className: 'max-sm:px-3' })}>
            <Plus aria-hidden /> Nueva pregunta
          </Link>
        </div>
      </header>

      <div className="mt-5 grid grid-cols-2 gap-px overflow-hidden rounded-ei-card border bg-border sm:grid-cols-4">
        <Counter label="Preguntas" value={questions.length} />
        <Counter label="Sin validar" value={notValidated} />
        <Counter label="Teóricas" value={questions.filter((q) => q.kind === 'theory').length} />
        <Counter label="Sin usar" value={questions.filter((q) => q.usedIn.length === 0).length} />
      </div>

      <section className="ei-card mt-4 p-0" aria-label="Preguntas del banco">
        <div className="grid grid-cols-2 gap-2 p-3 sm:grid-cols-3 sm:p-4 lg:grid-cols-[minmax(12rem,1.4fr)_repeat(3,minmax(0,1fr))]">
          <div className="relative col-span-full lg:col-span-1">
            <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="search"
              aria-label="Buscar por enunciado"
              placeholder="Buscar por enunciado"
              className="pl-9"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <OptionSelect
            label="Tema"
            value={topic || ALL}
            onChange={(v) => setTopic(v === ALL ? '' : v)}
            options={[{ value: ALL, label: 'Tema: todos' }, ...catalog.topics.map((t) => ({ value: t, label: t }))]}
          />
          <OptionSelect
            label="Instancia"
            value={instance || ALL}
            onChange={(v) => setInstance(v === ALL ? '' : v)}
            options={[{ value: ALL, label: 'Instancia: todas' }, ...catalog.instances.map((i) => ({ value: i, label: i }))]}
          />
          <OptionSelect
            label="Tipo"
            value={kind || ALL}
            onChange={(v) => setKind(v === ALL ? '' : v)}
            options={[
              { value: ALL, label: 'Tipo: todos' },
              { value: 'theory', label: 'Teórica' },
              { value: 'practice', label: 'Práctica' },
            ]}
          />
        </div>

        {shown.length === 0 ? (
          <p className="p-6 text-center text-muted-foreground" role="status">{questions.length ? 'Ninguna pregunta coincide con los filtros.' : 'Todavía no hay preguntas en el banco.'}</p>
        ) : (
          <Table aria-label="Preguntas" className="table-fixed lg:table-auto">
            <TableHeader>
              <TableRow className="bg-muted/60">
                <TableHead>Enunciado</TableHead>
                <TableHead className="hidden lg:table-cell">Tema</TableHead>
                <TableHead className="hidden lg:table-cell">Instancia</TableHead>
                <TableHead className="hidden lg:table-cell">Tipo</TableHead>
                <TableHead className="hidden lg:table-cell">Usada en</TableHead>
                <TableHead className="w-23 lg:w-auto">Estado</TableHead>
                <TableHead className="w-19 lg:w-1/12"><span className="sr-only">Acciones</span></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {shown.map((q) => (
                <TableRow key={q.id} className="h-14">
                  <TableCell className="max-w-xs py-3 pl-3 whitespace-normal sm:pl-4">
                    <Link to={`/docente/materia/${subjectId}/banco/${q.id}`} className="block rounded-sm font-medium hover:text-primary hover:underline focus-visible:outline-2 focus-visible:outline-ring">
                      <MathText text={q.text} className="ei-math-content block" />
                    </Link>
                    <div className="mt-1 space-y-1 text-xs text-muted-foreground lg:hidden">
                      <p className="wrap-anywhere">{q.topic} · {q.instance} · {kindLabel[q.kind]}</p>
                      <p className="wrap-anywhere">{q.usedIn.length > 0 ? `Usada en ${q.usedIn.join(', ')}` : 'Todavía sin usar'}</p>
                    </div>
                  </TableCell>
                  <TableCell className="hidden max-w-36 whitespace-normal lg:table-cell">{q.topic}</TableCell>
                  <TableCell className="hidden max-w-28 whitespace-normal lg:table-cell">{q.instance}</TableCell>
                  <TableCell className="hidden lg:table-cell">{kindLabel[q.kind]}</TableCell>
                  <TableCell className="hidden max-w-40 whitespace-normal text-muted-foreground lg:table-cell">
                    {q.usedIn.length > 0 ? q.usedIn.join(', ') : 'Sin usar'}
                  </TableCell>
                  <TableCell className="px-1 sm:px-2">
                    <Badge className="max-sm:px-1.5" variant={q.validated ? 'success' : 'warning'}>{q.validated ? 'Validada' : 'Sin validar'}</Badge>
                  </TableCell>
                  <TableCell className="pr-3 sm:pr-4">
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
        <p className="border-t px-3 py-3 text-sm text-muted-foreground sm:px-4">
          {shown.length} de {questions.length}
        </p>
      </section>
    </main>
  )
}
