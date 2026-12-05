import { ArrowDown, Funnel } from 'lucide-react'
import type { ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { cn } from '@/lib/utils'
import type { SortDir } from '@/stores/filters'

export interface SortSpec<T extends string> {
  value: T
  options: readonly { value: T; label: string }[]
  onChange: (value: T) => void
  dir: SortDir
  onToggleDir: () => void
}

export function SortControl<T extends string>({
  value,
  options,
  onChange,
  dir,
  onToggleDir,
}: SortSpec<T>) {
  return (
    <div className='flex min-w-42 flex-[0_1_14rem] gap-2'>
      <Select
        value={value}
        onValueChange={(next) => {
          const option = options.find((o) => o.value === next)
          if (option) onChange(option.value)
        }}
      >
        <SelectTrigger aria-label='Sort by' className='w-full min-w-0 flex-1'>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Button
        variant='outline'
        size='icon'
        className='text-muted-foreground'
        aria-label={dir === 'asc' ? 'Ascending' : 'Descending'}
        title={dir === 'asc' ? 'Ascending' : 'Descending'}
        onClick={onToggleDir}
      >
        <ArrowDown
          className={cn(
            'transition-transform',
            dir === 'asc' && '-scale-y-100',
          )}
        />
      </Button>
    </div>
  )
}

interface ListToolbarProps<T extends string> {
  search: string
  onSearch: (value: string) => void
  placeholder: string
  sort: SortSpec<T>
  filter: { open: boolean; onToggle: () => void; active: boolean }
}

export function ListToolbar<T extends string>({
  search,
  onSearch,
  placeholder,
  sort,
  filter,
}: ListToolbarProps<T>) {
  return (
    <div className='flex flex-wrap items-center gap-2'>
      <Input
        type='search'
        value={search}
        onChange={(e) => onSearch(e.target.value)}
        placeholder={placeholder}
        className='min-w-0 flex-[1_1_15rem]'
      />
      <SortControl {...sort} />
      <Button
        variant='outline'
        aria-expanded={filter.open}
        onClick={filter.onToggle}
        className={cn(
          filter.open && 'border-primary',
          filter.active &&
            'border-primary bg-primary/10 hover:bg-primary/15 [&_svg]:fill-primary/30 [&_svg]:text-primary',
        )}
      >
        <Funnel />
        Filter
      </Button>
    </div>
  )
}

interface FilterPanelProps {
  active: boolean
  onClear: () => void
  children: ReactNode
}

export function FilterPanel({ active, onClear, children }: FilterPanelProps) {
  return (
    <div className='flex flex-col gap-4 rounded-lg border bg-card p-4 animate-in fade-in-0 slide-in-from-top-1 duration-150'>
      <div className='grid grid-cols-[repeat(auto-fit,minmax(min(15rem,100%),1fr))] gap-4'>
        {children}
      </div>
      {active && (
        <div className='flex justify-end'>
          <Button variant='secondary' size='sm' onClick={onClear}>
            Clear filters
          </Button>
        </div>
      )}
    </div>
  )
}

interface FilterFieldProps {
  label: ReactNode
  description?: ReactNode
  children: ReactNode
}

export function FilterField({
  label,
  description,
  children,
}: FilterFieldProps) {
  return (
    <div className='flex min-w-0 flex-col gap-1.5'>
      <span className='text-xs font-semibold text-muted-foreground'>
        {label}
      </span>
      {children}
      {description && (
        <p className='text-xs text-muted-foreground'>{description}</p>
      )}
    </div>
  )
}

export function NoResults({ onClear }: { onClear?: () => void }) {
  return (
    <div className='flex flex-col items-start gap-2 p-3 text-sm text-muted-foreground'>
      <p>No matches</p>
      {onClear && (
        <Button variant='secondary' size='sm' onClick={onClear}>
          Clear filters
        </Button>
      )}
    </div>
  )
}
