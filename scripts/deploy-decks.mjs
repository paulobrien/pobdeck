// Deploys more decks to the same Cloudflare account, such as one for each person in a family. Each
// has its own Worker, database, file storage and sign-in. DECKS lists their names, and without it
// this does nothing. It runs last in `npm run deploy`, after the main deck and with the same build.
import { spawnSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { ensureDatabases } from './ensure-database.mjs'

const GUIDE = 'https://github.com/paulobrien/pobdeck#more-decks'
const OVERRIDE = 'WRANGLER_CI_OVERRIDE_NAME'

export class DeckError extends Error {}

/** Reads DECKS, such as "alex, sam". Nothing is deployed if any of the names will not do. */
export function readNames(text = '') {
  const names = [...new Set(text.toLowerCase().split(/[\s,]+/))].filter(Boolean)
  const bad = names.filter((name) => !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(name))
  if (bad.length > 0)
    throw new DeckError(
      `DECKS has names that cannot be used: ${bad.join(', ')}. Use letters without accents, numbers and hyphens.`,
    )
  return names
}

const DATABASE = 'DB'
const FILES = 'FILES'

/**
 * The settings for another deck. Only what every deck needs is copied from the main one, because
 * the rest, such as a custom domain or a database that its owner added, belongs to that deck.
 */
export function configFor(main, name) {
  const own = `${main.name}-${name}`
  const files = `${own}-files`
  // Cloudflare's limit for the name of a Worker or a bucket.
  if (files.length > 63) throw new DeckError(`The name ${name} is too long.`)
  const database = main.d1_databases?.find(({ binding }) => binding === DATABASE)
  const bucket = main.r2_buckets?.find(({ binding }) => binding === FILES)
  if (!database || !bucket) throw new DeckError('The main deck has no database or file storage.')
  const taken = [
    ...main.d1_databases.map(({ database_name }) => database_name),
    ...main.r2_buckets.map(({ bucket_name }) => bucket_name),
  ]
  if (taken.includes(own) || taken.includes(files))
    throw new DeckError(`The main deck already uses the storage that ${name} would have.`)
  const { main: entry, compatibility_date, compatibility_flags, rules, no_bundle, assets } = main
  const { upload_source_maps, observability, python_modules, triggers } = main
  return {
    name: own,
    main: entry,
    ...{ compatibility_date, compatibility_flags, rules, no_bundle, assets },
    ...{ upload_source_maps, observability, python_modules, triggers },
    workers_dev: true,
    preview_urls: false,
    keep_vars: true,
    send_email: [{ name: 'EMAIL' }],
    d1_databases: [
      { binding: DATABASE, database_name: own, migrations_dir: database.migrations_dir },
    ],
    r2_buckets: [{ binding: FILES, bucket_name: files }],
  }
}

/**
 * In a Cloudflare build, Wrangler deploys to the Worker that the build belongs to, whatever name it
 * is given. That would put another deck's settings on the main deck, so its name is replaced here.
 * The build also reads a file to learn what it deployed, which should only list the main deck.
 */
export function environmentFor(name, env = process.env) {
  const own = { ...env }
  for (const key of Object.keys(own))
    if (/^(WRANGLER_CI_|WRANGLER_OUTPUT_FILE_|CLOUDFLARE_ENV$)/i.test(key)) delete own[key]
  return { ...own, [OVERRIDE]: name }
}

/** Runs Wrangler for one deck. `show` lets its output through, and otherwise it is returned. */
function runWrangler(name, args, show = false) {
  const { status, stdout, stderr } = spawnSync(
    process.execPath,
    ['node_modules/wrangler/bin/wrangler.js', ...args],
    {
      encoding: 'utf8',
      env: environmentFor(name),
      // With no input, Wrangler asks nothing.
      stdio: ['ignore', show ? 'inherit' : 'pipe', show ? 'inherit' : 'pipe'],
    },
  )
  if (status !== 0) throw new DeckError(`${stdout ?? ''}${stderr ?? ''}`.trim())
  return stdout ?? ''
}

/** Returns what a Worker is connected to, or null if there is no Worker with that name. */
function readBindings(name, wrangler) {
  let deployment
  try {
    deployment = JSON.parse(wrangler(name, ['deployments', 'status', '--name', name, '--json']))
  } catch (error) {
    if (error instanceof DeckError && /\[code: 10007\]/.test(error.message)) return null
    throw error
  }
  const [{ version_id }] = deployment.versions
  const view = ['versions', 'view', version_id, '--name', name, '--json']
  return JSON.parse(wrangler(name, view)).resources.bindings
}

function deployDeck(main, name, { wrangler, write, log }) {
  const config = configFor(main, name)
  const [database] = config.d1_databases
  const [bucket] = config.r2_buckets
  const list = () => JSON.parse(wrangler(config.name, ['d1', 'list', '--json']))
  const idOf = (databases) => databases.find((one) => one.name === database.database_name)?.uuid

  // Another Worker may have this name already, such as a deck made with the deploy button. Deploying
  // over it would swap its database for an empty one, so it has to be connected to this deck's own.
  const bindings = readBindings(config.name, wrangler)
  if (bindings) {
    const id = idOf(list())
    const uses = (binding, test) => bindings.some((one) => one.name === binding && test(one))
    const ours =
      id &&
      uses(DATABASE, (one) => (one.database_id ?? one.id) === id) &&
      uses(FILES, (one) => one.bucket_name === bucket.bucket_name)
    if (!ours)
      throw new DeckError(
        `There is already a Worker called ${config.name} that this did not make. It has been left alone. Choose another name.`,
      )
  }

  ensureDatabases(config, (...args) => wrangler(config.name, args))
  database.database_id = idOf(list())
  if (!database.database_id) throw new DeckError(`${config.name} has no database.`)
  const file = write(name, config)
  const using = ['--config', file]
  wrangler(config.name, ['d1', 'migrations', 'apply', DATABASE, '--remote', ...using], true)
  wrangler(config.name, ['deploy', ...using], true)
  if (!bindings)
    log(`${config.name} is new. It shows only a setup guide until you do this: ${GUIDE}`)
}

/** Deploys every deck in the list, carrying on if one fails. Returns the names that failed. */
export function deployDecks(main, names, { wrangler = runWrangler, write, log = console.log }) {
  const failed = []
  for (const name of names) {
    log(`\nDeploying the deck for ${name}.`)
    try {
      deployDeck(main, name, { wrangler, write, log })
    } catch (error) {
      if (!(error instanceof Error)) throw error
      log(`The deck for ${name} was not updated. ${error.message}`)
      failed.push(name)
    }
  }
  return failed
}

function readBuild() {
  const pointer = '.wrangler/deploy/config.json'
  const file = resolve(dirname(pointer), JSON.parse(readFileSync(pointer, 'utf8')).configPath)
  // Beside the main deck's settings, so that the paths in them still work.
  const write = (name, config) => {
    const own = join(dirname(file), `deck-${name}.json`)
    writeFileSync(own, JSON.stringify(config, null, 2))
    return own
  }
  return { main: JSON.parse(readFileSync(file, 'utf8')), write }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const names = readNames(process.env.DECKS)
    if (names.length > 0) {
      const { main, write } = readBuild()
      const failed = deployDecks(main, names, { write })
      if (failed.length > 0)
        throw new DeckError(`\nThese decks were not updated: ${failed.join(', ')}.`)
      console.log(
        `\nDeployed ${names.length === 1 ? '1 more deck' : `${names.length} more decks`}.`,
      )
    }
  } catch (error) {
    if (!(error instanceof DeckError)) throw error
    console.error(error.message)
    process.exit(1)
  }
}
