import { useCallback, useSyncExternalStore } from 'react'

function onHashChange(notify: () => void) {
  window.addEventListener('hashchange', notify)
  return () => window.removeEventListener('hashchange', notify)
}

/** The part of the address after `#`, which names the dashboard or page being shown. */
export const useHash = () => useSyncExternalStore(onHashChange, () => window.location.hash.slice(1))

/** Whether a media query matches, kept up to date. */
export function useMedia(query: string): boolean {
  const subscribe = useCallback(
    (notify: () => void) => {
      const list = window.matchMedia(query)
      list.addEventListener('change', notify)
      return () => list.removeEventListener('change', notify)
    },
    [query],
  )
  return useSyncExternalStore(subscribe, () => window.matchMedia(query).matches)
}

/** Matches the width at which dashboard.css changes layout. */
export const useIsPhone = () => useMedia('not all and (min-width: 48rem)')

const SIGNS = ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart'] as const

/** Calls back whenever somebody does something on the page. */
export function onUse(callback: () => void): () => void {
  for (const sign of SIGNS) window.addEventListener(sign, callback, { passive: true })
  return () => {
    for (const sign of SIGNS) window.removeEventListener(sign, callback)
  }
}
