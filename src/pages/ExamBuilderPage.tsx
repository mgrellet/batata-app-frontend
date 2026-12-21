import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { api, type BankCatalog, type BankQuestion, type ExamDraft } from '@/api'
import { MathText } from '@/components/MathText'
import { OptionSelect } from '@/components/OptionSelect'
import { Badge } from '@/components/ui/badge'
import { Button, buttonVariants } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { plural } from '@/lib/plural'
import { cn } from '@/lib/utils'

type Loaded = { subjectName: string; catalog: BankCatalog; questions: BankQuestion[]; draft: ExamDraft | null }
type State = { kind: 'loading' } | { kind: 'denied' } | { kind: 'not-editable' } | ({ kind: 'ready' } & Loaded)

const kindLabel = { theory: 'Teórica', practice: 'Práctica' } as const
const labelClass = 'mb-1 block font-semibold'

const failureCopy = (code: string, quantity: number, chosen: number): string => {
  switch (code) {
    case 'exam-incomplete':
      return `Elegí exactamente ${plural(quantity, 'pregunta', 'preguntas')} para dejarla lista (elegiste ${chosen}).`
    case 'exam-not-editable':
      return 'Este examen ya no se puede editar.'
    case 'question-not-validated':
      return 'Solo se pueden elegir preguntas validadas.'
    default:
      return 'No pudimos guardar el examen. Revisá los datos.'
  }
}

export default function ExamBuilderPage() {
  const { subjectId = '', examId } = useParams()
  const [state, setState] = useState<State>({ kind: 'loading' })

  useEffect(() => {
    let active = true
    ;(async () => {
      try {
        const [subjects, catalog, bank] = await Promise.all([
          api.listSubjects(),
          api.getBankCatalog(subjectId),
          api.listBankQuestions(subjectId),
        ])
        const subject = subjects.find((s) => s.id === subjectId)
        if (!subject) throw new Error('forbidden')
        let draft: ExamDraft | null = null
        if (examId) {
          try {
            draft = await api.getExamDraft(examId)
          } catch {
            if (active) setState({ kind: 'not-editable' })
            return
          }
          if (draft.status !== 'draft' && draft.status !== 'ready') {
            if (active) setState({ kind: 'not-editable' })
            return
          }
        }
        if (active) {
          setState({ kind: 'ready', subjectName: subject.name, catalog, questions: bank.filter((q) => q.validated), draft })
        }
      } catch {
        if (active) setState({ kind: 'denied' })
      }
    })()
    return () => {
      active = false
    }
  }, [subjectId, examId])

  if (state.kind === 'loading') return <main className="ei-page"><p role="status">Cargando configuración…</p></main>
  if (state.kind === 'denied') {
    return (
      <main className="ei-page">
        <h1 className="text-2xl font-bold">No tenés acceso a esta materia</h1>
      </main>
    )
  }
  if (state.kind === 'not-editable') {
    return (
      <main className="ei-page">
        <h1 className="text-2xl font-bold">Este examen no se puede editar</h1>
        <p className="mt-2 text-muted-foreground">Solo se editan los exámenes armados acá, hasta que se les da play.</p>
        <Link to={`/docente/materia/${subjectId}`} className={buttonVariants({ variant: 'outline', className: 'mt-4' })}>
          Volver a exámenes
        </Link>
      </main>
    )
  }
  return <Builder subjectId={subjectId} examId={examId} {...state} />
}

