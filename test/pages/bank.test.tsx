import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import { api } from '@/api'
import App from '@/App'

const JOSE = 'jose.m@example.com'
const LUCIA = 'lucia.r@example.com'
const BANK = '/docente/materia/matematica/banco'

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  )
}

const rows = () => screen.getAllByRole('row').slice(1) // without the header
const counter = (name: string) => screen.getByRole('region', { name })

describe('bank list', () => {
  it('counts the questions at the top', async () => {
    await api.signIn(JOSE)
    renderAt(BANK)
    await screen.findByRole('heading', { name: 'Banco de preguntas' })
    expect(within(counter('Preguntas')).getByText('10')).toBeInTheDocument()
    expect(within(counter('Sin validar')).getByText('2')).toBeInTheDocument()
    expect(within(counter('Teóricas')).getByText('3')).toBeInTheDocument()
    expect(within(counter('Sin usar')).getByText('4')).toBeInTheDocument()
  })

  it('lists every question with its state and where it is used', async () => {
    await api.signIn(JOSE)
    renderAt(BANK)
    await screen.findByRole('heading', { name: 'Banco de preguntas' })
    expect(rows()).toHaveLength(10)

    const first = rows()[0]
    expect(within(first).getByText('Validada')).toBeInTheDocument()
    expect(within(first).getByText('T4 · Límites')).toBeInTheDocument()
    expect(within(first).getByText('Prueba 1 · 1.er parcial')).toBeInTheDocument()
    expect(within(rows()[8]).getByText('Sin validar')).toBeInTheDocument()
    expect(within(rows()[8]).getByText('Sin usar')).toBeInTheDocument()
  })

  it('filters by what is typed, topic, instance and kind', async () => {
    const user = userEvent.setup()
    await api.signIn(JOSE)
    renderAt(BANK)
    await screen.findByRole('heading', { name: 'Banco de preguntas' })

    await user.type(screen.getByRole('searchbox', { name: /buscar por enunciado/i }), 'Derivá')
    expect(rows()).toHaveLength(1)
    await user.clear(screen.getByRole('searchbox', { name: /buscar por enunciado/i }))

    await user.selectOptions(screen.getByRole('combobox', { name: 'Tema' }), 'T5 · Derivadas')
    expect(rows()).toHaveLength(3)
    await user.selectOptions(screen.getByRole('combobox', { name: 'Tipo' }), 'theory')
    expect(rows()).toHaveLength(1)
    await user.selectOptions(screen.getByRole('combobox', { name: 'Tema' }), '')
    await user.selectOptions(screen.getByRole('combobox', { name: 'Tipo' }), '')
    await user.selectOptions(screen.getByRole('combobox', { name: 'Instancia' }), '2.º parcial')
    expect(rows()).toHaveLength(6)
  })

  it('says so when nothing matches', async () => {
    const user = userEvent.setup()
    await api.signIn(JOSE)
    renderAt(BANK)
    await user.type(await screen.findByRole('searchbox', { name: /buscar por enunciado/i }), 'zzzz')
    expect(screen.getByText(/ninguna pregunta coincide/i)).toBeInTheDocument()
  })

  it('does not open the bank of another teacher subject', async () => {
    await api.signIn(LUCIA)
    renderAt(BANK)
    expect(await screen.findByText(/no tenés acceso/i)).toBeInTheDocument()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
  })

  it('is reachable from the exam list of the subject', async () => {
    await api.signIn(JOSE)
    renderAt('/docente/materia/matematica')
    expect(await screen.findByRole('link', { name: /banco de preguntas/i })).toHaveAttribute('href', BANK)
  })
})

const fillOptions = async (user: ReturnType<typeof userEvent.setup>, texts: string[]) => {
  for (const [i, text] of texts.entries()) {
    const input = screen.getByRole('textbox', { name: `Opción ${'abcde'[i]}` })
    await user.clear(input)
    await user.click(input)
    await user.paste(text)
  }
}

const paste = async (user: ReturnType<typeof userEvent.setup>, name: string | RegExp, text: string) => {
  const field = screen.getByRole('textbox', { name })
  await user.clear(field)
  await user.click(field)
  await user.paste(text)
}

