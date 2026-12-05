import { useQuery } from '@tanstack/react-query'
import { Columns2, ImageIcon, List, RotateCcw } from 'lucide-react'
import { useMemo } from 'react'
import { useDefaultLayout, useGroupRef } from 'react-resizable-panels'
import { AppFooter } from '@/components/app-footer'
import { B30Preview } from '@/components/b30-preview'
import { ChartSelector } from '@/components/chart-selector'
import { Segmented, type SegmentedOption } from '@/components/segmented'
import { SettingsMenu } from '@/components/settings-menu'
import { Button } from '@/components/ui/button'
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from '@/components/ui/resizable'
import { useCompactLayout } from '@/hooks/use-compact-layout'
import { useCustomCharts } from '@/hooks/use-custom-charts'
import { useSiteTheme } from '@/hooks/use-site-theme'
import { type Chart, fetchCharts } from '@/lib/api'
import { computeB30 } from '@/lib/b30'
import { cn } from '@/lib/utils'
import { useClears } from '@/stores/clears'
import { useImageOptions } from '@/stores/image-options'
import { type MobileView, useSettings, type View } from '@/stores/settings'

const REFRESH_MS = 5 * 60 * 1000
const NO_CHARTS: readonly Chart[] = []
const PANEL_GROUPS = ['horizontal', 'vertical'] as const
const panelGroupId = (orientation: (typeof PANEL_GROUPS)[number]): string =>
  `pjskb30:panels:${orientation}`
const SELECTOR_SIZE = 100 / 3
const SELECTOR_MIN = { horizontal: '360px', vertical: '20' } as const
const DEFAULT_SPLIT = { selector: SELECTOR_SIZE, preview: 100 - SELECTOR_SIZE }
const VIEWS: readonly SegmentedOption<View>[] = [
  { value: 'list', label: 'List only', icon: List },
  { value: 'both', label: 'List and image', icon: Columns2 },
  { value: 'image', label: 'Image only', icon: ImageIcon },
]
const MOBILE_VIEWS = [
  { value: 'list', label: 'Songs', icon: List },
  { value: 'image', label: 'Image', icon: ImageIcon },
] as const

export default function App() {
  useSiteTheme()
  const { data, error, refetch } = useQuery({
    queryKey: ['charts'],
    queryFn: fetchCharts,
    refetchInterval: REFRESH_MS,
    staleTime: REFRESH_MS,
  })
  const clears = useClears((s) => s.clears)
  const customCharts = useCustomCharts(data?.charts)
  const official = data?.charts ?? NO_CHARTS
  const charts = customCharts ?? NO_CHARTS
  const officialConstants = useMemo(
    () => new Map(official.map((chart) => [chart.id, chart.constant])),
    [official],
  )
  const count = useImageOptions((s) => s.count)
  const b30 = useMemo(
    () => computeB30(charts, clears, count, official),
    [charts, clears, count, official],
  )

  const layout = useSettings((s) => s.layout)
  const view = useSettings((s) => s.view)
  const updateSettings = useSettings((s) => s.update)
  const resetSettingsLayout = useSettings((s) => s.resetLayout)
  const mobileView = useSettings((s) => s.mobileView)
  const compact = useCompactLayout()
  const orientation =
    layout === 'image-left' || layout === 'image-right'
      ? 'horizontal'
      : 'vertical'
  const imageFirst = layout === 'image-left' || layout === 'image-top'
  const { defaultLayout, onLayoutChanged } = useDefaultLayout({
    id: panelGroupId(orientation),
    storage: localStorage,
  })
  const groupRef = useGroupRef()

  const resetLayout = () => {
    for (const group of PANEL_GROUPS) {
      localStorage.removeItem(`react-resizable-panels:${panelGroupId(group)}`)
    }
    resetSettingsLayout()
    groupRef.current?.setLayout(DEFAULT_SPLIT)
  }

  const list = customCharts ? (
    <ChartSelector
      charts={customCharts}
      ranks={b30.ranks}
      official={officialConstants}
    />
  ) : (
    <div className='flex h-full flex-col items-center justify-center gap-3 p-6 text-center text-sm text-muted-foreground'>
      {error ? (
        <>
          <p>{error.message}</p>
          <Button variant='outline' size='sm' onClick={() => refetch()}>
            Try again
          </Button>
        </>
      ) : (
        <p>Loading charts...</p>
      )}
    </div>
  )
  const image = <B30Preview b30={b30} />
  const selector = (
    <ResizablePanel
      id='selector'
      minSize={SELECTOR_MIN[orientation]}
      defaultSize={`${DEFAULT_SPLIT.selector}`}
    >
      {list}
    </ResizablePanel>
  )
  const preview = (
    <ResizablePanel
      id='preview'
      minSize='25'
      defaultSize={`${DEFAULT_SPLIT.preview}`}
    >
      {image}
    </ResizablePanel>
  )

  return (
    <div className='flex h-svh flex-col'>
      <header className='flex h-12 shrink-0 items-center border-b px-4'>
        <h1 className='font-semibold'>PJSK Best 30</h1>
        <div className='ml-auto flex items-center gap-2'>
          {!compact && (
            <Segmented
              value={view}
              options={VIEWS}
              onChange={(next) => updateSettings({ view: next })}
              ariaLabel='View'
            />
          )}
          {!compact && (
            <Button variant='ghost' size='sm' onClick={resetLayout}>
              <RotateCcw />
              Reset layout
            </Button>
          )}
          <SettingsMenu />
        </div>
      </header>
      {compact ? (
        <>
          <MobileViewSwitch
            value={mobileView}
            onChange={(next) => updateSettings({ mobileView: next })}
          />
          <main className='min-h-0 flex-1'>
            {mobileView === 'list' ? list : image}
          </main>
        </>
      ) : view === 'both' ? (
        <ResizablePanelGroup
          key={layout}
          groupRef={groupRef}
          orientation={orientation}
          defaultLayout={defaultLayout}
          onLayoutChanged={onLayoutChanged}
          className='min-h-0 flex-1'
        >
          {imageFirst ? preview : selector}
          <ResizableHandle withHandle />
          {imageFirst ? selector : preview}
        </ResizablePanelGroup>
      ) : (
        <main className='min-h-0 flex-1'>{view === 'list' ? list : image}</main>
      )}
      <AppFooter official={data?.charts} />
    </div>
  )
}

interface MobileViewSwitchProps {
  value: MobileView
  onChange: (view: MobileView) => void
}

function MobileViewSwitch({ value, onChange }: MobileViewSwitchProps) {
  return (
    <nav
      aria-label='View'
      className='grid shrink-0 grid-cols-2 gap-1.5 border-b p-1.5'
    >
      {MOBILE_VIEWS.map(({ value: option, label, icon: Icon }) => (
        <button
          key={option}
          type='button'
          aria-pressed={value === option}
          onClick={() => onChange(option)}
          className={cn(
            'flex h-10 items-center justify-center gap-2 rounded-md text-sm font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden',
            value === option
              ? 'bg-primary text-primary-foreground shadow-sm'
              : 'text-muted-foreground hover:bg-muted hover:text-foreground',
          )}
        >
          <Icon className='size-4' />
          {label}
        </button>
      ))}
    </nav>
  )
}
