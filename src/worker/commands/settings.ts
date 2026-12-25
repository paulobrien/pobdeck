import { z } from 'zod'
import { LANGUAGE_CODES, LANGUAGES } from '../../shared/language.js'
import { isTimeZone, todayIn } from '../../shared/dates.js'
import { arrangePages, PAGES } from '../../shared/pages.js'
import { defineWrite } from './define.js'
import { CommandError } from './errors.js'
import { findRecord, recordFields, type RecordType, type StoredRecord } from './store.js'
import { resolveTheme } from './themes.js'

const SETTINGS_ID = 'deck'
const MAX_DECK_NAME = 40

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
})
type SettingsData = z.infer<typeof settingsData>

export const settingsType: RecordType<SettingsData> = {
  name: 'settings',
  table: 'settings',
  schema: settingsData,
  title: ({ name }) => name,
}

export const agentEmailData = z.object({ name: z.string(), to: z.string(), from: z.string() })

export const agentEmailType: RecordType<z.infer<typeof agentEmailData>> = {
  name: 'agent_email',
  table: 'agent_email',
  schema: agentEmailData,
  title: () => 'Email to your agent',
  unlisted: true,
  ownerOnly: true,
}

const pageChoices = z.array(z.object({ page: z.enum(PAGES), shown: z.boolean() }))

export const settingsSchema = settingsData.extend({
  pages: pageChoices.describe('The pages in the side bar, in order, with any that are left out.'),
  version: recordFields.version,
  updatedAt: recordFields.updatedAt,
  updatedBy: recordFields.updatedBy,
})

const toSettings = ({ data, ...record }: StoredRecord<SettingsData>) =>
  settingsSchema.parse({ ...record, ...data, pages: arrangePages(data.pages) })

export const readSettings = async (db: D1Database) =>
  toSettings(await findRecord(db, settingsType, SETTINGS_ID))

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
  }),
  output: z.object({ settings: settingsSchema }),
  destructive: true,
  async prepare(
    { version, name, appearance, theme, timeZone, dayStart, language, pages },
    { db },
    draft,
  ) {
    const before = await findRecord(db, settingsType, SETTINGS_ID)
    if (theme !== undefined && (await resolveTheme(db, theme)).id !== theme) {
      throw new CommandError('not_found', 'There is no theme with this id. See themes_list.')
    }
    const data = {
      name: name ?? before.data.name,
      appearance: appearance ?? before.data.appearance,
      theme: theme ?? before.data.theme,
      timeZone: timeZone ?? before.data.timeZone,
      dayStart: dayStart ?? before.data.dayStart,
      language: language ?? before.data.language,
      pages: pages ? arrangePages([...pages, ...before.data.pages]) : before.data.pages,
    }
    return {
      summary: 'Changed the settings',
      result: { settings: toSettings(draft.update(settingsType, before, version, data)) },
    }
  },
})
