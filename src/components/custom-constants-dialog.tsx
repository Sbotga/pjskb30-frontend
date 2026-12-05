import { useVirtualizer } from '@tanstack/react-virtual'
import { FileSpreadsheet, SlidersHorizontal, X } from 'lucide-react'
import {
  useDeferredValue,
  useId,
  useLayoutEffect,
  useMemo,
  useState,
} from 'react'
import { toast } from 'sonner'
import { JacketThumb } from '@/components/chart-selector'
import { ImportConstantsDialog } from '@/components/import-constants-dialog'
import { PickerMessage, SearchField } from '@/components/picker-toolbar'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { useUnratedCharts } from '@/hooks/use-custom-charts'
import { useFuzzySearch } from '@/hooks/use-fuzzy-search'
import type { Chart, Difficulty, UnratedChart } from '@/lib/api'
import {
  chartTitle,
  DIFFICULTY_COLORS,
  gradientCss,
  levelLabel,
} from '@/lib/charts'
import {
  parseConstant,
  songCatalog,
  updateCustom,
} from '@/lib/custom-constants'
import { htmlLang } from '@/lib/fonts'
import { cn } from '@/lib/utils'
import {
  type CustomConstant,
  useCustomConstants,
} from '@/stores/custom-constants'
import { type TitleLanguage, useSettings } from '@/stores/settings'

const ROW_HEIGHT = 72
const STACKED_ROW_HEIGHT = 120
const STACKED_BELOW = 560
const DIFFICULTY_ORDER: Record<Difficulty, number> = {
  hard: 0,
  expert: 1,
  master: 2,
  append: 3,
}

interface CustomConstantsDialogProps {
  official: readonly Chart[] | undefined
}

