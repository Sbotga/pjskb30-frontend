import { FilterField } from '@/components/list-toolbar'
import {
  Segmented,
  type SegmentedColumns,
  type SegmentedOption,
} from '@/components/segmented'

export type Choice<T extends string | number> = SegmentedOption<T>

interface ChoiceGroupProps<T extends string | number> {
  label: string
  description?: string
  disabled?: boolean
  columns?: SegmentedColumns
  value: T
  choices: readonly Choice<T>[]
  onChange: (value: T) => void
}

export function ChoiceGroup<T extends string | number>({
  label,
  description,
  disabled,
  columns,
  value,
  choices,
  onChange,
}: ChoiceGroupProps<T>) {
  return (
    <FilterField label={label} description={description}>
      <Segmented
        value={value}
        options={choices}
        onChange={onChange}
        ariaLabel={label}
        disabled={disabled}
        columns={columns}
        stretch
      />
    </FilterField>
  )
}
