import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import { api } from '@/api'
import App from '@/App'

const JOSE = 'jose.m@example.com'
const LUCIA = 'lucia.r@example.com'
const NEW_EXAM = '/docente/materia/matematica/examen/nuevo'

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  )
}

type User = ReturnType<typeof userEvent.setup>

async function type(user: User, name: string | RegExp, value: string) {
  const field = screen.getByRole('textbox', { name })
  await user.clear(field)
  await user.click(field)
  await user.paste(value)
}

async function setNumber(user: User, name: string, value: string) {
  const field = screen.getByRole('spinbutton', { name })
  await user.clear(field)
  await user.type(field, value)
}

const pick = (user: User, id: string) => user.click(screen.getByRole('checkbox', { name: `Elegir pregunta ${id}` }))

describe('exam list', () => {
  it('offers to build an exam, and edit only the ones made in the builder', async () => {
    const jose = await api.signIn(JOSE).then(() => api)
    await jose.saveExam(
      'matematica',
      { title: 'Borrador A', instance: '2.º parcial', durationMinutes: 30, quantity: 2, shuffle: true, questionIds: ['q7'] },
      { ready: false },
    )
    renderAt('/docente/materia/matematica')
    expect(await screen.findByRole('link', { name: /armar examen/i })).toHaveAttribute('href', NEW_EXAM)

    const draft = screen.getByText('Borrador A').closest('li')!
    expect(within(draft).getByText('Borrador')).toBeInTheDocument()
    expect(within(draft).getByRole('link', { name: 'Editar' })).toBeInTheDocument()
    expect(within(draft).queryByRole('link', { name: 'Abrir' })).not.toBeInTheDocument()

    const seeded = screen.getByText('Prueba 1 · 1.er parcial').closest('li')!
    expect(within(seeded).queryByRole('link', { name: 'Editar' })).not.toBeInTheDocument()
  })
})

describe('builder', () => {
  it('only offers validated questions, with counters', async () => {
    const user = userEvent.setup()
    await api.signIn(JOSE)
    renderAt(NEW_EXAM)
    await screen.findByRole('heading', { name: 'Armar examen' })
    expect(screen.getAllByRole('checkbox', { name: /Elegir pregunta/ })).toHaveLength(8) // q1 to q8; q9, q10 are not validated
    expect(screen.queryByRole('checkbox', { name: 'Elegir pregunta q9' })).not.toBeInTheDocument()

    await setNumber(user, 'Cantidad', '3')
    await pick(user, 'q3') // theory
    await pick(user, 'q7') // theory
    await pick(user, 'q1') // practice
    expect(screen.getByText('3 de 3 elegidas')).toBeInTheDocument()
    expect(screen.getByText('2 teóricas · 1 práctica')).toBeInTheDocument()
  })

  it('filters the questions by topic', async () => {
    const user = userEvent.setup()
    await api.signIn(JOSE)
    renderAt(NEW_EXAM)
    await screen.findByRole('heading', { name: 'Armar examen' })
    await user.click(screen.getByRole('button', { name: 'T5 · Derivadas' }))
    expect(screen.getAllByRole('checkbox', { name: /Elegir pregunta/ })).toHaveLength(2) // q2, q3 (q9 is not validated)
    await user.click(screen.getByRole('button', { name: 'Todos los temas' }))
    expect(screen.getAllByRole('checkbox', { name: /Elegir pregunta/ })).toHaveLength(8)
  })

  it('saves a draft that is not complete', async () => {
    const user = userEvent.setup()
    await api.signIn(JOSE)
    renderAt(NEW_EXAM)
    await screen.findByRole('heading', { name: 'Armar examen' })
    await type(user, 'Nombre', 'Prueba borrador')
    await setNumber(user, 'Duración (min)', '40')
    await setNumber(user, 'Cantidad', '4')
    await pick(user, 'q7')
    await user.click(screen.getByRole('button', { name: /guardar borrador/i }))

    expect(await screen.findByText('Prueba borrador')).toBeInTheDocument()
    expect((await api.listExams('matematica')).find((e) => e.title === 'Prueba borrador')).toMatchObject({
      status: 'draft',
      questionCount: 1,
    })
  })

  it('leaves it ready only with the whole quantity, and says what is missing', async () => {
    const user = userEvent.setup()
    await api.signIn(JOSE)
    renderAt(NEW_EXAM)
    await screen.findByRole('heading', { name: 'Armar examen' })
    await type(user, 'Nombre', 'Prueba lista')
    await setNumber(user, 'Cantidad', '2')
    await pick(user, 'q7')
    await user.click(screen.getByRole('button', { name: /dejar listo para iniciar/i }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Elegí exactamente 2 preguntas')

    await pick(user, 'q8')
    await user.click(screen.getByRole('button', { name: /dejar listo para iniciar/i }))
    expect(await screen.findByText('Prueba lista')).toBeInTheDocument()
    expect((await api.listExams('matematica')).find((e) => e.title === 'Prueba lista')!.status).toBe('ready')
  })

  it('asks for a name', async () => {
    const user = userEvent.setup()
    await api.signIn(JOSE)
    renderAt(NEW_EXAM)
    await screen.findByRole('heading', { name: 'Armar examen' })
    await user.click(screen.getByRole('button', { name: /guardar borrador/i }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Falta el nombre')
  })

  it('edits a draft with its data and the shuffle flag', async () => {
    const user = userEvent.setup()
    await api.signIn(JOSE)
    const draft = await api.saveExam(
      'matematica',
      { title: 'Para editar', instance: '1.er parcial', durationMinutes: 25, quantity: 2, shuffle: false, questionIds: ['q7'] },
      { ready: false },
    )
    renderAt(`/docente/materia/matematica/examen/${draft.id}`)
    await screen.findByRole('heading', { name: 'Editar examen' })
    expect(screen.getByRole('textbox', { name: 'Nombre' })).toHaveValue('Para editar')
    expect(screen.getByRole('spinbutton', { name: 'Duración (min)' })).toHaveValue(25)
    expect(screen.getByRole('checkbox', { name: /mezclar el orden/i })).not.toBeChecked()
    expect(screen.getByRole('checkbox', { name: 'Elegir pregunta q7' })).toBeChecked()

    await user.click(screen.getByRole('checkbox', { name: /mezclar el orden/i }))
    await pick(user, 'q8')
    await user.click(screen.getByRole('button', { name: /dejar listo para iniciar/i }))
    await screen.findByText('Para editar')
    expect(await api.getExamDraft(draft.id)).toMatchObject({ shuffle: true, questionIds: ['q7', 'q8'], status: 'ready' })
  })

  it('cannot edit an exam that already started or one that is seeded', async () => {
    await api.signIn(JOSE)
    renderAt('/docente/materia/matematica/examen/mat-prueba-1')
    expect(await screen.findByText(/no se puede editar/i)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /guardar borrador/i })).not.toBeInTheDocument()
  })

  it('does not open for the teacher of another subject', async () => {
    await api.signIn(LUCIA)
    renderAt(NEW_EXAM)
    expect(await screen.findByText(/no tenés acceso/i)).toBeInTheDocument()
  })
})
