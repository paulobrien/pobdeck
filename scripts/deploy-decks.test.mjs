import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { DeckError, configFor, deployDecks, environmentFor, readNames } from './deploy-decks.mjs'
import { parseJsonc } from './update.mjs'

const main = parseJsonc(readFileSync('wrangler.jsonc', 'utf8'))

/** Stands in for a Cloudflare account. `workers` maps each name to its database and bucket. */
function account({ workers = {}, databases = [], failing } = {}) {
  const asked = []
  const wrangler = (name, args) => {
    const command = args.join(' ')
    asked.push(`${name}: ${command}`)
    if (command.startsWith('deployments status')) {
      if (!workers[name]) throw new DeckError('This Worker does not exist. [code: 10007]')
      return JSON.stringify({ versions: [{ version_id: 'v1' }] })
    }
    if (command.startsWith('versions view')) {
      const [database, bucket_name] = workers[name]
      const bindings = [
        { name: 'DB', type: 'd1', database_id: database },
        { name: 'FILES', type: 'r2_bucket', bucket_name },
      ]
      return JSON.stringify({ resources: { bindings } })
    }
    if (command === 'd1 list --json')
      return JSON.stringify(
        databases.map((database) => ({ name: database, uuid: `id-${database}` })),
      )
    if (command.startsWith('d1 create')) databases.push(args[2])
    if (name === failing && args[0] === 'deploy') throw new DeckError('It broke.')
    return ''
  }
  const written = {}
  const write = (name, config) => {
    written[name] = structuredClone(config)
    return `deck-${name}.json`
  }
  const run = (...names) => deployDecks(main, names, { wrangler, write, log: () => {} })
  return { asked, written, run }
}
const changes = (asked) => asked.filter((one) => /: (deploy|d1 create|d1 migrations)\b/.test(one))

test('does nothing without a list', () => {
  for (const DECKS of [undefined, '', ' , ']) {
    const env = { ...process.env, DECKS }
    if (DECKS === undefined) delete env.DECKS
    const { status, stdout, stderr } = spawnSync(process.execPath, ['scripts/deploy-decks.mjs'], {
      encoding: 'utf8',
      env,
    })
    assert.deepEqual([status, stdout, stderr], [0, '', ''])
  }
})

test('the main deck is deployed first, by the same steps as before', () => {
  const { scripts } = JSON.parse(readFileSync('package.json', 'utf8'))
  assert.equal(
    scripts.deploy,
    'npm run db:check && npm run db:ensure && npm run build && npm run check:bundle && npm run db:migrate:remote && wrangler deploy && node scripts/deploy-decks.mjs',
  )
})

test('reads the names, and refuses the whole list if one will not do', () => {
  assert.deepEqual(readNames('Alex, sam\n sam,,kim-2'), ['alex', 'sam', 'kim-2'])
  for (const bad of ['../x', 'zoë', '-a', 'a--b', 'a_b', '--config'])
    assert.throws(() => readNames(`alex ${bad}`), DeckError)
  assert.throws(() => configFor(main, 'a'.repeat(60)), DeckError)
})

test('gives each deck its own Worker, database and files, and nothing else of the main one', () => {
  const owners = {
    ...main,
    vars: { ACCESS_AUD: 'main' },
    routes: [{ pattern: 'deck.example.com', custom_domain: true }],
    kv_namespaces: [{ binding: 'MINE', id: 'x' }],
    d1_databases: [
      { ...main.d1_databases[0], database_id: 'main-id' },
      { binding: 'OTHER', database_name: 'other', database_id: 'other-id' },
    ],
    send_email: [{ name: 'EMAIL', destination_address: 'owner@example.com' }],
  }
  const config = configFor(owners, 'alex')
  assert.equal(config.name, 'pobdeck-alex')
  assert.deepEqual(config.d1_databases, [
    { binding: 'DB', database_name: 'pobdeck-alex', migrations_dir: 'migrations' },
  ])
  assert.deepEqual(config.r2_buckets, [{ binding: 'FILES', bucket_name: 'pobdeck-alex-files' }])
  assert.deepEqual(config.send_email, [{ name: 'EMAIL' }])
  for (const key of ['vars', 'routes', 'kv_namespaces']) assert.equal(config[key], undefined)
  // The checks before anything is served depend on these.
  for (const key of ['main', 'assets', 'compatibility_date', 'compatibility_flags', 'triggers'])
    assert.deepEqual(config[key], main[key])
})

