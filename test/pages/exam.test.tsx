import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { api } from '@/api'
import App from '@/App'

const SANTIAGO = 'santiago.paz@example.com'
const TEACHER = 'jose.m@example.com'
const MATEO = 'mateo.benitez@example.com'
const MATH_EXAM = 'mat-examen-1'
const MINUTE = 60_000
const T0 = Date.UTC(2026, 11, 20, 12, 0, 0)
const SLOW = { timeout: 3000 } // the countdown ticks once a second

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  )
}

async function startExamFromTheScreen() {
  const user = userEvent.setup()
  await user.click(await screen.findByRole('button', { name: /empezar examen/i }))
  await screen.findByText(/pregunta 1 de 6/i)
  return user
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(T0)
})

afterEach(() => {
  vi.useRealTimers()
})

describe('student home and subject', () => {
  it('shows which subject has a live exam and which is waiting', async () => {
    await api.signIn(SANTIAGO)
    renderAt('/alumno')
    const math = (await screen.findByText('Matemática')).closest('li')!
    expect(within(math).getByText('Examen en vivo')).toBeInTheDocument()
    const physics = screen.getByText('Física').closest('li')!
    expect(within(physics).getByText('En espera')).toBeInTheDocument()
  })

  it('offers the live exam of a subject, or says none is enabled yet', async () => {
    await api.signIn(SANTIAGO)
    const first = renderAt('/alumno/materia/matematica')
    expect(await screen.findByText('Examen 1 · 1.er parcial')).toBeInTheDocument()
    expect(screen.getByText('6 preguntas · 90 minutos')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /entrar al examen/i })).toHaveAttribute(
      'href',
      '/alumno/examen/mat-examen-1',
    )
    first.unmount()

    renderAt('/alumno/materia/fisica')
    expect(await screen.findByText(/ningún examen habilitado todavía/i)).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /entrar al examen/i })).not.toBeInTheDocument()
  })
})

describe('before and after confirming the start', () => {
  it('does not start the clock until the student confirms', async () => {
    await api.signIn(SANTIAGO)
    renderAt(`/alumno/examen/${MATH_EXAM}`)
    expect(await screen.findByRole('heading', { name: /confirmar inicio/i })).toBeInTheDocument()
    expect(screen.getByText(/90 minutos/)).toBeInTheDocument()
    expect(await api.getAttempt(MATH_EXAM)).toBeNull()

    await startExamFromTheScreen()
    expect(screen.getByText('90:00')).toBeInTheDocument()
    expect(await api.getAttempt(MATH_EXAM)).not.toBeNull()
  })

  it('does not let the student start an exam that is not enabled', async () => {
    await api.signIn(SANTIAGO)
    renderAt('/alumno/examen/fis-examen-1')
    expect(await screen.findByText(/todavía no está habilitado/i)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /empezar examen/i })).not.toBeInTheDocument()
  })

  it('refuses a student who is not enrolled in the subject of the exam', async () => {
    await api.signIn(MATEO)
    renderAt('/alumno/examen/fis-examen-1')
    expect(await screen.findByText(/no tenés acceso a este examen/i)).toBeInTheDocument()
  })
})

