import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { SigmaIcon, XIcon } from 'lucide-react'
import { parseRich, serializeRich, type Rich } from '@/components/richText'

type MathfieldModule = typeof import('mathlive')
type MathfieldLike = HTMLElement & { value: string; mathVirtualKeyboardPolicy: string }

let mathliveLoad: Promise<void> | undefined
/** Loaded on first use so MathLive stays out of the main bundle. Fonts come from the bundle (Vite rewrites the CSS urls). */
function loadMathlive(): Promise<void> {
  mathliveLoad ??= Promise.all([import('mathlive'), import('mathlive/fonts.css')]).then(
    ([mod]: [MathfieldModule, unknown]) => {
      const { MathfieldElement } = mod
      MathfieldElement.fontsDirectory = null
      MathfieldElement.soundsDirectory = null
      MathfieldElement.locale = 'es'
    },
  )
  mathliveLoad.catch(() => {
    mathliveLoad = undefined
  })
  return mathliveLoad
}

const MathField = 'math-field' as unknown as React.ElementType

const textClass =
  'min-w-24 flex-1 resize-none rounded-xl border border-input bg-card px-3 py-2 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-60'
const chipClass =
  'inline-flex items-center gap-1 rounded-lg border border-input bg-muted/40 px-2 py-1 text-lg'

function FormulaField({
  latex,
  label,
  disabled,
  autoFocus,
  onFocused,
  onChange,
}: {
  latex: string
  label: string
  disabled?: boolean
  autoFocus: boolean
  onFocused: () => void
  onChange: (latex: string) => void
}) {
  const ref = useRef<MathfieldLike | null>(null)
  const onChangeRef = useRef(onChange)
  useEffect(() => {
    onChangeRef.current = onChange
  })
  // Layout effect: the field is wired as soon as it exists, so an early edit is never lost.
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    el.mathVirtualKeyboardPolicy = 'auto'
    const handler = () => onChangeRef.current(el.value)
    el.addEventListener('input', handler)
    return () => el.removeEventListener('input', handler)
  }, [])
  // Layout effect: the field must already hold its formula when it first appears on the page.
  useLayoutEffect(() => {
    const el = ref.current
    if (el && el.value !== latex) el.value = latex
  }, [latex])
  useEffect(() => {
    if (!autoFocus) return
    ref.current?.focus()
    onFocused()
  }, [autoFocus, onFocused])
  return (
    <MathField
      ref={ref}
      aria-label={label}
      disabled={disabled}
      className="min-w-6 bg-transparent outline-none"
    />
  )
}

export function RichField({
  label,
  value,
  onChange,
  multiline = false,
  disabled = false,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  multiline?: boolean
  disabled?: boolean
}) {
  const [rich, setRich] = useState<Rich>(() => parseRich(value))
  // The value changed from outside (not an echo of our own edit): re-parse it.
  if (value !== serializeRich(rich)) setRich(parseRich(value))

  const [ready, setReady] = useState(false)
  const [focusFormula, setFocusFormula] = useState<number | null>(null)
  const textRefs = useRef<(HTMLInputElement | HTMLTextAreaElement | null)[]>([])
  const lastText = useRef<number | null>(null)

  const needsMathlive = rich.formulas.length > 0
  useEffect(() => {
    if (!needsMathlive) return
    let live = true
    loadMathlive().then(
      () => live && setReady(true),
      () => {},
    )
    return () => {
      live = false
    }
  }, [needsMathlive])

  const clearFocus = useCallback(() => setFocusFormula(null), [])

  function commit(next: Rich) {
    setRich(next)
    onChange(serializeRich(next))
  }

  function setText(i: number, text: string) {
    const texts = rich.texts.slice()
    texts[i] = text.replaceAll('$', '')
    commit({ ...rich, texts })
  }

  function setFormula(i: number, latex: string) {
    const formulas = rich.formulas.slice()
    formulas[i] = latex
    commit({ ...rich, formulas })
  }

  function removeFormula(i: number) {
    const texts = rich.texts.slice()
    texts.splice(i, 2, rich.texts[i] + rich.texts[i + 1])
    const formulas = rich.formulas.slice()
    formulas.splice(i, 1)
    commit({ texts, formulas })
  }

  function insertFormula() {
    void loadMathlive().then(() => setReady(true), () => {})
    const i = Math.min(lastText.current ?? rich.texts.length - 1, rich.texts.length - 1)
    const text = rich.texts[i]
    const caret = lastText.current === null ? text.length : (textRefs.current[i]?.selectionStart ?? text.length)
    const texts = rich.texts.slice()
    texts.splice(i, 1, text.slice(0, caret), text.slice(caret))
    const formulas = rich.formulas.slice()
    formulas.splice(i, 0, '')
    commit({ texts, formulas })
    setFocusFormula(i)
  }

  const row: React.ReactNode[] = []
  rich.texts.forEach((text, i) => {
    const textLabel = i === 0 ? label : `${label} (texto ${i + 1})`
    const common = {
      'aria-label': textLabel,
      value: text,
      disabled,
      className: textClass,
      onFocus: () => {
        lastText.current = i
      },
      onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
        setText(i, e.target.value),
    }
    const setRef = (el: HTMLInputElement | HTMLTextAreaElement | null) => {
      textRefs.current[i] = el
    }
    row.push(
      multiline ? (
        <textarea
          key={`t${i}`}
          ref={setRef}
          rows={text.split('\n').length}
          {...common}
        />
      ) : (
        <input key={`t${i}`} ref={setRef} type="text" {...common} />
      ),
    )
    if (i < rich.formulas.length) {
      const n = i + 1
      row.push(
        <span key={`f${i}`} className={chipClass}>
          {ready ? (
            <FormulaField
              latex={rich.formulas[i]}
              label={`${label}: fórmula ${n}`}
              disabled={disabled}
              autoFocus={focusFormula === i}
              onFocused={clearFocus}
              onChange={(latex) => setFormula(i, latex)}
            />
          ) : (
            <span>{rich.formulas[i]}</span>
          )}
          <button
            type="button"
            aria-label={`Quitar fórmula ${n} de ${label}`}
            disabled={disabled}
            onClick={() => removeFormula(i)}
            className="rounded p-0.5 text-muted-foreground hover:text-foreground disabled:opacity-60"
          >
            <XIcon className="size-3.5" />
          </button>
        </span>,
      )
    }
  })

  return (
    <div className="flex flex-col items-start gap-2">
      <div className="flex w-full flex-wrap items-center gap-2">{row}</div>
      <button
        type="button"
        aria-label={`Insertar fórmula en ${label}`}
        disabled={disabled}
        onClick={insertFormula}
        className="inline-flex items-center gap-1 rounded-lg border border-input bg-card px-3 py-1 text-sm font-medium hover:bg-muted/40 disabled:opacity-60"
      >
        <SigmaIcon className="size-4" />
        Fórmula
      </button>
    </div>
  )
}
