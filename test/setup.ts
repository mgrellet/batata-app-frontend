import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach, vi } from 'vitest'

// jsdom has no layout, so every test gets a trivial <math-field> in place of MathLive.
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

afterEach(() => {
  cleanup()
  localStorage.clear()
})