describe('question editor', () => {
  it('creates a question and shows it in the bank', async () => {
    const user = userEvent.setup()
    await api.signIn(JOSE)
    renderAt(`${BANK}/nueva`)
    await screen.findByRole('heading', { name: 'Nueva pregunta' })

    await paste(user, 'Enunciado', 'Calculá $2 + 2$')
    await fillOptions(user, ['3', '4', '5', '6', 'Ninguna'])
    await user.click(screen.getByRole('radio', { name: 'Marcar b como correcta' }))
    await user.click(screen.getByRole('button', { name: /guardar y validar/i }))

    expect(await screen.findByRole('heading', { name: 'Banco de preguntas' })).toBeInTheDocument()
    expect(rows()).toHaveLength(11)
    expect((await api.listBankQuestions('matematica')).at(-1)).toMatchObject({ correct: 'b', validated: true })
  })

  it('says what is missing and saves nothing', async () => {
    const user = userEvent.setup()
    await api.signIn(JOSE)
    renderAt(`${BANK}/nueva`)
    await screen.findByRole('heading', { name: 'Nueva pregunta' })
    const before = (await api.listBankQuestions('matematica')).length

    await user.click(screen.getByRole('button', { name: /guardar y validar/i }))
    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('Falta el enunciado')
    expect(alert).toHaveTextContent('Completá las cinco opciones')
    expect(alert).toHaveTextContent('Marcá cuál es la correcta')
    expect((await api.listBankQuestions('matematica')).length).toBe(before)
  })

  it('shows the student view while typing', async () => {
    const user = userEvent.setup()
    await api.signIn(JOSE)
    renderAt(`${BANK}/nueva`)
    await screen.findByRole('heading', { name: 'Nueva pregunta' })
    await paste(user, 'Enunciado', 'Texto de prueba')
    await fillOptions(user, ['uno', 'dos', '', '', ''])

    const preview = screen.getByRole('region', { name: 'Así la ve el alumno' })
    expect(within(preview).getByText('Texto de prueba')).toBeInTheDocument()
    expect(within(preview).getByText('dos')).toBeInTheDocument()
  })

  it('inserts a symbol into the statement', async () => {
    const user = userEvent.setup()
    await api.signIn(JOSE)
    renderAt(`${BANK}/nueva`)
    await screen.findByRole('heading', { name: 'Nueva pregunta' })
    await user.click(screen.getByRole('button', { name: 'Insertar ∫' }))
    expect(screen.getByRole('textbox', { name: 'Enunciado' })).toHaveValue('$\\int $')
  })

  it('edits a question that is not used and keeps its state', async () => {
    const user = userEvent.setup()
    await api.signIn(JOSE)
    renderAt(`${BANK}/q9`)
    await screen.findByRole('heading', { name: 'Editar pregunta' })
    expect(screen.getByRole('textbox', { name: 'Enunciado' })).toHaveValue('Hallá la recta tangente a $y = x^2$ en $x = 1$')

    await paste(user, 'Enunciado', 'Enunciado cambiado')
    await user.click(screen.getByRole('button', { name: /guardar y validar/i }))
    await screen.findByRole('heading', { name: 'Banco de preguntas' })
    expect((await api.getBankQuestion('matematica', 'q9')).text).toBe('Enunciado cambiado')
    expect((await api.getBankQuestion('matematica', 'q9')).validated).toBe(true)
  })

  it('cannot edit a question that a live exam uses', async () => {
    await api.signIn(JOSE)
    renderAt(`${BANK}/q1`)
    await screen.findByRole('heading', { name: 'Editar pregunta' })
    expect(screen.getByText(/ya se usa en una prueba/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /guardar y validar/i })).toBeDisabled()
    expect(screen.getByRole('textbox', { name: 'Enunciado' })).toBeDisabled()
  })

  it('asks for the five options when an old question only has two', async () => {
    const user = userEvent.setup()
    await api.signIn(JOSE)
    renderAt('/docente/materia/fisica/banco/q1')
    await screen.findByRole('heading', { name: 'Editar pregunta' })
    expect(screen.getByRole('textbox', { name: 'Opción b' })).toHaveValue('nula')
    expect(screen.getByRole('textbox', { name: 'Opción c' })).toHaveValue('')

    await user.click(screen.getByRole('button', { name: /guardar y validar/i }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Completá las cinco opciones')
  })
})
