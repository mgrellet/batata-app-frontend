import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import { api } from '@/api'
import App from '@/App'

function renderApp(path = '/') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  )
}

async function signInAs(name: string) {
  const user = userEvent.setup()
  await user.click(await screen.findByRole('button', { name: /continuar con google/i }))
  await user.click(await screen.findByRole('button', { name: new RegExp(name) }))
  return user
}

describe('sign-in routing by role', () => {
  it('sends a signed-out visitor to the login screen', async () => {
    renderApp('/alumno')
    expect(await screen.findByRole('button', { name: /continuar con google/i })).toBeInTheDocument()
  })

  it('shows a student only the subjects they are enrolled in', async () => {
    renderApp()
    await signInAs('Mateo Benítez')
    expect(await screen.findByText(/hola, mateo/i)).toBeInTheDocument()
    expect(await screen.findByText('Matemática')).toBeInTheDocument()
    expect(screen.queryByText('Física')).not.toBeInTheDocument()
  })

  it('sends a teacher to the subject picker with all their subjects', async () => {
    renderApp()
    await signInAs('José M.')
    expect(await screen.findByRole('heading', { name: /elegí una materia/i })).toBeInTheDocument()
    expect(await screen.findByText('Química')).toBeInTheDocument()
    expect(screen.getByText('Comunicación y castellano')).toBeInTheDocument()
  })

  it('shows "not enrolled" with the email, and lets the user pick another account', async () => {
    renderApp()
    const user = await signInAs('Valeria Gómez')
    expect(await screen.findByText(/tu email todavía no está inscripto/i)).toBeInTheDocument()
    expect(screen.getByText('valeria.gomez@example.com')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /entrar con otra cuenta/i }))
    expect(await screen.findByRole('button', { name: /continuar con google/i })).toBeInTheDocument()
  })

  it('keeps a student out of the teacher area', async () => {
    await api.signIn('mateo.benitez@example.com')
    renderApp('/docente')
    expect(await screen.findByText(/hola, mateo/i)).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: /elegí una materia/i })).not.toBeInTheDocument()
  })
})

describe('route guards send everyone back to where their role belongs', () => {
  const notEnrolledTitle = /tu email todavía no está inscripto/i
  const teacherTitle = /elegí una materia/i
  const studentTitle = /hola, mateo/i

  it.each([
    ['/docente', notEnrolledTitle],
    ['/alumno', notEnrolledTitle],
  ])('keeps a not-enrolled email out of %s', async (path, expected) => {
    await api.signIn('valeria.gomez@example.com')
    renderApp(path)
    expect(await screen.findByText(expected)).toBeInTheDocument()
  })

  it.each([
    ['/alumno', teacherTitle],
    ['/no-inscripto', teacherTitle],
  ])('keeps a teacher out of %s', async (path, expected) => {
    await api.signIn('jose.m@example.com')
    renderApp(path)
    expect(await screen.findByRole('heading', { name: expected })).toBeInTheDocument()
  })

  it('keeps a student out of the not-enrolled screen', async () => {
    await api.signIn('mateo.benitez@example.com')
    renderApp('/no-inscripto')
    expect(await screen.findByText(studentTitle)).toBeInTheDocument()
  })
})

describe('a corrupt stored session', () => {
  it('shows the login screen, not a blank page', async () => {
    localStorage.setItem('app:v1:session', '{bad')
    renderApp('/alumno')
    expect(await screen.findByRole('button', { name: /continuar con google/i })).toBeInTheDocument()
  })
})

describe('reload', () => {
  it('keeps the session: a signed-in student lands on their subjects', async () => {
    const first = renderApp()
    await signInAs('Camila Rojas')
    await screen.findByText(/hola, camila/i)
    first.unmount()
    renderApp('/')
    expect(await screen.findByText(/hola, camila/i)).toBeInTheDocument()
  })
})

describe('reset the demo data', () => {
  const closeTheLiveExam = async () => {
    await api.signIn('jose.m@example.com')
    await api.closeExam('mat-examen-1')
    await api.signOut()
  }
  const status = async () => {
    await api.signIn('jose.m@example.com')
    const exams = await api.listExams('matematica')
    await api.signOut()
    return exams.find((e) => e.id === 'mat-examen-1')!.status
  }

  it('goes back to the sample data after confirming', async () => {
    await closeTheLiveExam()
    expect(await status()).toBe('closed')

    const user = userEvent.setup()
    renderApp()
    await user.click(await screen.findByRole('button', { name: /reiniciar datos de ejemplo/i }))
    expect(screen.getByText(/se borra todo lo que cargaste/i)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /sí, reiniciar/i }))

    expect(await status()).toBe('live')
  })

  it('keeps everything when the teacher changes their mind', async () => {
    await closeTheLiveExam()
    const user = userEvent.setup()
    renderApp()
    await user.click(await screen.findByRole('button', { name: /reiniciar datos de ejemplo/i }))
    await user.click(screen.getByRole('button', { name: /cancelar/i }))

    expect(screen.queryByText(/se borra todo lo que cargaste/i)).not.toBeInTheDocument()
    expect(await status()).toBe('closed')
  })
})

