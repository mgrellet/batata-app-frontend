import { Button } from '@/components/ui/button'
import { useSession } from '@/session-context'

export default function NotEnrolledPage() {
  const { session, signOut } = useSession()

  return (
    <main className="mx-auto flex min-h-svh max-w-md items-center p-4">
      <section className="w-full rounded-3xl border bg-card p-6 text-center shadow-sm">
        <h1 className="text-2xl font-bold">Tu email todavía no está inscripto</h1>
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
