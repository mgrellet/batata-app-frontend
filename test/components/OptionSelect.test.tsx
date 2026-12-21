import { useState } from 'react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { OptionSelect } from '@/components/OptionSelect'

const options = [
  { value: 'all', label: 'Tipo: todos' },
  { value: 'theory', label: 'Teórica' },
  { value: 'practice', label: 'Práctica' },
]

function Harness({ initial = 'all', disabled = false }: { initial?: string; disabled?: boolean }) {
  const [value, setValue] = useState(initial)
  return (
    <>
      <OptionSelect label="Tipo" value={value} onChange={setValue} options={options} disabled={disabled} />
      <output aria-label="chosen">{value}</output>
    </>
  )
}

describe('OptionSelect', () => {
  it('shows the label of the chosen option, not its value', () => {
    render(<Harness initial="theory" />)
    expect(screen.getByRole('combobox', { name: 'Tipo' })).toHaveTextContent('Teórica')
  })

  it('opens a styled list of options and chooses one', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    await user.click(screen.getByRole('combobox', { name: 'Tipo' }))

    const list = await screen.findByRole('listbox')
    expect(list.closest('[data-slot="select-content"]')).not.toBeNull() // our own popup, not the browser's
    expect(screen.getAllByRole('option')).toHaveLength(3)

    await user.click(screen.getByRole('option', { name: 'Práctica' }))
    expect(screen.getByLabelText('chosen')).toHaveTextContent('practice')
    expect(screen.getByRole('combobox', { name: 'Tipo' })).toHaveTextContent('Práctica')
  })

  it('does not open when disabled', async () => {
    const user = userEvent.setup()
    render(<Harness disabled />)
    await user.click(screen.getByRole('combobox', { name: 'Tipo' }))
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
  })

  it('still shows a value that is not in the list, instead of an empty box', () => {
    render(<Harness initial="recuperatorio" />)
    expect(screen.getByRole('combobox', { name: 'Tipo' })).toHaveTextContent('recuperatorio')
  })
})
