// Makes the database on the first deployment, because migrations run before Wrangler would make it.
// The deploy button does this itself, so it is for forks and for deploying from a computer.
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { parseJsonc } from './update.mjs'

const HELP = `
The deploy stopped before changing anything, because it could not read or make your database.

- In a Cloudflare build: open My Profile > API Tokens in the Cloudflare dashboard, edit the token
  that the build uses, add Account > D1 > Edit, and run the build again.
- On your computer: run "npx wrangler login", then "npm run deploy" again. If you have more than one
  Cloudflare account, set CLOUDFLARE_ACCOUNT_ID to the one to use.
`

export class DatabaseError extends Error {}

// With no input and its output captured, Wrangler asks nothing and leaves wrangler.jsonc alone.
function runWrangler(...args) {
  const { status, stdout, stderr } = spawnSync(
    process.execPath,
    ['node_modules/wrangler/bin/wrangler.js', ...args],
    { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
  )
  if (status !== 0) throw new DatabaseError(`${stdout ?? ''}${stderr ?? ''}`.trim())
  return stdout
}

/** Returns the names of the databases it made. One with an id is already there, so is left alone. */
export function ensureDatabases(config, wrangler = runWrangler) {
  const wanted = (config.d1_databases ?? [])
    .filter((database) => !database.database_id && database.database_name)
    .map((database) => database.database_name)
  if (wanted.length === 0) return []
  const existing = JSON.parse(wrangler('d1', 'list', '--json')).map(({ name }) => name)
  const missing = wanted.filter((name) => !existing.includes(name))
  for (const name of missing) wrangler('d1', 'create', name)
  return missing
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const made = ensureDatabases(parseJsonc(readFileSync('wrangler.jsonc', 'utf8')))
    for (const name of made) console.log(`Made the database ${name}.`)
    if (made.length === 0) console.log('The database is already there.')
  } catch (error) {
    if (!(error instanceof DatabaseError)) throw error
    console.error(`${error.message}\n${HELP}`)
    process.exit(1)
  }
}
