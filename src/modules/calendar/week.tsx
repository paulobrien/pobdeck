import { useEffect, useLayoutEffect, useRef } from 'react'
import { AgendaEvent } from '../../app/agenda.js'
import { useDeck } from '../../app/deck.js'
import { t } from '../../app/language.js'
import { dayPages } from '../../app/modules.js'
import { datePart, describeTime, describeTimes } from '../../app/times.js'
import { useIsPhone } from '../../app/window.js'
import { daysFrom, keyOf, onDay, toItem, useClock, type Shown } from './events.js'
import { isAllDay, sideBySide } from './hours.js'

interface Props {
  from: string
  events: Shown[]
  timeZone: string | undefined
  onOpen: (event: Shown) => void
}

/** A week against the hours of the day, or as a list on a phone. */
export const Week = (props: Props) =>
  useIsPhone() ? <WeekList {...props} /> : <Hours {...props} />

function DayName({ date }: { date: string }) {
  const { today } = useDeck()
  return (
    <>
      <h2 className="pds-label">
        {datePart(date, { weekday: 'short', day: 'numeric' })}
        {date === today && <span className="sr-only"> {t('(today)')}</span>}
      </h2>
      {dayPages().map(({ label, address }) => (
        <a
          key={label}
          className="deck-link deck-day-page"
          href={address(date)}
          aria-label={`${t(label)}, ${datePart(date, { weekday: 'long', day: 'numeric', month: 'long' })}`}
        >
          {t(label)}
        </a>
      ))}
    </>
  )
}

function WeekList({ from, events, onOpen }: Props) {
  const { today } = useDeck()
  return (
    <ol className="deck-week">
      {daysFrom(from, 7).map((date) => (
        <li key={date} data-today={date === today || undefined}>
          <DayName date={date} />
          <ul className="deck-week-events">
            {onDay(events, date).map((event) => {
              const { key, ...item } = toItem(event, date, [], onOpen)
              return <AgendaEvent key={key} {...item} />
            })}
          </ul>
        </li>
      ))}
    </ol>
  )
}

const HOURS = Array.from({ length: 24 }, (_, hour) => hour)
/** Before this hour, most days have nothing. */
const FIRST_SHOWN = 8
const percent = (minutes: number) => `${(minutes / 1440) * 100}%`

function Hours({ from, events, timeZone, onOpen }: Props) {
  const { today } = useDeck()
  const clock = useClock(timeZone)
  const box = useRef<HTMLDivElement>(null)
  const hours = useRef<HTMLDivElement>(null)
  const days = daysFrom(from, 7)
  const early = events
    .filter((event) => !isAllDay(event))
    .map(({ time }) => Number(time.slice(0, 2)))
  const start = Math.min(FIRST_SHOWN, ...early)
  // Each week opens where its days begin. Scrolling it after that is the owner's.
  const placed = useRef('')
  const place = () => {
    if (!box.current || !hours.current) return
    box.current.scrollTop = (hours.current.offsetHeight / 24) * start - 12
  }
  useLayoutEffect(place, [from])
  useEffect(() => {
    if (events.length === 0 || placed.current === from) return
    placed.current = from
    place()
  })

  return (
    <div ref={box} className="deck-hours" tabIndex={0} role="group" aria-label={t('Week')}>
      <div className="deck-hours-names" aria-hidden="true">
        <div className="deck-hours-head" />
        <div ref={hours} className="deck-hours-body">
          {HOURS.slice(1).map((hour) => (
            <span key={hour} style={{ top: percent(hour * 60) }}>
              {describeTime(`${String(hour).padStart(2, '0')}:00`)}
            </span>
          ))}
        </div>
      </div>
      <ol>
        {days.map((date) => {
          const found = onDay(events, date)
          const long = found.filter(isAllDay)
          return (
            <li key={date} data-today={date === today || undefined}>
              <div className="deck-hours-head">
                <DayName date={date} />
                {long.length > 0 && (
                  <ul className="deck-month-events">
                    {long.map((event) => (
                      <li key={keyOf(event)} data-colour={event.colour}>
                        <button type="button" title={event.title} onClick={() => onOpen(event)}>
                          {event.title}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <ul className="deck-hours-body">
                {sideBySide(found, date).map(({ event, top, height, left, width }) => (
                  <li
                    key={keyOf(event)}
                    data-colour={event.colour}
                    style={{
                      top: percent(top),
                      height: percent(height),
                      insetInlineStart: `${left * 100}%`,
                      width: `${width * 100}%`,
                    }}
                  >
                    <button type="button" onClick={() => onOpen(event)}>
                      <strong>{event.title}</strong>{' '}
                      <span>
                        {[describeTimes(event.time, event.endTime), event.place.split('\n')[0]]
                          .filter(Boolean)
                          .join(' · ')}
                      </span>
                    </button>
                  </li>
                ))}
                {clock.startsWith(date) && (
                  <li
                    aria-hidden="true"
                    className="deck-hours-now"
                    style={{
                      top: percent(Number(clock.slice(11, 13)) * 60 + Number(clock.slice(14, 16))),
                    }}
                  />
                )}
              </ul>
            </li>
          )
        })}
      </ol>
    </div>
  )
}
