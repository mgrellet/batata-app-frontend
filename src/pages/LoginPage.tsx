import { useState } from 'react'
import { Navigate } from 'react-router'
import { resetDemoData, testAccounts } from '@/api'
import { Button } from '@/components/ui/button'
import { productName } from '@/config'
import { roleHome, useSession } from '@/session-context'

const roleLabel = { teacher: 'docente', student: 'alumno', none: 'sin inscribir' } as const

export default function LoginPage() {
  const { session, loading, signIn } = useSession()
  const [picking, setPicking] = useState(false)
  const [confirmingReset, setConfirmingReset] = useState(false)

  if (loading) return null
  if (session) return <Navigate to={roleHome[session.role]} replace />

  return (
    <main className="mx-auto flex min-h-svh max-w-md items-center p-4">
      <section className="w-full rounded-[1.5rem] border bg-card p-6 text-center">
        <h1 className="text-2xl font-bold">{productName}</h1>
        <p className="mt-2 text-muted-foreground">
          Entrá con el email con el que te inscribió tu docente.
        </p>
        <Button className="mt-6 h-12 w-full" onClick={() => setPicking(true)}>
          Continuar con Google
        </Button>
        {picking && (
          <div className="mt-6 text-left">
            <p className="mb-2 text-sm text-muted-foreground">
              Inicio de sesión simulado: elegí una cuenta de prueba.
            </p>
            <ul className="flex flex-col gap-2">
              {testAccounts.map((account) => (
                <li key={account.email}>
                  <Button
                    variant="outline"
                    className="w-full justify-between"
                    onClick={() => signIn(account.email)}
                  >
                    <span>{account.name}</span>
                    <span className="text-muted-foreground">{roleLabel[account.role]}</span>
                  </Button>
                </li>
              ))}
            </ul>
          </div>
        )}
        <div className="mt-6 border-t pt-4 text-sm">
          {confirmingReset ? (
            <>
              <p className="text-muted-foreground">
                Se borra todo lo que cargaste (preguntas, exámenes, intentos) y vuelven los datos de ejemplo.
              </p>
              <div className="mt-3 flex justify-center gap-3">
                <Button variant="outline" onClick={() => setConfirmingReset(false)}>
                  Cancelar
                </Button>
                <Button
                  variant="destructive"
                  onClick={() => {
                    resetDemoData()
                    setConfirmingReset(false)
                  }}
                >
                  Sí, reiniciar
                </Button>
              </div>
            </>
          ) : (
            <Button variant="ghost" size="sm" onClick={() => setConfirmingReset(true)}>
              Reiniciar datos de ejemplo
            </Button>
          )}
        </div>
      </section>
    </main>
  )
}