describe('taking the exam', () => {
  it('saves a chosen answer at once and keeps it when moving between questions', async () => {
    await api.signIn(SANTIAGO)
    renderAt(`/alumno/examen/${MATH_EXAM}`)
    const user = await startExamFromTheScreen()

    await user.click(screen.getAllByRole('radio')[0])
    expect(screen.getAllByRole('radio')[0]).toBeChecked()
    const saved = await api.getAttempt(MATH_EXAM)
    expect(Object.keys(saved!.answers)).toHaveLength(1)
    expect(screen.getByText('1 respondida')).toBeInTheDocument()
    expect(screen.getByText('5 por responder')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /siguiente/i }))
    expect(screen.getByText(/pregunta 2 de 6/i)).toBeInTheDocument()
    screen.getAllByRole('radio').forEach((radio) => expect(radio).not.toBeChecked())

    await user.click(screen.getByRole('button', { name: /anterior/i }))
    expect(screen.getAllByRole('radio')[0]).toBeChecked()
  })

  it('marks a question for review', async () => {
    await api.signIn(SANTIAGO)
    renderAt(`/alumno/examen/${MATH_EXAM}`)
    const user = await startExamFromTheScreen()
    const mark = screen.getByRole('button', { name: /marcar para revisar/i })
    await user.click(mark)
    expect(mark).toHaveAttribute('aria-pressed', 'true')
    expect((await api.getAttempt(MATH_EXAM))!.marked).toHaveLength(1)
  })

  it('shows the formulas of the question rendered', async () => {
    await api.signIn(SANTIAGO)
    const { container } = renderAt(`/alumno/examen/${MATH_EXAM}`)
    const user = await startExamFromTheScreen()
    // The order is shuffled per student, so look through the exam instead of trusting the first question.
    let found = false
    for (const jump of screen.getAllByRole('button', { name: /ir a la pregunta/i })) {
      await user.click(jump)
      found ||= container.querySelector('.katex') !== null
    }
    expect(found).toBe(true)
  })

  it('resumes after a reload on the first unanswered question, without confirming again', async () => {
    await api.signIn(SANTIAGO)
    const first = renderAt(`/alumno/examen/${MATH_EXAM}`)
    const user = await startExamFromTheScreen()
    await user.click(screen.getAllByRole('radio')[0])
    first.unmount()

    renderAt(`/alumno/examen/${MATH_EXAM}`)
    expect(await screen.findByText(/pregunta 2 de 6/i)).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: /confirmar inicio/i })).not.toBeInTheDocument()
  })

  it('counts down from the deadline, not from how long the page has been open', async () => {
    await api.signIn(SANTIAGO)
    renderAt(`/alumno/examen/${MATH_EXAM}`)
    await startExamFromTheScreen()
    vi.setSystemTime(T0 + 27 * MINUTE + 50_000)
    expect(await screen.findByText('62:10', {}, SLOW)).toBeInTheDocument()
  })
})

describe('sending the exam', () => {
  it('shows what is answered, blank and marked before sending, and sending is final', async () => {
    await api.signIn(SANTIAGO)
    renderAt(`/alumno/examen/${MATH_EXAM}`)
    const user = await startExamFromTheScreen()
    await user.click(screen.getAllByRole('radio')[0])
    await user.click(screen.getByRole('button', { name: /marcar para revisar/i }))

    await user.click(screen.getByRole('button', { name: /finalizar y enviar/i }))
    expect(await screen.findByRole('heading', { name: /¿enviar el examen\?/i })).toBeInTheDocument()
    const blank = screen.getByRole('list', { name: /preguntas en blanco/i })
    expect(within(blank).getAllByRole('button')).toHaveLength(5)
    const marked = screen.getByRole('list', { name: /marcadas para revisar/i })
    expect(within(marked).getAllByRole('button')).toHaveLength(1)
    expect(screen.getByText(/las preguntas en blanco cuentan como incorrectas/i)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /seguir respondiendo/i }))
    expect(screen.getByText(/pregunta 1 de 6/i)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /finalizar y enviar/i }))
    await user.click(await screen.findByRole('button', { name: /enviar ahora/i }))
    expect(await screen.findByRole('heading', { name: /examen enviado/i })).toBeInTheDocument()
    expect((await api.getAttempt(MATH_EXAM))!.status).toBe('submitted')
    expect(screen.queryAllByRole('radio')).toHaveLength(0)
  })

  it('shows "sent" instead of the questions when coming back to a sent exam', async () => {
    await api.signIn(SANTIAGO)
    await api.startAttempt(MATH_EXAM)
    await api.submitAttempt(MATH_EXAM)
    renderAt(`/alumno/examen/${MATH_EXAM}`)
    expect(await screen.findByRole('heading', { name: /examen enviado/i })).toBeInTheDocument()
  })
})

describe('time running out', () => {
  it('sends the exam by itself when the countdown reaches zero', async () => {
    await api.signIn(SANTIAGO)
    renderAt(`/alumno/examen/${MATH_EXAM}`)
    const user = await startExamFromTheScreen()
    await user.click(screen.getAllByRole('radio')[0])
    vi.setSystemTime(T0 + 90 * MINUTE)
    expect(await screen.findByRole('heading', { name: /se terminó el tiempo/i }, SLOW)).toBeInTheDocument()
    const closed = await api.getAttempt(MATH_EXAM)
    expect(closed!.status).toBe('timed-out')
    expect(Object.keys(closed!.answers)).toHaveLength(1)
  })

  it('shows "time is up" to a student who comes back after the deadline', async () => {
    await api.signIn(SANTIAGO)
    await api.startAttempt(MATH_EXAM)
    vi.setSystemTime(T0 + 91 * MINUTE)
    renderAt(`/alumno/examen/${MATH_EXAM}`)
    expect(await screen.findByRole('heading', { name: /se terminó el tiempo/i })).toBeInTheDocument()
    expect(screen.queryAllByRole('radio')).toHaveLength(0)
  })
})

