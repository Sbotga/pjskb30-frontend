import type { LucideIcon } from 'lucide-react'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { cn } from '@/lib/utils'

export interface SegmentedOption<T extends string | number> {
  value: T
  label: string
  icon?: LucideIcon
  title?: string
  disabled?: boolean
}

const GRID_COLUMNS = {
  2: 'grid grid-cols-2',
  3: 'grid grid-cols-3',
  4: 'grid grid-cols-4',
} as const

export type SegmentedColumns = keyof typeof GRID_COLUMNS

interface SegmentedProps<T extends string | number> {
  value: T
  options: readonly SegmentedOption<T>[]
  onChange: (value: T) => void
  ariaLabel: string
  stretch?: boolean
  disabled?: boolean
  columns?: SegmentedColumns
}

export function Segmented<T extends string | number>({
  value,
  options,
  onChange,
  ariaLabel,
  stretch = false,
  disabled = false,
  columns,
}: SegmentedProps<T>) {
  return (
    <ToggleGroup
      type='single'
      variant='outline'
      spacing={columns ? 1 : 0}
      aria-label={ariaLabel}
      disabled={disabled}
      value={String(value)}
      onValueChange={(next) => {
        const option = options.find((o) => String(o.value) === next)
        if (option) onChange(option.value)
      }}
      className={cn(
        'max-w-full',
        columns ? cn('w-full', GRID_COLUMNS[columns]) : 'flex-wrap',
        stretch && 'w-full',
      )}
    >
      {options.map(
        ({ value: optionValue, label, icon: Icon, title, disabled: off }) => (
          <ToggleGroupItem
            key={optionValue}
            value={String(optionValue)}
            disabled={disabled || off}
            aria-label={label}
            title={title ?? label}
            className={cn(
              'text-muted-foreground group-data-[spacing=0]/toggle-group:px-3 data-[state=on]:font-semibold data-[state=on]:text-foreground',
              stretch && 'flex-1',
              columns && 'w-full min-w-0',
            )}
          >
            {Icon ? <Icon /> : label}
          </ToggleGroupItem>
        ),
      )}
    </ToggleGroup>
  )
}
