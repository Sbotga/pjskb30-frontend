import { useVirtualizer } from '@tanstack/react-virtual'
import { LoaderCircle, Music } from 'lucide-react'
import {
  memo,
  useDeferredValue,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { ChartFilterPanel, SORT_OPTIONS } from '@/components/chart-filters'
import { ListToolbar, NoResults } from '@/components/list-toolbar'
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
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { useElementWidth } from '@/hooks/use-element-width'
import { useFuzzySearch } from '@/hooks/use-fuzzy-search'
import { type Chart, jacketUrl } from '@/lib/api'
import {
  chartTitle,
  DIFFICULTY_COLORS,
  gradientCss,
  levelLabel,
} from '@/lib/charts'
import { matchesFilters, matchesQuery, sortCharts } from '@/lib/filtering'
import { htmlLang } from '@/lib/fonts'
import { jacketSize } from '@/lib/jackets'
import { cn } from '@/lib/utils'
import { isClear, useClears } from '@/stores/clears'
import { isFiltered, useFilters } from '@/stores/filters'
import { useFocus } from '@/stores/focus'
import { type TitleLanguage, useSettings } from '@/stores/settings'

const ROW_HEIGHT = 76
const STACKED_ROW_HEIGHT = 102
const STACKED_BELOW = 540
const SCROLL_KEYS = new Set([
  'ArrowUp',
  'ArrowDown',
  'PageUp',
  'PageDown',
  'Home',
  'End',
  ' ',
])

interface ChartSelectorProps {
  charts: readonly Chart[]
  ranks: ReadonlyMap<string, number>
  official: ReadonlyMap<string, number>
}

export function ChartSelector({ charts, ranks, official }: ChartSelectorProps) {
  const [search, setSearch] = useState('')
  const [filterOpen, setFilterOpen] = useState(false)
  const filters = useFilters()
  const clears = useClears((s) => s.clears)
  const titleLanguage = useSettings((s) => s.titleLanguage)
  const query = useDeferredValue(search.trim().toLowerCase())
  const filtered = isFiltered(filters)

  const bounds = useMemo((): readonly [number, number] => {
    const constants = charts.map((c) => c.constant)
    return constants.length
      ? [Math.min(...constants), Math.max(...constants)]
      : [0, 0]
  }, [charts])

  const counts = useMemo(() => {
    let fc = 0
    let ap = 0
    for (const chart of charts) {
      const clear = clears[chart.id]
      if (clear === 'fc') fc++
      else if (clear === 'ap') ap++
    }
    return { fc, ap }
  }, [charts, clears])

  const {
    difficulty,
    selection,
    constantMin,
    constantMax,
    servers,
    sortKey,
    sortDir,
    clearFilters,
  } = filters
  const fuzzy = useFuzzySearch(query)
  const shown = useMemo(() => {
    const active = { difficulty, selection, constantMin, constantMax, servers }
    const instant: Chart[] = []
    const extra: Chart[] = []
    for (const chart of charts) {
      if (!matchesFilters(chart, active, clears)) continue
      if (matchesQuery(chart, query)) instant.push(chart)
      else if (fuzzy.ranks?.has(chart.song_id)) extra.push(chart)
    }
    const rank = (chart: Chart) => fuzzy.ranks?.get(chart.song_id) ?? 0
    return [
      ...sortCharts(instant, sortKey, sortDir, titleLanguage),
      ...sortCharts(extra, sortKey, sortDir, titleLanguage).sort(
        (a, b) => rank(a) - rank(b),
      ),
    ]
  }, [
    fuzzy.ranks,
    charts,
    difficulty,
    selection,
    constantMin,
    constantMax,
    servers,
    sortKey,
    sortDir,
    clears,
    query,
    titleLanguage,
  ])

  const scrollRef = useRef<HTMLDivElement>(null)
  const width = useElementWidth(scrollRef)
  const stacked = width > 0 && width < STACKED_BELOW
  const rowHeight = stacked ? STACKED_ROW_HEIGHT : ROW_HEIGHT
  const virtualizer = useVirtualizer({
    count: shown.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => rowHeight,
    overscan: 6,
  })
  useLayoutEffect(() => {
    if (rowHeight) virtualizer.measure()
  }, [rowHeight, virtualizer])

  const pending = useFocus((s) => s.pending)
  const highlight = useFocus((s) => s.highlight)
  const jumped = useFocus((s) => s.jumped)
  const clearHighlight = useFocus((s) => s.clearHighlight)

  useEffect(() => {
    if (!pending) return
    const index = shown.findIndex((chart) => chart.id === pending)
    if (index < 0) {
      if (search || filtered) {
        setSearch('')
        clearFilters()
      }
      if (search || query || filtered) return
      jumped()
      return
    }
    virtualizer.scrollToIndex(index, { align: 'center' })
    jumped()
  }, [
    pending,
    shown,
    search,
    query,
    filtered,
    clearFilters,
    jumped,
    virtualizer,
  ])

  useEffect(() => {
    if (!highlight || pending) return
    const clear = () => clearHighlight()
    const onKey = (event: KeyboardEvent) => {
      if (SCROLL_KEYS.has(event.key)) clear()
    }
    const passive = { capture: true, passive: true }
    window.addEventListener('pointerdown', clear, true)
    window.addEventListener('wheel', clear, passive)
    window.addEventListener('touchmove', clear, passive)
    window.addEventListener('keydown', onKey, true)
    return () => {
      window.removeEventListener('pointerdown', clear, true)
      window.removeEventListener('wheel', clear, passive)
      window.removeEventListener('touchmove', clear, passive)
      window.removeEventListener('keydown', onKey, true)
    }
  }, [highlight, pending, clearHighlight])

  return (
    <div className='flex h-full flex-col'>
      <div className='grid gap-3 border-b p-3'>
        <ListToolbar
          search={search}
          onSearch={setSearch}
          placeholder='Search songs...'
          sort={{
            value: sortKey,
            options: SORT_OPTIONS,
            onChange: filters.setSortKey,
            dir: sortDir,
            onToggleDir: filters.toggleSortDir,
          }}
          filter={{
            open: filterOpen,
            onToggle: () => setFilterOpen((open) => !open),
            active: filtered,
          }}
        />
        {filterOpen && <ChartFilterPanel bounds={bounds} />}
        <div className='flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-sm text-muted-foreground'>
          <p className='tabular-nums'>
            {shown.length.toLocaleString()} total, {counts.fc.toLocaleString()}{' '}
            FC, {counts.ap.toLocaleString()} AP
            {fuzzy.searching && (
              <span className='ml-2 inline-flex items-center gap-1 text-xs'>
                <LoaderCircle className='size-3 animate-spin' />
                Searching...
              </span>
            )}
          </p>
          <ClearSelectionsButton disabled={counts.fc + counts.ap === 0} />
        </div>
      </div>
      <div ref={scrollRef} className='min-h-0 flex-1 overflow-y-auto'>
        {shown.length === 0 && fuzzy.searching ? (
          <p className='p-3 text-sm text-muted-foreground'>Searching...</p>
        ) : shown.length === 0 ? (
          <NoResults onClear={filtered ? filters.clearFilters : undefined} />
        ) : (
          <div
            className='relative w-full'
            style={{ height: virtualizer.getTotalSize() }}
          >
            {virtualizer.getVirtualItems().map((item) => {
              const chart = shown[item.index]
              return (
                <ChartRow
                  key={chart.id}
                  chart={chart}
                  rank={ranks.get(chart.id)}
                  official={official.get(chart.id)}
                  titleLanguage={titleLanguage}
                  top={item.start}
                  stacked={stacked}
                />
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}

function ClearSelectionsButton({ disabled }: { disabled: boolean }) {
  const reset = useClears((s) => s.reset)
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant='ghost' size='xs' disabled={disabled}>
          Clear selections
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Clear every selection?</AlertDialogTitle>
          <AlertDialogDescription>
            This removes all your FC and AP selections. It can't be undone.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction variant='destructive' onClick={reset}>
            Clear all
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

interface ChartRowProps {
  chart: Chart
  rank: number | undefined
  official: number | undefined
  titleLanguage: TitleLanguage
  top: number
  stacked: boolean
}

const ChartRow = memo(function ChartRow({
  chart,
  rank,
  official,
  titleLanguage,
  top,
  stacked,
}: ChartRowProps) {
  const highlighted = useFocus((s) => s.highlight === chart.id)
  const title = chartTitle(chart, titleLanguage)
  const subtitle =
    titleLanguage === 'original' ? chart.title : chart.title_original
  const titles = (
    <div className='min-w-0'>
      <p lang={htmlLang(title)} title={title} className='truncate font-medium'>
        {title}
      </p>
      {subtitle && subtitle !== title && (
        <p
          lang={htmlLang(subtitle)}
          title={subtitle}
          className='truncate text-sm text-muted-foreground'
        >
          {subtitle}
        </p>
      )}
    </div>
  )
  const details = (
    <>
      {rank !== undefined && (
        <span className='shrink-0 text-sm font-semibold text-muted-foreground tabular-nums'>
          #{rank}
        </span>
      )}
      <span
        className='box-content w-[10ch] shrink-0 rounded-full px-2.5 py-0.5 text-center text-xs font-bold text-white tabular-nums'
        style={{ background: gradientCss(DIFFICULTY_COLORS[chart.difficulty]) }}
      >
        {levelLabel(chart, true)}
      </span>
      {official === chart.constant ? (
        <span className='w-11 shrink-0 text-right font-mono tabular-nums'>
          {chart.constant.toFixed(1)}
        </span>
      ) : (
        <span
          title={
            official === undefined
              ? 'Unrated'
              : `Official ${official.toFixed(1)}`
          }
          className='grid w-11 shrink-0 justify-items-end text-primary'
        >
          <span className='font-mono tabular-nums'>
            {chart.constant.toFixed(1)}
          </span>
          <span className='text-[0.6rem] leading-none font-bold tracking-wide'>
            CUSTOM
          </span>
        </span>
      )}
    </>
  )

  return (
    <div
      className={cn(
        'absolute inset-x-0 top-0 flex items-center gap-3 border-b px-3',
        rank !== undefined && 'bg-primary/5',
        highlighted &&
          'z-10 animate-[jump-flash_1.2s_ease-out] bg-primary/20 ring-2 ring-primary ring-inset',
      )}
      style={{
        height: stacked ? STACKED_ROW_HEIGHT : ROW_HEIGHT,
        transform: `translateY(${top}px)`,
      }}
    >
      {highlighted && (
        <span className='absolute inset-y-0 left-0 w-1.5 bg-primary' />
      )}
      <JacketThumb key={chart.song_id} chart={chart} />
      {stacked ? (
        <div className='flex min-w-0 flex-1 flex-col gap-1.5'>
          {titles}
          <div className='flex items-center gap-2'>
            {details}
            <ClearToggle chart={chart} size='sm' className='ml-auto' />
          </div>
        </div>
      ) : (
        <>
          <div className='min-w-0 flex-1'>{titles}</div>
          {details}
          <ClearToggle chart={chart} />
        </>
      )}
    </div>
  )
})

function ClearToggle({
  chart,
  size = 'default',
  className,
}: {
  chart: Chart
  size?: 'sm' | 'default'
  className?: string
}) {
  const clear = useClears((s) => s.clears[chart.id])
  const setClear = useClears((s) => s.setClear)
  return (
    <ToggleGroup
      type='single'
      variant='outline'
      size={size}
      aria-label='Selection'
      value={clear ?? ''}
      onValueChange={(value) =>
        setClear(chart.id, isClear(value) ? value : null)
      }
      className={cn('shrink-0', className)}
    >
      <ToggleGroupItem
        value='fc'
        className='data-[state=on]:bg-[#fe83fe] data-[state=on]:text-white'
      >
        FC
      </ToggleGroupItem>
      <ToggleGroupItem
        value='ap'
        className='data-[state=on]:bg-linear-135 data-[state=on]:from-[#ff8eff] data-[state=on]:to-[#00e3c7] data-[state=on]:text-white'
      >
        AP
      </ToggleGroupItem>
    </ToggleGroup>
  )
}

// matches the size-14 box below
const THUMB_PIXELS = 56

export function JacketThumb({ chart }: { chart: Chart }) {
  const [failed, setFailed] = useState(false)
  if (chart.jacket_url && !failed) {
    return (
      <img
        src={jacketUrl(
          chart.song_id,
          jacketSize(THUMB_PIXELS * window.devicePixelRatio),
        )}
        alt=''
        loading='lazy'
        decoding='async'
        onError={() => setFailed(true)}
        className='size-14 shrink-0 rounded-md bg-muted object-cover'
      />
    )
  }
  return (
    <div className='flex size-14 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground'>
      <Music className='size-5' />
    </div>
  )
}
