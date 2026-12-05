import { LocateFixed } from 'lucide-react'
import { useEffect } from 'react'
import { Button } from '@/components/ui/button'
import type { Box, CardLayout, ImageLayout } from '@/draw/b30'
import { chartTitle } from '@/lib/charts'
import { useFocus } from '@/stores/focus'
import type { TitleLanguage } from '@/stores/settings'

export function hitCard(
  layout: ImageLayout,
  x: number,
  y: number,
): CardLayout | undefined {
  const px = x * layout.width
  const py = y * layout.height
  return layout.cards.find(
    (card) =>
      px >= card.x &&
      px <= card.x + card.w &&
      py >= card.y &&
      py <= card.y + card.h,
  )
}

const place = (layout: ImageLayout, { x, y, w, h }: Box) => ({
  left: `${(x / layout.width) * 100}%`,
  top: `${(y / layout.height) * 100}%`,
  width: `${(w / layout.width) * 100}%`,
  height: `${(h / layout.height) * 100}%`,
})

interface CardHitsProps {
  layout: ImageLayout
  titleLanguage: TitleLanguage
}

export function CardHits({ layout, titleLanguage }: CardHitsProps) {
  const card = useFocus((s) => s.card)
  const selectCard = useFocus((s) => s.selectCard)

  useEffect(() => {
    if (!card) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') selectCard(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [card, selectCard])

  return (
    <div className='pointer-events-none absolute inset-0'>
      {layout.cards.map((c) => (
        <button
          key={c.entry.chart.id}
          type='button'
          aria-label={`#${c.entry.rank} ${chartTitle(c.entry.chart, titleLanguage)}`}
          aria-pressed={c.entry.chart.id === card}
          className='pointer-events-auto absolute cursor-pointer focus-visible:outline-2 focus-visible:outline-ring'
          style={place(layout, c)}
          onClick={() => selectCard(c.entry.chart.id)}
        />
      ))}
    </div>
  )
}

interface CardSelectionProps {
  layout: ImageLayout
  onJump: (id: string) => void
}

export function CardSelection({ layout, onJump }: CardSelectionProps) {
  const card = useFocus((s) => s.card)
  const selected = layout.cards.find((c) => c.entry.chart.id === card)
  if (!selected) return null
  const { radius, w, h } = selected

  return (
    <div
      key={selected.entry.chart.id}
      className='absolute animate-in duration-200 fade-in-0'
      style={{
        ...place(layout, selected),
        borderRadius: `${(radius / w) * 100}% / ${(radius / h) * 100}%`,
        boxShadow:
          '0 0 0 3px var(--color-background), 0 0 0 6px var(--color-primary), 0 0 24px 8px color-mix(in oklab, var(--color-primary) 60%, transparent), 0 0 0 100vmax rgb(0 0 0 / 0.55)',
      }}
    >
      <Button
        size='sm'
        className='pointer-events-auto absolute bottom-2 left-1/2 -translate-x-1/2 shadow-lg'
        title='Show this song in the list'
        onPointerDown={(event) => event.stopPropagation()}
        onClick={() => onJump(selected.entry.chart.id)}
      >
        <LocateFixed />
        Jump
      </Button>
    </div>
  )
}