test('will not share storage with a main deck that has unusual names', () => {
  const database = { ...main.d1_databases[0], database_name: 'pobdeck-alex' }
  assert.throws(() => configFor({ ...main, d1_databases: [database] }, 'alex'), DeckError)
  const bucket = { binding: 'FILES', bucket_name: 'pobdeck-alex-files' }
  assert.throws(() => configFor({ ...main, r2_buckets: [bucket] }, 'alex'), DeckError)
})

test('a Cloudflare build cannot send another deck to the main one', () => {
  const env = environmentFor('pobdeck-alex', {
    PATH: 'x',
    CLOUDFLARE_API_TOKEN: 'token',
    CLOUDFLARE_ENV: 'main',
    WRANGLER_CI_OVERRIDE_NAME: 'pobdeck',
    WRANGLER_CI_MATCH_TAG: 'tag',
    WRANGLER_OUTPUT_FILE_PATH: 'file',
    WRANGLER_OUTPUT_FILE_DIRECTORY: 'folder',
  })
  assert.deepEqual(env, {
    PATH: 'x',
    CLOUDFLARE_API_TOKEN: 'token',
    WRANGLER_CI_OVERRIDE_NAME: 'pobdeck-alex',
  })
})

test('Wrangler still takes the name from where a build puts it', () => {
  // If this changes, look again at how a build chooses the Worker before updating Wrangler.
  const source = readFileSync('node_modules/wrangler/wrangler-dist/cli.js', 'utf8')
  assert.ok(source.includes('variableName: "WRANGLER_CI_OVERRIDE_NAME"'))
  assert.ok(source.includes('name = ciOverrideName;'))
})

test('makes a new deck, then updates it', () => {
  const { asked, written, run } = account({ databases: ['pobdeck'] })
  assert.deepEqual(run('alex'), [])
  assert.deepEqual(changes(asked), [
    'pobdeck-alex: d1 create pobdeck-alex',
    'pobdeck-alex: d1 migrations apply DB --remote --config deck-alex.json',
    'pobdeck-alex: deploy --config deck-alex.json',
  ])
  assert.equal(written.alex.d1_databases[0].database_id, 'id-pobdeck-alex')

  const later = account({
    databases: ['pobdeck', 'pobdeck-alex'],
    workers: { 'pobdeck-alex': ['id-pobdeck-alex', 'pobdeck-alex-files'] },
  })
  assert.deepEqual(later.run('alex'), [])
  assert.equal(changes(later.asked).length, 2)
})

test('leaves alone a Worker that it did not make', () => {
  const cases = [
    { databases: [], workers: { 'pobdeck-alex': ['id-mine', 'pobdeck-alex-files'] } },
    { databases: ['pobdeck-alex'], workers: { 'pobdeck-alex': ['id-mine', 'pobdeck-alex-files'] } },
    { databases: ['pobdeck-alex'], workers: { 'pobdeck-alex': ['id-pobdeck-alex', 'mine'] } },
  ]
  for (const one of cases) {
    const { asked, run } = account(one)
    assert.deepEqual(run('alex'), ['alex'])
    assert.deepEqual(changes(asked), [])
  }
})

test('changes nothing when it cannot tell what is there', () => {
  const asked = []
  const wrangler = (name, args) => {
    asked.push(`${name}: ${args.join(' ')}`)
    throw new DeckError('Authentication error [code: 10000]')
  }
  const options = { wrangler, write: () => assert.fail(), log: () => {} }
  assert.deepEqual(deployDecks(main, ['alex'], options), ['alex'])
  assert.deepEqual(changes(asked), [])
})

test('carries on with the others when one fails', () => {
  const { asked, run } = account({ failing: 'pobdeck-alex' })
  assert.deepEqual(run('alex', 'sam'), ['alex'])
  assert.ok(asked.includes('pobdeck-sam: deploy --config deck-sam.json'))
})