export function CustomConstantsDialog({
  official,
}: CustomConstantsDialogProps) {
  const [open, setOpen] = useState(false)
  const [importing, setImporting] = useState(false)
  const [search, setSearch] = useState('')
  const [customOnly, setCustomOnly] = useState(false)
  const query = useDeferredValue(search.trim().toLowerCase())
  const customOnlyId = useId()
  const unrated = useUnratedCharts(open)
  const constants = useCustomConstants((s) => s.constants)
  const setConstants = useCustomConstants((s) => s.setConstants)
  const titleLanguage = useSettings((s) => s.titleLanguage)
  const [list, setList] = useState<HTMLDivElement | null>(null)
  const [width, setWidth] = useState(0)
  useLayoutEffect(() => {
    if (!list) return
    setWidth(list.clientWidth)
    const observer = new ResizeObserver(([entry]) =>
      setWidth(entry?.contentRect.width ?? 0),
    )
    observer.observe(list)
    return () => observer.disconnect()
  }, [list])
  const stacked = width > 0 && width < STACKED_BELOW
  const rowHeight = stacked ? STACKED_ROW_HEIGHT : ROW_HEIGHT

  const officialCharts = useMemo(
    () => new Map((official ?? []).map((chart) => [chart.id, chart])),
    [official],
  )
  const catalog = useMemo(
    () =>
      official && unrated.data
        ? songCatalog(official, unrated.data.charts)
        : undefined,
    [official, unrated.data],
  )
  const charts = useMemo(
    () =>
      [...(catalog?.values() ?? [])].sort(
        (a, b) =>
          b.song_id - a.song_id ||
          DIFFICULTY_ORDER[a.difficulty] - DIFFICULTY_ORDER[b.difficulty],
      ),
    [catalog],
  )
  const fuzzy = useFuzzySearch(query)
  const shown = useMemo(() => {
    const instant: UnratedChart[] = []
    const extra: UnratedChart[] = []
    for (const chart of charts) {
      const entry = constants[chart.id]
      if (customOnly && !entry) continue
      if (
        !query ||
        [
          chart.title,
          chart.title_original,
          entry?.name,
          `${chart.song_id}`,
        ].some((text) => text?.toLowerCase().includes(query))
      ) {
        instant.push(chart)
      } else if (fuzzy.ranks?.has(chart.song_id)) {
        extra.push(chart)
      }
    }
    const rank = (chart: UnratedChart) => fuzzy.ranks?.get(chart.song_id) ?? 0
    return [...instant, ...extra.sort((a, b) => rank(a) - rank(b))]
  }, [charts, constants, customOnly, query, fuzzy.ranks])
  const virtualizer = useVirtualizer({
    count: shown.length,
    getScrollElement: () => list,
    estimateSize: () => rowHeight,
    overscan: 6,
  })
  useLayoutEffect(() => {
    if (rowHeight) virtualizer.measure()
  }, [virtualizer, rowHeight])

  const change = (
    changes: Iterable<readonly [string, CustomConstant | null]>,
  ) =>
    setConstants(
      updateCustom(
        useCustomConstants.getState().constants,
        changes,
        officialCharts,
      ),
    )
  const count = Object.keys(constants).length

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          variant='ghost'
          size='xs'
          className='text-muted-foreground hover:text-foreground'
        >
          <SlidersHorizontal />
          Custom Constants
        </Button>
      </DialogTrigger>
      <DialogContent className='sm:max-w-2xl'>
        <DialogHeader>
          <DialogTitle>Custom Constants</DialogTitle>
          <DialogDescription>
            Set a custom constant for charts. Will be marked CUSTOM in the
            image. Can be used to give unrated charts a constant.
          </DialogDescription>
        </DialogHeader>
        <div className='flex flex-wrap items-center gap-2'>
          <SearchField
            value={search}
            onChange={setSearch}
            label='Search songs'
          />
          <label
            htmlFor={customOnlyId}
            className='flex h-8 cursor-pointer items-center gap-2 px-1 text-sm'
          >
            <Switch
              id={customOnlyId}
              size='sm'
              checked={customOnly}
              onCheckedChange={setCustomOnly}
            />
            Custom only
          </label>
        </div>
        <div className='flex flex-wrap items-center gap-2'>
          <Button
            variant='outline'
            size='sm'
            disabled={!catalog}
            onClick={() => setImporting(true)}
          >
            <FileSpreadsheet />
            Import from CSV/Spreadsheet
          </Button>
          <ClearConstantsButton
            disabled={count === 0}
            onClear={() => setConstants({})}
          />
        </div>
        <div
          ref={setList}
          className='h-[min(28rem,50svh)] overflow-y-auto rounded-md border'
        >
          {!catalog || shown.length === 0 ? (
            <PickerMessage>
              {unrated.error ? (
                <span className='grid justify-items-center gap-3'>
                  Couldn't load songs.
                  <Button
                    variant='outline'
                    size='sm'
                    onClick={() => unrated.refetch()}
                  >
                    Try again
                  </Button>
                </span>
              ) : !catalog ? (
                'Loading songs...'
              ) : customOnly && !query ? (
                'No custom constants yet'
              ) : fuzzy.searching ? (
                'Searching...'
              ) : (
                'No songs match'
              )}
            </PickerMessage>
          ) : (
            <div
              className='relative w-full'
              style={{ height: virtualizer.getTotalSize() }}
            >
              {virtualizer.getVirtualItems().map((row) => {
                const chart = shown[row.index]
                if (!chart) return null
                return (
                  <ConstantRow
                    key={chart.id}
                    chart={chart}
                    entry={constants[chart.id]}
                    official={officialCharts.get(chart.id)?.constant}
                    titleLanguage={titleLanguage}
                    top={row.start}
                    stacked={stacked}
                    onChange={(entry) => change([[chart.id, entry]])}
                  />
                )
              })}
            </div>
          )}
        </div>
        <ImportConstantsDialog
          open={importing}
          onOpenChange={setImporting}
          catalog={catalog}
          onImport={(entries) => {
            change(entries)
            toast.success(`Imported ${entries.size} custom constants`)
          }}
        />
      </DialogContent>
    </Dialog>
  )
}

