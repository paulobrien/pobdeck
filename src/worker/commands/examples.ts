import { z } from 'zod'
import { EXAMPLE, EXAMPLE_WORDS, type ExampleWord, type Say } from '../../shared/examples.js'
import { addDays } from '../../shared/dates.js'
import { example, type Example } from '../modules.js'
import { findWidgetType, modules } from '../registry.js'
import { dashboardType } from './dashboards.js'
import { definePageOnly } from './define.js'
import { CommandError } from './errors.js'
import { readToday } from './settings.js'
import { Draft, findExisting, type RecordType } from './store.js'
import { recordTypes } from './types.js'
import { checkSettings, defaultHeight, widgetType, type WidgetData } from './widgets.js'

/** What belongs to something else goes with it, apart from widgets. */
const clearable = recordTypes.filter(({ belongsTo, visible }) => !belongsTo || visible)
const isExample = `id GLOB '${EXAMPLE}*' AND deleted_at IS NULL`

/** Waiting while nothing has ever been done on the deck. */
export async function readExamples(db: D1Database): Promise<'waiting' | 'here' | 'none'> {
  const row = await db
    .prepare(
      `SELECT EXISTS (SELECT 1 FROM activity) AS used,
         ${clearable.map(({ table }) => `EXISTS (SELECT 1 FROM ${table} WHERE ${isExample})`).join(' OR ')} AS here`,
    )
    .first<{ used: number; here: number }>()
  return row!.here ? 'here' : row!.used ? 'none' : 'waiting'
}

export async function clearExamples(db: D1Database, draft: Draft): Promise<number> {
  const counts = await Promise.all(
    clearable.map(async (type) => {
      const { results } = await db
        .prepare(`SELECT id FROM ${type.table} WHERE ${isExample}`)
        .all<{ id: string }>()
      if (results.length === 0) return 0
      const found = await findExisting(
        db,
        type,
        results.map(({ id }) => id),
      )
      for (const record of found.values()) draft.trash(type, record, record.version)
      return found.size
    }),
  )
  const total = counts.reduce((sum, count) => sum + count, 0)
  if (total === 0) throw new CommandError('conflict', 'There are no examples on this deck.')
  return total
}

type Starter = Pick<WidgetData, 'type'> & Partial<WidgetData> & { id: string; box: number[] }

/** The first dashboard. Those whose ids start with `starter-` stay when the examples go. */
function widgetsFor(say: Say, today: string): Starter[] {
  const link = (word: ExampleWord, page: string, icon: string, colour: string) => ({
    label: say(word),
    url: `#/${page}`,
    icon,
    colour,
  })
  const sleep = [7.2, 6.8, 7.5, 6.4, 7.9, 8.3, 7.6]
  return [
    {
      id: 'starter-guide',
      type: 'list',
      title: say('Get started'),
      icon: 'sparkles',
      colour: 'violet',
      style: 'highlight',
      box: [0, 0, 4, 7],
      settings: {
        checklist: true,
        items: (
          [
            '[Connect your agent](#/settings/agents)',
            'Ask it to build a dashboard for you',
            '[Add a task](#/tasks) or [follow your calendar](#/calendar)',
            '[Choose a look](#/settings/look), or [turn off what you do not need](#/settings/general)',
            'Delete this list when you are done: press Edit, then the bin',
          ] as const
        ).map((text) => ({ text: say(text) })),
      },
    },
    {
      id: 'starter-tasks',
      type: 'tasks_due',
      title: say('Tasks due'),
      icon: 'check',
      colour: 'green',
      settings: { days: 7 },
      box: [4, 0, 4, 7],
    },
    {
      id: 'starter-calendar',
      type: 'calendar_next',
      title: say('Next up'),
      icon: 'calendar',
      colour: 'blue',
      settings: { count: 4 },
      box: [8, 0, 4, 13],
    },
    {
      id: 'example-walked',
      type: 'number',
      title: say('Walked this month'),
      settings: { value: 42, unit: 'km', caption: say('6 km more than last month') },
      box: [0, 7, 4, 3],
    },
    {
      id: 'example-books',
      type: 'number',
      title: say('Books read this year'),
      settings: { value: 14, caption: say('Two more than last year') },
      box: [4, 7, 4, 3],
    },
    { id: 'example-count', type: 'tasks_count', box: [0, 10, 4, 3] },
    {
      id: 'example-streak',
      type: 'habit_streak',
      settings: { habit: 'example-walk' },
      box: [4, 10, 4, 3],
    },
    {
      id: 'example-chart',
      type: 'chart',
      title: say('Hours of sleep'),
      icon: 'moon',
      colour: 'violet',
      settings: {
        kind: 'line',
        points: sleep.map((value, index) => {
          const [, month, day] = addDays(today, index - sleep.length)
            .split('-')
            .map(Number)
          return { label: `${day}/${month}`, value }
        }),
      },
      box: [0, 13, 8, 5],
    },
    {
      id: 'example-html',
      type: 'html',
      title: say('Anything you like'),
      icon: 'code',
      colour: 'pink',
      settings: { html: daysLeft(say('days left this year')) },
      box: [8, 13, 4, 5],
    },
    { id: 'example-attention', type: 'tracker_attention', box: [0, 18, 12, 2] },
    {
      id: 'example-tracked',
      type: 'tracker_items',
      title: say('Tracked items'),
      icon: 'eye',
      colour: 'teal',
      box: [0, 20, 8, 8],
    },
    {
      id: 'example-month',
      type: 'calendar_month',
      title: say('Month'),
      icon: 'calendar',
      colour: 'blue',
      box: [8, 20, 4, 7],
    },
    {
      id: 'starter-habits',
      type: 'habits_today',
      title: say('Today’s habits'),
      icon: 'flame',
      colour: 'amber',
      box: [0, 28, 4, 5],
    },
    {
      id: 'example-heatmap',
      type: 'habit_heatmap',
      settings: { habit: 'example-walk', weeks: 8 },
      box: [4, 28, 4, 5],
    },
    {
      id: 'example-links',
      type: 'link_tiles',
      title: say('Shortcuts'),
      icon: 'link',
      colour: 'teal',
      settings: {
        links: [
          link('Calendar', 'calendar', 'calendar', 'blue'),
          link('Tasks', 'tasks', 'check', 'green'),
          link('Notes', 'notes', 'note', 'amber'),
          link('Habits', 'habits', 'flame', 'red'),
          link('Tracker', 'tracker', 'target', 'teal'),
          link('History', 'history', 'clock', 'violet'),
        ],
      },
      box: [8, 27, 4, 6],
    },
    {
      id: 'starter-notes',
      type: 'notes_recent',
      title: say('Notes'),
      icon: 'note',
      colour: 'teal',
      box: [0, 33, 4, 5],
    },
    {
      id: 'starter-capture',
      type: 'note_capture',
      title: say('Quick note'),
      box: [4, 33, 4, 5],
    },
    {
      id: 'example-pinned',
      type: 'note_pinned',
      settings: { note: 'example-pancakes' },
      box: [8, 33, 4, 8],
    },
  ]
}

