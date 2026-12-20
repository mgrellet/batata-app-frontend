import { fireEvent, render, screen, within } from '@testing-library/react'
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
    expect(within(first).getByText('Examen 1 · 1.er parcial')).toBeInTheDocument()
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

  it('has an Edit button on every row, also for a question of an exam that already started', async () => {
    await api.signIn(JOSE)
    renderAt(BANK)
    await screen.findByRole('table')
    expect(screen.queryByText('Bloqueada')).not.toBeInTheDocument()
    // By text, not by role: jsdom crashes computing the names of links that hold KaTeX.
    for (const [row, id] of [[rows()[0], 'q1'], [rows()[8], 'q9']] as const) {
      expect(within(row).getByText('Editar').closest('a')).toHaveAttribute('href', `${BANK}/${id}`)
    }
  })

  it('opens the question to edit from a question the teacher just created', async () => {
    const user = userEvent.setup()
    await api.signIn(JOSE)
    const saved = await api.saveBankQuestion('matematica', {
      topic: 'T1 · Conjuntos numéricos',
      instance: '1.er parcial',
      kind: 'practice',
      text: 'Pregunta recién creada',
      options: ['a', 'b', 'c', 'd', 'e'].map((id) => ({ id, text: id })),
      correct: 'a',
      explanation: '',
    })
    renderAt(BANK)
    const row = (await screen.findByText('Pregunta recién creada')).closest('tr')!
    await user.click(within(row).getByRole('link', { name: 'Editar' }))
    expect(await screen.findByRole('heading', { name: 'Editar pregunta' })).toBeInTheDocument()
    expect(screen.getByRole('textbox', { name: 'Enunciado' })).toHaveValue('Pregunta recién creada')
    expect(screen.getByRole('button', { name: /guardar y validar/i })).toBeEnabled()
    expect(saved.id).toBeTruthy()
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

    await user.type(screen.getByRole('combobox', { name: 'Tema' }), 'T4 · Límites')
    await paste(user, 'Enunciado', 'Calculá 2 + 2')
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
    expect(alert).toHaveTextContent('Completá todas las opciones')
    expect(alert).toHaveTextContent('Falta el tema')
    expect(alert).toHaveTextContent('Marcá cuál es la correcta')
    expect((await api.listBankQuestions('matematica')).length).toBe(before)
  })

  it('shows the student view while typing', async () => {
    const user = userEvent.setup()
    await api.signIn(JOSE)
    renderAt(`${BANK}/nueva`)
    await screen.findByRole('heading', { name: 'Nueva pregunta' })
    await paste(user, 'Enunciado', 'Texto de examen')
    await fillOptions(user, ['uno', 'dos', '', '', ''])

    const preview = screen.getByRole('region', { name: 'Así la ve el alumno' })
    expect(within(preview).getByText('Texto de examen')).toBeInTheDocument()
    expect(within(preview).getByText('dos')).toBeInTheDocument()
  })

  it('writes a formula in its own field and saves it as LaTeX between dollars', async () => {
    const user = userEvent.setup()
    await api.signIn(JOSE)
    renderAt(`${BANK}/nueva`)
    await screen.findByRole('heading', { name: 'Nueva pregunta' })
    await paste(user, 'Enunciado', 'Calculá ')
    await user.click(screen.getByRole('button', { name: 'Insertar fórmula en Enunciado' }))
    const field = (await screen.findByLabelText('Enunciado: fórmula 1')) as HTMLElement & { value: string }
    field.value = '\\sqrt{x}'
    fireEvent.input(field)

    // The student's preview renders it; the teacher's textbox does not show any dollar sign.
    expect(screen.getByRole('textbox', { name: 'Enunciado' })).toHaveValue('Calculá ')
    const preview = screen.getByRole('region', { name: 'Así la ve el alumno' })
    expect(preview.querySelector('.katex')).not.toBeNull()
    await user.type(screen.getByRole('combobox', { name: 'Tema' }), 'T3 · Funciones')
    await fillOptions(user, ['1', '2', '3', '4', '5'])
    await user.click(screen.getByRole('radio', { name: 'Marcar a como correcta' }))
    await user.click(screen.getByRole('button', { name: /guardar y validar/i }))
    await screen.findByRole('heading', { name: 'Banco de preguntas' })
    expect((await api.listBankQuestions('matematica')).at(-1)!.text).toBe('Calculá $\\sqrt{x}$')
  })

  it('edits a question of a started exam, saying that the exam keeps the old version', async () => {
    const user = userEvent.setup()
    await api.signIn(JOSE)
    renderAt(`${BANK}/q1`)
    await screen.findByRole('heading', { name: 'Editar pregunta' })
    const notice = screen.getByRole('status')
    expect(notice).toHaveTextContent('Examen 1 · 1.er parcial')
    expect(notice).toHaveTextContent('conserva la versión')
    expect(screen.getByRole('textbox', { name: 'Enunciado' })).toBeEnabled()

    await paste(user, 'Enunciado', 'Texto nuevo de q1')
    await user.click(screen.getByRole('button', { name: /guardar y validar/i }))
    await screen.findByRole('heading', { name: 'Banco de preguntas' })
    expect((await api.getBankQuestion('matematica', 'q1')).text).toMatch(/^Texto nuevo de q1/) // the formula after it stays
  })

  it('has no notice for a question no started exam uses', async () => {
    await api.signIn(JOSE)
    renderAt(`${BANK}/q9`)
    await screen.findByRole('heading', { name: 'Editar pregunta' })
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('edits a question that is not used and keeps its state', async () => {
    const user = userEvent.setup()
    await api.signIn(JOSE)
    renderAt(`${BANK}/q9`)
    await screen.findByRole('heading', { name: 'Editar pregunta' })
    // The formulas sit in their own fields; the teacher never types the dollar signs.
    expect(screen.getByRole('textbox', { name: 'Enunciado' })).toHaveValue('Hallá la recta tangente a ')
    expect(await screen.findAllByLabelText(/^Enunciado: fórmula/)).toHaveLength(2)

    await paste(user, 'Enunciado', 'Enunciado cambiado')
    await user.click(screen.getByRole('button', { name: /guardar y validar/i }))
    await screen.findByRole('heading', { name: 'Banco de preguntas' })
    expect((await api.getBankQuestion('matematica', 'q9')).text).toBe('Enunciado cambiado$y = x^2$ en $x = 1$')
    expect((await api.getBankQuestion('matematica', 'q9')).validated).toBe(true)
  })

  it('shows an old question with only the two options it has', async () => {
    await api.signIn(JOSE)
    renderAt('/docente/materia/fisica/banco/q1')
    await screen.findByRole('heading', { name: 'Editar pregunta' })
    expect(screen.getByRole('textbox', { name: 'Opción b' })).toHaveValue('nula')
    expect(screen.queryByRole('textbox', { name: 'Opción c' })).not.toBeInTheDocument()
  })

  it('adds and removes options, between two and five', async () => {
    const user = userEvent.setup()
    await api.signIn(JOSE)
    renderAt(`${BANK}/nueva`)
    await screen.findByRole('heading', { name: 'Nueva pregunta' })
    expect(screen.getAllByRole('radio')).toHaveLength(5)
    expect(screen.getByRole('button', { name: 'Agregar opción' })).toBeDisabled()

    await user.click(screen.getByRole('button', { name: 'Quitar opción e' }))
    await user.click(screen.getByRole('button', { name: 'Quitar opción d' }))
    await user.click(screen.getByRole('button', { name: 'Quitar opción c' }))
    expect(screen.getAllByRole('radio')).toHaveLength(2)
    expect(screen.queryByRole('button', { name: /quitar opción/i })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Agregar opción' }))
    expect(screen.getByRole('textbox', { name: 'Opción c' })).toBeInTheDocument()
  })

  it('renumbers the letters and the correct mark when an option in the middle is removed', async () => {
    const user = userEvent.setup()
    await api.signIn(JOSE)
    renderAt(`${BANK}/nueva`)
    await screen.findByRole('heading', { name: 'Nueva pregunta' })
    await fillOptions(user, ['uno', 'dos', 'tres', 'cuatro', 'cinco'])
    await user.click(screen.getByRole('radio', { name: 'Marcar d como correcta' }))
    await user.click(screen.getByRole('button', { name: 'Quitar opción b' }))

    expect(screen.getByRole('textbox', { name: 'Opción b' })).toHaveValue('tres')
    expect(screen.getByRole('radio', { name: 'Marcar c como correcta' })).toBeChecked() // it was d, "cuatro"
    await user.click(screen.getByRole('button', { name: 'Quitar opción c' })) // removes the correct one
    expect(screen.getAllByRole('radio').filter((r) => (r as HTMLInputElement).checked)).toHaveLength(0)
  })

  it('saves a question with two options', async () => {
    const user = userEvent.setup()
    await api.signIn(JOSE)
    renderAt(`${BANK}/nueva`)
    await screen.findByRole('heading', { name: 'Nueva pregunta' })
    await user.type(screen.getByRole('combobox', { name: 'Tema' }), 'T5 · Derivadas')
    await paste(user, 'Enunciado', 'Toda función continua es derivable.')
    for (const id of ['e', 'd', 'c']) await user.click(screen.getByRole('button', { name: `Quitar opción ${id}` }))
    await fillOptions(user, ['Verdadero', 'Falso'])
    await user.click(screen.getByRole('radio', { name: 'Marcar b como correcta' }))
    await user.click(screen.getByRole('button', { name: /guardar y validar/i }))

    await screen.findByRole('heading', { name: 'Banco de preguntas' })
    expect((await api.listBankQuestions('matematica')).at(-1)).toMatchObject({
      correct: 'b',
      options: [
        { id: 'a', text: 'Verdadero' },
        { id: 'b', text: 'Falso' },
      ],
    })
  })

  it('lets the teacher write a topic that the subject never had, and suggests it afterwards', async () => {
    const user = userEvent.setup()
    await api.signIn(LUCIA)
    renderAt('/docente/materia/geografia/banco/nueva')
    await screen.findByRole('heading', { name: 'Nueva pregunta' })
    expect(screen.getByRole('combobox', { name: 'Tema' })).toHaveValue('')

    await user.type(screen.getByRole('combobox', { name: 'Tema' }), 'Relieve')
    await paste(user, 'Enunciado', '¿Cuál es la montaña más alta?')
    await fillOptions(user, ['Aconcagua', 'Everest', 'K2', 'Mont Blanc', 'Fuji'])
    await user.click(screen.getByRole('radio', { name: 'Marcar b como correcta' }))
    await user.click(screen.getByRole('button', { name: /guardar y validar/i }))

    await screen.findByRole('heading', { name: 'Banco de preguntas' })
    expect((await api.listBankQuestions('geografia')).at(-1)).toMatchObject({ topic: 'Relieve' })
    expect((await api.getBankCatalog('geografia')).topics).toEqual(['Relieve'])
  })

  it('shows the problem at the top, where it is seen, when saving fails', async () => {
    const user = userEvent.setup()
    await api.signIn(JOSE)
    renderAt(`${BANK}/nueva`)
    await screen.findByRole('heading', { name: 'Nueva pregunta' })
    await user.click(screen.getByRole('button', { name: /guardar y validar/i }))
    const alert = await screen.findByRole('alert')
    const header = screen.getByRole('heading', { name: 'Nueva pregunta' }).closest('header')!
    expect(header.compareDocumentPosition(alert) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(screen.getByRole('textbox', { name: 'Enunciado' }).compareDocumentPosition(alert) & Node.DOCUMENT_POSITION_PRECEDING).toBeTruthy()
  })
})
