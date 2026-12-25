import { Search } from 'lucide-react'
import type { ReactNode } from 'react'
import { useDeck } from './deck.js'
import { t } from './language.js'
import { useIsPhone } from './window.js'

/** The design system's compact PageHeader: what page this is, and only what can be done there. */
export function PageHeader({
  title,
  description,
  children,
}: {
  title: string
  description?: ReactNode
  /** Its controls. */
  children?: ReactNode
}) {
  const { search } = useDeck()
  const phone = useIsPhone()
  return (
    <header className="pds-page-header pds-page-header-compact deck-page-header">
      <div>
        <h1>{title}</h1>
        {description && <p className="pds-pattern-description">{description}</p>}
      </div>
      <div className="pds-toolbar">
        {children}
        {/* The side bar has this where there is room for one. */}
        {phone && (
          <button
            type="button"
            className="pds-button pds-icon-button"
            aria-label={t('Search or add')}
            onClick={search}
          >
            <Search aria-hidden="true" />
          </button>
        )}
      </div>
    </header>
  )
}
