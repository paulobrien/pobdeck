import { ArrowLeft, X } from 'lucide-react'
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
  onBack,
  tools,
  onClose,
  children,
}: {
  title: string
  /** `side` stands at the edge of the window, and `sheet` at the foot of a phone's. */
  size?: keyof typeof SIZES
  /** Shows a button beside the title that goes a step back. */
  onBack?: (() => void) | undefined
  /** Beside the title of a wide one. */
  tools?: ReactNode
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

  // A wide one is as tall as the window allows, and its parts scroll by themselves.
  const wide = size === 'lg' || size === 'xl'

  return (
    <dialog
      ref={dialog}
      className={`deck-dialog ${SIZES[size]}`}
      aria-labelledby={titleId}
      onClose={(event) => {
        if (event.target === dialog.current) onClose()
      }}
    >
      <div className={wide ? 'deck-dialog-frame' : 'grid gap-6 p-6'}>
        <header className="flex items-center justify-between gap-4">
          {onBack && (
            <button
              type="button"
              className="pds-button pds-icon-button"
              aria-label={t('Back')}
              title={t('Back')}
              onClick={onBack}
            >
              <ArrowLeft aria-hidden="true" />
            </button>
          )}
          <h2 id={titleId} className="pds-dialog-title">
            {title}
          </h2>
          {tools}
          <button
            type="button"
            className={`pds-button ${wide ? 'pds-icon-button' : 'pds-button-sm'}`}
            aria-label={t('Close')}
            title={wide ? t('Close') : undefined}
            onClick={close}
          >
            {wide ? <X aria-hidden="true" /> : t('Close')}
          </button>
        </header>
        {children(close)}
      </div>
    </dialog>
  )
}
