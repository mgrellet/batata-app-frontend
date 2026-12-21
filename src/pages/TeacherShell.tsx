import { ChartNoAxesColumn, FileText, LayoutGrid, ListChecks, LogOut } from 'lucide-react'
import { Suspense } from 'react'
import { Link, matchPath, Outlet, useLocation } from 'react-router'
import { productName } from '@/config'
import { cn } from '@/lib/utils'
import { useSession } from '@/session-context'

const navigationItem = 'flex min-h-11 items-center gap-2 rounded-ei-button px-2.5 text-xs font-medium hover:bg-sidebar-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sidebar-ring sm:text-sm'

const initials = (text: string, minWordLength = 1) =>
  text
    .split(/\s+/)
    .filter((word) => /^\p{L}/u.test(word) && word.length >= minWordLength)
    .slice(0, 2)
    .map((word) => word[0].toUpperCase())
    .join('')

export default function TeacherShell() {
  const { session, signOut } = useSession()
  const { pathname } = useLocation()
  const subject = matchPath('/docente/materia/:subjectId/*', pathname)
  const subjectPath = subject?.pathnameBase
  const section = subject?.params['*']?.split('/')[0]
  const links = [
    { to: '/docente', label: 'Materias', icon: LayoutGrid, active: pathname === '/docente' },
    ...(subjectPath ? [
      { to: `${subjectPath}/banco`, label: 'Banco de preguntas', icon: ListChecks, active: section === 'banco' },
      { to: subjectPath, label: 'Exámenes', icon: FileText, active: section !== 'banco' && section !== 'posiciones' },
      { to: `${subjectPath}/posiciones`, label: 'Posiciones', icon: ChartNoAxesColumn, active: section === 'posiciones' },
    ] : []),
  ]

  return (
    <div className="mx-auto flex min-h-svh max-w-[100rem] flex-col xl:flex-row xl:p-5">
      <aside className="grid shrink-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 bg-sidebar px-4 py-3 text-sidebar-foreground md:grid-cols-[auto_minmax(0,1fr)_auto] xl:sticky xl:top-5 xl:flex xl:h-[calc(100svh-2.5rem)] xl:w-(--sidebar-width) xl:flex-col xl:items-stretch xl:gap-6 xl:rounded-ei-card xl:p-4">
        <div className="col-start-1 row-start-1 flex min-w-0 items-center gap-3">
          <span aria-hidden className="ei-brand-mark size-9 text-sm">{initials(productName, 3)}</span>
          <span className="text-sm font-semibold leading-tight text-sidebar-accent-foreground">Docente</span>
        </div>
        <nav aria-label="Docente" className="col-[1/-1] row-start-2 flex flex-wrap gap-1 md:col-[2/3] md:row-start-1 md:justify-center xl:flex-col">
          {links.map(({ to, label, icon: Icon, active }) => (
            <Link
              key={to}
              to={to}
              className={cn(
                navigationItem,
                active && 'bg-sidebar-accent font-semibold text-sidebar-accent-foreground shadow-[inset_3px_0_var(--sidebar-primary)]',
              )}
              aria-current={active ? 'page' : undefined}
            >
              <Icon aria-hidden className={cn('size-4 shrink-0', active && 'text-sidebar-primary')} />
              {label}
            </Link>
          ))}
        </nav>
        <div className="col-start-2 row-start-1 flex min-w-0 items-center gap-2 md:col-start-3 xl:mt-auto xl:flex-wrap xl:border-t xl:border-sidebar-border xl:pt-3">
          {session && (
            <span title={session.name} className="grid size-8 shrink-0 place-items-center rounded-full bg-sidebar-accent text-xs font-bold">
              <span aria-hidden>{initials(session.name)}</span>
              <span className="sr-only">{session.name}</span>
            </span>
          )}
          <button type="button" onClick={signOut} className={navigationItem}>
            <LogOut aria-hidden className="size-4" />
            Salir
          </button>
        </div>
      </aside>
      <div className="min-w-0 flex-1">
        <Suspense fallback={<main className="ei-page"><p role="status">Cargando…</p></main>}>
          <Outlet />
        </Suspense>
      </div>
    </div>
  )
}
