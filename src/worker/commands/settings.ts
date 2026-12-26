import { z } from 'zod'
import { LANGUAGE_CODES, LANGUAGES } from '../../shared/language.js'
import { isTimeZone, todayIn } from '../../shared/dates.js'
import { arrangePages, PAGES, SWITCHES } from '../../shared/pages.js'
import { dashboardType } from './dashboards.js'
import { defineWrite } from './define.js'
import { CommandError } from './errors.js'
import {
  findRecord,
  findRecords,
  recordFields,
  type RecordType,
  type StoredRecord,
} from './store.js'
import { resolveTheme } from './themes.js'

const SETTINGS_ID = 'deck'
const MAX_DECK_NAME = 40
/** Dashboards in the trash keep their place, up to this many. */
const MAX_ORDER = 100

const settingsData = z.object({
  // Settings saved before a deck could be named have none.
  name: z.string().default('My Deck'),
  appearance: z.enum(['system', 'light', 'dark']),
  // Settings saved before themes existed have none.
  theme: z.string().default('fun'),
  // Settings saved before there were tasks have neither of these.
  timeZone: z.string().default('Europe/London'),
  dayStart: z.number().int().default(0),
  // Settings saved before there was a choice of language have none.
  language: z.enum(['system', ...LANGUAGE_CODES]).default('system'),
  // Settings saved before the side bar have none. A page can go from a later version, so its name
  // is only checked when it is chosen.
  pages: z.array(z.object({ page: z.string(), shown: z.boolean() })).default([]),
  // Neither is in settings saved before modules could be turned off and dashboards moved.
  modulesOff: z.array(z.string()).default([]),
  dashboardOrder: z.array(z.string()).default([]),
  // Settings saved before there were comments have none.
  comments: z.boolean().default(false),
})
type SettingsData = z.infer<typeof settingsData>

export const settingsType: RecordType<SettingsData> = {
  name: 'settings',
  table: 'settings',
  schema: settingsData,
  title: ({ name }) => name,
}

export const agentEmailData = z.object({
  name: z.string(),
  to: z.string(),
  from: z.string(),
  // A deck that had addresses before there was a switch keeps sending.
  on: z.boolean().default(true),
})

export const agentEmailType: RecordType<z.infer<typeof agentEmailData>> = {
  name: 'agent_email',
  table: 'agent_email',
  schema: agentEmailData,
  title: () => 'Email to your agent',
  unlisted: true,
  ownerOnly: true,
}

const moduleNames = z.array(z.enum(SWITCHES))
const isModule = (name: string) => (SWITCHES as readonly string[]).includes(name)

const pageChoices = z.array(z.object({ page: z.enum(PAGES), shown: z.boolean() }))

export const settingsSchema = settingsData.extend({
  pages: pageChoices.describe('The pages in the side bar, in order, with any that are left out.'),
  modulesOff: moduleNames.describe(
    'Modules the owner has turned off. Their tools, search results and new widgets are not available, and their data is kept.',
  ),
  dashboardOrder: z
    .array(z.string())
    .describe('Ids of dashboards that have been placed, in order. Others follow, oldest first.'),
  version: recordFields.version,
  updatedAt: recordFields.updatedAt,
  updatedBy: recordFields.updatedBy,
})

const toSettings = ({ data, ...record }: StoredRecord<SettingsData>) =>
  settingsSchema.parse({
    ...record,
    ...data,
    pages: arrangePages(data.pages),
    // A module can go from a later version.
    modulesOff: data.modulesOff.filter(isModule),
  })

export const readSettings = async (db: D1Database) =>
  toSettings(await findRecord(db, settingsType, SETTINGS_ID))

/** Refuses what belongs to a module that is off. `module` is undefined for the core's own. */
export async function checkModuleOn(db: D1Database, ...names: (string | undefined)[]) {
  const wanted = new Set(names.filter((name) => name !== undefined))
  if (wanted.size === 0) return
  const off = (await readSettings(db)).modulesOff.find((name) => wanted.has(name))
  if (off) throw new CommandError('conflict', TURNED_OFF, { module: off })
}
const TURNED_OFF =
  'The {module} module is turned off. The owner can turn it on in Settings, under General.'

/** Today's date for the owner, wherever the Worker or the agent is. */
export async function readToday(db: D1Database, now: string): Promise<string> {
  return todayIn(await readSettings(db), new Date(now))
}

