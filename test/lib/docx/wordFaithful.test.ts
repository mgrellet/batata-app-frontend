import katex from 'katex'
import { describe, expect, it } from 'vitest'
import { parseWordQuestions, type ParsedQuestion } from '@/lib/docx'
import { buildDocxFromXml } from './buildDocx'

// Fixture shaped like Microsoft Word 365 output, reproducing questions 1, 2, 3, 12 and 13 of the
// official exam captures in docs/exams captures/ (the "FILA 1" header is meaningless and must be ignored).
//
// CONFIDENT this is faithful to real Word:
//  - document root with many xmlns declarations and mc:Ignorable; w:rsidR/rsidRDefault/rsidP on w:p
//    and w:rsidR/rsidRPr on w:r; text split in many w:r; w:rPr with w:rFonts, w:noProof, w:lang, w:sz;
//    w:proofErr spellStart/spellEnd/gramStart/gramEnd; w:bookmarkStart/End; w:tab; trailing w:br;
//    w:lastRenderedPageBreak; w:sectPr at the end of the body; xml:space="preserve" on w:t.
//  - OMML: m:oMath inline in w:p; m:r = m:rPr? + w:rPr (Cambria Math) + m:t xml:space="preserve";
//    m:f/m:fPr/m:ctrlPr, m:d/m:dPr/(m:begChr, m:endChr, m:ctrlPr), m:sSup/m:sSupPr; "−" is U+2212;
//    Word writes ctrlPr with a w:rPr (Cambria Math, italic) inside; m:oMathPara/m:oMathParaPr/m:jc.
//  - w:u w:val="single" for underline; w:b + w:bCs for bold.
// BEST GUESS (a human with real Word should confirm):
//  - which paragraphs carry w:numPr: here the option paragraphs have a w:numPr list AND a typed
//    label, which is how the duplicated "c)c)" in the capture would arise; the literal "1 -" for the
//    question number is a guess (it could also be auto-numbering, which is NOT readable: see it.todo).
//  - "3" + fraction as a plain w:r followed by m:oMath (the task statement says so; in Word it is
//    more likely a single equation "3" + m:f).
//  - mc:AlternateContent wrapping an empty anchored drawing inside a w:r (position of the wrapper).
//  - m:d without m:begChr for default parentheses (Word omits the chr when it is the default).
//  - U+00A0 in "40 $" and the "…" vs "..." choice in the decimals.

const NS =
  'xmlns:wpc="http://schemas.microsoft.com/office/word/2010/wordprocessingCanvas" ' +
  'xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006" ' +
  'xmlns:o="urn:schemas-microsoft-com:office:office" ' +
  'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" ' +
  'xmlns:m="http://schemas.openxmlformats.org/officeDocument/2006/math" ' +
  'xmlns:v="urn:schemas-microsoft-com:vml" ' +
  'xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" ' +
  'xmlns:w10="urn:schemas-microsoft-com:office:word" ' +
  'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" ' +
  'xmlns:w14="http://schemas.microsoft.com/office/word/2010/wordml" ' +
  'xmlns:wps="http://schemas.microsoft.com/office/word/2010/wordprocessingShape" ' +
  'mc:Ignorable="w14"'

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;')
let rsid = 0
const id = () => (++rsid).toString(16).toUpperCase().padStart(8, '0')

type Fmt = { b?: boolean; u?: boolean; noProof?: boolean }
/** A Word run: rsid attributes, rFonts/lang/noProof, optional bold/underline. */
const r = (text: string, f: Fmt = {}) =>
  `<w:r w:rsidRPr="${id()}" w:rsidR="${id()}"><w:rPr>` +
  '<w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:cs="Arial"/>' +
  `${f.b ? '<w:b/><w:bCs/>' : ''}${f.noProof ? '<w:noProof/>' : ''}` +
  `${f.u ? '<w:u w:val="single"/>' : ''}<w:sz w:val="18"/><w:szCs w:val="18"/><w:lang w:val="es-AR"/></w:rPr>` +
  `<w:t xml:space="preserve">${esc(text)}</w:t></w:r>`
