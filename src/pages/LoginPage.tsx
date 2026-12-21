import { LogIn } from 'lucide-react'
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
    <main className="ei-page flex min-h-svh max-w-md items-center">
      <section className="w-full ei-card text-center">
        <span aria-hidden className="ei-brand-mark mx-auto mb-4">
          {productName.split(' ').filter((word) => word.length > 2).slice(0, 2).map((word) => word[0].toUpperCase()).join('')}
        </span>
        <h1 className="ei-page-title">{productName}</h1>
        <Button className="mt-6 h-12 w-full" onClick={() => setPicking(true)}>
          <LogIn aria-hidden />
          Continuar con Google
        </Button>
        <p className="mt-3 text-sm text-muted-foreground">
          Si sos alumno, usá el email con el que te inscribió tu docente.
        </p>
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
