import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import { api } from '@/api'
import App from '@/App'

const JOSE = 'jose.m@example.com'
const SANTIAGO = 'santiago.paz@example.com'
const CAMILA = 'camila.rojas@example.com'
const MATEO = 'mateo.benitez@example.com'
const MATH_EXAM = 'mat-prueba-1'
const RESULT_PATH = `/alumno/prueba/${MATH_EXAM}/nota`

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  )
}

async function take(email: string, answers: Record<string, string>) {
  await api.signIn(email)
  await api.startAttempt(MATH_EXAM)
  for (const [question, option] of Object.entries(answers)) await api.saveAnswer(MATH_EXAM, question, option)
  await api.submitAttempt(MATH_EXAM)
}

/** Santiago: q1 right, q2 wrong, q4 right, three blank (33 %). Camila: all right. Mateo: never starts. */
async function runAndClose() {
  await take(SANTIAGO, { q1: 'c', q2: 'a', q4: 'b' })
  await take(CAMILA, { q1: 'c', q2: 'b', q3: 'b', q4: 'b', q5: 'b', q6: 'b' })
  await api.signIn(JOSE)
  await api.closeExam(MATH_EXAM)
}

async function runCloseAndPublish() {
  await runAndClose()
  await api.publishExam(MATH_EXAM)
}

const rowOf = (name: string) => screen.getByText(name).closest('li')!

describe('teacher: grades and Publish', () => {
  it('shows every grade once the exam is closed, and publishes after a confirmation', async () => {
    await runAndClose()
    const user = userEvent.setup()
    renderAt(`/docente/prueba/${MATH_EXAM}`)

    expect(await screen.findByText('Examen cerrado')).toBeInTheDocument()
    expect(within(rowOf('Santiago Paz')).getByText('33 %')).toBeInTheDocument()
    expect(within(rowOf('Camila Rojas')).getByText('100 %')).toBeInTheDocument()
    expect(within(rowOf('Mateo Benítez')).queryByText(/%/)).not.toBeInTheDocument()
    expect(within(rowOf('Mateo Benítez')).getByText('No rindió')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /^publicar notas$/i }))
    expect(screen.getByText(/van a ver su nota/i)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /cancelar/i }))
    expect((await api.listExams('matematica'))[0].status).toBe('closed')

    await user.click(screen.getByRole('button', { name: /^publicar notas$/i }))
    await user.click(screen.getByRole('button', { name: /sí, publicar notas/i }))
    expect(await screen.findByText('Notas publicadas')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /publicar notas/i })).not.toBeInTheDocument()
    expect((await api.listExams('matematica'))[0].status).toBe('published')
  })

  it('has nothing to publish while the exam is live', async () => {
    await api.signIn(JOSE)
    renderAt(`/docente/prueba/${MATH_EXAM}`)
    expect(await screen.findByText('Examen en vivo')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /publicar notas/i })).not.toBeInTheDocument()
  })

  it('marks a published exam in the list of the subject', async () => {
    await runCloseAndPublish()
    renderAt('/docente/materia/matematica')
    const exam = (await screen.findByText('Prueba 1 · 1.er parcial')).closest('li')!
    expect(within(exam).getByText('Notas publicadas')).toBeInTheDocument()
  })
})

describe('student: finding the result', () => {
  it('offers no result before publishing, and a link to it afterwards', async () => {
    await runAndClose()
    await api.signIn(SANTIAGO)
    const before = renderAt('/alumno/materia/matematica')
    expect(await screen.findByRole('heading', { name: 'Matemática' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /ver mi nota/i })).not.toBeInTheDocument()
    before.unmount()

    await api.signIn(JOSE)
    await api.publishExam(MATH_EXAM)
    await api.signIn(SANTIAGO)
    renderAt('/alumno/materia/matematica')
    expect(await screen.findByRole('link', { name: /ver mi nota/i })).toHaveAttribute('href', RESULT_PATH)
  })

  it('takes a student who opens a published exam straight to their result', async () => {
    await runCloseAndPublish()
    await api.signIn(SANTIAGO)
    renderAt(`/alumno/prueba/${MATH_EXAM}`)
    expect(await screen.findByRole('heading', { name: /tu nota/i })).toBeInTheDocument()
  })

  it('says the grade is not published yet instead of showing anything', async () => {
    await runAndClose()
    await api.signIn(SANTIAGO)
    renderAt(RESULT_PATH)
    expect(await screen.findByText(/todavía no hay nota publicada/i)).toBeInTheDocument()
    expect(screen.queryByText(/%/)).not.toBeInTheDocument()
    expect(screen.queryByText(/correcta/i)).not.toBeInTheDocument()
  })

  it('tells who did not take the exam, without a grade', async () => {
    await runCloseAndPublish()
    await api.signIn(MATEO)
    renderAt(RESULT_PATH)
    expect(await screen.findByText(/no rendiste esta prueba/i)).toBeInTheDocument()
  })
})

describe('student: grade and review', () => {
  it('shows the grade and the counts', async () => {
    await runCloseAndPublish()
    await api.signIn(SANTIAGO)
    renderAt(RESULT_PATH)
    expect(await screen.findByText('33 %')).toBeInTheDocument()
    expect(screen.getByText('2 de 6 correctas')).toBeInTheDocument()
    expect(screen.getByText(/podés ver las correctas porque tu docente publicó la nota/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Todas (6)' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Incorrectas (1)' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'En blanco (3)' })).toBeInTheDocument()
  })

  it('shows a wrong answer next to the correct one, with the explanation', async () => {
    await runCloseAndPublish()
    await api.signIn(SANTIAGO)
    const user = userEvent.setup()
    renderAt(RESULT_PATH)
    await user.click(await screen.findByRole('button', { name: 'Incorrectas (1)' }))

    expect(screen.getByText('Tu respuesta')).toBeInTheDocument()
    expect(screen.getByText('Correcta')).toBeInTheDocument()
    expect(screen.getByText(/regla del producto/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /anterior/i })).toBeDisabled()
    expect(screen.getByRole('button', { name: /siguiente/i })).toBeDisabled()
  })

  it('walks through the blank questions, showing only the correct option', async () => {
    await runCloseAndPublish()
    await api.signIn(SANTIAGO)
    const user = userEvent.setup()
    renderAt(RESULT_PATH)
    await user.click(await screen.findByRole('button', { name: 'En blanco (3)' }))

    expect(screen.queryByText('Tu respuesta')).not.toBeInTheDocument()
    expect(screen.getAllByText('Correcta')).toHaveLength(1)
    await user.click(screen.getByRole('button', { name: /siguiente/i }))
    expect(screen.getAllByText('Correcta')).toHaveLength(1)
    await user.click(screen.getByRole('button', { name: /anterior/i }))
    expect(screen.getByRole('button', { name: /anterior/i })).toBeDisabled()
  })

  it('says so when a category is empty', async () => {
    await runCloseAndPublish()
    await api.signIn(CAMILA)
    const user = userEvent.setup()
    renderAt(RESULT_PATH)
    expect(await screen.findByText('100 %')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Incorrectas (0)' }))
    expect(screen.getByText(/no hay preguntas en esta categoría/i)).toBeInTheDocument()
  })
})
