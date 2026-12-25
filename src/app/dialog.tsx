import { useEffect, useId, useRef, type ReactNode } from 'react'
import { t } from './language.js'

const SIZES = {
  md: '',
  lg: 'deck-dialog-lg',
  xl: 'deck-dialog-xl',
  side: 'deck-dialog-side',
  sheet: 'deck-dialog-sheet',
}

/** A modal that is open while it is on the page. Its content closes it by calling `close`. */
export function Dialog({
  title,
  size = 'md',
  onClose,
  children,
}: {
  title: string
  /** `side` stands at the edge of the window, and `sheet` at the foot of a phone's. */
  size?: keyof typeof SIZES
  onClose: () => void
  children: (close: () => void) => ReactNode
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  // Closing through the element returns keyboard focus to where it was.
  const close = () => dialog.current?.close()

  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal()
  }, [])

  return (
    <dialog
      ref={dialog}
      className={`deck-dialog ${SIZES[size]}`}
      aria-labelledby={titleId}
      onClose={(event) => {
        if (event.target === dialog.current) onClose()
      }}
    >
      <div className="grid gap-6 p-6">
        <header className="flex items-center justify-between gap-4">
          <h2 id={titleId} className="pds-dialog-title">
            {title}
          </h2>
          <button type="button" className="pds-button pds-button-sm" onClick={close}>
            {t('Close')}
          </button>
        </header>
        {children(close)}
      </div>
    </dialog>
  )
}
