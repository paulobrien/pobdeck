import { Plus } from 'lucide-react'
import { AgendaEvent } from '../../app/agenda.js'
import { t } from '../../app/language.js'
import { dayItems, dayPages } from '../../app/modules.js'
import { useRemembered } from '../../app/remembered.js'
import { datePart } from '../../app/times.js'
import { onDay, toItem, type Feed, type Shown } from './events.js'

const OWN = 'own'

/** Which calendars are out of sight in this browser. It is only a way of looking at the page. */
export function useHiddenCalendars() {
  const [hidden, setHidden] = useRemembered<string[]>('calendar-hidden', [])
  return {
    isShown: (calendar: string | null) => !hidden.includes(calendar ?? OWN),
    toggle: (calendar: string | null) => {
      const id = calendar ?? OWN
      setHidden(hidden.includes(id) ? hidden.filter((other) => other !== id) : [...hidden, id])
    },
  }
}
type Hidden = ReturnType<typeof useHiddenCalendars>

/** Tick boxes for the owner's events and each calendar that is followed. */
export function CalendarChoices({ feeds, isShown, toggle }: { feeds: Feed[] } & Hidden) {
  const choices = [{ id: null, name: t('My events'), colour: undefined }, ...feeds]
  return (
    <ul className="grid gap-1">
      {choices.map(({ id, name, colour }) => (
        <li key={id ?? OWN}>
          <label className="deck-calendar-choice" data-colour={colour}>
            <input
              type="checkbox"
              className="deck-checkbox"
              checked={isShown(id)}
              onChange={() => toggle(id)}
            />
            <span>{name}</span>
          </label>
        </li>
      ))}
    </ul>
  )
}

/** What is on one day: its events, and what other parts of the deck have for it. */
export function DaySide({
  day,
  events,
  feeds,
  onOpen,
  onAdd,
}: {
  day: string
  events: Shown[]
  feeds: Feed[]
  onOpen: (event: Shown) => void
  onAdd: () => void
}) {
  const found = onDay(events, day)
  const name = datePart(day, { weekday: 'long', day: 'numeric', month: 'long' })
  return (
    <section className="pds-card pds-card-lg pds-detail-panel" aria-labelledby="calendar-day">
      <header className="pds-detail-panel-header">
        <h2 id="calendar-day" className="pds-card-title" aria-live="polite">
          {name.charAt(0).toLocaleUpperCase() + name.slice(1)}
        </h2>
        <button
          type="button"
          className="pds-button pds-button-sm pds-icon-button"
          aria-label={t('Add an event on this day')}
          title={t('Add an event on this day')}
          onClick={onAdd}
        >
          <Plus aria-hidden="true" />
        </button>
      </header>
      {found.length === 0 ? (
        <p className="pds-hint">{t('No events.')}</p>
      ) : (
        <ul className="grid gap-4">
          {found.map((event) => {
            const { key, ...item } = toItem(event, day, feeds, onOpen)
            return <AgendaEvent key={key} {...item} />
          })}
        </ul>
      )}
      {dayItems().map((Items, index) => (
        <Items key={index} date={day} />
      ))}
      {dayPages().map(({ label, address }) => (
        <a key={label} className="deck-link justify-self-start" href={address(day)}>
          {t(label)}
        </a>
      ))}
    </section>
  )
}
