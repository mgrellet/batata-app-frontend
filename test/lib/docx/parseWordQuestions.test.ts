import { describe, expect, it } from 'vitest'
import { parseWordQuestions } from '@/lib/docx'
import { buildDocx, frac, math, mr, para, run, zip } from './buildDocx'

const opts = (...texts: string[]) => texts.map((t) => para(t))
const FIVE = opts('a) uno', 'b) dos', 'c) tres', 'd) cuatro', 'e) cinco')
const one = async (paras: string[], stored = false) =>
  (await parseWordQuestions(buildDocx(paras, stored))).questions[0]

describe('parseWordQuestions', () => {
  it.each(['1. Hola', '1 - Hola', '1 -Hola', '1) Hola'])('reads question numbering %s', async (line) => {
    const { questions } = await parseWordQuestions(buildDocx([para(line), ...FIVE, para('2 - Otra'), ...FIVE]))
    expect(questions.map((q) => [q.number, q.stem])).toEqual([[1, 'Hola'], [2, 'Otra']])
  })

  it.each([
    ['a )x', 'x'],
    ['c)c)x', 'x'],
    ['e) e)x', 'x'],
    ['c)480', '480'],
    ['D) x', 'x'],
  ])('reads option label %s', async (line, text) => {
    const q = await one([para('1. P'), para(line)])
    expect(q.options).toHaveLength(1)
    expect(q.options[0].text).toBe(text)
    expect(q.options[0].id).toBe(line.trim()[0].toLowerCase())
  })

  it('marks the all-bold option as correct and drops the bold', async () => {
    const q = await one([para('1. P'), para('a) uno'), para(run('b)'), run(' dos', { b: true })), ...opts('c) tres', 'd) cuatro', 'e) cinco')])
    expect(q.markedCorrect).toBe('b')
    expect(q.options[1].text).toBe('dos')
    expect(q.flags).toEqual([])
  })

  it('flags no-answer-marked when nothing is bold', async () => {
    const q = await one([para('1. P'), ...FIVE])
    expect(q.markedCorrect).toBeNull()
    expect(q.flags).toEqual(['no-answer-marked'])
  })

  it('keeps underlined words as <u>', async () => {
    const q = await one([para('1. El ', run('sujeto', { u: true }), ' va'), para('a) x ', run('y', { u: true }))])
    expect(q.stem).toBe('El <u>sujeto</u> va')
    expect(q.options[0].text).toBe('x <u>y</u>')
  })

  it('converts a fraction and an exponent to inline LaTeX', async () => {
    const sup = `<m:sSup><m:e>${mr('x')}</m:e><m:sup>${mr('2')}</m:sup></m:sSup>`
    const q = await one([para('1. Calcula ', math(frac('1', '2')), ' y ', math(sup)), para('a) ', math(`<m:rad><m:radPr><m:degHide m:val="1"/></m:radPr><m:deg/><m:e>${mr('5')}</m:e></m:rad>`))])
    expect(q.stem).toBe('Calcula $\\frac{1}{2}$ y $x^{2}$')
    expect(q.options[0].text).toBe('$\\sqrt{5}$')
    expect(q.flags).not.toContain('formula-to-review')
  })

  it('keeps the integer part of a mixed number before the fraction', async () => {
    const q = await one([para('1. ', math(mr('3') + frac('17', '111')))])
    expect(q.stem).toBe('$3\\frac{17}{111}$')
  })

  it('converts sub, delimiters, nary, func and limLow', async () => {
    const eq =
      `<m:sSub><m:e>${mr('a')}</m:e><m:sub>${mr('n')}</m:sub></m:sSub>` +
      `<m:d><m:e>${mr('x')}</m:e></m:d>` +
      `<m:nary><m:naryPr><m:chr m:val="∑"/></m:naryPr><m:sub>${mr('i=1')}</m:sub><m:sup>${mr('n')}</m:sup><m:e>${mr('i')}</m:e></m:nary>` +
      `<m:func><m:fName>${mr('sin')}</m:fName><m:e>${mr('x')}</m:e></m:func>` +
      `<m:limLow><m:e>${mr('lim')}</m:e><m:lim>${mr('x→0')}</m:lim></m:limLow>`
    const q = await one([para('1. ', math(eq))])
    expect(q.stem).toBe('$a_{n}\\left(x\\right)\\sum_{i=1}^{n} i\\sin x\\lim_{x\\to 0}$')
  })

  it('flags an unsupported m: element and keeps its text', async () => {
    const q = await one([para('1. ', math(`<m:acc><m:e>${mr('x')}</m:e></m:acc>`))])
    expect(q.stem).toBe('$x$')
    expect(q.flags).toContain('formula-to-review')
  })

  it('leaves currency, thousands and decimal commas untouched; escapes $', async () => {
    const text = 'Paga Gs 2.000.000 y $ 50 por 1,02 hectáreas, 0.153153... en 10 m'
    const q = await one([para(`1. ${text}`)])
    expect(q.stem).toBe(text.replace('$', '\\$'))
  })

  it('joins a question that continues over two paragraphs', async () => {
    const q = await one([para('1. Primera parte'), para('segunda parte'), ...FIVE])
    expect(q.stem).toBe('Primera parte\nsegunda parte')
    expect(q.options).toHaveLength(5)
  })

  it('flags options-incomplete and returns what was found', async () => {
    const q = await one([para('1. P'), ...opts('a) uno', 'b) dos', 'c) tres')])
    expect(q.options.map((o) => o.id)).toEqual(['a', 'b', 'c'])
    expect(q.flags).toContain('options-incomplete')
  })

  it('reads a stored (uncompressed) zip entry', async () => {
    const q = await one([para('1. P'), ...FIVE], true)
    expect(q.options).toHaveLength(5)
  })

  it('rejects a file that is not a zip', async () => {
    await expect(parseWordQuestions(new TextEncoder().encode('hola').buffer)).rejects.toThrow('invalid-docx')
  })

  it('rejects a zip without word/document.xml', async () => {
    await expect(parseWordQuestions(zip({ 'a.txt': 'x' }))).rejects.toThrow('invalid-docx')
  })
})
