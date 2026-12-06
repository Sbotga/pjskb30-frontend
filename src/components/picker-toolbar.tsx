import { Search } from 'lucide-react'
import type { ReactNode } from 'react'
import { Segmented, type SegmentedOption } from '@/components/segmented'
import { Input } from '@/components/ui/input'
import type { Region } from '@/lib/api'

const SERVERS: readonly SegmentedOption<Region>[] = [
  { value: 'en', label: 'EN' },
  { value: 'jp', label: 'JP' },
]

export const INSERT_SERVERS: readonly SegmentedOption<Region>[] = [
  { value: 'en', label: 'EN' },
  { value: 'jp', label: 'JP' },
  { value: 'cn', label: 'CN' },
  { value: 'tw', label: 'TW' },
  { value: 'kr', label: 'KR' },
]

export function ServerSwitch({
  value,
  onChange,
  options = SERVERS,
}: {
  value: Region
  onChange: (region: Region) => void
  options?: readonly SegmentedOption<Region>[]
}) {
  return (
    <Segmented
      value={value}
      options={options}
      onChange={onChange}
      ariaLabel='Server'
    />
  )
}

export function SearchField({
  value,
  onChange,
  label,
}: {
  value: string
  onChange: (value: string) => void
  label: string
}) {
  return (
    <div className='relative min-w-40 flex-1'>
      <Search className='pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground' />
      <Input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={`${label}...`}
        className='pl-8'
        aria-label={label}
      />
    </div>
  )
}

export function PickerMessage({ children }: { children: ReactNode }) {
  return (
    <p className='grid h-full place-items-center px-6 text-center text-sm text-muted-foreground'>
      {children}
    </p>
  )
}
