import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { MathText } from '@/components/MathText'

describe('MathText', () => {
  it('renders the text around a formula as plain text and the formula with KaTeX', () => {
    const { container } = render(<MathText text={'Calculá $\\frac{x^2 - 4}{x - 2}$ ahora'} />)
    expect(container).toHaveTextContent('Calculá')
    expect(container).toHaveTextContent('ahora')
    expect(container.querySelector('.katex')).not.toBeNull()
  })

  it('renders text without formulas untouched', () => {
    render(<MathText text="Verdadero o falso" />)
    expect(screen.getByText('Verdadero o falso')).toBeInTheDocument()
  })

  it('never turns text written by a teacher into HTML', () => {
    const { container } = render(<MathText text={'<img src=x onerror=alert(1)> $a<b$'} />)
    expect(container.querySelector('img')).toBeNull()
    expect(container).toHaveTextContent('<img src=x onerror=alert(1)>')
  })

  it('does not crash on a malformed formula', () => {
    const { container } = render(<MathText text={'Mal escrita: $\\frac{1$'} />)
    expect(container).toHaveTextContent('Mal escrita')
  })

  it('shows an empty slot of the formula editor as a box, not as a red error', () => {
    // MathLive writes the slots the teacher has not filled yet as \placeholder{}.
    const { container } = render(<MathText text={'$\\sqrt{\\placeholder{}}$ y $\\frac{\\placeholder[a]{}}{2}$'} />)
    expect(container.querySelector('.katex-error')).toBeNull()
    expect(container).not.toHaveTextContent('placeholder')
  })
})
