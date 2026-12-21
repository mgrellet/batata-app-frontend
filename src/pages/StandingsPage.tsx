import { useEffect, useState } from 'react'
import { useParams } from 'react-router'
import { api, type ExamStandings, type ExamSummary, type QuestionStats, type StandingsEntry } from '@/api'
import { OptionSelect } from '@/components/OptionSelect'
import { LevelBadge, LevelFilter } from '@/components/LevelFilter'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { plural } from '@/lib/plural'
import { buildStandings, filterByLevel, weakestQuestions, weakestTopics, type Level } from '@/lib/standings'
import OverallStandings from './OverallStandings'

type State =
  | { kind: 'loading' }
  | { kind: 'denied' }
  | { kind: 'ready'; subjectName: string; exams: ExamSummary[] }

type Loaded = { examId: string; standings: ExamStandings; questions: QuestionStats } | { examId: string; failed: true }

const cell = 'md:table-cell md:px-3 md:py-3'

export default function StandingsPage() {
  const { subjectId = '' } = useParams()
  const [state, setState] = useState<State>({ kind: 'loading' })
  const [chosen, setChosen] = useState<string | null>(null)
  const [loaded, setLoaded] = useState<Loaded | null>(null)
  const [level, setLevel] = useState<Level | 'all'>('all')
  const [view, setView] = useState<'exam' | 'general'>('exam')

  useEffect(() => {
    let active = true
    ;(async () => {
      try {
        const [subjects, exams] = await Promise.all([api.listSubjects(), api.listExams(subjectId)])
        const subject = subjects.find((s) => s.id === subjectId)
        if (!active) return
        setState(
          subject
            ? { kind: 'ready', subjectName: subject.name, exams: exams.filter((e) => e.status === 'closed' || e.status === 'published') }
            : { kind: 'denied' },
        )
      } catch {
        if (active) setState({ kind: 'denied' })
      }
    })()
    return () => {
      active = false
    }
  }, [subjectId])

  const examId = state.kind === 'ready' ? (chosen ?? state.exams.at(-1)?.id ?? null) : null

  useEffect(() => {
    if (!examId) return
    let active = true
    Promise.all([api.getExamStandings(examId), api.getExamQuestionStats(examId)])
      .then(([standings, questions]) => active && setLoaded({ examId, standings, questions }))
      .catch(() => active && setLoaded({ examId, failed: true }))
    return () => {
      active = false
    }
  }, [examId])

  if (state.kind === 'loading') return <main className="ei-page"><p role="status">Cargando posiciones…</p></main>
  if (state.kind === 'denied') {
    return <main className="ei-page"><h1 className="ei-page-title">No tenés acceso a esta materia</h1></main>
  }

  const current = loaded?.examId === examId ? loaded : null
  const standings = current && 'standings' in current ? buildStandings(current.standings.students) : null
  const rows = standings ? filterByLevel(standings.ranked, level) : []
  const { summary } = standings ?? {}
  const hasQuestionData = current && 'questions' in current && current.questions.questions.some((q) => q.attempts > 0)
  const failedQuestions = current && 'questions' in current ? weakestQuestions(current.questions.questions, 5) : []
  const failedTopics = current && 'questions' in current ? weakestTopics(current.questions.questions) : []

  return (
    <main className="ei-page">
      <header className="ei-page-header">
        <div>
          <h1 className="ei-page-title">Posiciones</h1>
          <h2 className="mt-1 text-muted-foreground">{state.subjectName}</h2>
        </div>
        {view === 'exam' && state.exams.length > 0 && examId && (
          <div className="w-full sm:w-80">
            <OptionSelect
              label="Examen"
              value={examId}
              onChange={(next) => {
                setChosen(next)
                setLevel('all')
              }}
              options={state.exams.map((e) => ({ value: e.id, label: e.title }))}
            />
          </div>
        )}
      </header>

      {state.exams.length > 0 && (
        <div role="group" aria-label="Vista" className="mt-6 flex gap-2">
          {([['exam', 'Por examen'], ['general', 'General']] as const).map(([value, label]) => (
            <Button key={value} type="button" size="sm" variant={view === value ? 'default' : 'outline'} aria-pressed={view === value} onClick={() => setView(value)}>
              {label}
            </Button>
          ))}
        </div>
      )}

      {state.exams.length === 0 && (
        <p className="ei-card mt-6 text-muted-foreground">Todavía no hay exámenes cerrados en esta materia.</p>
      )}

      {view === 'general' && state.exams.length > 0 && <OverallStandings exams={state.exams} />}

      {view === 'exam' && current && 'failed' in current && (
        <p role="alert" className="ei-card mt-6">No pudimos cargar las posiciones de este examen.</p>
      )}
      {view === 'exam' && !current && examId && <p role="status" className="mt-6">Cargando posiciones…</p>}

      {view === 'exam' && standings && summary && (
        <>
          <dl className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-3">
            <div className="ei-card">
              <dt className="text-muted-foreground">Enviaron</dt>
              <dd className="mt-2 text-3xl font-bold">
                {summary.sent} <span className="text-base font-normal text-muted-foreground">de {plural(summary.enrolled, 'inscripto', 'inscriptos')}</span>
              </dd>
            </div>
            <div className="ei-card">
              <dt className="text-muted-foreground">Promedio</dt>
              <dd className="mt-2 text-3xl font-bold">{summary.average === null ? '—' : `${summary.average} %`}</dd>
            </div>
            <div className="ei-card col-span-2 md:col-span-1">
              <dt className="text-muted-foreground">Necesitan apoyo</dt>
              <dd className="mt-2 text-3xl font-bold">{summary.needsSupport}</dd>
            </div>
          </dl>

          <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1fr)_20rem] xl:items-start">
            <section aria-labelledby="ranking-title" className="ei-card">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 id="ranking-title" className="ei-section-title">Ranking del examen</h2>
                <LevelFilter value={level} onChange={setLevel} />
              </div>

              {summary.sent === 0 && (
                <p className="mt-4 text-muted-foreground">Nadie rindió este examen.</p>
              )}
              {summary.sent > 0 && rows.length === 0 && (
                <p className="mt-4 text-muted-foreground">Nadie en este nivel.</p>
              )}

              {(rows.length > 0 || (level === 'all' && standings.unranked.length > 0)) && (
                <table className="mt-4 block w-full md:table">
                  <thead className="sr-only md:table-header-group md:not-sr-only">
                    <tr className="md:table-row md:text-left md:text-muted-foreground">
                      <th scope="col" className="px-3 py-2 font-semibold">Pos.</th>
                      <th scope="col" className="px-3 py-2 font-semibold">Alumno</th>
                      <th scope="col" className="px-3 py-2 font-semibold">Puntaje</th>
                      <th scope="col" className="px-3 py-2 font-semibold">Nivel</th>
                    </tr>
                  </thead>
                  <tbody className="block space-y-2 md:table-row-group md:space-y-0">
                    {rows.map(({ position, entry, level: rowLevel }) => (
                      <Row
                        key={entry.email}
                        position={String(position)}
                        entry={entry}
                        score={`${entry.correctCount} / ${entry.total}`}
                        badge={<LevelBadge level={rowLevel} />}
                      />
                    ))}
                    {level === 'all' &&
                      standings.unranked.map((entry) => (
                        <Row
                          key={entry.email}
                          position="—"
                          entry={entry}
                          score="—"
                          badge={<Badge variant="outline">{entry.status === 'did-not-take' ? 'No rindió' : 'Sin nota'}</Badge>}
                        />
                      ))}
                  </tbody>
                </table>
              )}
            </section>

            <div className="space-y-6">
              <section aria-labelledby="failed-title" className="ei-card">
                <h2 id="failed-title" className="ei-section-title">Preguntas más falladas</h2>
                <p className="mt-1 text-muted-foreground">Las que menos aciertos tuvieron.</p>
                {!hasQuestionData ? (
                  <p className="mt-4 text-muted-foreground">Sin datos: nadie rindió este examen.</p>
                ) : failedQuestions.length === 0 ? (
                  <p className="mt-4 text-muted-foreground">Ninguna pregunta tuvo errores.</p>
                ) : (
                  <ul className="mt-4 divide-y">
                    {failedQuestions.map((q) => (
                      <li key={q.questionId} className="flex items-baseline justify-between gap-3 py-2">
                        <span className="wrap-anywhere">P{q.number} · {q.topic}</span>
                        <span className="shrink-0 font-bold whitespace-nowrap">{q.rate} %</span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
              <section aria-labelledby="topics-title" className="ei-card">
                <h2 id="topics-title" className="ei-section-title">Temas con menos aciertos</h2>
                {!hasQuestionData && <p className="mt-4 text-muted-foreground">Sin datos: nadie rindió este examen.</p>}
                <ul className="mt-4 divide-y">
                  {failedTopics.map((t) => (
                    <li key={t.topic} className="flex items-baseline justify-between gap-3 py-2">
                      <span className="wrap-anywhere">{t.topic}</span>
                      <span className="shrink-0 font-bold whitespace-nowrap">{t.rate} %</span>
                    </li>
                  ))}
                </ul>
              </section>
            </div>
          </div>
        </>
      )}
    </main>
  )
}

function Row({ position, entry, score, badge }: { position: string; entry: StandingsEntry; score: string; badge: React.ReactNode }) {
  return (
    <tr className="grid grid-cols-[2rem_minmax(0,1fr)_auto] items-center gap-x-3 rounded-ei-card border p-3 md:table-row md:rounded-none md:border-0 md:border-b md:p-0">
      <td className={`row-span-2 font-bold ${cell}`}>{position}</td>
      <td className={`col-start-2 font-semibold wrap-anywhere ${cell}`}>{entry.name}</td>
      <td className={`col-start-2 row-start-2 text-muted-foreground ${cell}`}>{score}</td>
      <td className={`col-start-3 row-span-2 row-start-1 justify-self-end ${cell}`}>{badge}</td>
    </tr>
  )
}
