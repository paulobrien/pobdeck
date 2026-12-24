import { z } from 'zod'
import { definePageOnly } from '../../worker/commands/define.js'
import { CommandError } from '../../worker/commands/errors.js'
import { readToday } from '../../worker/commands/settings.js'
import {
  checkRoom,
  Draft,
  findRecord,
  listRecords,
  type RecordType,
} from '../../worker/commands/store.js'
import {
  hasSecret,
  readAddress,
  requestJson,
  SIGN_INS,
  signInSchema,
  type SignIn,
} from './request.js'

const MAX_SOURCES = 20
const MAX_READINGS = 20
/** How often to look again, in minutes, while someone is looking. */
export const EVERY = [1, 5, 15, 60, 360, 1440] as const

const sourceData = z.object({
  name: z.string(),
  /** Whether agents can read what it says. */
  shared: z.boolean(),
  minutes: z.number(),
  readings: z.array(z.object({ id: z.string(), name: z.string() })),
})
export type SourceData = z.infer<typeof sourceData>

const ROOM = { max: MAX_SOURCES, message: `A deck can have up to ${MAX_SOURCES} connections.` }

/** A service to read, and the things to read from it. Where it is and its key are kept apart. */
export const SOURCE: RecordType<SourceData> = {
  name: 'connection',
  table: 'live_sources',
  schema: sourceData,
  title: ({ name }) => name,
  companions: ['live_secrets', 'live_replies', 'live_samples'],
  ownerOnly: true,
  checkRestore: (db, back) => checkRoom(db, SOURCE, { ...ROOM, adding: back.length }),
}

export interface Secrets {
  address: string
  signIn: SignIn
  paths: Record<string, string>
}

interface SecretRow {
  record_id: string
  address: string
  sign_in: string
  paths: string
}

export const toSecrets = (row: Omit<SecretRow, 'record_id'>): Secrets => ({
  address: row.address,
  signIn: JSON.parse(row.sign_in) as SignIn,
  paths: JSON.parse(row.paths) as Record<string, string>,
})

async function findSecrets(db: D1Database, id: string): Promise<Secrets> {
  const row = await db
    .prepare('SELECT * FROM live_secrets WHERE record_id = ?1')
    .bind(id)
    .first<SecretRow>()
  if (!row) throw new CommandError('not_found', 'There is no connection with this id.')
  return toSecrets(row)
}

const saveSecrets = (db: D1Database, id: string, { address, signIn, paths }: Secrets) =>
  db
    .prepare(
      `INSERT OR REPLACE INTO live_secrets (record_id, address, sign_in, paths)
       VALUES (?1, ?2, ?3, ?4)`,
    )
    .bind(id, address, JSON.stringify(signIn), JSON.stringify(paths))

const id = z.string().min(1).max(100)
const address = z.string().trim().max(2000)
const path = z
  .string()
  .trim()
  .max(2000)
  .regex(/^([/?]|$)/, 'What to read must start with / or ?.')

/** The sign-in to use: a new one, or the saved one if the service is still the same. */
async function chooseSignIn(
  db: D1Database,
  source: string | undefined,
  at: string,
  given: SignIn | undefined,
): Promise<SignIn> {
  if (given) return given
  if (source === undefined) return { kind: 'none', name: '', secret: '', headers: [] }
  const saved = await findSecrets(db, source)
  // A key must only ever go to the site it was entered for.
  if (hasSecret(saved.signIn) && readAddress(saved.address).origin !== readAddress(at).origin) {
    throw new CommandError(
      'invalid_input',
      'This address is for a different site, so enter the sign-in again.',
    )
  }
  return saved.signIn
}

const readingName = (source: string, reading: string) => `${source}: ${reading}`

/** Agents are not offered this, because an address can be private. */
export const sourcesList = definePageOnly({
  name: 'live_sources',
  title: 'List connections',
  description: 'The services that the deck reads, with their addresses. It never returns a key.',
  input: z.object({}),
  output: z.object({
    sources: z.array(
      z.object({
        id: z.string(),
        version: z.number().int(),
        name: z.string(),
        shared: z.boolean(),
        minutes: z.number(),
        address: z.string(),
        signIn: z.object({
          kind: z.enum(SIGN_INS),
          name: z.string(),
          headers: z.array(z.string()).describe('The names of its headers.'),
        }),
        readings: z.array(
          z.object({
            id: z.string(),
            name: z.string(),
            path: z.string(),
            error: z.string().nullable(),
          }),
        ),
      }),
    ),
    readings: z.array(z.object({ id: z.string(), name: z.string() })),
  }),
  async run(_input, { db }) {
    const [records, secrets, replies] = await Promise.all([
      listRecords(db, SOURCE, 'live', MAX_SOURCES),
      db.prepare('SELECT * FROM live_secrets').all<SecretRow>(),
      db
        .prepare('SELECT reading_id, error FROM live_replies WHERE error IS NOT NULL')
        .all<{ reading_id: string; error: string }>(),
    ])
    const errors = new Map(replies.results.map((row) => [row.reading_id, row.error]))
    const sources = records.reverse().flatMap(({ id, version, data }) => {
      const row = secrets.results.find(({ record_id }) => record_id === id)
      if (!row) return []
      const { address, signIn, paths } = toSecrets(row)
      return {
        id,
        version,
        ...data,
        address,
        signIn: {
          kind: signIn.kind,
          name: signIn.name,
          headers: signIn.headers.map(({ name }) => name),
        },
        readings: data.readings.map((reading) => ({
          ...reading,
          path: paths[reading.id] ?? '',
          error: errors.get(reading.id) ?? null,
        })),
      }
    })
    return {
      sources,
      readings: sources.flatMap(({ name, readings }) =>
        readings.map((reading) => ({ id: reading.id, name: readingName(name, reading.name) })),
      ),
    }
  },
})

