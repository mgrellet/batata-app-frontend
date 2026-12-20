import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { api } from '@/api'
import App from '@/App'

const JOSE = 'jose.m@example.com'
const LUCIA = 'lucia.r@example.com'
const SANTIAGO = 'santiago.paz@example.com'
const CAMILA = 'camila.rojas@example.com'
const MATEO = 'mateo.benitez@example.com'
const MATH_EXAM = 'mat-examen-1'
const PHYSICS_EXAM = 'fis-examen-1'
const POLL = { timeout: 4500 } // the screens refresh every 3 seconds

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  )
}

const rowOf = (name: string) => screen.getByText(name).closest('li')!

describe('teacher: subjects and exams', () => {
  it('says so when the subjects cannot be loaded', async () => {
    await api.signIn(JOSE)
    const failing = vi.spyOn(api, 'listSubjects').mockRejectedValueOnce(new Error('network'))
    renderAt('/docente')
    expect(await screen.findByRole('alert')).toHaveTextContent('No pudimos cargar tus materias')
    failing.mockRestore()
  })


  it('goes from a subject to its exams, each with its state', async () => {
    await api.signIn(JOSE)
    const user = userEvent.setup()
    renderAt('/docente')
    await user.click(await screen.findByRole('link', { name: /entrar a matemática/i }))
    expect(await screen.findByRole('heading', { name: 'Matemática' })).toBeInTheDocument()
    const exam = screen.getByText('Examen 1 · 1.er parcial').closest('li')!
    expect(within(exam).getByText('En vivo')).toBeInTheDocument()
    expect(within(exam).getByRole('link', { name: /abrir/i })).toHaveAttribute(
      'href',
      `/docente/examen/${MATH_EXAM}`,
    )
  })

  it('shows a ready exam as ready to start', async () => {
    await api.signIn(JOSE)
    renderAt('/docente/materia/fisica')
    const exam = (await screen.findByText('Examen 1 · 1.er parcial')).closest('li')!
    expect(within(exam).getByText('Lista para iniciar')).toBeInTheDocument()
  })

  it('refuses a teacher who does not teach the subject', async () => {
    await api.signIn(LUCIA)
    renderAt('/docente/materia/matematica')
    expect(await screen.findByText(/no tenés acceso a esta materia/i)).toBeInTheDocument()
    renderAt(`/docente/examen/${MATH_EXAM}`)
    expect(await screen.findByText(/no tenés acceso a este examen/i)).toBeInTheDocument()
  })
})

describe('teacher: live screen', () => {
  it('shows the students of the subject and who is already in the room', async () => {
    await api.signIn(SANTIAGO)
    await api.enterRoom(PHYSICS_EXAM)
    await api.signIn(JOSE)
    renderAt(`/docente/examen/${PHYSICS_EXAM}`)
    expect(await screen.findByText('Listo para iniciar')).toBeInTheDocument()
    expect(screen.getByText('1 en la sala')).toBeInTheDocument()
    expect(screen.getByText('2 inscriptos')).toBeInTheDocument()
    expect(within(rowOf('Santiago Paz')).getByText('En la sala')).toBeInTheDocument()
    expect(within(rowOf('Camila Rojas')).getByText('Sin entrar')).toBeInTheDocument()
  })

  it('Play enables the exam for the students', async () => {
    await api.signIn(JOSE)
    const user = userEvent.setup()
    const view = renderAt(`/docente/examen/${PHYSICS_EXAM}`)
    await user.click(await screen.findByRole('button', { name: /iniciar examen/i }))
    expect(await screen.findByText('Examen en vivo')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /iniciar examen/i })).not.toBeInTheDocument()
    view.unmount()

    await api.signIn(CAMILA)
    expect((await api.getLiveExam('fisica'))?.id).toBe(PHYSICS_EXAM)
  })

  it('updates the list by itself when students come in', async () => {
    await api.signIn(JOSE)
    renderAt(`/docente/examen/${PHYSICS_EXAM}`)
    expect(await screen.findByText('0 en la sala')).toBeInTheDocument()

    await api.signIn(CAMILA)
    await api.enterRoom(PHYSICS_EXAM)
    await api.signIn(JOSE)

    expect(await screen.findByText('1 en la sala', {}, POLL)).toBeInTheDocument()
    expect(within(rowOf('Camila Rojas')).getByText('En la sala')).toBeInTheDocument()
  })

  it('asks for confirmation before closing, and Cancel keeps the exam live', async () => {
    await api.signIn(JOSE)
    const user = userEvent.setup()
    renderAt(`/docente/examen/${MATH_EXAM}`)
    await user.click(await screen.findByRole('button', { name: /^cerrar examen$/i }))
    expect(screen.getByText(/no se puede volver a abrir/i)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /cancelar/i }))
    expect(screen.queryByText(/no se puede volver a abrir/i)).not.toBeInTheDocument()
    expect(screen.getByText('Examen en vivo')).toBeInTheDocument()
    expect((await api.listExams('matematica'))[0].status).toBe('live')
  })

  it('closing sends what is in progress and marks who never started as did not take', async () => {
    await api.signIn(SANTIAGO)
    await api.startAttempt(MATH_EXAM)
    await api.signIn(JOSE)
    const user = userEvent.setup()
    renderAt(`/docente/examen/${MATH_EXAM}`)
    expect(await screen.findByText('Rindiendo')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /^cerrar examen$/i }))
    await user.click(screen.getByRole('button', { name: /sí, cerrar examen/i }))

    expect(await screen.findByText('Examen cerrado')).toBeInTheDocument()
    expect(within(rowOf('Santiago Paz')).getByText('Entregó')).toBeInTheDocument()
    expect(within(rowOf('Camila Rojas')).getByText('No rindió')).toBeInTheDocument()
    expect(within(rowOf('Mateo Benítez')).getByText('No rindió')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /iniciar examen|cerrar examen/i })).not.toBeInTheDocument()
  })
})

