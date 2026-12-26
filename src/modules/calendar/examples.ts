import { addDays, weekdayOf } from '../../shared/dates.js'
import { example, type DeckModule } from '../../worker/modules.js'
import { EVENT } from './commands.js'
import type { OwnEvent } from './occurrences.js'

export const examples: DeckModule['examples'] = ({ say, today }) => {
  const event = (id: string, date: string, more: Partial<OwnEvent> & { title: string }) =>
    example(EVENT, id, {
      date,
      endDate: date,
      time: '',
      endTime: '',
      place: '',
      note: '',
      colour: 'blue',
      repeat: null,
      skip: [],
      ...more,
    })
  const yoga = addDays(today, 2)
  return [
    event('example-coffee', addDays(today, 1), {
      title: say('Coffee with Sam'),
      time: '10:30',
      endTime: '11:30',
      place: say('Corner café'),
      colour: 'teal',
    }),
    event('example-yoga', yoga, {
      title: say('Yoga class'),
      time: '18:00',
      endTime: '19:00',
      colour: 'violet',
      repeat: { every: 1, unit: 'week', weekdays: [weekdayOf(yoga)], until: null },
    }),
    event('example-weekend', addDays(today, 11), {
      title: say('Weekend away'),
      endDate: addDays(today, 13),
      colour: 'pink',
    }),
  ]
}
