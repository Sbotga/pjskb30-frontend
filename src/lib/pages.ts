import type { MouseEvent } from 'react'
import { useSyncExternalStore } from 'react'

export type Page = 'b30' | 'profile'

export const PAGE_PATHS: Record<Page, string> = {
  b30: '/',
  profile: '/profile',
}

export const PAGE_TITLES: Record<Page, string> = {
  b30: 'PJSK Best 30',
  profile: 'Profile - PJSK Best 30',
}

const pageOf = (pathname: string): Page =>
  pathname.replace(/\/+$/, '') === PAGE_PATHS.profile ? 'profile' : 'b30'

const subscribe = (onChange: () => void): (() => void) => {
  window.addEventListener('popstate', onChange)
  return () => window.removeEventListener('popstate', onChange)
}

export const usePage = (): Page =>
  useSyncExternalStore(subscribe, () => pageOf(window.location.pathname))

export function followPageLink(
  event: MouseEvent<HTMLAnchorElement>,
  page: Page,
): void {
  if (
    event.button !== 0 ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey
  ) {
    return
  }
  event.preventDefault()
  if (pageOf(window.location.pathname) === page) return
  window.history.pushState(null, '', PAGE_PATHS[page])
  window.dispatchEvent(new PopStateEvent('popstate'))
}
