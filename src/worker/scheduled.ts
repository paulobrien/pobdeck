import type { DeckEnv } from './env.js'
import { readSettings } from './commands/settings.js'
import { modules } from './registry.js'

/** Runs what modules do on a schedule. One that fails does not stop the others. */
export async function runScheduled(env: DeckEnv): Promise<void> {
  const context = { db: env.DB, files: env.FILES ?? null, now: new Date().toISOString() }
  const off = new Set<string>((await readSettings(env.DB)).modulesOff)
  for (const { name, scheduled } of modules) {
    if (off.has(name)) continue
    await scheduled?.(context).catch((error) => console.error(`${name} failed on schedule`, error))
  }
}
