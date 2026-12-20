import { useState } from 'react'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { RichField } from '@/components/RichField'
import { parseRich, serializeRich } from '@/components/richText'

// jsdom has no layout, so MathLive is replaced by a trivial <math-field> that keeps `value`.
vi.mock('mathlive', () => {
  class FakeMathfield extends HTMLElement {
    static locale = ''
    static fontsDirectory: string | null = ''
    static soundsDirectory: string | null = ''
    value = ''
    mathVirtualKeyboardPolicy = ''
    connectedCallback() {
      this.tabIndex = 0
    }
  }
  if (!customElements.get('math-field')) customElements.define('math-field', FakeMathfield)
  return { MathfieldElement: FakeMathfield }
})
vi.mock('mathlive/fonts.css', () => ({}))

function Harness({
  initial,
  onValue,
  ...rest
}: {
  initial: string
  onValue?: (v: string) => void
  multiline?: boolean
  disabled?: boolean
}) {
  const [value, setValue] = useState(initial)
  return (
    <RichField
      label="Enunciado"
      value={value}
      onChange={(v) => {
        setValue(v)
        onValue?.(v)
      }}
      {...rest}
    />
  )
}

function mathFields() {
  return Array.from(document.querySelectorAll('math-field')) as (HTMLElement & { value: string })[]
}

function editFormula(el: HTMLElement & { value: string }, latex: string) {
  el.value = latex
  fireEvent.input(el)
}

describe('parseRich / serializeRich', () => {
  it.each(['', 'solo texto', '$x$', '$a$$b$', '$a$ y $b$', 'antes $\\sqrt{x}$', '$x^2$ después', 'Calculá $\\lim_{x \\to 0} x$ ya'])(
    'round trips %j',
    (v) => {
      expect(serializeRich(parseRich(v))).toBe(v)
    },
  )

  it('alternates text and formulas, starting and ending with text', () => {
    expect(parseRich('$a$$b$')).toEqual({ texts: ['', '', ''], formulas: ['a', 'b'] })
  })

  it('drops empty formulas when serializing', () => {
    expect(serializeRich({ texts: ['a', 'b'], formulas: [''] })).toBe('ab')
  })
})

