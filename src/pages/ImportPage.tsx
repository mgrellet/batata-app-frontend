import { FileText } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { api, type BankCatalog, type QuestionKind } from '@/api'
import { MathText } from '@/components/MathText'
import { OptionSelect } from '@/components/OptionSelect'
import { RichField } from '@/components/RichField'
import { Badge } from '@/components/ui/badge'
import { Button, buttonVariants } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { parseWordQuestions, type ParsedQuestion } from '@/lib/docx'
import { plural } from '@/lib/plural'
import { cn } from '@/lib/utils'

const LETTERS = ['a', 'b', 'c', 'd', 'e']

type Draft = {
  number: number
  original: ParsedQuestion
  text: string
  options: string[]
  correct: string
  kind: QuestionKind
  validated: boolean
}
type Need = 'ready' | 'no-answer' | 'formula' | 'incomplete'

type State = { kind: 'loading' } | { kind: 'denied' } | { kind: 'ready'; subjectName: string; catalog: BankCatalog }

const toDraft = (q: ParsedQuestion): Draft => {
  const index = q.options.findIndex((o) => o.id === q.markedCorrect)
  return {
    number: q.number,
    original: q,
    text: q.stem,
    options: q.options.map((o) => o.text),
    correct: index >= 0 ? LETTERS[index] : '',
    kind: 'practice',
    validated: false,
  }
}

const canValidate = (d: Draft) =>
  d.text.trim() !== '' && d.options.length >= 2 && d.options.every((o) => o.trim() !== '') && d.correct !== ''

const needOf = (d: Draft): Need => {
  if (!d.correct) return 'no-answer'
  if (d.original.flags.includes('formula-to-review')) return 'formula'
  if (!canValidate(d)) return 'incomplete'
  return 'ready'
}

const needLabel: Record<Need, string> = {
  ready: 'Lista',
  'no-answer': 'Sin respuesta marcada',
  formula: 'Fórmula a revisar',
  incomplete: 'Opciones incompletas',
}
const needTone: Record<Need, 'success' | 'warning' | 'danger'> = {
  ready: 'success',
  'no-answer': 'warning',
  formula: 'danger',
  incomplete: 'warning',
}

