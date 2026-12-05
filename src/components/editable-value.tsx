import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'

interface EditableValueProps {
  value: number
  min: number
  max: number
  decimals: number
  label: string
  onCommit: (value: number) => void
}

export function EditableValue({
  value,
  min,
  max,
  decimals,
  label,
  onCommit,
}: EditableValueProps) {
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState('')
  const format = (n: number): string => n.toFixed(decimals)

  const commit = () => {
    const n = Number(draft)
    if (draft.trim() && Number.isFinite(n)) {
      onCommit(Number(Math.min(max, Math.max(min, n)).toFixed(decimals)))
    }
    setOpen(false)
  }

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        if (next) setDraft(format(value))
        setOpen(next)
      }}
    >
      <PopoverTrigger asChild>
        <button
          type='button'
          aria-label={`Edit ${label}`}
          className='-mx-1.5 rounded-sm bg-background px-1.5 py-px text-foreground tabular-nums ring-1 ring-border outline-none ring-inset hover:ring-primary focus-visible:ring-ring'
        >
          {format(value)}
        </button>
      </PopoverTrigger>
      <PopoverContent
        align='start'
        className='flex w-auto items-center gap-2 p-2'
      >
        <Input
          type='number'
          inputMode='decimal'
          aria-label={label}
          min={min}
          max={max}
          step={10 ** -decimals}
          value={draft}
          autoFocus
          onFocus={(e) => e.currentTarget.select()}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') commit()
          }}
          className='w-24'
        />
        <span className='text-xs whitespace-nowrap text-muted-foreground'>
          {format(min)}–{format(max)}
        </span>
        <Button size='sm' onClick={commit}>
          OK
        </Button>
      </PopoverContent>
    </Popover>
  )
}