const escapeHtml = (text: string) => text.replace(/[&<]/g, (at) => (at === '&' ? '&amp;' : '&lt;'))

/** Shows that a widget can work something out for itself, in the colours of the theme. */
const daysLeft = (words: string) => `<style>
  body { margin: 0; height: 100vh; display: grid; place-items: center; }
  #ring { width: min(80vw, 80vh); aspect-ratio: 1; border-radius: 50%; display: grid; place-items: center; }
  #ring div { width: 82%; aspect-ratio: 1; border-radius: 50%; display: grid; place-content: center; text-align: center; background: var(--deck-surface); color: var(--deck-secondary-text); }
  b { font-size: 2em; color: var(--deck-text); }
</style>
<div id="ring"><div><b id="days"></b>${escapeHtml(words)}</div></div>
<script>
  const now = new Date()
  const year = now.getFullYear()
  const day = (month, date) => Date.UTC(year, month, date) / 864e5
  const left = day(11, 31) - day(now.getMonth(), now.getDate())
  const gone = 100 - (left / (day(11, 31) - day(0, 0))) * 100
  document.getElementById('days').textContent = left
  document.getElementById('ring').style.background =
    'conic-gradient(var(--deck-primary) ' + gone + '%, var(--deck-border) 0)'
</script>`

function starterRecords(say: Say, today: string): Example[] {
  const widgets = widgetsFor(say, today).flatMap(({ id, box, type, ...chosen }) => {
    // A fork can leave a module out.
    if (!findWidgetType(type)) return []
    const [x, y, w, h] = box as [number, number, number, number]
    return example(widgetType, id, {
      dashboard: 'home',
      title: '',
      height: defaultHeight(type),
      style: findWidgetType(type)!.style ?? 'card',
      ...chosen,
      type,
      settings: checkSettings(type, chosen.settings ?? {}),
      position: { x, y, w, h },
    })
  })
  return [
    example(dashboardType, 'home', { name: say('Home|dashboard') }),
    ...modules.flatMap((module) => module.examples?.({ say, today }) ?? []),
    ...widgets,
  ]
}

/** The page runs this itself when it opens a new deck, because it knows the owner's language. */
export const examplesAdd = definePageOnly({
  name: 'examples_add',
  title: 'Fill a new deck',
  description: 'Fill a deck that has never been used with a dashboard and made-up examples.',
  input: z.object({
    words: z
      .array(z.string().trim().min(1).max(200))
      .length(EXAMPLE_WORDS.length)
      .describe('EXAMPLE_WORDS in the language of the page, in the same order.'),
  }),
  output: z.object({ activityId: z.string() }),
  async run({ words }, { db, files, now }) {
    if ((await readExamples(db)) !== 'waiting') throw notNew()
    const draft = new Draft({ subject: 'botdeck', name: 'BotDeck', via: 'ui', client: null }, now)
    const say: Say = (english) => words[EXAMPLE_WORDS.indexOf(english)]!
    const groups = Map.groupBy(
      starterRecords(say, await readToday(db, now)),
      ({ type }): RecordType => type,
    )
    await Promise.all(
      [...groups].map(async ([type, records]) => {
        const there = await findExisting(
          db,
          type,
          records.map(({ id }) => id),
        )
        for (const { id, data: raw } of records) {
          const data = type.schema.parse(raw)
          const before = there.get(id)
          if (!before) draft.create(type, data, id)
          else if (JSON.stringify(before.data) !== JSON.stringify(data)) {
            draft.set(type, before, { data, deletedAt: null })
          }
        }
      }),
    )
    // Two windows can ask at once. The second finds the ids taken, so nothing is saved twice.
    return {
      activityId: await draft.commit(db, files, {
        command: 'examples_add',
        summary: 'Filled the new deck with examples',
      }),
    }
  },
})

const notNew = () =>
  new CommandError('conflict', 'Examples can only be added to a deck that has never been used.')
