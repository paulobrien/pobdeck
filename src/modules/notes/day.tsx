import { datePart } from '../../app/times.js'
import { currentLanguage, rich, t } from '../../app/language.js'
import { ErrorMessage, useAction } from '../../app/action.js'
import { CommandFailure, runCommand } from '../../app/api.js'
import { useDeck } from '../../app/deck.js'
import { addDays } from '../../shared/dates.js'
import { dailyId, longDate } from './daily.js'
import { addressOf, type Note, type Page } from './notes.js'

/** Such as Tuesday 22 December 2026, in the language of the page. */
function nameOf(day: string) {
  if (currentLanguage() === 'en') return longDate(day, true)
  const name = datePart(day, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
  return name.charAt(0).toLocaleUpperCase() + name.slice(1)
}

/** Opens the note for a day, and starts it if there is none. */
export async function openDay(day: string, pages: Page[], refresh: () => Promise<void>) {
  const id = dailyId(day)
  if (!pages.some((page) => page.id === id)) {
    try {
      await runCommand('notes_add', {
        daily: day, // The deck does not know the language of a browser.
        ...(currentLanguage() !== 'en' && { title: nameOf(day) }),
      })
    } catch (error) {
      // An agent, or another tab, may have started it a moment ago.
      if (!(error instanceof CommandFailure && error.code === 'conflict')) throw error
    }
    await refresh()
  }
  window.location.hash = addressOf(id)
}

export function DayBar({ day }: { day: string }) {
  const { today } = useDeck()
  const link = (date: string, label: string) => (
    <a className="pds-button pds-button-sm pds-button-outline" href={addressOf(dailyId(date))}>
      {label}
    </a>
  )
  return (
    <nav aria-label={t('Days')} className="flex flex-wrap gap-2">
      {link(addDays(day, -1), t('Day before'))}
      {day !== today && link(today, t('Today'))}
      {link(addDays(day, 1), t('Day after'))}
    </nav>
  )
}

/** Looking through days does not fill the deck with empty notes. */
export function NoDay({ day, pages }: { day: string; pages: Page[] }) {
  const { refresh } = useDeck()
  const { busy, error, run } = useAction()
  return (
    <>
      <DayBar day={day} />
      <h2 className="pds-dialog-title">{nameOf(day)}</h2>
      <p>{t('There is no note for this day.')}</p>
      <button
        type="button"
        className="pds-button pds-button-primary justify-self-start"
        disabled={busy}
        onClick={() => void run(() => openDay(day, pages, refresh))}
      >
        {t(busy ? 'Starting…' : 'Start one')}
      </button>
      <ErrorMessage error={error} />
    </>
  )
}

export function TemplateHint({ note }: { note: Note }) {
  const { refresh } = useDeck()
  const { busy, error, run } = useAction()
  return (
    <div className="deck-panel grid gap-2">
      <p className="pds-hint">
        {t(
          note.template === 'daily' ? 'Every daily note starts with this.' : 'This is a template.',
        )}{' '}
        {rich('{date} and {title} are filled in.', {
          date: <code>{'{{date}}'}</code>,
          title: <code>{'{{title}}'}</code>,
        })}
      </p>
      {note.template === 'template' && (
        <button
          type="button"
          className="pds-button pds-button-sm pds-button-outline justify-self-start"
          disabled={busy}
          onClick={() =>
            void run(async () => {
              const id = crypto.randomUUID()
              await runCommand('notes_add', { id, from: note.id })
              await refresh()
              window.location.hash = addressOf(id)
            })
          }
        >
          {t('Start a note from it')}
        </button>
      )}
      <ErrorMessage error={error} />
    </div>
  )
}