function Builder({ subjectId, examId, subjectName, catalog, questions, draft }: { subjectId: string; examId?: string } & Loaded) {
  const navigate = useNavigate()
  const [title, setTitle] = useState(draft?.title ?? '')
  const [instance, setInstance] = useState(draft?.instance ?? catalog.instances[0] ?? '')
  const [duration, setDuration] = useState(String(draft?.durationMinutes ?? 90))
  const [quantity, setQuantity] = useState(String(draft?.quantity ?? 20))
  const [shuffle, setShuffle] = useState(draft?.shuffle ?? true)
  const [chosen, setChosen] = useState<string[]>(draft?.questionIds ?? [])
  const [topic, setTopic] = useState('')
  const [problem, setProblem] = useState<string | null>(null)

  const toggle = (id: string) => setChosen(chosen.includes(id) ? chosen.filter((c) => c !== id) : [...chosen, id])
  const chosenQuestions = questions.filter((q) => chosen.includes(q.id))
  const theory = chosenQuestions.filter((q) => q.kind === 'theory').length
  const practice = chosenQuestions.length - theory
  const shown = questions.filter((q) => !topic || q.topic === topic)
  const quantityNumber = Number(quantity)

  const save = async (ready: boolean) => {
    if (!title.trim()) return setProblem('Falta el nombre.')
    if (!(Number(duration) > 0)) return setProblem('La duración tiene que ser mayor que 0.')
    if (!(quantityNumber > 0)) return setProblem('La cantidad tiene que ser mayor que 0.')
    if (chosen.length > quantityNumber) return setProblem('Elegiste más preguntas que la cantidad.')
    try {
      setProblem(null)
      await api.saveExam(
        subjectId,
        {
          title,
          instance,
          durationMinutes: Number(duration),
          quantity: quantityNumber,
          shuffle,
          questionIds: chosen,
        },
        { examId, ready },
      )
      navigate(`/docente/materia/${subjectId}`)
    } catch (error) {
      setProblem(failureCopy(error instanceof Error ? error.message : '', quantityNumber, chosen.length))
    }
  }

  return (
    <main className="ei-page">
      <header className="ei-page-header">
        <div>
          <h1 className="ei-page-title">{examId ? 'Editar examen' : 'Armar examen'}</h1>
          <p className="text-muted-foreground">{subjectName}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to={`/docente/materia/${subjectId}`} className={buttonVariants({ variant: 'ghost' })}>
            Cancelar
          </Link>
          <Button variant="outline" onClick={() => save(false)}>
            Guardar borrador
          </Button>
          <Button onClick={() => save(true)}>
            Dejar listo para iniciar
          </Button>
        </div>
      </header>

      {problem && (
        <p role="alert" className="mt-4 rounded-[1rem] bg-ei-danger-soft p-4 font-semibold text-ei-danger-soft-foreground">
          {problem}
        </p>
      )}

      <div className="mt-5 grid gap-4 lg:grid-cols-[minmax(15rem,1fr)_minmax(0,1.8fr)] lg:items-start">
        <section className="ei-card flex min-w-0 flex-col gap-4" aria-labelledby="exam-configuration">
          <h2 id="exam-configuration" className="ei-section-title">Configuración</h2>
          <label>
            <span className={labelClass}>Nombre</span>
            <Input value={title} onChange={(e) => setTitle(e.target.value)} />
          </label>
          <label>
            <span className={labelClass}>Instancia</span>
            <OptionSelect
              label="Instancia"
              value={instance}
              onChange={setInstance}
              options={catalog.instances.map((i) => ({ value: i, label: i }))}
            />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label>
              <span className={labelClass}>Duración (min)</span>
              <Input type="number" min={1} value={duration} onChange={(e) => setDuration(e.target.value)} />
            </label>
            <label>
              <span className={labelClass}>Cantidad</span>
              <Input type="number" min={1} value={quantity} onChange={(e) => setQuantity(e.target.value)} />
            </label>
          </div>
          <label className="flex items-center gap-3 font-semibold">
            <input
              type="checkbox"
              className="size-5 accent-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              checked={shuffle}
              onChange={(e) => setShuffle(e.target.checked)}
            />
            Mezclar el orden para cada alumno
          </label>
          <div className="space-y-2 border-t pt-3 text-sm text-muted-foreground">
            <p><strong className="text-foreground">Se habilita cuando le des play.</strong> Desde Exámenes lo iniciás cuando quieras.</p>
            <p><strong className="text-foreground">Las notas las publicás vos.</strong> Cuando publicás, el alumno ve su nota y las respuestas correctas.</p>
          </div>
        </section>

        <section className="min-w-0 ei-card">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="ei-section-title">Preguntas del examen</h2>
            <div className="flex flex-wrap gap-2">
              <Badge variant="info" role="status">{`${chosen.length} de ${quantityNumber || 0} elegidas`}</Badge>
              <Badge variant="secondary">{`${plural(theory, 'teórica', 'teóricas')} · ${plural(practice, 'práctica', 'prácticas')}`}</Badge>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {['', ...catalog.topics].map((t) => (
              <button
                key={t || 'all'}
                type="button"
                aria-pressed={topic === t}
                onClick={() => setTopic(t)}
                className={cn(
                  'min-h-9 rounded-ei-button px-2.5 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
                  topic === t ? 'bg-accent font-semibold text-accent-foreground ring-1 ring-inset ring-primary' : 'bg-muted text-foreground hover:bg-accent',
                )}
              >
                {t || 'Todos los temas'}
              </button>
            ))}
          </div>
          {shown.length === 0 ? (
            <p className="mt-4 rounded-md bg-muted p-4 text-sm text-muted-foreground">
              No hay preguntas validadas para mostrar.
            </p>
          ) : (
            <Table className="mt-4 table-fixed md:table-auto" aria-label="Preguntas disponibles">
              <TableHeader>
                <TableRow className="bg-muted/60">
                  <TableHead className="w-9"><span className="sr-only">Elegir</span></TableHead>
                  <TableHead>Enunciado</TableHead>
                  <TableHead className="hidden md:table-cell">Tema</TableHead>
                  <TableHead className="w-21 md:w-auto">Tipo</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {shown.map((q) => (
                  <TableRow key={q.id} className="h-12" data-state={chosen.includes(q.id) ? 'selected' : undefined}>
                    <TableCell>
                      <input
                        type="checkbox"
                        aria-label={`Elegir pregunta ${q.id}`}
                        className="size-5 accent-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                        checked={chosen.includes(q.id)}
                        onChange={() => toggle(q.id)}
                      />
                    </TableCell>
                    <TableCell className="max-w-md whitespace-normal font-medium">
                      <MathText text={q.text} className="ei-math-content block" />
                      <p className="mt-1 text-xs text-muted-foreground md:hidden">{q.topic}</p>
                    </TableCell>
                    <TableCell className="hidden max-w-36 whitespace-normal text-muted-foreground md:table-cell">{q.topic}</TableCell>
                    <TableCell>
                      <Badge className="max-sm:px-1.5" variant={q.kind === 'theory' ? 'info' : 'secondary'}>{kindLabel[q.kind]}</Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
          <p className="mt-3 text-sm text-muted-foreground">
            Solo aparecen las preguntas validadas del banco.
          </p>
        </section>
      </div>
    </main>
  )
}
