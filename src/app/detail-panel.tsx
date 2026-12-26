import { X } from 'lucide-react'
import { useEffect, useId, useRef, type KeyboardEvent, type ReactNode } from 'react'
import { t } from './language.js'
import { useMedia } from './window.js'

/** Whether there is room to show one thing beside the list it came from. Else use a dialog. */
export const useHasPanel = () => useMedia('(min-width: 75rem)')

/** A page with room at its side for a panel. Without one, the content has the whole width. */
export const BesidePanel = ({ children, panel }: { children: ReactNode; panel: ReactNode }) => (
  <div className="deck-beside" data-panel={panel ? true : undefined}>
    <div className="grid min-w-0 content-start gap-4">{children}</div>
    {panel}
  </div>
)

/**
 * The design system's DetailPanel. The list stays in use beside it. Give it the id of what it shows
 * as its key.
 */
export function DetailPanel({
  title,
  onClose,
  children,
}: {
  title: string
  onClose: () => void
  children: ReactNode
}) {
  const id = useId()
  const panel = useRef<HTMLElement>(null)
  useEffect(() => {
    const element = panel.current!
    const opener = document.activeElement
    element.focus({ preventScroll: true })
    return () => {
      // Something else chosen from the list already has the keyboard.
      if (!element.contains(document.activeElement) && document.activeElement !== document.body)
        return
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true })
    }
  }, [])

  function onKeyDown(event: KeyboardEvent) {
    if (event.key !== 'Escape' || event.defaultPrevented) return
    if (panel.current!.querySelector(':popover-open, dialog[open]')) return
    onClose()
  }
  return (
    <aside
      ref={panel}
      tabIndex={-1}
      className="pds-card pds-card-lg pds-detail-panel deck-panel-beside"
      aria-labelledby={id}
      onKeyDown={onKeyDown}
    >
      <header className="pds-detail-panel-header">
        <h2 id={id} className="pds-card-title">
          {title}
        </h2>
        <button
          type="button"
          className="pds-button pds-button-sm pds-icon-button"
          aria-label={t('Close')}
          title={t('Close')}
          onClick={onClose}
        >
          <X aria-hidden="true" />
        </button>
      </header>
      {children}
    </aside>
  )
}