export default function ImportPage() {
  const { subjectId = '' } = useParams()
  const [state, setState] = useState<State>({ kind: 'loading' })

  useEffect(() => {
    let active = true
    ;(async () => {
      try {
        const [subjects, catalog] = await Promise.all([api.listSubjects(), api.getBankCatalog(subjectId)])
        const subject = subjects.find((s) => s.id === subjectId)
        if (active) setState(subject ? { kind: 'ready', subjectName: subject.name, catalog } : { kind: 'denied' })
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
      <main className="ei-page">
        <h1 className="text-2xl font-bold">No tenés acceso a esta materia</h1>
      </main>
    )
  }
  return <Importer subjectId={subjectId} subjectName={state.subjectName} catalog={state.catalog} />
}

function Importer({ subjectId, subjectName, catalog }: { subjectId: string; subjectName: string; catalog: BankCatalog }) {
  const navigate = useNavigate()
  const [fileName, setFileName] = useState<string | null>(null)
  const [drafts, setDrafts] = useState<Draft[]>([])
  const [selected, setSelected] = useState<number | null>(null)
  const [editing, setEditing] = useState(false)
  const [topic, setTopic] = useState('')
  const [instance, setInstance] = useState(catalog.instances[0] ?? '')
  const [problem, setProblem] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)
  const fileInput = useRef<HTMLInputElement>(null)

  const bankPath = `/docente/materia/${subjectId}/banco`
  const pending = drafts.filter((d) => !d.validated)
  const validated = drafts.filter((d) => d.validated)
  const readyCount = pending.filter((d) => needOf(d) === 'ready').length
  const count = (need: Need) => pending.filter((d) => needOf(d) === need).length
  const current = drafts.find((d) => d.number === selected) ?? drafts[0] ?? null

  const change = (number: number, patch: Partial<Draft>) =>
    setDrafts(drafts.map((d) => (d.number === number ? { ...d, ...patch } : d)))

  const read = async (file: File) => {
    setProblem(null)
    try {
      const parsed = await parseWordQuestions(await file.arrayBuffer())
      const found = parsed.questions.map(toDraft)
      setDrafts(found)
      setSelected(found[0]?.number ?? null)
      setFileName(file.name)
      setEditing(false)
      if (found.length === 0) setProblem('No encontramos preguntas en el archivo.')
    } catch {
      setDrafts([])
      setFileName(null)
      setProblem('No pudimos leer el archivo. ¿Es un documento .docx de Word?')
    }
  }

  const addToBank = async () => {
    if (!topic.trim()) return setProblem('Falta el tema.')
    if (!instance.trim()) return setProblem('Falta la instancia.')
    setProblem(null)
    setAdding(true)
    try {
      for (const d of validated) {
        await api.saveBankQuestion(subjectId, {
          topic,
          instance,
          kind: d.kind,
          text: d.text,
          options: d.options.map((text, i) => ({ id: LETTERS[i], text })),
          correct: d.correct,
          explanation: '',
        })
        setDrafts((all) => all.filter((x) => x.number !== d.number))
      }
      navigate(bankPath)
    } catch {
      setProblem('No pudimos agregar todas las preguntas. Las que no se agregaron siguen en la lista.')
      setAdding(false)
    }
  }

  return (
    <main className="ei-page">
      <header className="ei-page-header">
        <div>
          <h1 className="ei-page-title">Importar desde Word</h1>
          <p className="text-muted-foreground">{subjectName}</p>
        </div>
        <Link to={bankPath} className={buttonVariants({ variant: 'outline', size: 'lg' })}>
          Volver al banco
        </Link>
      </header>

      {problem && (
        <p role="alert" className="mt-4 rounded-[1rem] bg-ei-danger-soft p-4 font-semibold text-ei-danger-soft-foreground">
          {problem}
        </p>
      )}

      <section className="mt-4 ei-card">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-ei-option bg-accent text-primary">
              <FileText aria-hidden />
            </span>
            <div className="min-w-0">
              <p className="ei-section-title wrap-anywhere">{fileName ?? 'Todavía no elegiste un archivo'}</p>
              <p className="text-muted-foreground">
                {fileName
                  ? plural(drafts.length, 'pregunta detectada', 'preguntas detectadas')
                  : 'Un .docx con las preguntas numeradas y opciones a) a e); la correcta, en negrita.'}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {fileName && (
              <>
                <Badge variant="success">{plural(count('ready'), 'lista', 'listas')}</Badge>
                {count('no-answer') > 0 && <Badge variant="warning">{count('no-answer')} sin respuesta marcada</Badge>}
                {count('formula') > 0 && <Badge variant="danger">{count('formula')} con fórmula a revisar</Badge>}
                {count('incomplete') > 0 && <Badge variant="warning">{count('incomplete')} con opciones incompletas</Badge>}
              </>
            )}
            <Button variant={fileName ? 'outline' : 'default'} size="lg" onClick={() => fileInput.current?.click()}>
              {fileName ? 'Elegir otro archivo' : 'Elegir archivo'}
            </Button>
            <input
              ref={fileInput}
              type="file"
              accept=".docx"
              aria-label="Archivo Word (.docx)"
              className="sr-only"
              onChange={(e) => {
                const file = e.target.files?.[0]
                if (file) void read(file)
              }}
            />
          </div>
        </div>
        {fileName && (
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <label>
              <span className="mb-1 block font-semibold">Tema</span>
              <Input list="import-topics" value={topic} placeholder="Ej.: T4 · Límites" onChange={(e) => setTopic(e.target.value)} />
              <datalist id="import-topics">
                {catalog.topics.map((t) => (
                  <option key={t} value={t} />
                ))}
              </datalist>
            </label>
            <label>
              <span className="mb-1 block font-semibold">Instancia</span>
              <Input list="import-instances" value={instance} onChange={(e) => setInstance(e.target.value)} />
              <datalist id="import-instances">
                {catalog.instances.map((i) => (
                  <option key={i} value={i} />
                ))}
              </datalist>
            </label>
          </div>
        )}
      </section>

      {fileName && drafts.length > 0 && (
        <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:items-start">
          <section className="min-w-0 ei-card">
            <h2 className="text-xl font-bold">Preguntas</h2>
            <ul aria-label="Preguntas detectadas" className="mt-3 flex flex-col gap-1">
              {drafts.map((d) => {
                const need = d.validated ? null : needOf(d)
                return (
                  <li key={d.number}>
                    <button
                      type="button"
                      aria-label={`Pregunta ${d.number}`}
                      aria-current={current?.number === d.number ? 'true' : undefined}
                      onClick={() => {
                        setSelected(d.number)
                        setEditing(false)
                      }}
                      className={cn(
                        'flex w-full flex-wrap items-center justify-between gap-2 rounded-ei-option px-3 py-2.5 text-left font-semibold hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
                        current?.number === d.number && 'bg-accent',
                      )}
                    >
                      <span>Pregunta {d.number}</span>
                      {need ? <Badge variant={needTone[need]}>{needLabel[need]}</Badge> : <Badge variant="info">Validada</Badge>}
                    </button>
                  </li>
                )
              })}
            </ul>
            {readyCount > 0 && (
              <Button
                variant="outline"
                className="mt-3 w-full"
                onClick={() => setDrafts(drafts.map((d) => (!d.validated && needOf(d) === 'ready' ? { ...d, validated: true } : d)))}
              >
                Validar las {readyCount} {readyCount === 1 ? 'lista' : 'listas'}
              </Button>
            )}
          </section>

          {current && (
            <section className="min-w-0 ei-card">
              <h2 className="text-xl font-bold">
                Pregunta {current.number}: {current.validated ? 'validada' : 'revisá antes de validar'}
              </h2>
              <div className="mt-3 grid gap-3 md:grid-cols-2">
                <section aria-label="Original del Word" className="min-w-0 rounded-ei-option bg-muted/60 p-4">
                  <p className="text-sm font-bold tracking-wide text-muted-foreground uppercase">Original del Word</p>
                  <MathText text={`${current.number}. ${current.original.stem}`} className="ei-math-content mt-2 block whitespace-pre-wrap" />
                  <ul className="mt-2 flex flex-col gap-1">
                    {current.original.options.map((o) => (
                      <li key={o.id} className={cn('ei-math-content', o.id === current.original.markedCorrect && 'font-bold')}>
                        {o.id}) <MathText text={o.text} />
                      </li>
                    ))}
                  </ul>
                  {current.original.markedCorrect === null && (
                    <p className="mt-3 inline-block rounded-full bg-ei-warning-soft px-3 py-1 text-sm font-semibold text-ei-warning-soft-foreground">
                      No se encontró la respuesta marcada
                    </p>
                  )}
                  {current.original.flags.includes('formula-to-review') && (
                    <p className="mt-3 inline-block rounded-full bg-ei-danger-soft px-3 py-1 text-sm font-semibold text-ei-danger-soft-foreground">
                      Una fórmula no se pudo leer entera: revisala
                    </p>
                  )}
                </section>
                <section aria-label="Cómo la ve el alumno" className="min-w-0 rounded-ei-option bg-muted/60 p-4">
                  <p className="text-sm font-bold tracking-wide text-muted-foreground uppercase">Cómo la ve el alumno</p>
                  <MathText text={current.text} className="ei-math-content mt-2 block text-lg" />
                  <ul className="mt-3 flex flex-col gap-2">
                    {current.options.map((text, i) => (
                      <li key={LETTERS[i]} className="flex items-center gap-3">
                        <input
                          type="radio"
                          name="import-correct"
                          aria-label={`Marcar ${LETTERS[i]} como correcta`}
                          className="size-5 shrink-0 accent-primary"
                          checked={current.correct === LETTERS[i]}
                          disabled={current.validated}
                          onChange={() => change(current.number, { correct: LETTERS[i] })}
                        />
                        <span aria-hidden className="font-bold">
                          {LETTERS[i]})
                        </span>
                        <MathText text={text} className="ei-math-content" />
                      </li>
                    ))}
                  </ul>
                </section>
              </div>

              {editing && !current.validated && (
                <div className="mt-4 flex flex-col gap-3 rounded-[1rem] border p-4">
                  <div>
                    <p className="mb-1 font-semibold">Enunciado</p>
                    <RichField label="Enunciado" multiline value={current.text} onChange={(text) => change(current.number, { text })} />
                  </div>
                  {current.options.map((text, i) => (
                    <div key={LETTERS[i]}>
                      <p className="mb-1 font-semibold">Opción {LETTERS[i]}</p>
                      <RichField
                        label={`Opción ${LETTERS[i]}`}
                        value={text}
                        onChange={(value) =>
                          change(current.number, { options: current.options.map((o, j) => (j === i ? value : o)) })
                        }
                      />
                    </div>
                  ))}
                  <div className="max-w-xs">
                    <p className="mb-1 font-semibold">Tipo</p>
                    <OptionSelect
                      label="Tipo"
                      value={current.kind}
                      onChange={(v) => change(current.number, { kind: v as QuestionKind })}
                      options={[
                        { value: 'practice', label: 'Práctica' },
                        { value: 'theory', label: 'Teórica' },
                      ]}
                    />
                  </div>
                </div>
              )}

              <div className="mt-4 flex flex-wrap gap-3">
                <Button
                  variant="outline"
                  size="lg"
                  onClick={() => {
                    setDrafts(drafts.filter((d) => d.number !== current.number))
                    setSelected(null)
                    setEditing(false)
                  }}
                >
                  Descartar
                </Button>
                {!current.validated && (
                  <Button variant="outline" size="lg" onClick={() => setEditing(!editing)}>
                    {editing ? 'Listo' : 'Editar'}
                  </Button>
                )}
                {current.validated ? (
                  <Button variant="outline" size="lg" onClick={() => change(current.number, { validated: false })}>
                    Quitar validación
                  </Button>
                ) : (
                  <Button size="lg" disabled={!canValidate(current)} onClick={() => change(current.number, { validated: true })}>
                    Validar pregunta
                  </Button>
                )}
              </div>
            </section>
          )}
        </div>
      )}

      {fileName && drafts.length > 0 && (
        <section className="mt-4 flex flex-wrap items-center justify-between gap-3 ei-card">
          <p>
            <strong className="text-xl">{plural(validated.length, 'validada', 'validadas')}</strong>
            <span className="text-muted-foreground">
              {' '}
              · faltan {pending.length} por revisar. Ninguna pregunta entra al banco sin tu validación.
            </span>
          </p>
          <Button size="lg" disabled={validated.length === 0 || adding} onClick={addToBank}>
            Agregar {validated.length} al banco
          </Button>
        </section>
      )}
    </main>
  )
}
