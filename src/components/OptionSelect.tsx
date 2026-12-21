import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { cn } from '@/lib/utils'

export type Choice = { value: string; label: string }

/**
 * A dropdown with our own styled list, in place of the browser's native one (which cannot be
 * styled and opens in odd places on a phone). The values are plain strings; never use ''.
 */
export function OptionSelect({
  label,
  value,
  onChange,
  options,
  disabled,
  className,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  options: Choice[]
  disabled?: boolean
  className?: string
}) {
  return (
    <Select items={options} value={value} onValueChange={(next) => next !== null && onChange(next)} disabled={disabled}>
      <SelectTrigger
        aria-label={label}
        className={cn(
          'w-full min-w-0 rounded-md bg-card px-3 text-base focus-visible:ring-ring data-[size=default]:h-(--ei-control-height) md:text-sm',
          className,
        )}
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent alignItemWithTrigger={false} className="rounded-md p-1">
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value} className="rounded-sm py-2.5 text-sm">
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
