import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { api, type BankCatalog, type BankQuestion, type QuestionKind } from '@/api'
import { MathText } from '@/components/MathText'
import { Button, buttonVariants } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

const LETTERS = ['a', 'b', 'c', 'd', 'e']

/** Each button wraps its formula in $...$ so it renders like the rest of the statement. */
const SYMBOLS: { label: string; latex: string }[] = [
  { label: '∫', latex: '\\int ' },
  { label: 'Σ', latex: '\\sum ' },
  { label: '√', latex: '\\sqrt{}' },
  { label: 'π', latex: '\\pi ' },
  { label: '≤', latex: '\\le ' },
  { label: '≥', latex: '\\ge ' },
  { label: '≠', latex: '\\ne ' },
  { label: 'x²', latex: 'x^2' },
  { label: '½', latex: '\\frac{1}{2}' },
  { label: '∞', latex: '\\infty ' },
  { label: 'lím', latex: '\\lim_{x \\to } ' },
]

type Loaded = { subjectName: string; catalog: BankCatalog; question: BankQuestion | null }
type State = { kind: 'loading' } | { kind: 'denied' } | ({ kind: 'ready' } & Loaded)

const fieldClass =
  'w-full rounded-xl border border-input bg-card px-4 py-3 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-60'
const labelClass = 'mb-1 block font-semibold'

export default function QuestionEditorPage() {
  const { subjectId = '', questionId } = useParams()
  const [state, setState] = useState<State>({ kind: 'loading' })

  useEffect(() => {
    let active = true
    ;(async () => {
      try {
        const [subjects, catalog, question] = await Promise.all([
          api.listSubjects(),
          api.getBankCatalog(subjectId),
          questionId ? api.getBankQuestion(subjectId, questionId) : Promise.resolve(null),
        ])
        const subject = subjects.find((s) => s.id === subjectId)
        if (active) setState(subject ? { kind: 'ready', subjectName: subject.name, catalog, question } : { kind: 'denied' })
      } catch {
        if (active) setState({ kind: 'denied' })
      }
    })()
    return () => {
      active = false
    }
  }, [subjectId, questionId])

  if (state.kind === 'loading') return null
  if (state.kind === 'denied') {
    return (
      <main className="max-w-4xl p-2">
        <h1 className="text-2xl font-bold">No tenés acceso a esta pregunta</h1>
      </main>
    )
  }
  return <Editor subjectId={subjectId} questionId={questionId} {...state} />
}

