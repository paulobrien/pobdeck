import type { GalleryEntry } from '../../app/deck.js'
import { t } from '../../app/language.js'
import { addDays } from '../../shared/dates.js'
import type { Task, TaskList } from './tasks.js'

function sampleTasks(today: string): TaskList {
  const task = (id: string, title: string, due: string, category: string): Task => ({
    id,
    version: 1,
    title,
    notes: '',
    column: 'todo',
    category,
    due,
    priority: 'none',
    subtasks: [],
    repeat: null,
    done: false,
  })
  return {
    today,
    counts: { open: 3, overdue: 1, today: 2, doneToday: 1 },
    columns: [{ id: 'todo', version: 1, name: t('To do'), done: false }],
    categories: [
      { id: 'home', version: 1, name: t('Home'), colour: 'teal' },
      { id: 'family', version: 1, name: t('Family'), colour: 'pink' },
    ],
    total: 3,
    tasks: [
      task('1', t('Ring the bank'), addDays(today, -1), 'home'),
      task('2', t('Book the dentist'), today, 'family'),
      task('3', t('Water the plants'), today, 'home'),
    ],
  }
}

const own: GalleryEntry['own'] = {
  command: 'tasks_list',
  input: () => ({ limit: 1 }),
  isEmpty: ({ counts }: TaskList) => counts.open === 0,
  sample: (today) => ({ tasks_list: () => sampleTasks(today) }),
}

export const gallery: Record<string, GalleryEntry> = {
  tasks_due: {
    group: 'Tasks and habits',
    about: 'What is due today or overdue, to tick off.',
    icon: 'check',
    suggested: 1,
    own,
  },
  tasks_column: {
    group: 'Tasks and habits',
    about: 'One column of your board.',
    icon: 'list',
    settings: ({ columns }: TaskList) => ({ column: columns[0]?.id ?? '' }),
    own,
  },
  tasks_count: {
    group: 'Tasks and habits',
    about: 'How many are open, overdue, due today or done today.',
    icon: 'check',
    own,
  },
}