describe('teacher: automatic close and wording', () => {
  it('shows the exam as closed by itself when the last student sends theirs', async () => {
    await api.signIn(JOSE)
    await api.playExam(PHYSICS_EXAM)
    for (const email of [SANTIAGO, CAMILA]) {
      await api.signIn(email)
      await api.startAttempt(PHYSICS_EXAM)
    }
    await api.signIn(JOSE)
    renderAt(`/docente/examen/${PHYSICS_EXAM}`)
    expect(await screen.findAllByText('Rindiendo')).toHaveLength(2)

    for (const email of [SANTIAGO, CAMILA]) {
      await api.signIn(email)
      await api.submitAttempt(PHYSICS_EXAM)
    }
    await api.signIn(JOSE)

    expect(await screen.findByText('Examen cerrado', {}, POLL)).toBeInTheDocument()
    expect(screen.getAllByText('Entregó')).toHaveLength(2)
  })

  it('writes "1 pregunta" in the singular', async () => {
    await api.signIn(JOSE)
    renderAt(`/docente/examen/${PHYSICS_EXAM}`)
    expect(await screen.findByText(/Física · 1 pregunta · 60 minutos/)).toBeInTheDocument()
  })
})

describe('student: waiting for Play', () => {
  it('shows the student in the room to the teacher while they wait', async () => {
    await api.signIn(CAMILA)
    const view = renderAt(`/alumno/examen/${PHYSICS_EXAM}`)
    expect(await screen.findByText(/todavía no está habilitado/i)).toBeInTheDocument()
    view.unmount()

    await api.signIn(JOSE)
    const board = await api.getLiveBoard(PHYSICS_EXAM)
    expect(board.students.find((s) => s.email === CAMILA)?.status).toBe('in-room')
  })

  it('turns into the start screen by itself when the teacher presses Play', async () => {
    await api.signIn(CAMILA)
    renderAt(`/alumno/examen/${PHYSICS_EXAM}`)
    expect(await screen.findByText(/todavía no está habilitado/i)).toBeInTheDocument()

    await api.signIn(JOSE)
    await api.playExam(PHYSICS_EXAM)
    await api.signIn(CAMILA)

    expect(await screen.findByRole('button', { name: /empezar examen/i }, POLL)).toBeInTheDocument()
  })

  it('tells a student who arrives after the close that the exam is over', async () => {
    await api.signIn(JOSE)
    await api.closeExam(MATH_EXAM)
    await api.signIn(MATEO)
    renderAt(`/alumno/examen/${MATH_EXAM}`)
    expect(await screen.findByText(/este examen ya terminó/i)).toBeInTheDocument()
  })
})