/**
 * Only the owner chooses where the deck goes and what it asks for. An agent that could would be
 * able to use the owner's key to read anything on the service.
 */
export const sourceSave = definePageOnly({
  name: 'live_source_save',
  title: 'Add or change a connection',
  description: 'Save where a service is, how to sign in and what to read from it.',
  input: z.object({
    id: id.optional(),
    version: z.number().int().min(1).optional(),
    name: z.string().trim().min(1, 'Give the connection a name.').max(50),
    shared: z.boolean(),
    minutes: z.literal(EVERY),
    address,
    signIn: signInSchema.optional().describe('Leave out to keep the one that is saved.'),
    readings: z
      .array(
        z.object({
          id: id.optional(),
          name: z.string().trim().min(1, 'Give each thing to read a name.').max(50),
          path,
        }),
      )
      .min(1, 'Add at least one thing to read.')
      .max(MAX_READINGS),
  }),
  output: z.object({ id: z.string() }),
  async run(input, { db, files, now, actor }) {
    const at = readAddress(input.address).href
    const signIn = await chooseSignIn(db, input.id, at, input.signIn)
    const readings = input.readings.map(({ id = crypto.randomUUID(), name, path }) => ({
      id,
      name,
      path,
    }))
    const data: SourceData = {
      name: input.name,
      shared: input.shared,
      minutes: input.minutes,
      readings: readings.map(({ id, name }) => ({ id, name })),
    }
    const paths = Object.fromEntries(readings.map(({ id, path }) => [id, path]))
    const draft = new Draft(actor, now)
    const save = (summary: string) =>
      draft.commit(db, files, { command: 'live_source_save', summary })

    if (input.id === undefined) {
      if (input.readings.some(({ id }) => id !== undefined)) throw unknownReading()
      await checkRoom(db, SOURCE, ROOM)
      const { id } = draft.create(SOURCE, data)
      await saveSecrets(db, id, { address: at, signIn, paths }).run()
      try {
        await save('Added a connection')
      } catch (error) {
        await db.prepare('DELETE FROM live_secrets WHERE record_id = ?1').bind(id).run()
        throw error
      }
      return { id }
    }

    const before = await findRecord(db, SOURCE, input.id)
    const saved = await findSecrets(db, input.id)
    const known = new Set(Object.keys(saved.paths))
    if (input.readings.some(({ id }) => id !== undefined && !known.has(id))) throw unknownReading()
    draft.update(SOURCE, before, input.version ?? 0, data)
    await save('Changed a connection')
    const moved = at !== saved.address || input.signIn !== undefined
    // Forgets each reply that may no longer be what the service would say.
    const stale = Object.keys(saved.paths).filter(
      (id) => moved || (paths[id] !== undefined && paths[id] !== saved.paths[id]),
    )
    await db.batch([
      saveSecrets(db, input.id, { address: at, signIn, paths: { ...saved.paths, ...paths } }),
      db
        .prepare('DELETE FROM live_replies WHERE reading_id IN (SELECT value FROM json_each(?1))')
        .bind(JSON.stringify(stale)),
    ])
    return { id: input.id }
  },
})

const unknownReading = () =>
  new CommandError(
    'invalid_input',
    'One of the things to read is no longer there. Reload the page.',
  )

export const sourceDelete = definePageOnly({
  name: 'live_source_delete',
  title: 'Delete a connection',
  description: 'Move a connection to the trash. The deck stops reading it.',
  input: z.object({ id, version: z.number().int().min(1) }),
  output: z.object({ id: z.string() }),
  async run({ id, version }, { db, files, now, actor }) {
    const draft = new Draft(actor, now)
    draft.trash(SOURCE, await findRecord(db, SOURCE, id), version)
    await draft.commit(db, files, {
      command: 'live_source_delete',
      summary: 'Deleted a connection',
    })
    return { id }
  },
})

/** Shows the owner a reply before anything is saved. */
export const sourceTest = definePageOnly({
  name: 'live_source_test',
  title: 'Try a connection',
  description: 'Read something from a service without saving it.',
  input: z.object({ id: id.optional(), address, signIn: signInSchema.optional(), path }),
  output: z.object({ body: z.string().describe('The reply, as JSON.') }),
  openWorld: true,
  async run({ id, address, signIn, path }, { db, now }) {
    const chosen = await chooseSignIn(db, id, address, signIn)
    const today = await readToday(db, now)
    return { body: await requestJson({ address, signIn: chosen }, path, today) }
  },
})
