import { useState, type FormEvent } from 'react'
import type { IconName } from '../shared/icons.js'
import { ErrorMessage, useAction } from './action.js'
import { runCommand, type DashboardData, type DashboardInfo } from './api.js'
import { useDeck } from './deck.js'
import { Dialog } from './dialog.js'
import { Field } from './fields.js'
import { plural, t } from './language.js'
import { IconSelect } from './page-icon.js'

export function DeleteDialog({
  dashboard: { id, version, name, widgets },
  isOnly,
  onClose,
}: {
  dashboard: DashboardData
  isOnly: boolean
  onClose: () => void
}) {
  // Deleting it can leave only one, which must not change what this says as it closes.
  const [refused] = useState(isOnly)
  const { refresh } = useDeck()
  const { busy, error, run } = useAction()

  const remove = (close: () => void) =>
    run(async () => {
      await runCommand('dashboard_edit', { action: 'delete', id, version })
      window.location.hash = ''
      close()
      await refresh()
    })

  return (
    <Dialog title={t('Delete {name}?', { name })} onClose={onClose}>
      {(close) =>
        refused ? (
          <p>
            {t(
              'This is your only dashboard, and a deck needs at least one. Add another first, then you can delete this.',
            )}
          </p>
        ) : (
          <div className="grid gap-4">
            <p>
              {widgets.length === 0
                ? t('The dashboard will move to the trash. You can put it back from History.')
                : plural(
                    widgets.length,
                    'The dashboard and its widget will move to the trash. You can put it back from History.',
                    'The dashboard and its {count} widgets will move to the trash. You can put it back from History.',
                  )}
            </p>
            <p className="pds-hint">
              {t('Your notes, tasks, habits, events, pictures and tracked items are kept.')}
            </p>
            <ErrorMessage error={error} />
            <div className="flex flex-wrap gap-2">
              <button type="button" className="pds-button pds-button-outline" onClick={close}>
                {t('Cancel')}
              </button>
              <button
                type="button"
                className="pds-button pds-button-destructive"
                disabled={busy}
                onClick={() => void remove(close)}
              >
                {t(busy ? 'Deleting…' : 'Delete dashboard')}
              </button>
            </div>
          </div>
        )
      }
    </Dialog>
  )
}

/** Adds a dashboard, or changes the name and icon of one. */
export function NameDialog({
  dashboard: opened,
  onClose,
}: {
  dashboard: DashboardInfo | undefined
  onClose: () => void
}) {
  // The version being renamed stays fixed, so a change made meanwhile is noticed when saving.
  const [dashboard] = useState(opened)
  const [name, setName] = useState(dashboard?.name ?? '')
  const [icon, setIcon] = useState<IconName | null>(dashboard?.icon ?? null)
  const { refresh } = useDeck()
  const { busy, error, run } = useAction()

  function submit(event: FormEvent, close: () => void) {
    event.preventDefault()
    if (name === dashboard?.name && icon === (dashboard.icon ?? null)) return close()
    void run(async () => {
      if (dashboard) {
        const { id, version } = dashboard
        await runCommand('dashboard_edit', { action: 'update', id, version, name, icon })
        await refresh()
      } else {
        const added = await runCommand<{ dashboard: DashboardInfo }>('dashboard_edit', {
          action: 'add',
          name,
          icon,
        })
        await refresh()
        window.location.hash = added.dashboard.id
      }
      close()
    })
  }

  return (
    <Dialog title={t(dashboard ? 'Name and icon' : 'Add a dashboard')} onClose={onClose}>
      {(close) => (
        <form onSubmit={(event) => submit(event, close)} className="grid gap-4">
          <div className="grid gap-2">
            <label htmlFor="dashboard-name" className="pds-label">
              {t('Name')}
            </label>
            <input
              id="dashboard-name"
              className="pds-input"
              required
              maxLength={50}
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          </div>
          <Field label={t('Icon')}>
            {(id) => <IconSelect id={id} value={icon} onChange={setIcon} />}
          </Field>
          <ErrorMessage error={error} />
          <button
            type="submit"
            className="pds-button pds-button-primary justify-self-start"
            disabled={busy}
          >
            {busy ? t('Saving…') : t(dashboard ? 'Save' : 'Add dashboard')}
          </button>
        </form>
      )}
    </Dialog>
  )
}
