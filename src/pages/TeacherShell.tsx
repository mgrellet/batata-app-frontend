import { LayoutGrid, LogOut } from 'lucide-react'
import { NavLink, Outlet } from 'react-router'
import { productName } from '@/config'
import { cn } from '@/lib/utils'
import { useSession } from '@/session-context'

const initials = (text: string, minWordLength = 1) =>
  text
    .split(/\s+/)
    .filter((word) => /^\p{L}/u.test(word) && word.length >= minWordLength)
    .slice(0, 2)
    .map((word) => word[0].toUpperCase())
    .join('')

/** Teacher layout: a slim icon rail on the left, the page on the right. */
export default function TeacherShell() {
  const { session, signOut } = useSession()

  return (
    <div className="flex min-h-svh flex-col gap-4 p-4 md:flex-row">
      <aside className="flex w-full shrink-0 items-center gap-3 rounded-[1.5rem] border bg-card p-3 md:sticky md:top-4 md:h-[calc(100svh-2rem)] md:w-20 md:flex-col md:gap-6 md:px-0 md:py-5">
        <span
          aria-hidden
          className="flex size-12 items-center justify-center rounded-[1rem] bg-blue-900 font-bold text-white"
        >
          {initials(productName, 3)}
        </span>
        <nav className="flex gap-2 md:flex-col">
          <NavLink
            to="/docente"
            aria-label="Materias"
            title="Materias"
            className={({ isActive }) =>
              cn(
                'flex size-12 items-center justify-center rounded-[1rem] text-muted-foreground hover:bg-muted',
                isActive && 'bg-slate-900 text-white hover:bg-slate-900',
              )
            }
          >
            <LayoutGrid className="size-5" />
          </NavLink>
        </nav>
        <div className="ml-auto flex items-center gap-3 md:ml-0 md:mt-auto md:flex-col">
          <button
            type="button"
            aria-label="Salir"
            title="Salir"
            onClick={signOut}
            className="flex size-12 items-center justify-center rounded-[1rem] text-muted-foreground hover:bg-muted"
          >
            <LogOut className="size-5" />
          </button>
          <span
            aria-hidden
            className="flex size-12 items-center justify-center rounded-full bg-blue-900 text-sm font-bold text-white"
          >
            {session ? initials(session.name) : ''}
          </span>
        </div>
      </aside>
      <div className="min-w-0 flex-1">
        <Outlet />
      </div>
    </div>
  )
}
