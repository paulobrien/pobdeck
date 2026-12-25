import type { GalleryEntry } from '../../app/deck.js'
import { t } from '../../app/language.js'
import type { LabelColour } from '../../shared/colours.js'
import { addDays } from '../../shared/dates.js'
import type { Habit } from './habits.js'

function sampleHabits(today: string): { today: string; habits: Habit[] } {
  const habit = (id: string, name: string, colour: LabelColour, missed: number): Habit => {
    const done = missed !== 0
    return {
      id,
      version: 1,
      name,
      colour,
      every: 'day',
      weekdays: [],
      target: 1,
      established: null,
      checkDue: false,
      dueToday: true,
      today: done ? 1 : 0,
      progress: done ? 1 : 0,
      done,
      streak: done ? 12 : 4,
      bestStreak: 30,
      checkIns: Array.from({ length: 182 }, (_, day) => day)
        .filter((day) => (done || day > 0) && (day * 7) % 11 !== 5 && day % 13 !== 9)
        .map((day) => ({ date: addDays(today, -day), count: 1 })),
    }
  }
  return {
    today,
    habits: [habit('1', t('Walk'), 'green', 1), habit('2', t('Read'), 'violet', 0)],
  }
}

const own: GalleryEntry['own'] = {
  command: 'habits_list',
  input: () => ({ days: 1 }),
  isEmpty: ({ habits }: { habits: Habit[] }) => habits.length === 0,
  sample: (today) => ({ habits_list: () => sampleHabits(today) }),
}
const first = ({ habits }: { habits: Habit[] }) => ({ habit: habits[0]?.id ?? '' })

export const gallery: Record<string, GalleryEntry> = {
  habits_today: {
    group: 'Tasks and habits',
    about: 'Tick them off and see your streaks.',
    icon: 'flame',
    suggested: 3,
    own,
  },
  habit_streak: {
    group: 'Tasks and habits',
    about: 'How long you have kept one habit up.',
    icon: 'flame',
    settings: first,
    own,
  },
  habit_heatmap: {
    group: 'Tasks and habits',
    about: 'Every day you did one habit, for up to a year.',
    icon: 'flame',
    suggested: 7,
    settings: first,
    own,
  },
}
