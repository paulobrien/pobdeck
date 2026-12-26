import { addDays } from '../../shared/dates.js'
import { example, type DeckModule } from '../../worker/modules.js'
import { checkInId, checkInType, habitType, type HabitData } from './records.js'

const EMPTY = {
  weekdays: [],
  target: 1,
  established: null,
  followedFrom: null,
} satisfies Partial<HabitData>

/** How many days ago a walk was missed. Today is left to tick, and the streak is at 9 days. */
const MISSED = [0, 10, 17, 18, 26, 33, 41, 48]
const DAYS = 53

export const examples: DeckModule['examples'] = ({ say, today }) => {
  const checkIn = (habit: string, name: string, daysAgo: number) => {
    const date = addDays(today, -daysAgo)
    return example(checkInType, checkInId(habit, date), { habit, name, date, count: 1 })
  }
  const walk = say('Go for a walk')
  const read = say('Read for 20 minutes')
  return [
    example(habitType, 'example-walk', {
      ...EMPTY,
      name: walk,
      colour: 'green',
      every: 'day',
      order: 0,
    }),
    example(habitType, 'example-read', {
      ...EMPTY,
      name: read,
      colour: 'violet',
      every: 'day',
      order: 1,
    }),
    ...Array.from({ length: DAYS }, (_, daysAgo) => daysAgo)
      .filter((daysAgo) => !MISSED.includes(daysAgo))
      .map((daysAgo) => checkIn('example-walk', walk, daysAgo)),
    ...[0, 1, 2, 4].map((daysAgo) => checkIn('example-read', read, daysAgo)),
  ]
}
