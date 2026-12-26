import { Check, Palette, Pencil, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import type { DashboardData, DashboardInfo } from './api.js'
import { DeleteDialog, NameDialog } from './dashboard-dialogs.js'
import { Dashboard } from './dashboard.js'
import { useDeck } from './deck.js'
import { Empty } from './empty.js'
import { ClearExamplesDialog } from './examples.js'
import { t } from './language.js'
import { PageHeader } from './page-header.js'
import { datePart } from './times.js'
import { useIsPhone } from './window.js'

export function DashboardPage({
  dashboard,
  dashboards,
  hasExamples,
  editing,
  setEditing,
  onAdd,
  onTheme,
  target,
  onShown,
}: {
  dashboard: DashboardData
  dashboards: DashboardInfo[]
  hasExamples: boolean
  editing: boolean
  setEditing: (editing: boolean) => void
  onAdd: () => void
  onTheme: () => void
  /** The id of a widget to bring into view. */
  target: string | null
  onShown: () => void
}) {
  const { today } = useDeck()
  const phone = useIsPhone()
  const [open, setOpen] = useState<'name' | 'delete' | 'examples' | null>(null)
  const close = () => setOpen(null)
  return (
    <>
      {editing ? (
        <header className="deck-edit-bar">
          <h1>{t('Editing {name}', { name: dashboard.name })}</h1>
          <div className="pds-toolbar">
            <button type="button" className="pds-button pds-button-primary" onClick={onAdd}>
              <Plus aria-hidden="true" />
              {t('Add widget')}
            </button>
            <button
              type="button"
              className="pds-button pds-button-outline"
              onClick={() => setOpen('name')}
            >
              <Pencil aria-hidden="true" />
              {t('Name and icon')}
            </button>
            <button type="button" className="pds-button pds-button-outline" onClick={onTheme}>
              <Palette aria-hidden="true" />
              {t('Theme')}
            </button>
            <button type="button" className="pds-button" onClick={() => setOpen('delete')}>
              <Trash2 aria-hidden="true" />
              {t('Delete dashboard')}
            </button>
          </div>
          <p className="pds-hint">
            {t(
              phone
                ? 'Changes save as you go. Phones have a layout of their own.'
                : 'Drag a widget to move it. Changes save as you go.',
            )}
          </p>
          <div className="pds-toolbar deck-edit-done">
            <button
              type="button"
              className="pds-button pds-button-outline"
              onClick={() => setEditing(false)}
            >
              <Check aria-hidden="true" />
              {t('Done')}
            </button>
          </div>
        </header>
      ) : (
        <PageHeader
          title={dashboard.name}
          description={today && datePart(today, { weekday: 'long', day: 'numeric', month: 'long' })}
        >
          {/* An empty dashboard has a larger one in the middle. */}
          {dashboard.widgets.length > 0 && (
            <button
              type="button"
              className="pds-button pds-button-outline deck-add"
              title={t('Add widget')}
              onClick={onAdd}
            >
              <Plus aria-hidden="true" />
              <span>{t('Add widget')}</span>
            </button>
          )}
          <button
            type="button"
            className="pds-button pds-button-outline"
            title={t('Edit dashboard')}
            aria-label={t('Edit dashboard')}
            onClick={() => setEditing(true)}
          >
            <Pencil aria-hidden="true" />
            <span className="max-md:sr-only">{t('Edit')}</span>
          </button>
        </PageHeader>
      )}
      {hasExamples && (
        <div className="deck-examples">
          <p>{t('Your deck has made-up examples, to show what it can do.')}</p>
          <button
            type="button"
            className="pds-button pds-button-outline pds-button-sm"
            onClick={() => setOpen('examples')}
          >
            {t('Clear the examples')}
          </button>
        </div>
      )}
      {dashboard.widgets.length === 0 && (
        <Empty title={t('This dashboard is empty')}>
          {t(
            'Add a widget here, or ask an agent to build one. The address to give an agent is under Settings.',
          )}
        </Empty>
      )}
      {dashboard.widgets.length === 0 && !editing && (
        <button
          type="button"
          className="pds-button pds-button-primary justify-self-center"
          onClick={onAdd}
        >
          <Plus aria-hidden="true" />
          {t('Add widget')}
        </button>
      )}
      <Dashboard
        key={dashboard.id}
        widgets={dashboard.widgets}
        dashboards={dashboards}
        layout={phone ? 'phone' : 'desktop'}
        editing={editing}
        target={target}
        onShown={onShown}
      />
      {open === 'name' && <NameDialog dashboard={dashboard} onClose={close} />}
      {open === 'examples' && <ClearExamplesDialog onClose={close} />}
      {open === 'delete' && (
        <DeleteDialog dashboard={dashboard} isOnly={dashboards.length === 1} onClose={close} />
      )}
    </>
  )
}
