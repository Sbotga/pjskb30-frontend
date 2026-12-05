import { type ReactNode, useId } from 'react'
import { Slider } from '@/components/ui/slider'
import { Switch } from '@/components/ui/switch'
import { cn } from '@/lib/utils'

interface SliderFieldProps {
  label: string
  value: number
  min: number
  max: number
  step: number
  disabled: boolean
  format: (value: number) => string
  onChange: (value: number) => void
}

export function SliderField({
  label,
  value,
  min,
  max,
  step,
  disabled,
  format,
  onChange,
}: SliderFieldProps) {
  return (
    <div className='grid gap-2'>
      <div
        className={cn(
          'flex items-center justify-between text-sm',
          disabled && 'text-muted-foreground',
        )}
      >
        <span>{label}</span>
        <span className='tabular-nums'>{format(value)}</span>
      </div>
      <Slider
        aria-label={label}
        disabled={disabled}
        min={min}
        max={max}
        step={step}
        value={[value]}
        onValueChange={([next]) => onChange(next)}
      />
    </div>
  )
}

export function Nested({ children }: { children: ReactNode }) {
  return <div className='ml-1.5 grid gap-2 border-l pl-3'>{children}</div>
}

interface LabelledSwitchProps {
  label: string
  checked: boolean
  disabled?: boolean
  onChange: (checked: boolean) => void
}

export function LabelledSwitch({
  label,
  checked,
  disabled = false,
  onChange,
}: LabelledSwitchProps) {
  const id = useId()
  return (
    <div className='flex items-center justify-between gap-3'>
      <label
        htmlFor={id}
        className={cn('text-sm', disabled && 'text-muted-foreground')}
      >
        {label}
      </label>
      <Switch
        id={id}
        checked={checked}
        disabled={disabled}
        onCheckedChange={onChange}
      />
    </div>
  )
}
