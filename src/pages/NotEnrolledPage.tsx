import { LockKeyhole } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useSession } from '@/session-context'

export default function NotEnrolledPage() {
  const { session, signOut } = useSession()

  return (
    <main className="ei-page flex min-h-svh max-w-md items-center">
      <section className="w-full ei-card text-center">
        <span className="mx-auto mb-4 grid size-12 place-items-center rounded-full bg-ei-warning-soft text-ei-warning-soft-foreground">
          <LockKeyhole aria-hidden className="size-5" />
        </span>
        <h1 className="ei-section-title">Tu email todavía no está inscripto</h1>
        <p className="mx-auto mt-4 w-fit rounded-full bg-muted px-4 py-1 font-semibold">
          {session?.email}
        </p>
        <p className="mt-4 text-muted-foreground">
          Pedile a tu docente que te inscriba con este email y volvé a entrar.
        </p>
        <Button variant="outline" className="mt-6 h-11 w-full" onClick={signOut}>
          Entrar con otra cuenta
        </Button>
      </section>
    </main>
  )
}
