import { version } from '../package.json'
import { describe, expect, it } from 'vitest'
import { arrangePages } from '../src/shared/pages.js'
import { command, configuredEnv, countSaved, ok, refused, send, signToken } from './helpers.js'

const read = async () =>
  (await ok<{ settings: { appearance: string; version: number } }>('deck_overview', {})).settings

it('follows the device until the appearance is changed, and can be undone', async () => {
  expect(await read()).toMatchObject({ appearance: 'system', version: 1 })
  const changed = await ok<{ activityId: string }>('settings_update', {
    version: 1,
    appearance: 'dark',
  })
  expect(await read()).toMatchObject({ appearance: 'dark', version: 2 })
  await ok('undo', { activityId: changed.activityId })
  expect(await read()).toMatchObject({ appearance: 'system', version: 3 })
  expect(await ok('trash_list', {})).toEqual({ items: [] })
})

it('refuses an unknown appearance or an old version', async () => {
  await ok('settings_update', { version: 1, appearance: 'dark' })
  const saved = await countSaved()
  const light = { version: 1, appearance: 'light' }
  expect((await command('settings_update', light)).status).toBe(409)
  expect((await command('settings_update', { version: 2, appearance: 'pink' })).status).toBe(400)
  expect(await countSaved()).toBe(saved)
})

it('is called My Deck until it is given another name', async () => {
  expect(await read()).toMatchObject({ name: 'My Deck' })
  await ok('settings_update', { version: 1, name: '  Home base ' })
  expect(await read()).toMatchObject({ name: 'Home base', appearance: 'system' })
  await refused('settings_update', { version: 2, name: ' ' }, 400, /invalid_input/)
  await refused('settings_update', { version: 2, name: 'x'.repeat(41) }, 400, /invalid_input/)
})

it('installs under its own name, and only for the owner', async () => {
  await ok('settings_update', { version: 1, name: 'Home base' })
  const env = {
    ...configuredEnv,
    ASSETS: {
      fetch: async () => Response.json({ name: 'BotDeck', id: '/' }),
    } as unknown as Fetcher,
  }
  const headers = { 'Cf-Access-Jwt-Assertion': await signToken() }
  const response = await send('/manifest.webmanifest', { headers }, { env })
  expect(await response.json()).toEqual({ name: 'Home base', short_name: 'Home base', id: '/' })
  expect((await send('/manifest.webmanifest', {}, { env })).status).toBe(401)
})

it('says which release is running', async () => {
  expect(await ok('deck_overview', {})).toMatchObject({ release: version })
})

describe('pages in the side bar', () => {
  const pages = async () =>
    (await ok<{ settings: { pages: { page: string; shown: boolean }[] } }>('deck_overview', {}))
      .settings.pages
  const names = async () => (await pages()).map(({ page, shown }) => (shown ? page : `-${page}`))

  it('all start shown, and those chosen come first', async () => {
    expect(await names()).toEqual(['calendar', 'tasks', 'notes', 'habits', 'tracker', 'images'])
    await ok('settings_update', {
      version: 1,
      pages: [
        { page: 'notes', shown: true },
        { page: 'images', shown: false },
      ],
    })
    expect(await names()).toEqual(['notes', '-images', 'calendar', 'tasks', 'habits', 'tracker'])
    // One that is not mentioned keeps what was chosen for it.
    await ok('settings_update', { version: 2, pages: [{ page: 'tasks', shown: true }] })
    expect(await names()).toEqual(['tasks', 'notes', '-images', 'calendar', 'habits', 'tracker'])
  })

  it('must exist', async () => {
    const pages = [{ page: 'shop', shown: true }]
    await refused('settings_update', { version: 1, pages }, 400, /invalid_input/)
    // A page can go from a later version, which must still read what was saved.
    expect(arrangePages([{ page: 'shop', shown: true }])).toHaveLength(6)
  })
})