function Editor({
  subjectId,
  questionId,
  subjectName,
  catalog,
  question,
}: { subjectId: string; questionId?: string } & Loaded) {
  const navigate = useNavigate()
  const statement = useRef<HTMLTextAreaElement>(null)
  const [topic, setTopic] = useState(question?.topic ?? catalog.topics[0] ?? '')
  const [instance, setInstance] = useState(question?.instance ?? catalog.instances[0] ?? '')
  const [kind, setKind] = useState<QuestionKind>(question?.kind ?? 'practice')
  const [text, setText] = useState(question?.text ?? '')
  const [options, setOptions] = useState(LETTERS.map((id) => question?.options.find((o) => o.id === id)?.text ?? ''))
  const [correct, setCorrect] = useState(question?.correct ?? '')
  const [explanation, setExplanation] = useState(question?.explanation ?? '')
  const [problems, setProblems] = useState<string[]>([])
  const locked = question?.locked ?? false

  const insert = (latex: string) => {
    const field = statement.current
    const start = field?.selectionStart ?? text.length
    const end = field?.selectionEnd ?? text.length
    setText(`${text.slice(0, start)}$${latex}$${text.slice(end)}`)
    field?.focus()
  }

  const save = async () => {
    const missing: string[] = []
    if (!text.trim()) missing.push('Falta el enunciado.')
    if (options.some((o) => !o.trim())) missing.push('Completá las cinco opciones.')
    if (!correct) missing.push('Marcá cuál es la correcta.')
    setProblems(missing)
    if (missing.length > 0) return
    try {
      await api.saveBankQuestion(
        subjectId,
        { topic, instance, kind, text, options: LETTERS.map((id, i) => ({ id, text: options[i] })), correct, explanation },
        questionId,
      )
      navigate(`/docente/materia/${subjectId}/banco`)
    } catch (error) {
      setProblems([
        error instanceof Error && error.message === 'question-locked'
          ? 'Esta pregunta ya se usa en una prueba y no se puede cambiar.'
          : 'No pudimos guardar la pregunta. Probá de nuevo.',
      ])
    }
  }

  const bankPath = `/docente/materia/${subjectId}/banco`

  return (
    <main className="max-w-6xl p-2">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold">{questionId ? 'Editar pregunta' : 'Nueva pregunta'}</h1>
          <p className="text-muted-foreground">{subjectName}</p>
        </div>
        <div className="flex gap-3">
          <Link to={bankPath} className={buttonVariants({ variant: 'outline', size: 'lg' })}>
            Cancelar
          </Link>
          <Button size="lg" disabled={locked} onClick={save}>
            Guardar y validar
          </Button>
        </div>
      </header>

      {locked && (
        <p className="mt-4 rounded-[1rem] bg-amber-100 p-4 text-amber-900">
          <strong>No se puede editar. </strong>Esta pregunta ya se usa en una prueba que empezó o terminó; cambiarla
          alteraría lo que vieron los alumnos.
        </p>
      )}

      <div className="mt-4 grid gap-4 lg:grid-cols-[1fr_24rem] lg:items-start">
        <fieldset disabled={locked} className="flex flex-col gap-5 rounded-[1.5rem] border bg-card p-6">
          <div className="grid gap-4 sm:grid-cols-3">
            <label>
              <span className={labelClass}>Tema</span>
              <select className={`${fieldClass} h-12 py-0`} value={topic} onChange={(e) => setTopic(e.target.value)}>
                {catalog.topics.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </label>
            <label>
              <span className={labelClass}>Instancia</span>
              <select className={`${fieldClass} h-12 py-0`} value={instance} onChange={(e) => setInstance(e.target.value)}>
                {catalog.instances.map((i) => (
                  <option key={i}>{i}</option>
                ))}
              </select>
            </label>
            <label>
              <span className={labelClass}>Tipo</span>
              <select
                className={`${fieldClass} h-12 py-0`}
                value={kind}
                onChange={(e) => setKind(e.target.value as QuestionKind)}
              >
                <option value="practice">Práctica</option>
                <option value="theory">Teórica</option>
              </select>
            </label>
          </div>

          <div>
            <label htmlFor="statement" className={labelClass}>
              Enunciado
            </label>
            <div className="mb-2 flex flex-wrap gap-2">
              {SYMBOLS.map((s) => (
                <Button
                  key={s.label}
                  type="button"
                  variant="outline"
                  size="sm"
                  aria-label={`Insertar ${s.label}`}
                  onClick={() => insert(s.latex)}
                >
                  {s.label}
                </Button>
              ))}
            </div>
            <textarea
              id="statement"
              ref={statement}
              rows={4}
              className={fieldClass}
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
          </div>

          <div>
            <p className={labelClass}>Opciones · marcá la correcta</p>
            <ul className="flex flex-col gap-2">
              {LETTERS.map((id, i) => (
                <li key={id} className="flex items-center gap-3">
                  <input
                    type="radio"
                    name="correct"
                    aria-label={`Marcar ${id} como correcta`}
                    className="size-5 accent-primary"
                    checked={correct === id}
                    onChange={() => setCorrect(id)}
                  />
                  <span aria-hidden className="w-6 font-bold">
                    {id})
                  </span>
                  <Input
                    aria-label={`Opción ${id}`}
                    value={options[i]}
                    onChange={(e) => setOptions(options.map((o, j) => (j === i ? e.target.value : o)))}
                  />
                </li>
              ))}
            </ul>
          </div>

          <div>
            <label htmlFor="explanation" className={labelClass}>
              Explicación (opcional, la ve el alumno al revisar)
            </label>
            <textarea
              id="explanation"
              rows={3}
              className={fieldClass}
              value={explanation}
              onChange={(e) => setExplanation(e.target.value)}
            />
          </div>

          {problems.length > 0 && (
            <p role="alert" className="rounded-[1rem] bg-red-100 p-4 font-semibold text-red-800">
              {problems.join(' ')}
            </p>
          )}
        </fieldset>

        <section aria-label="Así la ve el alumno" className="rounded-[1.5rem] border bg-card p-6">
          <h2 className="text-xl font-bold">Así la ve el alumno</h2>
          <p className="text-muted-foreground">Vista previa en el celular</p>
          <div className="mt-4 rounded-[1rem] bg-muted/60 p-4">
            <p className="text-sm text-muted-foreground">
              {topic} · {kind === 'theory' ? 'Teórica' : 'Práctica'}
            </p>
            <MathText text={text} className="mt-1 block text-lg" />
            <ul className="mt-3 flex flex-col gap-2">
              {LETTERS.map((id, i) =>
                options[i].trim() ? (
                  <li key={id} className="flex items-center gap-3 rounded-[0.75rem] border-2 bg-card p-2">
                    <span aria-hidden className="font-bold">
                      {id}
                    </span>
                    <MathText text={options[i]} />
                  </li>
                ) : null,
              )}
            </ul>
          </div>
        </section>
      </div>
    </main>
  )
}