export const settingsUpdate = defineWrite({
  name: 'settings_update',
  title: 'Change deck settings',
  description:
    'Change the deck’s settings. Read them with deck_overview first and pass their version. Send only what should change. Appearance applies to every device the deck is open on; system follows each device’s own light or dark setting.',
  input: z.object({
    version: z.number().int().min(1).describe('The settings version you last read.'),
    name: z
      .string()
      .trim()
      .min(1)
      .max(MAX_DECK_NAME)
      .optional()
      .describe('What the deck is called, at the top of every page.'),
    appearance: settingsData.shape.appearance
      .optional()
      .describe('Light, dark, or follow the device.'),
    theme: z.string().min(1).max(100).optional().describe('A theme id from themes_list.'),
    timeZone: z
      .string()
      .max(100)
      .refine(isTimeZone, 'Use a time zone name such as Europe/London.')
      .optional()
      .describe('Decides what day it is, as a name such as Europe/London.'),
    dayStart: z
      .number()
      .int()
      .min(0)
      .max(12)
      .optional()
      .describe('The hour a new day starts. At 4, a task ticked at 2am counts for the day before.'),
    language: settingsData.shape.language
      .unwrap()
      .optional()
      .describe(
        `The language of the page’s own words, or system to follow the browser. ${LANGUAGE_CODES.map((code) => `${code} is ${LANGUAGES[code].name}`).join(', ')}.`,
      ),
    pages: pageChoices
      .min(1)
      .max(PAGES.length)
      .optional()
      .describe(
        'Pages to put first in the side bar, in this order, and whether each is shown. Any left out of the list follow as they were. A page that is not shown still opens from search.',
      ),
    modulesOff: moduleNames
      .max(SWITCHES.length)
      .optional()
      .describe(
        'Every module that should be off, so an empty list turns all of them on. Do this only if the owner asks. Turning one off removes its page, search results and tools, and keeps its data. Tools that come back may need a reconnection.',
      ),
    dashboardOrder: z
      .array(z.string().min(1).max(100))
      .min(1)
      .max(MAX_ORDER)
      .optional()
      .describe(
        'Ids of dashboards to put first, in this order. Any left out follow as they were. The first opens with the deck, and is always in reach on a phone.',
      ),
    comments: settingsData.shape.comments
      .unwrap()
      .optional()
      .describe(
        'Whether the owner and agents can comment on items. Do this only if the owner asks. Turning it off hides the comments and keeps them.',
      ),
  }),
  output: z.object({ settings: settingsSchema }),
  destructive: true,
  async prepare(
    {
      version,
      name,
      appearance,
      theme,
      timeZone,
      dayStart,
      language,
      pages,
      modulesOff,
      dashboardOrder,
      comments,
    },
    { db },
    draft,
  ) {
    const before = await findRecord(db, settingsType, SETTINGS_ID)
    if (theme !== undefined && (await resolveTheme(db, theme)).id !== theme) {
      throw new CommandError('not_found', 'There is no theme with this id. See themes_list.')
    }
    if (dashboardOrder) {
      const chosen = await findRecords(db, dashboardType, [...new Set(dashboardOrder)])
      if (chosen.some(({ deletedAt }) => deletedAt !== null)) {
        throw new CommandError('conflict', 'This dashboard is in the trash. Restore it first.')
      }
    }
    const data = {
      name: name ?? before.data.name,
      appearance: appearance ?? before.data.appearance,
      theme: theme ?? before.data.theme,
      timeZone: timeZone ?? before.data.timeZone,
      dayStart: dayStart ?? before.data.dayStart,
      language: language ?? before.data.language,
      pages: pages ? arrangePages([...pages, ...before.data.pages]) : before.data.pages,
      modulesOff: modulesOff ? [...new Set(modulesOff)] : before.data.modulesOff,
      dashboardOrder: dashboardOrder
        ? [...new Set([...dashboardOrder, ...before.data.dashboardOrder])].slice(0, MAX_ORDER)
        : before.data.dashboardOrder,
      comments: comments ?? before.data.comments,
    }
    return {
      summary: 'Changed the settings',
      result: { settings: toSettings(draft.update(settingsType, before, version, data)) },
    }
  },
})
