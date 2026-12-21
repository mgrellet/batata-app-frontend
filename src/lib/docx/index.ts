import { ommlToLatex } from './omml'
import { readZipEntry } from './zip'

export type OptionId = 'a' | 'b' | 'c' | 'd' | 'e'
export type QuestionFlag = 'no-answer-marked' | 'formula-to-review' | 'options-incomplete'
export type ParsedQuestion = {
  number: number
  stem: string
  options: { id: OptionId; text: string }[]
  markedCorrect: string | null
  flags: QuestionFlag[]
}
export type ParsedDocument = { questions: ParsedQuestion[] }

// Plain text is never parsed or reformatted; the only rewrite is escaping a literal `$`.
// DOMParser comes from the environment: the browser, or jsdom (vitest's default here).

const QUESTION = /^(\d{1,3})(?:\s*[\u2013\u2014-]\s*|\s*\)\s*|\s*\.(?!\d)\s*)/
const OPTION = /^([a-e])\s*\)\s*(?:\1\s*\)\s*)?/i

/** One character of text, or one whole formula (`$...$`), with its formatting. */
type Unit = { s: string; bold: boolean | null; underline: boolean; formula: boolean }
type Paragraph = { units: Unit[]; unsupported: boolean }

const isOn = (el: Element | null | undefined, tag: string) => {
  const e = el?.getElementsByTagName(tag)[0]
  const v = e?.getAttribute('w:val')
  return !!e && v !== '0' && v !== 'false' && v !== 'none'
}

function readParagraph(p: Element): Paragraph {
  const out: Paragraph = { units: [], unsupported: false }
  const walk = (el: Element) => {
    for (const c of Array.from(el.children)) {
      if (c.tagName === 'w:r') {
        const pr = c.getElementsByTagName('w:rPr')[0]
        const bold = isOn(pr, 'w:b')
        const underline = isOn(pr, 'w:u')
        const text = Array.from(c.children)
          .map((x) => (x.tagName === 'w:t' ? (x.textContent ?? '') : x.tagName === 'w:tab' ? '\t' : ''))
          .join('')
        for (const ch of text) out.units.push({ s: ch === '$' ? '\\$' : ch, bold, underline, formula: false })
      } else if (c.tagName === 'm:oMath' || c.tagName === 'm:oMathPara') {
        const latex = ommlToLatex(c, () => (out.unsupported = true))
        if (latex) {
          // A mixed number typed as plain digits right before a fraction ("3" + 17/111) is one formula.
          let lead = ''
          if (latex.startsWith('\\frac')) {
            const digits: Unit[] = []
            for (let i = out.units.length - 1; i >= 0; i--) {
              const u = out.units[i]
              if (u.formula || u.underline || !/^\d$/.test(u.s)) break
              digits.unshift(u)
            }
            out.units.length -= digits.length
            lead = digits.map((u) => u.s).join('')
          }
          out.units.push({ s: `$${lead}${latex}$`, bold: null, underline: false, formula: true })
        }
      } else walk(c)
    }
  }
  walk(p)
  return out
}

/** Joins units into text, wrapping underlined runs in <u>. */
function render(units: Unit[]): string {
  let text = ''
  let open = false
  for (const u of units) {
    if (u.underline && !open) text += '<u>'
    if (!u.underline && open) text += '</u>'
    open = u.underline
    text += u.s
  }
  return (open ? `${text}</u>` : text).trim()
}

const plainOf = (units: Unit[]) => units.map((u) => u.s).join('')

/** Drops the first `length` characters of plain text (a label), which always sit on unit boundaries. */
function afterLabel(units: Unit[], length: number): Unit[] {
  let at = 0
  return units.filter((u) => (at += u.s.length) > length)
}

const allBold = (units: Unit[]) => {
  const known = units.filter((u) => u.bold !== null && u.s.trim() !== '')
  return known.length > 0 && known.every((u) => u.bold)
}

async function documentXml(file: ArrayBuffer): Promise<Document> {
  try {
    const bytes = await readZipEntry(file, 'word/document.xml')
    if (!bytes) throw new Error('missing document.xml')
    const doc = new DOMParser().parseFromString(new TextDecoder().decode(bytes), 'application/xml')
    if (doc.getElementsByTagName('parsererror').length > 0) throw new Error('bad xml')
    return doc
  } catch {
    throw new Error('invalid-docx')
  }
}

export async function parseWordQuestions(file: ArrayBuffer): Promise<ParsedDocument> {
  const doc = await documentXml(file)
  const questions: ParsedQuestion[] = []
  let current: ParsedQuestion | null = null
  let bold: OptionId[] = []
  let started = false // options already began for the current question

  const close = () => {
    if (!current) return
    if (current.options.length < 5) current.flags.push('options-incomplete')
    if (bold.length === 1) current.markedCorrect = bold[0]
    else current.flags.push('no-answer-marked')
    questions.push(current)
  }

  for (const p of Array.from(doc.getElementsByTagName('w:p'))) {
    const { units, unsupported } = readParagraph(p)
    const plain = plainOf(units)
    const text = plain.trimStart()
    const lead = plain.length - text.length
    const body = afterLabel(units, lead)

    const q = QUESTION.exec(text)
    const o = OPTION.exec(text)
    if (q) {
      close()
      current = { number: Number(q[1]), stem: render(afterLabel(body, q[0].length)), options: [], markedCorrect: null, flags: [] }
      bold = []
      started = false
    } else if (!current) {
      continue
    } else if (o) {
      const rest = afterLabel(body, o[0].length)
      const id = o[1].toLowerCase() as OptionId
      current.options.push({ id, text: render(rest) })
      if (allBold(rest)) bold.push(id)
      started = true
    } else if (!started && text !== '') {
      current.stem += `\n${render(body)}`
    }
    if (unsupported && current && !current.flags.includes('formula-to-review')) current.flags.push('formula-to-review')
  }
  close()
  return { questions }
}
