import { useId } from 'react'
import { EditableValue } from '@/components/editable-value'
import { FilterField, FilterPanel } from '@/components/list-toolbar'
import { Segmented, type SegmentedOption } from '@/components/segmented'
import { Checkbox } from '@/components/ui/checkbox'
import { Slider } from '@/components/ui/slider'
import type { Difficulty, Region } from '@/lib/api'
import { DIFFICULTY_LABEL } from '@/lib/charts'
import { cn } from '@/lib/utils'
import {
  type DifficultyFilter,
  isFiltered,
  SERVERS,
  type SelectionFilter,
  type SortKey,
  useFilters,
} from '@/stores/filters'

const DIFFICULTIES: readonly Difficulty[] = [
  'append',
  'master',
  'expert',
  'hard',
]

const DIFFICULTY_OPTIONS: readonly SegmentedOption<DifficultyFilter>[] = [
  { value: 'all', label: 'All' },
  ...DIFFICULTIES.map((d) => ({ value: d, label: DIFFICULTY_LABEL[d] })),
]
const SELECTION_OPTIONS: readonly SegmentedOption<SelectionFilter>[] = [
  { value: 'all', label: 'All' },
  { value: 'selected', label: 'Selected' },
  { value: 'unselected', label: 'Unselected' },
  { value: 'ap', label: 'AP' },
  { value: 'fc', label: 'FC' },
  { value: 'non-ap', label: 'Non-AP' },
]

const SERVER_LABELS: Record<Region, string> = {
  en: 'EN',
  jp: 'JP',
  cn: 'CN',
  tw: 'TW',
  kr: 'KR',
}

interface ServerCheckboxesProps {
  value: readonly Region[]
  onChange: (servers: Region[]) => void
}

function ServerCheckboxes({ value, onChange }: ServerCheckboxesProps) {
  const id = useId()
  return (
    <fieldset className='flex flex-wrap items-center gap-x-5 gap-y-2'>
      <legend className='sr-only'>Server</legend>
      {SERVERS.map((server) => {
        const checked = value.includes(server)
        const locked = checked && value.length === 1
        return (
          <div key={server} className='flex items-center gap-2'>
            <Checkbox
              id={`${id}-${server}`}
              checked={checked}
              disabled={locked}
              onCheckedChange={(next) =>
                onChange(
                  SERVERS.filter((s) =>
                    s === server ? next === true : value.includes(s),
                  ),
                )
              }
            />
            <label
              htmlFor={`${id}-${server}`}
              className={cn('text-sm', locked && 'cursor-default')}
            >
              {SERVER_LABELS[server]}
            </label>
          </div>
        )
      })}
    </fieldset>
  )
}

export const SORT_OPTIONS: readonly { value: SortKey; label: string }[] = [
  { value: 'constant', label: 'Constant' },
  { value: 'title', label: 'Title' },
]

export function ChartFilterPanel({
  bounds: [lowest, highest],
}: {
  bounds: readonly [number, number]
}) {
  const filters = useFilters()
  const low = Math.min(Math.max(filters.constantMin ?? lowest, lowest), highest)
  const high = Math.max(Math.min(filters.constantMax ?? highest, highest), low)

  const setRange = (min: number, max: number) =>
    filters.update({
      constantMin: min <= lowest ? null : Number(min.toFixed(1)),
      constantMax: max >= highest ? null : Number(max.toFixed(1)),
    })

  return (
    <FilterPanel active={isFiltered(filters)} onClear={filters.clearFilters}>
      <FilterField label='Difficulty'>
        <Segmented
          value={filters.difficulty}
          options={DIFFICULTY_OPTIONS}
          onChange={(difficulty) => filters.update({ difficulty })}
          ariaLabel='Difficulty'
          columns={3}
        />
      </FilterField>
      <FilterField label='Server'>
        <ServerCheckboxes
          value={filters.servers}
          onChange={(servers) => filters.update({ servers })}
        />
      </FilterField>
      <FilterField label='Selection'>
        <Segmented
          value={filters.selection}
          options={SELECTION_OPTIONS}
          onChange={(selection) => filters.update({ selection })}
          ariaLabel='Selection'
          columns={3}
        />
      </FilterField>
      <FilterField
        label={
          <>
            Constant:{' '}
            <EditableValue
              value={low}
              min={lowest}
              max={highest}
              decimals={1}
              label='Minimum constant'
              onCommit={(n) => setRange(Math.min(n, high), high)}
            />{' '}
            –{' '}
            <EditableValue
              value={high}
              min={lowest}
              max={highest}
              decimals={1}
              label='Maximum constant'
              onCommit={(n) => setRange(low, Math.max(n, low))}
            />
          </>
        }
      >
        <div className='flex h-9 items-center'>
          <Slider
            min={lowest}
            max={highest}
            step={0.1}
            minStepsBetweenThumbs={0}
            value={[low, high]}
            onValueChange={([min = lowest, max = highest]) =>
              setRange(min, max)
            }
            aria-label='Constant range'
          />
        </div>
      </FilterField>
    </FilterPanel>
  )
}
