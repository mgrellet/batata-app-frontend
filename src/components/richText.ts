export type Rich = { texts: string[]; formulas: string[] }

/** Same grammar as MathText: even indexes plain text, odd indexes LaTeX between single dollars. */
export function parseRich(value: string): Rich {
  const parts = value.split(/\$([^$]+)\$/)
  return {
    texts: parts.filter((_, i) => i % 2 === 0),
    formulas: parts.filter((_, i) => i % 2 === 1),
  }
}

/** Empty formulas are dropped so `$$` never reaches the value. */
export function serializeRich({ texts, formulas }: Rich): string {
  return texts
    .map((text, i) => {
      const latex = formulas[i]
      return text + (latex !== undefined && latex.trim() !== '' ? `$${latex}$` : '')
    })
    .join('')
}
