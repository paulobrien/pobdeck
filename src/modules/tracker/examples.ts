import { addDays } from '../../shared/dates.js'
import { example, type DeckModule } from '../../worker/modules.js'
import { itemType } from './commands.js'

const EMPTY = { details: '', source: '', url: '', request: '', doneAt: null } as const

export const examples: DeckModule['examples'] = ({ say, today }) => [
  example(itemType, 'example-boiler', {
    ...EMPTY,
    title: say('Boiler service'),
    group: say('Home'),
    status: 'needs_you',
    headline: say('Two dates offered. Which one suits you?'),
    date: addDays(today, 5),
  }),
  example(itemType, 'example-lamp', {
    ...EMPTY,
    title: say('New desk lamp'),
    group: say('Home'),
    status: 'waiting',
    headline: say('Out for delivery tomorrow'),
    date: addDays(today, 1),
  }),
  example(itemType, 'example-tickets', {
    ...EMPTY,
    title: say('Train tickets'),
    group: say('Travel'),
    status: 'watching',
    headline: say('Cheaper fares go on sale next week'),
    date: addDays(today, 7),
  }),
]
