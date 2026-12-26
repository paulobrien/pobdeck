import { addDays } from '../../shared/dates.js'
import { example, type DeckModule } from '../../worker/modules.js'
import { DONE } from './limits.js'
import { columnType, taskType, type TaskData } from './records.js'

const EMPTY = {
  notes: '',
  column: 'todo',
  category: null,
  due: null,
  priority: 'none',
  subtasks: [],
  repeat: null,
  completedAt: null,
  completedOn: null,
  repeated: null,
} satisfies Partial<TaskData>

export const examples: DeckModule['examples'] = ({ say, today }) => [
  // Every deck has these columns. This gives them names in the owner's language.
  example(columnType, 'todo', { name: say('To do'), order: 0 }),
  example(columnType, 'doing', { name: say('Doing'), order: 1 }),
  example(columnType, DONE, { name: say('Done'), order: 2 }),
  example(taskType, 'example-dentist', {
    ...EMPTY,
    title: say('Book a dentist appointment'),
    due: today,
    priority: 'high',
    order: 0,
  }),
  example(taskType, 'example-library', {
    ...EMPTY,
    title: say('Return the library books'),
    due: addDays(today, 1),
    order: 1,
  }),
  example(taskType, 'example-plan', {
    ...EMPTY,
    title: say('Plan the weekend walk'),
    due: addDays(today, 3),
    subtasks: [
      { text: say('Choose a route'), done: true },
      { text: say('Check the weather'), done: false },
    ],
    order: 2,
  }),
  example(taskType, 'example-photos', {
    ...EMPTY,
    title: say('Sort the holiday photos'),
    column: 'doing',
    order: 3,
  }),
]
