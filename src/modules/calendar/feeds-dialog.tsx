import { rich, t, translate } from '../../app/language.js'
import { useState, type FormEvent, type ReactNode } from 'react'
import { ErrorMessage, useAction } from '../../app/action.js'
import { runCommand } from '../../app/api.js'
import { useDeck } from '../../app/deck.js'
import { Dialog } from '../../app/dialog.js'
import { ColourSelect, ColourLabel, Field } from '../../app/fields.js'
import { formatTime } from '../../app/format.js'
import type { LabelColour } from '../../shared/colours.js'
import type { Feed } from './events.js'

export function FeedsDialog({
  feeds,
  choices,
  onClose,
}: {
  feeds: Feed[]
  /** Which calendars to show, where the page has no room for that. */
  choices?: ReactNode
  onClose: () => void
}) {
  return (
    <Dialog title={t('Other calendars')} onClose={onClose}>
      {() => (
        <div className="grid gap-6">
          {choices}
          {feeds.length > 0 && (
            <ul className="grid gap-3">
              {feeds.map((feed) => (
                <FeedItem key={feed.id} feed={feed} />
              ))}
            </ul>
          )}
          <AddFeed />
        </div>
      )}
    </Dialog>
  )
}

function useFeedEdit() {
  const { refresh } = useDeck()
  const { busy, error, run } = useAction()
  const edit = (input: object, then?: () => void) =>
    void run(async () => {
      await runCommand('calendar_feed_edit', input)
      await refresh()
      then?.()
    })
  return { busy, error, edit }
}

function FeedItem({ feed }: { feed: Feed }) {
  const { busy, error, edit } = useFeedEdit()
  const { id, version, name, colour, checkedAt } = feed
  return (
    <li className="deck-panel grid gap-3">
      <ColourLabel colour={colour}>{name}</ColourLabel>
      <p className="pds-hint">{t('Last checked {time}', { time: formatTime(checkedAt) })}</p>
      <ErrorMessage error={error ?? (feed.error && translate(feed.error))} />
      <div className="flex flex-wrap items-center gap-2">
        <span>
          <ColourSelect
            aria-label={t('Colour of {name}', { name })}
            value={colour}
            onChange={(colour) => edit({ action: 'update', id, version, colour })}
          />
        </span>
        <button
          type="button"
          className="pds-button pds-button-sm pds-button-outline"
          disabled={busy}
          onClick={() => edit({ action: 'refresh', id })}
        >
          {t(busy ? 'Checking…' : 'Check now')}
        </button>
        <button
          type="button"
          className="pds-button pds-button-sm"
          aria-label={t('Stop following {name}', { name })}
          disabled={busy}
          onClick={() => edit({ action: 'delete', id, version })}
        >
          {t('Stop following')}
        </button>
      </div>
    </li>
  )
}

function AddFeed() {
  const { busy, error, edit } = useFeedEdit()
  const [name, setName] = useState('')
  const [url, setUrl] = useState('')
  const [colour, setColour] = useState<LabelColour>('teal')

  function submit(event: FormEvent) {
    event.preventDefault()
    edit({ action: 'add', name, url, colour }, () => {
      setName('')
      setUrl('')
    })
  }

  return (
    <form onSubmit={submit} className="grid gap-4">
      <h3 className="pds-card-title">{t('Follow a calendar')}</h3>
      <Field label={t('Name')}>
        {(id) => (
          <input
            id={id}
            className="pds-input"
            required
            maxLength={50}
            placeholder={t('Such as Work')}
            value={name}
            onChange={({ target }) => setName(target.value)}
          />
        )}
      </Field>
      <Field label={t('Private iCal address')}>
        {(id) => (
          <input
            id={id}
            className="pds-input"
            required
            maxLength={2000}
            inputMode="url"
            autoComplete="off"
            placeholder="https://"
            value={url}
            onChange={({ target }) => setUrl(target.value)}
          />
        )}
      </Field>
      <Field label={t('Colour')}>
        {(id) => <ColourSelect id={id} value={colour} onChange={setColour} />}
      </Field>
      <details>
        <summary className="deck-summary">{t('Where to find the address')}</summary>
        <ul className="grid gap-2 pt-3">
          <li>
            {rich(
              '{app}: open the calendar’s settings on a computer, and copy “Secret address in iCal format”.',
              { app: <strong>Google Calendar</strong> },
            )}
          </li>
          <li>
            {rich(
              '{app}: in Settings, open Calendar, then Shared calendars. Publish the calendar and copy the ICS link. Your employer may not allow this for a work calendar.',
              { app: <strong>Outlook</strong> },
            )}
          </li>
        </ul>
      </details>
      <p className="pds-hint">
        {t(
          'Anyone with this address can read the calendar, so the deck never shows it again or gives it to agents. Agents can read the events.',
        )}
      </p>
      <ErrorMessage error={error} />
      <button
        type="submit"
        className="pds-button pds-button-primary justify-self-start"
        disabled={busy}
      >
        {t(busy ? 'Checking…' : 'Follow')}
      </button>
    </form>
  )
}