function ClearConstantsButton({
  disabled,
  onClear,
}: {
  disabled: boolean
  onClear: () => void
}) {
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant='ghost' size='sm' disabled={disabled}>
          Clear all
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Clear every custom constant?</AlertDialogTitle>
          <AlertDialogDescription>
            All custom constants and names will be removed. This cannot be
            undone.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction variant='destructive' onClick={onClear}>
            Clear all
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

interface ConstantRowProps {
  chart: UnratedChart
  entry: CustomConstant | undefined
  official: number | undefined
  titleLanguage: TitleLanguage
  top: number
  stacked: boolean
  onChange: (entry: CustomConstant | null) => void
}

function ConstantRow({
  chart,
  entry,
  official,
  titleLanguage,
  top,
  stacked,
  onChange,
}: ConstantRowProps) {
  const shown: Chart = {
    ...chart,
    title: entry?.name ?? chart.title,
    constant: entry?.constant ?? official ?? chart.level,
  }
  const title = chartTitle(shown, titleLanguage)
  const label = `${title} ${levelLabel(shown)}`
  const controls = (
    <div
      className={cn('flex shrink-0 items-center gap-1', stacked && 'w-full')}
    >
      <NameInput
        value={entry?.name}
        label={`Custom name for ${label}`}
        onCommit={(name) => onChange({ ...entry, name })}
        className={stacked ? 'min-w-0 flex-1' : 'w-48'}
      />
      <ConstantInput
        value={entry?.constant}
        label={`Custom constant for ${label}`}
        onCommit={(constant) =>
          onChange({ ...entry, constant: constant ?? undefined })
        }
      />
      <Button
        variant='ghost'
        size='icon-sm'
        aria-label={`Reset custom constant and name for ${label}`}
        disabled={!entry}
        onClick={() => onChange(null)}
        className='disabled:invisible'
      >
        <X />
      </Button>
    </div>
  )
  return (
    <div
      className={cn(
        'absolute inset-x-0 flex border-b px-3',
        stacked ? 'flex-col justify-center gap-2' : 'items-center gap-3',
      )}
      style={{ top, height: stacked ? STACKED_ROW_HEIGHT : ROW_HEIGHT }}
    >
      <div
        className={cn('flex min-w-0 items-center gap-3', !stacked && 'flex-1')}
      >
        <JacketThumb chart={shown} />
        <div className='grid min-w-0 flex-1 gap-1'>
          <p
            lang={htmlLang(title)}
            title={title}
            className='truncate font-medium'
          >
            {title}
          </p>
          <div className='flex min-w-0 items-center gap-2 text-sm text-muted-foreground'>
            <span
              className='shrink-0 rounded-full px-2 py-0.5 text-xs font-bold text-white tabular-nums'
              style={{
                background: gradientCss(DIFFICULTY_COLORS[chart.difficulty]),
              }}
            >
              {levelLabel(shown, true)}
            </span>
            <span className='truncate'>
              {official === undefined
                ? 'Unrated'
                : `Official ${official.toFixed(1)}`}
            </span>
          </div>
        </div>
      </div>
      {controls}
    </div>
  )
}

interface NameInputProps {
  value: string | undefined
  label: string
  onCommit: (name: string | undefined) => void
  className: string
}

function NameInput({ value, label, onCommit, className }: NameInputProps) {
  const [draft, setDraft] = useState<string | null>(null)
  return (
    <Input
      value={draft ?? value ?? ''}
      placeholder='Custom name'
      aria-label={label}
      onChange={(event) => {
        setDraft(event.target.value)
        onCommit(event.target.value.trim() || undefined)
      }}
      onBlur={() => setDraft(null)}
      className={className}
    />
  )
}

interface ConstantInputProps {
  value: number | undefined
  label: string
  onCommit: (constant: number | null) => void
}

function ConstantInput({ value, label, onCommit }: ConstantInputProps) {
  const [draft, setDraft] = useState<string | null>(null)
  const invalid =
    draft !== null && draft.trim() !== '' && parseConstant(draft) === null
  return (
    <Input
      value={draft ?? value?.toFixed(1) ?? ''}
      inputMode='decimal'
      placeholder='Custom'
      aria-label={label}
      aria-invalid={invalid}
      onChange={(event) => {
        const next = event.target.value
        setDraft(next)
        if (!next.trim()) {
          onCommit(null)
          return
        }
        const constant = parseConstant(next)
        if (constant !== null) onCommit(constant)
      }}
      onBlur={() => setDraft(null)}
      className='w-20 shrink-0 text-right font-mono tabular-nums'
    />
  )
}