const tab = '<w:r><w:tab/></w:r>'
const spell = (inner: string) => `<w:proofErr w:type="spellStart"/>${inner}<w:proofErr w:type="spellEnd"/>`
const bookmark = (n: number) => `<w:bookmarkStart w:id="${n}" w:name="_Hlk${n}"/>`
const bookmarkEnd = (n: number) => `<w:bookmarkEnd w:id="${n}"/>`
const trailingBr = '<w:r><w:br/></w:r>'

/** Paragraph; `list` adds an auto-numbering w:numPr like Word's lettered list. */
const p = (parts: string[], list = false) =>
  `<w:p w:rsidR="${id()}" w:rsidRDefault="${id()}" w:rsidP="${id()}"><w:pPr>` +
  `${list ? '<w:pStyle w:val="Prrafodelista"/><w:numPr><w:ilvl w:val="0"/><w:numId w:val="3"/></w:numPr>' : ''}` +
  '<w:spacing w:after="0" w:line="240" w:lineRule="auto"/><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:cs="Arial"/><w:sz w:val="18"/></w:rPr>' +
  `</w:pPr>${parts.join('')}</w:p>`

// ---- OMML as Word writes it
const ctrl = '<m:ctrlPr><w:rPr><w:rFonts w:ascii="Cambria Math" w:hAnsi="Cambria Math"/><w:i/></w:rPr></m:ctrlPr>'
/** math run: m:rPr (sty plain for digits/operators), w:rPr Cambria Math, m:t preserve. */
const mr = (t: string, plain = false) =>
  `<m:r>${plain ? '<m:rPr><m:sty m:val="p"/></m:rPr>' : ''}<w:rPr><w:rFonts w:ascii="Cambria Math" w:hAnsi="Cambria Math"/></w:rPr><m:t xml:space="preserve">${esc(t)}</m:t></m:r>`
const f = (n: string, d: string) => `<m:f><m:fPr>${ctrl}</m:fPr><m:num>${n}</m:num><m:den>${d}</m:den></m:f>`
const d = (inner: string, chars?: [string, string]) =>
  `<m:d><m:dPr>${chars ? `<m:begChr m:val="${chars[0]}"/><m:endChr m:val="${chars[1]}"/>` : ''}${ctrl}</m:dPr><m:e>${inner}</m:e></m:d>`
const sup = (b: string, s: string) => `<m:sSup><m:sSupPr>${ctrl}</m:sSupPr><m:e>${b}</m:e><m:sup>${s}</m:sup></m:sSup>`
const om = (inner: string) => `<m:oMath>${inner}</m:oMath>`

// ---- Question 1
const q1Big = om(
  f(
    d(mr('0.244…') + mr('+') + f(mr('1'), mr('3')) + mr('+') + mr('0.22...'), ['(', ')']) +
      mr('×') +
      mr('1') +
      f(mr('1'), mr('4')),
    mr('3+0.153153…'),
  ),
)
const drawing =
  '<w:r><mc:AlternateContent><mc:Choice Requires="wps"><w:drawing><wp:anchor distT="0" distB="0" distL="114300" distR="114300" simplePos="0" relativeHeight="1" behindDoc="1" locked="0" layoutInCell="1" allowOverlap="1"><wp:simplePos x="0" y="0"/></wp:anchor></w:drawing></mc:Choice><mc:Fallback><w:pict><v:rect id="Rectangle 1" style="position:absolute" stroked="f"/></w:pict></mc:Fallback></mc:AlternateContent></w:r>'

