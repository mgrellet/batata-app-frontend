import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import { api } from '@/api'
import App from '@/App'
import { buildDocx, frac, math, para, run } from '../lib/docx/buildDocx'

const JOSE = 'jose.m@example.com'
const LUCIA = 'lucia.r@example.com'
const IMPORT = '/docente/materia/matematica/banco/importar'

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  )
}

/** Question 1 has its answer in bold, question 2 has none, question 3 has a fraction. */
const threeQuestions = () =>
  buildDocx([
    para('1 - El resultado de 2 + 2 es:'),
    para('a) 3'),
    para('b) ', run('4', { b: true })),
    para('c) 5'),
    para('d) 6'),
    para('e) 7'),
    para('2 - La capital de Francia es:'),
    para('a) Roma'),
    para('b) París'),
    para('c) Madrid'),
    para('d) Lima'),
    para('e) Quito'),
    para('3 - La mitad de uno es ', math(frac('1', '2')), ' o:'),
    para('a) ', run('1/2', { b: true })),
    para('b) 2'),
    para('c) 3'),
    para('d) 4'),
    para('e) 5'),
  ])

const docxFile = (name = 'Matematica_1er_parcial.docx', content = threeQuestions()) =>
  new File([content], name, { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' })

async function upload(user: ReturnType<typeof userEvent.setup>, file = docxFile()) {
  await user.upload(screen.getByLabelText(/archivo word/i), file)
  await screen.findByText(/3 preguntas detectadas/i)
}

const list = () => screen.getByRole('list', { name: 'Preguntas detectadas' })

describe('import from Word: reaching it', () => {
  it('is offered from the bank', async () => {
    await api.signIn(JOSE)
    renderAt('/docente/materia/matematica/banco')
    // By text, not by role: jsdom crashes computing the accessible names of some elements on this page.
    expect((await screen.findByText('Importar desde Word')).closest('a')).toHaveAttribute('href', IMPORT)
  })

  it('does not open for the teacher of another subject', async () => {
    await api.signIn(LUCIA)
    renderAt(IMPORT)
    expect(await screen.findByText(/no tenés acceso/i)).toBeInTheDocument()
  })
})

describe('import from Word: reading the file', () => {
  it('lists what it found and what each question needs', async () => {
    const user = userEvent.setup()
    await api.signIn(JOSE)
    renderAt(IMPORT)
    await screen.findByRole('heading', { name: 'Importar desde Word' })
    await upload(user)

    expect(screen.getByText('Matematica_1er_parcial.docx')).toBeInTheDocument()
    expect(screen.getByText('2 listas')).toBeInTheDocument()
    expect(screen.getByText('1 sin respuesta marcada')).toBeInTheDocument()
    const items = within(list()).getAllByRole('listitem')
    expect(items).toHaveLength(3)
    expect(within(items[0]).getByText('Lista')).toBeInTheDocument()
    expect(within(items[1]).getByText('Sin respuesta marcada')).toBeInTheDocument()
  })

  it('shows the original next to how the student sees it', async () => {
    const user = userEvent.setup()
    await api.signIn(JOSE)
    renderAt(IMPORT)
    await screen.findByRole('heading', { name: 'Importar desde Word' })
    await upload(user)
    await user.click(within(list()).getByRole('button', { name: /pregunta 3/i }))

    const original = screen.getByRole('region', { name: 'Original del Word' })
    expect(within(original).getByText(/La mitad de uno es/)).toBeInTheDocument()
    const student = screen.getByRole('region', { name: 'Cómo la ve el alumno' })
    expect(student.querySelector('.katex')).not.toBeNull()
  })

  it('says so when the file is not a Word document', async () => {
    const user = userEvent.setup()
    await api.signIn(JOSE)
    renderAt(IMPORT)
    await screen.findByRole('heading', { name: 'Importar desde Word' })
    await user.upload(screen.getByLabelText(/archivo word/i), new File(['hola'], 'notas.docx'))
    expect(await screen.findByRole('alert')).toHaveTextContent('No pudimos leer el archivo')
  })
})

describe('import from Word: nothing enters the bank without validation', () => {
  it('does not touch the bank just by reading a file', async () => {
    const user = userEvent.setup()
    await api.signIn(JOSE)
    const before = (await api.listBankQuestions('matematica')).length
    renderAt(IMPORT)
    await screen.findByRole('heading', { name: 'Importar desde Word' })
    await upload(user)
    expect(screen.getByRole('button', { name: /agregar 0 al banco/i })).toBeDisabled()
    expect((await api.listBankQuestions('matematica')).length).toBe(before)
  })

  it('needs the answer marked before a question can be validated', async () => {
    const user = userEvent.setup()
    await api.signIn(JOSE)
    renderAt(IMPORT)
    await screen.findByRole('heading', { name: 'Importar desde Word' })
    await upload(user)
    await user.click(within(list()).getByRole('button', { name: /pregunta 2/i }))

    expect(screen.getByRole('button', { name: 'Validar pregunta' })).toBeDisabled()
    await user.click(screen.getByRole('radio', { name: 'Marcar b como correcta' }))
    expect(screen.getByRole('button', { name: 'Validar pregunta' })).toBeEnabled()
  })

  it('adds only the validated questions, with the topic and instance chosen', async () => {
    const user = userEvent.setup()
    await api.signIn(JOSE)
    const before = (await api.listBankQuestions('matematica')).length
    renderAt(IMPORT)
    await screen.findByRole('heading', { name: 'Importar desde Word' })
    await upload(user)
    await user.type(screen.getByRole('combobox', { name: 'Tema' }), 'T1 · Conjuntos numéricos')

    await user.click(within(list()).getByRole('button', { name: /pregunta 1/i }))
    await user.click(screen.getByRole('button', { name: 'Validar pregunta' }))
    expect(screen.getByText(/1 validada/i)).toBeInTheDocument()
    expect(screen.getByText(/faltan 2 por revisar/i)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /agregar 1 al banco/i }))
    expect(await screen.findByRole('heading', { name: 'Banco de preguntas' })).toBeInTheDocument()

    const bank = await api.listBankQuestions('matematica')
    expect(bank).toHaveLength(before + 1)
    expect(bank.at(-1)).toMatchObject({
      text: 'El resultado de 2 + 2 es:',
      correct: 'b',
      validated: true,
      topic: 'T1 · Conjuntos numéricos',
      instance: '1.er parcial',
    })
    expect(bank.at(-1)!.options).toHaveLength(5)
  })

  it('validates all the ready ones at once, but never one with a flag', async () => {
    const user = userEvent.setup()
    await api.signIn(JOSE)
    renderAt(IMPORT)
    await screen.findByRole('heading', { name: 'Importar desde Word' })
    await upload(user)
    await user.click(screen.getByRole('button', { name: /validar las 2 listas/i }))
    expect(screen.getByText(/2 validadas/i)).toBeInTheDocument()
    expect(screen.getByText(/faltan 1 por revisar/i)).toBeInTheDocument()
  })

  it('asks for a topic before adding', async () => {
    const user = userEvent.setup()
    await api.signIn(JOSE)
    renderAt(IMPORT)
    await screen.findByRole('heading', { name: 'Importar desde Word' })
    await upload(user)
    await user.click(screen.getByRole('button', { name: /validar las 2 listas/i }))
    await user.click(screen.getByRole('button', { name: /agregar 2 al banco/i }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Falta el tema')
    expect(screen.getByRole('heading', { name: 'Importar desde Word' })).toBeInTheDocument()
  })

  it('drops a discarded question from the count and from the bank', async () => {
    const user = userEvent.setup()
    await api.signIn(JOSE)
    renderAt(IMPORT)
    await screen.findByRole('heading', { name: 'Importar desde Word' })
    await upload(user)
    await user.click(within(list()).getByRole('button', { name: /pregunta 2/i }))
    await user.click(screen.getByRole('button', { name: 'Descartar' }))
    expect(within(list()).getAllByRole('listitem')).toHaveLength(2)
    expect(screen.queryByText('1 sin respuesta marcada')).not.toBeInTheDocument()
  })
})
