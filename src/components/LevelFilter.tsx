import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import type { Level } from '@/lib/standings'
import type { ComponentProps } from 'react'

const levelLabel: Record<Level, string> = {
  outstanding: 'Destacado',
  'on-track': 'En camino',
  'needs-support': 'Necesita apoyo',
}

const levelTone: Record<Level, ComponentProps<typeof Badge>['variant']> = {
  outstanding: 'success',
  'on-track': 'warning',
  'needs-support': 'danger',
}

export const LevelBadge = ({ level }: { level: Level }) => <Badge variant={levelTone[level]}>{levelLabel[level]}</Badge>

const filters: { value: Level | 'all'; label: string }[] = [
  { value: 'all', label: 'Todos' },
  { value: 'needs-support', label: 'Necesitan apoyo' },
  { value: 'on-track', label: 'En camino' },
  { value: 'outstanding', label: 'Destacados' },
]

export function LevelFilter({ value, onChange }: { value: Level | 'all'; onChange: (next: Level | 'all') => void }) {
  return (
    <div role="group" aria-label="Filtrar por nivel" className="flex flex-wrap gap-2">
      {filters.map((f) => (
        <Button
          key={f.value}
          type="button"
          size="sm"
          variant={value === f.value ? 'default' : 'outline'}
          aria-pressed={value === f.value}
          onClick={() => onChange(f.value)}
        >
          {f.label}
        </Button>
      ))}
    </div>
  )
}