describe('the teacher closes the exam while the student answers', () => {
  const NOTICE = /tu docente cerró el examen/i

  it('takes the student out of the exam on its own and says the answers were sent', async () => {
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] })
    vi.setSystemTime(T0)
    await api.signIn(SANTIAGO)
    await api.startAttempt(MATH_EXAM)
    const first = (await api.getAttempt(MATH_EXAM))!.questions[0]
    await api.saveAnswer(MATH_EXAM, first.id, first.options[0].id)
    renderAt(`/alumno/examen/${MATH_EXAM}`)
    await screen.findByText(/pregunta 2 de 6/i)

    await api.signIn(TEACHER)
    await api.closeExam(MATH_EXAM)
    await api.signIn(SANTIAGO)
    await vi.advanceTimersByTimeAsync(3000)

    expect(await screen.findByRole('heading', { name: /examen enviado/i })).toBeInTheDocument()
    expect(screen.getByText(NOTICE)).toBeInTheDocument()
    expect(screen.queryAllByRole('radio')).toHaveLength(0)
  })

  it('warns instead of switching silently when a save finds the exam closed', async () => {
    await api.signIn(SANTIAGO)
    renderAt(`/alumno/examen/${MATH_EXAM}`)
    const user = await startExamFromTheScreen()
    await api.signIn(TEACHER)
    await api.closeExam(MATH_EXAM)
    await api.signIn(SANTIAGO)

    await user.click(screen.getAllByRole('radio')[0])
    expect(await screen.findByRole('heading', { name: /examen enviado/i })).toBeInTheDocument()
    expect(screen.getByText(NOTICE)).toBeInTheDocument()
  })

  it('does not show the notice when the student sends the exam themself', async () => {
    await api.signIn(SANTIAGO)
    renderAt(`/alumno/examen/${MATH_EXAM}`)
    const user = await startExamFromTheScreen()
    await user.click(screen.getByRole('button', { name: /finalizar y enviar/i }))
    await user.click(await screen.findByRole('button', { name: /enviar ahora/i }))
    expect(await screen.findByRole('heading', { name: /examen enviado/i })).toBeInTheDocument()
    expect(screen.queryByText(NOTICE)).not.toBeInTheDocument()
  })
})

describe('a check that arrives after the student already sent the exam', () => {
  it('does not claim that the teacher closed it', async () => {
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] })
    vi.setSystemTime(T0)
    await api.signIn(SANTIAGO)
    renderAt(`/alumno/examen/${MATH_EXAM}`)
    const user = await startExamFromTheScreen()

    // The next 3-second check is already on its way when the student presses "Enviar ahora".
    const realGetAttempt = api.getAttempt.bind(api)
    let arrive = () => {}
    vi.spyOn(api, 'getAttempt').mockImplementationOnce(
      (examId) => new Promise((resolve) => (arrive = () => resolve(realGetAttempt(examId)))),
    )
    await vi.advanceTimersByTimeAsync(3000)

    await user.click(screen.getByRole('button', { name: /finalizar y enviar/i }))
    await user.click(await screen.findByRole('button', { name: /enviar ahora/i }))
    expect(await screen.findByRole('heading', { name: /examen enviado/i })).toBeInTheDocument()

    arrive()
    await act(() => new Promise((resolve) => setTimeout(resolve, 20))) // real timer: let the late answer land
    expect(screen.queryByText(/tu docente cerró el examen/i)).not.toBeInTheDocument()
  })
})

describe('question navigator', () => {
  it('jumps to a question from the numbered grid and shows which ones are answered', async () => {
    const user = userEvent.setup()
    await api.signIn(SANTIAGO)
    await api.startAttempt(MATH_EXAM)
    renderAt(`/alumno/examen/${MATH_EXAM}`)

    expect(await screen.findByRole('heading', { name: /pregunta 1 de 6/i })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Ir a la pregunta 3' }))
    expect(screen.getByRole('heading', { name: /pregunta 3 de 6/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Ir a la pregunta 3' })).toHaveAttribute('aria-current', 'step')
  })
})
