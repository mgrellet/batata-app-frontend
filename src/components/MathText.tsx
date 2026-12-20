import katex from 'katex'
import 'katex/dist/katex.min.css'

/**
 * Text with LaTeX between $...$. Only KaTeX's own output is inserted as HTML; the text around
 * the formulas is rendered as plain React text, so teacher-written text cannot inject markup.
 */
export function MathText({ text, className }: { text: string; className?: string }) {
  const parts = text.split(/\$([^$]+)\$/)
  return (
    <span className={className}>
      {parts.map((part, i) =>
        i % 2 === 0 ? (
          part
        ) : (
          <span
            key={i}
            dangerouslySetInnerHTML={{
              __html: katex.renderToString(part, { throwOnError: false, trust: false }),
            }}
          />
        ),
      )}
    </span>
  )
}
