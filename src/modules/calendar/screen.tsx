import { locale, t, type Message } from '../../app/language.js'
import { ChevronLeft, ChevronRight, Layers, Plus } from 'lucide-react'
import { useState } from 'react'
import { ErrorMessage } from '../../app/action.js'
import { Agenda } from '../../app/agenda.js'
import { useDeck } from '../../app/deck.js'
import { useHasPanel } from '../../app/detail-panel.js'
import { ViewSegments } from '../../app/filter-group.js'
import { PageHeader } from '../../app/page-header.js'
import { dayPages } from '../../app/modules.js'
import { LoadRecord } from '../../app/record.js'
import { datePart } from '../../app/times.js'
import { addDays, startOfWeek } from '../../shared/dates.js'
import { EventDialog, FeedEventDialog, newEvent, type EventFields } from './event-dialog.js'
import { toItem, useCalendar, type Feed, type Shown } from './events.js'
import { FeedsDialog } from './feeds-dialog.js'
import { Month, monthRange } from './month.js'
import { CalendarChoices, DaySide, useHiddenCalendars } from './side.js'
import { Week } from './week.js'

const VIEWS = { month: 'Month', week: 'Week', agenda: 'Agenda' } satisfies Record<string, Message>
type View = keyof typeof VIEWS
const AGENDA_DAYS = 30

/** The address holds the view and a day in it, as in `week-2026-12-22`. */
function readPath(path: string, today: string): { view: View; day: string } {
  const [, view = 'month', day = today] =
    /^(month|week|agenda)(?:-(\d{4}-\d\d-\d\d))?$/.exec(path) ?? []
  return { view: view as View, day: Number.isNaN(Date.parse(day)) ? today : day }
}

const addressOf = (view: View, day: string) => `#/calendar/${view}-${day}`

function rangeOf(view: View, day: string) {
  if (view === 'month') return monthRange(day)
  if (view === 'week') return { from: startOfWeek(day), to: addDays(startOfWeek(day), 6) }
  return { from: day, to: addDays(day, AGENDA_DAYS - 1) }
}

/** A day in the period before or after. */
function move(view: View, day: string, by: 1 | -1) {
  if (view === 'week') return addDays(day, 7 * by)
  if (view === 'agenda') return addDays(day, AGENDA_DAYS * by)
  const first = `${day.slice(0, 7)}-01`
  return by === 1 ? `${addDays(first, 31).slice(0, 7)}-01` : `${addDays(first, -1).slice(0, 7)}-01`
}

function nameOf(view: View, day: string) {
  if (view === 'month') return datePart(day, { month: 'long', year: 'numeric' })
  const { from, to } = rangeOf(view, day)
  const short = { day: 'numeric', month: 'short' } as const
  return t('{start} to {end}|dates', {
    start: datePart(from, short),
    end: datePart(to, { ...short, year: 'numeric' }),
  })
}

/** Opens an event from any list of them. */
export function useEventDialog(feeds: Feed[]) {
  const [opened, setOpened] = useState<Shown | null>(null)
  const close = () => setOpened(null)
  const dialog =
    opened &&
    (opened.id === null ? (
      <FeedEventDialog
        event={opened}
        feed={feeds.find(({ id }) => id === opened.calendar)}
        onClose={close}
      />
    ) : (
      <OwnEvent id={opened.id} occurrence={opened.date} onClose={close} />
    ))
  return { open: setOpened, dialog }
}

export function OwnEvent({
  id,
  occurrence,
  onClose,
}: {
  id: string
  occurrence?: string
  onClose: () => void
}) {
  return (
    <LoadRecord<EventFields> type="event" id={id} onClose={onClose}>
      {({ id, version, updatedAt: _at, updatedBy: _by, ...event }) => (
        <EventDialog
          start={fieldsOf(event)}
          event={{ id, version }}
          {...(occurrence && { occurrence })}
          onClose={onClose}
        />
      )}
    </LoadRecord>
  )
}

/** Only the event's own fields, because a record has others that the command refuses. */
const fieldsOf = (event: EventFields): EventFields =>
  Object.fromEntries(
    Object.keys(newEvent('')).map((name) => [name, event[name as keyof EventFields]]),
  ) as unknown as EventFields

