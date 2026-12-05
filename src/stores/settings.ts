import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export type Layout = 'image-right' | 'image-left' | 'image-top' | 'image-bottom'
export type TitleLanguage = 'english' | 'original'
export type SiteTheme = 'system' | 'light' | 'dark'
export type View = 'both' | 'list' | 'image'
export type MobileView = 'list' | 'image'
export type ImageSection = 'layout' | 'style' | 'show' | 'animation' | 'profile'

export interface Settings {
  layout: Layout
  titleLanguage: TitleLanguage
  siteTheme: SiteTheme
  view: View
  mobileView: MobileView
  collapsed: Partial<Record<ImageSection, boolean>>
  selectSongs: boolean
}

interface SettingsState extends Settings {
  viewResets: number
  update: (patch: Partial<Settings>) => void
  setCollapsed: (section: ImageSection, collapsed: boolean) => void
  resetLayout: () => void
}

export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      layout: 'image-right',
      titleLanguage: 'english',
      siteTheme: 'system',
      view: 'both',
      mobileView: 'list',
      collapsed: {},
      selectSongs: false,
      viewResets: 0,
      update: (patch) => set(patch),
      setCollapsed: (section, collapsed) =>
        set((s) => ({ collapsed: { ...s.collapsed, [section]: collapsed } })),
      resetLayout: () =>
        set((s) => ({
          layout: 'image-right',
          view: 'both',
          mobileView: 'list',
          collapsed: {},
          viewResets: s.viewResets + 1,
        })),
    }),
    {
      name: 'pjskb30:settings',
      partialize: ({
        layout,
        titleLanguage,
        siteTheme,
        view,
        mobileView,
        collapsed,
        selectSongs,
      }) => ({
        layout,
        titleLanguage,
        siteTheme,
        view,
        mobileView,
        collapsed,
        selectSongs,
      }),
    },
  ),
)
