import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import { api } from '@/api'
import App from '@/App'

const JOSE = 'jose.m@example.com'
const LUCIA = 'lucia.r@example.com'
const SANTIAGO = 'santiago.paz@example.com'
const CAMILA = 'camila.rojas@example.com'
const MATH_EXAM = 'mat-examen-1'
const PATH = '/docente/materia/matematica/posiciones'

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

/** Santiago 2 of 6 (33 %), Camila 6 of 6 (100 %), Mateo never starts. */
async function runAndClose() {
  await take(SANTIAGO, { q1: 'c', q2: 'a', q4: 'b' })
  await take(CAMILA, { q1: 'c', q2: 'b', q3: 'b', q4: 'b', q5: 'b', q6: 'b' })
  await api.signIn(JOSE)
  await api.closeExam(MATH_EXAM)
}

const rowOf = (name: string) => screen.getByRole('cell', { name }).closest('tr')!

describe('teacher: standings', () => {
  it('says there is nothing to rank while no exam is closed', async () => {
    await api.signIn(JOSE)
    renderAt(PATH)
    expect(await screen.findByText('Todavía no hay exámenes cerrados en esta materia.')).toBeInTheDocument()
  })

  it('ranks the students of the closed exam and sums it up', async () => {
    await runAndClose()
    renderAt(PATH)
    expect(await screen.findByRole('heading', { name: 'Posiciones' })).toBeInTheDocument()
    const rows = (await screen.findAllByRole('row')).slice(1)
    expect(rows.map((r) => r.textContent)).toEqual([
      '1Camila Rojas6 / 6Destacado',
      '2Santiago Paz2 / 6En camino',
      '—Mateo Benítez—No rindió',
    ])
    expect(screen.getByText('Enviaron').nextElementSibling).toHaveTextContent('2 de 3 inscriptos')
    expect(screen.getByText('Promedio').nextElementSibling).toHaveTextContent('67 %')
    expect(screen.getByText('Necesitan apoyo', { selector: 'dt' }).nextElementSibling).toHaveTextContent('0')
  })

  it('filters by level and hides who did not take the exam', async () => {
    await runAndClose()
    const user = userEvent.setup()
    renderAt(PATH)
    await screen.findByText('Camila Rojas')
    await user.click(screen.getByRole('button', { name: 'Destacados' }))
    expect(screen.getByRole('button', { name: 'Destacados' })).toHaveAttribute('aria-pressed', 'true')
    expect(within(rowOf('Camila Rojas')).getByText('Destacado')).toBeInTheDocument()
    expect(screen.queryByText('Santiago Paz')).not.toBeInTheDocument()
    expect(screen.queryByText('Mateo Benítez')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Necesitan apoyo' }))
    expect(await screen.findByText('Nadie en este nivel.')).toBeInTheDocument()
  })

  it("shows the general view: each student's average, level and the average of each exam", async () => {
    await runAndClose()
    const user = userEvent.setup()
    renderAt(PATH)
    await screen.findByText('Camila Rojas')
    await user.click(screen.getByRole('button', { name: 'General' }))
    expect(screen.getByRole('button', { name: 'General' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.queryByRole('combobox', { name: 'Examen' })).not.toBeInTheDocument()
    const rows = (await screen.findAllByRole('row')).slice(1)
    expect(rows.map((r) => r.textContent)).toEqual([
      '1Camila Rojas100 %Promedio 100 %Destacado',
      '2Santiago Paz33 %Promedio 33 %En camino',
      '—Mateo Benítez——No rindió',
    ])
    expect(screen.getByText('Alumnos con examen').nextElementSibling).toHaveTextContent('2 de 3 inscriptos')
    expect(screen.getByText('Promedio general').nextElementSibling).toHaveTextContent('67 %')
    expect(screen.getByText('Exámenes cerrados').nextElementSibling).toHaveTextContent('1')
    expect(screen.getByText(/Examen 1 · 1\.er parcial · 2 rindieron/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Necesitan apoyo' }))
    expect(await screen.findByText('Nadie en este nivel.')).toBeInTheDocument()
  })

  it('points at the questions and topics with the fewest right answers', async () => {
    await runAndClose()
    renderAt(PATH)
    const questions = within(await screen.findByRole('region', { name: 'Preguntas más falladas' })).getAllByRole('listitem')
    expect(questions).toHaveLength(4) // q2, q3, q5 and q6 were right for 1 of 2; q1 and q4 for both
    expect(questions[0].textContent).toMatch(/^P2 · .+50 %$/)
    const topics = within(screen.getByRole('region', { name: 'Temas con menos aciertos' })).getAllByRole('listitem')
    expect(topics.length).toBeGreaterThan(0)
    expect(topics[0].textContent).toMatch(/\d+ %$/)
  })

  it('says there is no data, not that nothing failed, when nobody took the exam', async () => {
    await api.signIn(JOSE)
    await api.closeExam(MATH_EXAM)
    renderAt(PATH)
    expect(await screen.findByText('Nadie rindió este examen.')).toBeInTheDocument()
    const questions = screen.getByRole('region', { name: 'Preguntas más falladas' })
    const topics = screen.getByRole('region', { name: 'Temas con menos aciertos' })
    expect(within(questions).getByText('Sin datos: nadie rindió este examen.')).toBeInTheDocument()
    expect(within(topics).getByText('Sin datos: nadie rindió este examen.')).toBeInTheDocument()
    expect(screen.queryByText('Ninguna pregunta tuvo errores.')).not.toBeInTheDocument()
  })

  it('still says nothing failed when everybody got every question right', async () => {
    await take(CAMILA, { q1: 'c', q2: 'b', q3: 'b', q4: 'b', q5: 'b', q6: 'b' })
    await api.signIn(JOSE)
    await api.closeExam(MATH_EXAM)
    renderAt(PATH)
    expect(await screen.findByText('Ninguna pregunta tuvo errores.')).toBeInTheDocument()
  })

  it('refuses a teacher who does not teach the subject', async () => {
    await runAndClose()
    await api.signIn(LUCIA)
    renderAt(PATH)
    expect(await screen.findByText('No tenés acceso a esta materia')).toBeInTheDocument()
  })

  it('is reachable from the teacher navigation', async () => {
    await api.signIn(JOSE)
    renderAt('/docente/materia/matematica')
    const link = await screen.findByRole('link', { name: 'Posiciones' })
    expect(link).toHaveAttribute('href', PATH)
  })
})