const body = [
  p([r('FILA 1', { b: true })]),
  // Q1: bold literal "1 -", tab, split runs, proofErr, a bookmark, the big equation, trailing text
  p([
    '<w:r><w:lastRenderedPageBreak/></w:r>',
    bookmark(0),
    r('1', { b: true }),
    r(' -', { b: true }),
    tab,
    r('El valor de la '),
    spell(r('expresi')) + r('ón', { noProof: true }),
    r('\u00A0'),
    q1Big,
    r(', es:'),
    bookmarkEnd(0),
    drawing,
    trailingBr,
  ]),
  p([r('a'), r(')'), r(' '), om(f(mr('111'), mr('350')))], true),
  p([r('b) '), r('3'), om(f(mr('17'), mr('111')))], true),
  p([r('c)'), r('c)'), om(mr('1') + f(mr('111'), mr('350')))], true),
  p([r('d) d)'), om(f(mr('111'), mr('17')))], true),
  p([r('e) '), r('e) '), om(f(mr('350'), mr('111')))], true),
  // Q2: literal "2 -" without numbering, underlined misspelled "numero", NBSP before "$", options without space
  p([
    r('2', { b: true }),
    r(' - ', { b: true }),
    r('La menor suma de dinero con la que se puede comprar un '),
    spell(r('numero', { u: true })),
    r(' exacto de libros de 30 $, 40\u00A0'),
    r('$ y 80 $ cada uno es, en $:'),
  ]),
  p([r('a)'), r('\u00A0'), r('360')], true),
  p([r('b'), r(')'), r(' 600')], true),
  p([r('c)480')], true),
  p([r('d) '), r('800')], true),
  p([r('e)'), r(' 240')], true),
  // Q3: the correct option b is bold, label included; "mcd"/"mcm" carry spell-check marks only
  p([
    r('3 - ', { b: true }),
    r('El '),
    spell(r('mcd')),
    r(' de dos números es 2 y el '),
    spell(r('mcm')),
    r(' es 16. El producto de los dos números es:'),
  ]),
  p([r('a)', { b: true }), r('\u00A0'), r('64')]),
  p([r('b)', { b: true }), r('  ', { b: true }), r('32', { b: true })]),
  p([r('c)8')]),
  p([r('d)'), r(' 80')]),
  p([r('e)'), r(' 160')]),
  // Q12
  p([
    r('12', { b: true }),
    r(' -', { b: true }),
    r('El valor de '),
    om(mr('x')),
    r(' , en la ecuación '),
    om(
      d(mr('x+a')) + d(mr('x−b')) + mr('−') + d(mr('x+b')) + d(mr('x−2a')) + mr('=') + mr('b') + d(mr('a−2')) + mr('+3a'),
    ),
    r(' , es:'),
  ]),
  p([r('a) '), om(mr('a'))]),
  p([r('b) '), om(mr('1', true))]),
  p([r('c) '), om(mr('b−a'))]),
  p([r('d) '), r('3')]),
  p([r('e) '), om(mr('2b'))]),
  // Q13
  p([r('13', { b: true }), r(' -', { b: true }), r('Los números 3 y '), om(mr('−2', true)), r(' son las raíces de la ecuación:')]),
  p([r('a) '), om(sup(mr('x'), mr('2', true)) + mr('−x−6=0'))]),
  p([r('b) '), om(sup(mr('x'), mr('2', true)) + mr('−6x+1=0'))]),
  p([r('c) '), om(sup(mr('x'), mr('2', true)) + mr('+x−6=0'))]),
  p([r('d) '), om(sup(mr('x'), mr('2', true)) + mr('−5x+6=0'))]),
  p([r('e) '), om(sup(mr('x'), mr('2', true)) + mr('+6x−1=0'))]),
  '<w:sectPr w:rsidR="00000000"><w:pgSz w:w="11906" w:h="16838"/></w:sectPr>',
].join('')

