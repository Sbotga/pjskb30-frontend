import {
  PanelBottom,
  PanelLeft,
  PanelRight,
  PanelTop,
  Settings2,
} from 'lucide-react'
import { type Choice, ChoiceGroup } from '@/components/choice-group'
import { Button } from '@/components/ui/button'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import { useCompactLayout } from '@/hooks/use-compact-layout'
import type { Page } from '@/lib/pages'
import {
  type Layout,
  type SiteTheme,
  type TitleLanguage,
  useSettings,
} from '@/stores/settings'

const LAYOUTS: readonly Choice<Layout>[] = [
  { value: 'image-left', label: 'Image on the left', icon: PanelLeft },
  { value: 'image-right', label: 'Image on the right', icon: PanelRight },
  { value: 'image-top', label: 'Image on top', icon: PanelTop },
  { value: 'image-bottom', label: 'Image on the bottom', icon: PanelBottom },
]
const TITLE_LANGUAGES: readonly Choice<TitleLanguage>[] = [
  { value: 'english', label: 'English' },
  { value: 'original', label: 'Original' },
]
const SITE_THEMES: readonly Choice<SiteTheme>[] = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
]

export function SettingsMenu({ page }: { page: Page }) {
  const settings = useSettings()
  const compact = useCompactLayout()
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant='ghost' size='icon' aria-label='Appearance'>
          <Settings2 />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align='end'
        collisionPadding={8}
        className='grid w-80 max-w-[calc(100vw-1rem)] gap-4'
      >
        {page === 'b30' && (
          <>
            <ChoiceGroup
              label='Layout'
              description={
                compact
                  ? 'This setting is only useful on larger screens.'
                  : undefined
              }
              disabled={compact}
              value={settings.layout}
              choices={LAYOUTS}
              onChange={(layout) => settings.update({ layout })}
            />
            <ChoiceGroup
              label='Song titles'
              value={settings.titleLanguage}
              choices={TITLE_LANGUAGES}
              onChange={(titleLanguage) => settings.update({ titleLanguage })}
            />
          </>
        )}
        <ChoiceGroup
          label='Site theme'
          value={settings.siteTheme}
          choices={SITE_THEMES}
          onChange={(siteTheme) => settings.update({ siteTheme })}
        />
      </PopoverContent>
    </Popover>
  )
}