export function CalendarScreen({ path }: { path: string }) {
  const { today } = useDeck()
  const { view, day } = readPath(path, today)
  const { from, to } = rangeOf(view, day)
  const { data, error } = useCalendar(from, to)
  const [adding, setAdding] = useState<string | null>(null)
  const [following, setFollowing] = useState(false)
  const feeds = data?.calendars ?? []
  const { open, dialog } = useEventDialog(feeds)
  const hidden = useHiddenCalendars()
  const events = (data?.events ?? []).filter(({ calendar }) => hidden.isShown(calendar))
  const failed = feeds.filter((feed) => feed.error !== null)
  const hasSide = useHasPanel() && view === 'month'
  const choices = <CalendarChoices feeds={feeds} {...hidden} />

  return (
    <>
      <PageHeader title={t('Calendar')} description={nameOf(view, day)}>
        <div className="flex items-center gap-1">
          <a
            className="pds-button pds-icon-button"
            aria-label={t('Earlier')}
            title={t('Earlier')}
            href={addressOf(view, move(view, day, -1))}
          >
            <ChevronLeft aria-hidden="true" />
          </a>
          <a className="pds-button pds-button-outline" href={addressOf(view, today)}>
            {t('Today')}
          </a>
          <a
            className="pds-button pds-icon-button"
            aria-label={t('Later')}
            title={t('Later')}
            href={addressOf(view, move(view, day, 1))}
          >
            <ChevronRight aria-hidden="true" />
          </a>
        </div>
        <ViewSegments
          label={t('Calendar views')}
          current={view}
          views={Object.entries<Message>(VIEWS).map(([name, label]) => ({
            id: name,
            label: t(label),
            href: addressOf(name as View, day),
          }))}
        />
        {!hasSide && (
          <button
            type="button"
            className="pds-button pds-icon-button"
            aria-label={t('Other calendars')}
            title={t('Other calendars')}
            onClick={() => setFollowing(true)}
          >
            <Layers aria-hidden="true" />
          </button>
        )}
        <button
          type="button"
          className="pds-button pds-button-primary deck-add"
          onClick={() => setAdding(day)}
        >
          <Plus aria-hidden="true" className="deck-button-icon" />
          <span>{t('Add event')}</span>
        </button>
      </PageHeader>
      <p className="sr-only" role="status">
        {nameOf(view, day)}
      </p>
      <ErrorMessage error={error} />
      {failed.length > 0 && (
        <p className="pds-alert pds-tone-warning" role="status">
          {t(
            '{names} could not be checked, so what is shown may be out of date. See Other calendars.',
            { names: new Intl.ListFormat(locale()).format(failed.map(({ name }) => name)) },
          )}
        </p>
      )}
      {data?.more && <p className="pds-hint">{t('There are more events than fit here.')}</p>}
      {view === 'month' && (
        <div className="deck-beside" data-panel={hasSide || undefined}>
          <section className="pds-card deck-month-card" aria-label={nameOf(view, day)}>
            <Month
              day={day}
              events={events}
              onOpen={open}
              {...(hasSide && {
                chosen: day,
                dayAddress: (date: string) => addressOf('month', date),
              })}
            />
          </section>
          {hasSide && (
            <div className="deck-calendar-side">
              <DaySide
                day={day}
                events={events}
                feeds={feeds}
                onOpen={open}
                onAdd={() => setAdding(day)}
              />
              <section className="pds-card pds-card-lg grid gap-4">
                <h2 className="pds-card-title">{t('Calendars')}</h2>
                {choices}
                <button
                  type="button"
                  className="pds-button pds-button-sm pds-button-outline justify-self-start"
                  onClick={() => setFollowing(true)}
                >
                  {t('Other calendars')}
                </button>
              </section>
            </div>
          )}
        </div>
      )}
      {view === 'week' && (
        <section className="pds-card deck-week-card" aria-label={nameOf(view, day)}>
          <Week from={from} events={events} timeZone={data?.timeZone} onOpen={open} />
        </section>
      )}
      {view === 'agenda' && (
        <section className="pds-card pds-card-lg grid gap-4" aria-label={nameOf(view, day)}>
          {dayPages().map(({ label, address }) => (
            <a
              key={label}
              className="pds-button pds-button-sm pds-button-outline justify-self-start"
              href={address(day)}
            >
              {t(label)}
            </a>
          ))}
          {events.length > 0 ? (
            <Agenda items={events.map((event) => toItem(event, from, feeds, open)).sort(byDay)} />
          ) : (
            data && (
              <p className="pds-hint">
                {t('Nothing in these {count} days.', { count: AGENDA_DAYS })}
              </p>
            )
          )}
        </section>
      )}
      {adding && <EventDialog start={newEvent(adding)} onClose={() => setAdding(null)} />}
      {following && (
        <FeedsDialog
          feeds={feeds}
          choices={!hasSide && feeds.length > 0 && choices}
          onClose={() => setFollowing(false)}
        />
      )}
      {dialog}
    </>
  )
}

const byDay = (a: { date: string }, b: { date: string }) => a.date.localeCompare(b.date)
