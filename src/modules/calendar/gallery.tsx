import type { GalleryEntry } from '../../app/deck.js'
import { t } from '../../app/language.js'
import type { LabelColour } from '../../shared/colours.js'
import { addDays } from '../../shared/dates.js'
import type { Listed, Shown } from './events.js'

const sampleEvents =
  (today: string) =>
  ({ from, to }: { from: string; to: string }): Listed => {
    const event = (title: string, days: number, time: string, colour: LabelColour): Shown => ({
      id: title,
      version: 1,
      calendar: null,
      colour,
      title,
      date: addDays(today, days),
      endDate: addDays(today, days),
      time,
      endTime: '',
      place: '',
      note: '',
      repeats: false,
    })
    const events = [
      event(t('Breakfast with Sam'), 0, '08:30', 'teal'),
      event(t('Dinner with friends'), 0, '19:30', 'pink'),
      event(t('Choir'), 1, '19:00', 'amber'),
      event(t('Choir'), 8, '19:00', 'amber'),
    ]
    return {
      from,
      to,
      today,
      timeZone: 'UTC',
      more: false,
      calendars: [],
      events: events.filter(({ date }) => date >= from && date <= to),
    }
  }

const own = (days: number): GalleryEntry['own'] => ({
  command: 'calendar_list',
  input: (today) => ({ from: today, to: addDays(today, days) }),
  isEmpty: ({ events }: Listed) => events.length === 0,
  sample: (today) => ({ calendar_list: sampleEvents(today) }),
})

export const gallery: Record<string, GalleryEntry> = {
  calendar_today: {
    group: 'Calendar',
    about: 'What is on today.',
    icon: 'calendar',
    own: own(0),
  },
  calendar_next: {
    group: 'Calendar',
    about: 'Your next few events, by day.',
    icon: 'calendar',
    suggested: 2,
    own: own(13),
  },
  calendar_month: {
    group: 'Calendar',
    about: 'A small calendar with a dot for each event.',
    icon: 'calendar',
    suggested: 5,
    own: own(13),
  },
}