describe('RichField', () => {
  it('names the segments by label, text number and formula number', async () => {
    render(<Harness initial="a $x$ b $y$ c" />)
    expect(screen.getByRole('textbox', { name: 'Enunciado' })).toHaveValue('a ')
    expect(screen.getByRole('textbox', { name: 'Enunciado (texto 2)' })).toHaveValue(' b ')
    expect(screen.getByRole('textbox', { name: 'Enunciado (texto 3)' })).toHaveValue(' c')
    await waitFor(() => expect(mathFields()).toHaveLength(2))
    expect(screen.getByLabelText('Enunciado: fórmula 1')).toBeInTheDocument()
    expect(screen.getByLabelText('Enunciado: fórmula 2')).toBeInTheDocument()
  })

  it('shows the raw latex read-only while mathlive loads, then the math-field', async () => {
    render(<Harness initial="$\sqrt{x}$" />)
    expect(screen.getByText('\\sqrt{x}')).toBeInTheDocument()
    await waitFor(() => expect(mathFields()).toHaveLength(1))
    expect(mathFields()[0].value).toBe('\\sqrt{x}')
  })

  it('never puts a math-field on the page before it has its formula', async () => {
    const valuesWhenInserted: string[] = []
    const observer = new MutationObserver((records) => {
      for (const record of records) {
        record.addedNodes.forEach((node) => {
          if (node instanceof HTMLElement && node.tagName === 'MATH-FIELD') {
            valuesWhenInserted.push((node as HTMLElement & { value: string }).value)
          }
        })
      }
    })
    observer.observe(document.body, { childList: true, subtree: true })
    render(<Harness initial="$\sqrt{x}$" />)
    await waitFor(() => expect(mathFields()).toHaveLength(1))
    await new Promise((resolve) => setTimeout(resolve, 20)) // let the observer report
    observer.disconnect()
    expect(valuesWhenInserted).toEqual(['\\sqrt{x}'])
  })

  it('listens to a math-field from the moment it is on the page', async () => {
    const onValue = vi.fn()
    const observer = new MutationObserver((records) => {
      for (const record of records) {
        record.addedNodes.forEach((node) => {
          if (node instanceof HTMLElement && node.tagName === 'MATH-FIELD') editFormula(node as never, 'x^2')
        })
      }
    })
    observer.observe(document.body, { childList: true, subtree: true })
    render(<Harness initial="a $x$ b" onValue={onValue} />)
    await waitFor(() => expect(mathFields()).toHaveLength(1))
    await new Promise((resolve) => setTimeout(resolve, 20)) // let the observer run
    observer.disconnect()
    expect(onValue).toHaveBeenLastCalledWith('a $x^2$ b')
  })

  it('calls onChange with the full string when typing in a text segment', async () => {
    const onValue = vi.fn()
    render(<Harness initial="a $x$ b" onValue={onValue} />)
    await userEvent.type(screen.getByRole('textbox', { name: 'Enunciado' }), 'Z')
    expect(onValue).toHaveBeenLastCalledWith('a Z$x$ b')
  })

  it('removes a typed dollar sign', async () => {
    const onValue = vi.fn()
    render(<Harness initial="" onValue={onValue} />)
    await userEvent.type(screen.getByRole('textbox', { name: 'Enunciado' }), 'a$b')
    expect(onValue).toHaveBeenLastCalledWith('ab')
    expect(screen.getByRole('textbox', { name: 'Enunciado' })).toHaveValue('ab')
  })

  it('inserts an empty formula at the caret of the focused text segment', async () => {
    const onValue = vi.fn()
    render(<Harness initial="HolaMundo" onValue={onValue} />)
    const input = screen.getByRole('textbox', { name: 'Enunciado' }) as HTMLInputElement
    input.focus()
    input.setSelectionRange(4, 4)
    await userEvent.click(screen.getByRole('button', { name: 'Insertar fórmula en Enunciado' }))
    await waitFor(() => expect(mathFields()).toHaveLength(1))
    expect(screen.getByRole('textbox', { name: 'Enunciado' })).toHaveValue('Hola')
    expect(screen.getByRole('textbox', { name: 'Enunciado (texto 2)' })).toHaveValue('Mundo')
    await waitFor(() => expect(document.activeElement).toBe(mathFields()[0]))
    editFormula(mathFields()[0], '\\sqrt{x}')
    expect(onValue).toHaveBeenLastCalledWith('Hola$\\sqrt{x}$Mundo')
  })

  it('inserts at the end of the last text segment when nothing was focused', async () => {
    const onValue = vi.fn()
    render(<Harness initial="a $x$ b" onValue={onValue} />)
    await userEvent.click(screen.getByRole('button', { name: 'Insertar fórmula en Enunciado' }))
    await waitFor(() => expect(mathFields()).toHaveLength(2))
    editFormula(mathFields()[1], 'y')
    expect(onValue).toHaveBeenLastCalledWith('a $x$ b$y$')
  })

  it('updates the $...$ content when a formula is edited', async () => {
    const onValue = vi.fn()
    render(<Harness initial="a $x$ b" onValue={onValue} />)
    await waitFor(() => expect(mathFields()).toHaveLength(1))
    editFormula(mathFields()[0], 'x^2')
    expect(onValue).toHaveBeenLastCalledWith('a $x^2$ b')
  })

  it('never serializes an empty formula as $$', async () => {
    const onValue = vi.fn()
    render(<Harness initial="a $x$ b" onValue={onValue} />)
    await waitFor(() => expect(mathFields()).toHaveLength(1))
    editFormula(mathFields()[0], '')
    expect(onValue).toHaveBeenLastCalledWith('a  b')
    expect(mathFields()).toHaveLength(1)
  })

  it('removes a formula and joins the surrounding text', async () => {
    const onValue = vi.fn()
    render(<Harness initial="a $x$ b $y$ c" onValue={onValue} />)
    await userEvent.click(screen.getByRole('button', { name: 'Quitar fórmula 1 de Enunciado' }))
    expect(onValue).toHaveBeenLastCalledWith('a  b $y$ c')
    await waitFor(() => expect(mathFields()).toHaveLength(1))
    expect(screen.getByRole('textbox', { name: 'Enunciado' })).toHaveValue('a  b ')
  })

  it('uses textareas when multiline', () => {
    render(<Harness initial="a" multiline />)
    expect(screen.getByRole('textbox', { name: 'Enunciado' }).tagName).toBe('TEXTAREA')
  })

  it('disables every control', async () => {
    render(<Harness initial="a $x$ b" disabled />)
    expect(screen.getByRole('textbox', { name: 'Enunciado' })).toBeDisabled()
    expect(screen.getByRole('textbox', { name: 'Enunciado (texto 2)' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Insertar fórmula en Enunciado' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Quitar fórmula 1 de Enunciado' })).toBeDisabled()
    await waitFor(() => expect(mathFields()).toHaveLength(1))
    expect(mathFields()[0]).toHaveAttribute('disabled')
  })
})
