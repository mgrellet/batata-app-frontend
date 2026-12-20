import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { api, type BankCatalog, type BankQuestion, type QuestionKind } from '@/api'
import { MathText } from '@/components/MathText'
import { RichField } from '@/components/RichField'
import { Button, buttonVariants } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

const LETTERS = ['a', 'b', 'c', 'd', 'e']
const MIN_OPTIONS = 2

type Loaded = { subjectName: string; catalog: BankCatalog; question: BankQuestion | null; loadedFor: string }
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
        if (active) setState(
            subject
              ? { kind: 'ready', subjectName: subject.name, catalog, question, loadedFor: `${subjectId}:${questionId ?? 'new'}` }
              : { kind: 'denied' },
          )
      } catch {
        if (active) setState({ kind: 'denied' })
      }
    })()
    return () => {
      active = false
    }
  }, [subjectId, questionId])

  // Still showing the previous question while the route has already moved to another one: wait.
  if (state.kind === 'loading' || (state.kind === 'ready' && state.loadedFor !== `${subjectId}:${questionId ?? 'new'}`)) return null
  if (state.kind === 'denied') {
    return (
      <main className="max-w-4xl p-2">
        <h1 className="text-2xl font-bold">No tenés acceso a esta pregunta</h1>
      </main>
    )
  }
  // The key makes the editor start fresh when the route changes to another question (for example a copy).
  return <Editor key={`${subjectId}:${questionId ?? 'new'}`} subjectId={subjectId} questionId={questionId} {...state} />
}

function Editor({
  subjectId,
  questionId,
  subjectName,
  catalog,
  question,
}: { subjectId: string; questionId?: string } & Loaded) {
  const navigate = useNavigate()
  const [topic, setTopic] = useState(question?.topic ?? '')
  const [instance, setInstance] = useState(question?.instance ?? catalog.instances[0] ?? '')
  const [kind, setKind] = useState<QuestionKind>(question?.kind ?? 'practice')
  const [text, setText] = useState(question?.text ?? '')
  const [options, setOptions] = useState(question ? question.options.map((o) => o.text) : LETTERS.map(() => ''))
  const [correct, setCorrect] = useState(question?.correct ?? '')
  const [explanation, setExplanation] = useState(question?.explanation ?? '')
  const [problems, setProblems] = useState<string[]>([])

  const addOption = () => setOptions([...options, ''])

  const removeOption = (index: number) => {
    const marked = LETTERS.indexOf(correct)
    setOptions(options.filter((_, i) => i !== index))
    // The letters shift up after the removed one; the mark follows its option, or goes away with it.
    if (marked === index) setCorrect('')
    else if (marked > index) setCorrect(LETTERS[marked - 1])
  }

  const save = async () => {
    const missing: string[] = []
    if (!topic.trim()) missing.push('Falta el tema.')
    if (!instance.trim()) missing.push('Falta la instancia.')
    if (!text.trim()) missing.push('Falta el enunciado.')
    if (options.some((o) => !o.trim())) missing.push('Completá todas las opciones.')
    if (!correct) missing.push('Marcá cuál es la correcta.')
    setProblems(missing)
    if (missing.length > 0) return
    try {
      await api.saveBankQuestion(
        subjectId,
        { topic, instance, kind, text, options: options.map((optionText, i) => ({ id: LETTERS[i], text: optionText })), correct, explanation },
        questionId,
      )
      navigate(`/docente/materia/${subjectId}/banco`)
    } catch {
      setProblems(['No pudimos guardar la pregunta. Probá de nuevo.'])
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
          <Button size="lg" onClick={save}>
            Guardar y validar
          </Button>
        </div>
      </header>

      {problems.length > 0 && (
        <p role="alert" className="mt-4 rounded-[1rem] bg-red-100 p-4 font-semibold text-red-800">
          {problems.join(' ')}
        </p>
      )}

      {question && question.startedIn.length > 0 && (
        <p role="status" className="mt-4 rounded-[1rem] bg-accent p-4 text-primary">
          <strong>Esta pregunta ya se usó en {question.startedIn.join(', ')}. </strong>Ese examen ya empezó y
          conserva la versión que tenía: si la cambiás, el cambio vale para los exámenes nuevos.
        </p>
      )}

      <div className="mt-4 grid gap-4 lg:grid-cols-[1fr_24rem] lg:items-start">
        <fieldset className="flex flex-col gap-5 rounded-[1.5rem] border bg-card p-6">
          <div className="grid gap-4 sm:grid-cols-3">
            <label>
              <span className={labelClass}>Tema</span>
              <Input list="topic-suggestions" value={topic} placeholder="Ej.: T4 · Límites" onChange={(e) => setTopic(e.target.value)} />
              <datalist id="topic-suggestions">
                {catalog.topics.map((t) => (
                  <option key={t} value={t} />
                ))}
              </datalist>
            </label>
            <label>
              <span className={labelClass}>Instancia</span>
              <Input list="instance-suggestions" value={instance} onChange={(e) => setInstance(e.target.value)} />
              <datalist id="instance-suggestions">
                {catalog.instances.map((i) => (
                  <option key={i} value={i} />
                ))}
              </datalist>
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
            <p className={labelClass}>Enunciado</p>
            <RichField label="Enunciado" multiline value={text} onChange={setText} />
          </div>

          <div>
            <p className={labelClass}>Opciones · marcá la correcta</p>
            <ul className="flex flex-col gap-2">
              {options.map((_, i) => LETTERS[i]).map((id, i) => (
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
                  <div className="min-w-0 flex-1">
                    <RichField
                      label={`Opción ${id}`}
                      value={options[i]}
                      onChange={(value) => setOptions(options.map((o, j) => (j === i ? value : o)))}
                    />
                  </div>
                  {options.length > MIN_OPTIONS && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      aria-label={`Quitar opción ${id}`}
                      onClick={() => removeOption(i)}
                    >
                      Quitar
                    </Button>
                  )}
                </li>
              ))}
            </ul>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="mt-2"
              disabled={options.length >= LETTERS.length}
              onClick={addOption}
            >
              Agregar opción
            </Button>
          </div>

          <div>
            <p className={labelClass}>Explicación (opcional, la ve el alumno al revisar)</p>
            <RichField label="Explicación" multiline value={explanation} onChange={setExplanation} />
          </div>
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
              {options.map((optionText, i) =>
                optionText.trim() ? (
                  <li key={LETTERS[i]} className="flex items-center gap-3 rounded-[0.75rem] border-2 bg-card p-2">
                    <span aria-hidden className="font-bold">
                      {LETTERS[i]}
                    </span>
                    <MathText text={optionText} />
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
