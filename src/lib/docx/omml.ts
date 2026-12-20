// Word equations (OMML) to LaTeX. Unknown m: elements keep their text and are reported.

const SYMBOLS: Record<string, string> = {
  '×': '\\times ', '·': '\\cdot ', '÷': '\\div ', '−': '-', '±': '\\pm ', '≤': '\\le ', '≥': '\\ge ',
  '≠': '\\ne ', '≈': '\\approx ', '→': '\\to ', '∞': '\\infty ', π: '\\pi ', '…': '\\ldots ',
  '%': '\\%', '&': '\\&', '#': '\\#', _: '\\_',
}
const NARY: Record<string, string> = { '∑': '\\sum', '∏': '\\prod', '∫': '\\int', '∬': '\\iint', '∮': '\\oint' }
const FUNCTIONS = new Set(['sin', 'cos', 'tan', 'cot', 'sec', 'csc', 'log', 'ln', 'lim', 'exp', 'max', 'min'])
const ESCAPED_DELIMS: Record<string, string> = { '{': '\\{', '}': '\\}' }
// Containers and property elements we handle by recursing or ignoring.
const PASS_THROUGH = new Set(['oMath', 'oMathPara', 'e', 'num', 'den', 'sup', 'sub', 'deg', 'lim', 'fName'])

const kids = (el: Element) => Array.from(el.children)
const child = (el: Element, name: string) => kids(el).find((c) => c.localName === name)
const attr = (el: Element | undefined, name: string) => el?.getAttribute(`m:${name}`) ?? undefined

export function ommlToLatex(root: Element, onUnsupported: () => void): string {
  const group = (el: Element | undefined) => `{${el ? seq(el) : ''}}`
  const seq = (el: Element): string => kids(el).map(node).join('')
  // A one-character base needs no braces: x^{2}, not {x}^{2}.
  const base = (el: Element | undefined) => (el && seq(el).length === 1 ? seq(el) : group(el))

  function node(el: Element): string {
    switch (el.localName) {
      case 'r': {
        const text = Array.from(el.getElementsByTagName('m:t')).map((t) => t.textContent ?? '').join('')
        return Array.from(text, (ch) => SYMBOLS[ch] ?? ch).join('')
      }
      case 'f':
        return `\\frac${group(child(el, 'num'))}${group(child(el, 'den'))}`
      case 'sSup':
        return `${base(child(el, 'e'))}^${group(child(el, 'sup'))}`
      case 'sSub':
        return `${base(child(el, 'e'))}_${group(child(el, 'sub'))}`
      case 'sSubSup':
        return `${base(child(el, 'e'))}_${group(child(el, 'sub'))}^${group(child(el, 'sup'))}`
      case 'rad': {
        const deg = child(el, 'deg')
        const hidden = attr(child(el, 'radPr')?.querySelector('degHide') ?? undefined, 'val')
        const hasDeg = deg && seq(deg).trim() !== '' && hidden !== '1' && hidden !== 'on'
        return `\\sqrt${hasDeg ? `[${seq(deg)}]` : ''}${group(child(el, 'e'))}`
      }
      case 'd': {
        const pr = child(el, 'dPr')
        const chr = (n: string, d: string) => attr(child(pr ?? el, n), 'val') ?? d
        const open = chr('begChr', '(')
        const close = chr('endChr', ')')
        const sep = chr('sepChr', ',')
        const body = kids(el).filter((c) => c.localName === 'e').map(seq).join(sep)
        const delim = (c: string) => (c === '' ? '.' : (ESCAPED_DELIMS[c] ?? c))
        return `\\left${delim(open)}${body}\\right${delim(close)}`
      }
      case 'nary': {
        const op = NARY[attr(child(child(el, 'naryPr') ?? el, 'chr'), 'val') ?? '∫'] ?? '\\int'
        const lower = child(el, 'sub') && seq(child(el, 'sub')!) !== '' ? `_${group(child(el, 'sub'))}` : ''
        const upper = child(el, 'sup') && seq(child(el, 'sup')!) !== '' ? `^${group(child(el, 'sup'))}` : ''
        return `${op}${lower}${upper} ${seq(child(el, 'e') ?? el)}`
      }
      case 'func': {
        const name = child(el, 'fName') ? seq(child(el, 'fName')!) : ''
        return `${FUNCTIONS.has(name) ? `\\${name}` : name} ${seq(child(el, 'e') ?? el)}`
      }
      case 'limLow': {
        const base = child(el, 'e') ? seq(child(el, 'e')!) : ''
        return `${FUNCTIONS.has(base) ? `\\${base}` : `{${base}}`}_${group(child(el, 'lim'))}`
      }
      default:
        if (el.localName.endsWith('Pr')) return ''
        if (!PASS_THROUGH.has(el.localName)) onUnsupported()
        return seq(el)
    }
  }
  return node(root).trim()
}
