import { useEffect, useState } from 'react'
import { api, type ExamStandings, type ExamSummary } from '@/api'
import { LevelBadge, LevelFilter } from '@/components/LevelFilter'
import { Badge } from '@/components/ui/badge'
import { plural } from '@/lib/plural'
import { buildOverall, filterByLevel, type Level } from '@/lib/standings'

const cell = 'md:table-cell md:px-3 md:py-3'
const pct = (value: number | null) => (value === null ? '—' : `${value} %`)

/** Every student's average over the closed exams of the subject, and each exam's own average. */
export default function OverallStandings({ exams }: { exams: ExamSummary[] }) {
  const [loaded, setLoaded] = useState<ExamStandings[] | 'failed' | null>(null)
  const [level, setLevel] = useState<Level | 'all'>('all')

  useEffect(() => {
    let active = true
    Promise.all(exams.map((e) => api.getExamStandings(e.id)))
      .then((list) => active && setLoaded(list))
      .catch(() => active && setLoaded('failed'))
    return () => {
      active = false
    }
  }, [exams])

  if (loaded === 'failed') return <p role="alert" className="ei-card mt-6">No pudimos cargar las posiciones generales.</p>
  if (!loaded) return <p role="status" className="mt-6">Cargando posiciones…</p>

  const overall = buildOverall(loaded)
  const { summary } = overall
  const rows = filterByLevel(overall.ranked, level)

  return (
    <>
      <dl className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        <div className="ei-card">
          <dt className="text-muted-foreground">Alumnos con examen</dt>
          <dd className="mt-2 text-3xl font-bold">
            {summary.withExam} <span className="text-base font-normal text-muted-foreground">de {plural(summary.enrolled, 'inscripto', 'inscriptos')}</span>
          </dd>
        </div>
        <div className="ei-card">
          <dt className="text-muted-foreground">Promedio general</dt>
          <dd className="mt-2 text-3xl font-bold">{pct(summary.average)}</dd>
        </div>
        <div className="ei-card">
          <dt className="text-muted-foreground">Necesitan apoyo</dt>
          <dd className="mt-2 text-3xl font-bold">{summary.needsSupport}</dd>
        </div>
        <div className="ei-card">
          <dt className="text-muted-foreground">Exámenes cerrados</dt>
          <dd className="mt-2 text-3xl font-bold">{summary.closedExams}</dd>
        </div>
      </dl>

      <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1fr)_20rem] xl:items-start">
        <section aria-labelledby="overall-title" className="ei-card">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="overall-title" className="ei-section-title">Ranking general</h2>
            <LevelFilter value={level} onChange={setLevel} />
          </div>
          {summary.withExam === 0 && <p className="mt-4 text-muted-foreground">Nadie rindió ningún examen.</p>}
          {summary.withExam > 0 && rows.length === 0 && <p className="mt-4 text-muted-foreground">Nadie en este nivel.</p>}
          {(rows.length > 0 || (level === 'all' && overall.unranked.length > 0)) && (
            <div className="mt-4 md:overflow-x-auto">
              <table className="block w-full md:table">
                <thead className="sr-only md:table-header-group md:not-sr-only">
                  <tr className="md:table-row md:text-left md:text-muted-foreground">
                    <th scope="col" className="px-3 py-2 font-semibold">Pos.</th>
                    <th scope="col" className="px-3 py-2 font-semibold">Alumno</th>
                    {overall.exams.map((e) => (
                      <th key={e.id} scope="col" className="hidden px-3 py-2 font-semibold md:table-cell">{e.title}</th>
                    ))}
                    <th scope="col" className="px-3 py-2 font-semibold">Promedio</th>
                    <th scope="col" className="px-3 py-2 font-semibold">Nivel</th>
                  </tr>
                </thead>
                <tbody className="block space-y-2 md:table-row-group md:space-y-0">
                  {rows.map((row) => (
                    <tr key={row.entry.email} className="grid grid-cols-[2rem_minmax(0,1fr)_auto] items-center gap-x-3 rounded-ei-card border p-3 md:table-row md:rounded-none md:border-0 md:border-b md:p-0">
                      <td className={`row-span-2 font-bold ${cell}`}>{row.position}</td>
                      <td className={`col-start-2 font-semibold wrap-anywhere ${cell}`}>{row.entry.name}</td>
                      {row.grades.map((grade, i) => (
                        <td key={overall.exams[i].id} className={`hidden text-muted-foreground ${cell}`}>{pct(grade)}</td>
                      ))}
                      <td className={`col-start-2 row-start-2 font-bold md:text-inherit ${cell}`}>
                        <span className="font-normal text-muted-foreground md:hidden">Promedio </span>{pct(row.average)}
                      </td>
                      <td className={`col-start-3 row-span-2 row-start-1 justify-self-end ${cell}`}><LevelBadge level={row.level} /></td>
                    </tr>
                  ))}
                  {level === 'all' &&
                    overall.unranked.map((entry) => (
                      <tr key={entry.email} className="grid grid-cols-[2rem_minmax(0,1fr)_auto] items-center gap-x-3 rounded-ei-card border p-3 md:table-row md:rounded-none md:border-0 md:border-b md:p-0">
                        <td className={`row-span-2 font-bold ${cell}`}>—</td>
                        <td className={`col-start-2 font-semibold wrap-anywhere ${cell}`}>{entry.name}</td>
                        {overall.exams.map((e) => (
                          <td key={e.id} className={`hidden text-muted-foreground ${cell}`}>—</td>
                        ))}
                        <td className={`col-start-2 row-start-2 text-muted-foreground ${cell}`}>—</td>
                        <td className={`col-start-3 row-span-2 row-start-1 justify-self-end ${cell}`}><Badge variant="outline">No rindió</Badge></td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <aside aria-labelledby="by-exam-title" className="ei-card">
          <h2 id="by-exam-title" className="ei-section-title">Promedio por examen</h2>
          <ul className="mt-4 space-y-4">
            {overall.exams.map((e) => (
              <li key={e.id}>
                <div className="flex items-baseline justify-between gap-3">
                  <span className="wrap-anywhere">{e.title} · {plural(e.taken, 'rindió', 'rindieron')}</span>
                  <span className="shrink-0 font-bold whitespace-nowrap">{pct(e.average)}</span>
                </div>
                <div aria-hidden className="mt-1 h-2 rounded-full bg-muted">
                  <div className="h-full rounded-full bg-primary" style={{ width: `${e.average ?? 0}%` }} />
                </div>
              </li>
            ))}
          </ul>
        </aside>
      </div>
    </>
  )
}