const docx = () =>
  buildDocxFromXml(
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document ${NS}><w:body>${body}</w:body></w:document>`,
  )

const texts = (q: ParsedQuestion) => q.options.map((o) => o.text)

describe('parseWordQuestions on Word-shaped XML (exam FILA 1)', () => {
  const load = async () => (await parseWordQuestions(docx())).questions
  const by = async (n: number) => (await load()).find((q) => q.number === n)!

  it('finds exactly the five questions and ignores the FILA 1 header', async () => {
    const qs = await load()
    expect(qs.map((q) => q.number)).toEqual([1, 2, 3, 12, 13])
    expect(JSON.stringify(qs)).not.toContain('FILA')
    for (const q of qs) expect(q.options.map((o) => o.id)).toEqual(['a', 'b', 'c', 'd', 'e'])
  })

  it('question 1: nested fractions, parentheses, mixed numbers, duplicated labels', async () => {
    const q = await by(1)
    expect(q.stem).toBe(
      'El valor de la expresión\u00A0$\\frac{\\left(0.244\\ldots +\\frac{1}{3}+0.22...\\right)\\times 1\\frac{1}{4}}{3+0.153153\\ldots }$, es:',
    )
    expect(texts(q)).toEqual([
      '$\\frac{111}{350}$',
      '$3\\frac{17}{111}$',
      '$1\\frac{111}{350}$',
      '$\\frac{111}{17}$',
      '$\\frac{350}{111}$',
    ])
    expect(q.markedCorrect).toBeNull()
    expect(q.flags).toEqual(['no-answer-marked'])
  })

  it('question 2: escapes $, keeps NBSP and numbers, underlines, labels without space', async () => {
    const q = await by(2)
    expect(q.stem).toBe(
      'La menor suma de dinero con la que se puede comprar un <u>numero</u> exacto de libros de 30 \\$, 40\u00A0\\$ y 80 \\$ cada uno es, en \\$:',
    )
    expect(texts(q)).toEqual(['360', '600', '480', '800', '240'])
    expect(q.flags).toEqual(['no-answer-marked'])
  })

  it('question 3: the bold option is the correct one, spell-check marks are not underline', async () => {
    const q = await by(3)
    expect(q.stem).toBe('El mcd de dos números es 2 y el mcm es 16. El producto de los dos números es:')
    expect(texts(q)).toEqual(['64', '32', '8', '80', '160'])
    expect(q.markedCorrect).toBe('b')
    expect(q.flags).toEqual([])
  })

  it('question 12: inline equations with delimiters and U+2212 minus', async () => {
    const q = await by(12)
    expect(q.stem).toBe(
      'El valor de $x$ , en la ecuación $\\left(x+a\\right)\\left(x-b\\right)-\\left(x+b\\right)\\left(x-2a\\right)=b\\left(a-2\\right)+3a$ , es:',
    )
    expect(texts(q)).toEqual(['$a$', '$1$', '$b-a$', '3', '$2b$'])
  })

  it('question 13: superscripts', async () => {
    const q = await by(13)
    expect(q.stem).toBe('Los números 3 y $-2$ son las raíces de la ecuación:')
    expect(texts(q)).toEqual([
      '$x^{2}-x-6=0$',
      '$x^{2}-6x+1=0$',
      '$x^{2}+x-6=0$',
      '$x^{2}-5x+6=0$',
      '$x^{2}+6x-1=0$',
    ])
  })

  it('every produced formula renders in KaTeX with throwOnError', async () => {
    const all = (await load()).flatMap((q) => [q.stem, ...texts(q)])
    const formulas = all.flatMap((t) => Array.from(t.matchAll(/(?<!\\)\$(.+?)(?<!\\)\$/g), (m) => m[1]))
    expect(formulas.length).toBeGreaterThan(15)
    for (const latex of formulas) expect(() => katex.renderToString(latex, { throwOnError: true })).not.toThrow()
  })

  it('reads a display equation (m:oMathPara) paragraph as a continuation of the stem', async () => {
    const para = `<w:p><m:oMathPara><m:oMathParaPr><m:jc m:val="left"/></m:oMathParaPr>${om(f(mr('1'), mr('2')))}</m:oMathPara></w:p>`
    const plain = (t: string) => `<w:p>${r(t)}</w:p>`
    const xml = `<w:document ${NS}><w:body>${plain('1 - Calcula')}${para}${plain('a) x')}</w:body></w:document>`
    const [q] = (await parseWordQuestions(buildDocxFromXml(xml))).questions
    expect(q.stem).toBe('Calcula\n$\\frac{1}{2}$')
  })

  it.todo('reads labels that exist only as Word auto-numbering (w:numPr without typed text): needs numbering.xml')
})
