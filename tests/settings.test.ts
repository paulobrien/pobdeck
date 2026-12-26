import { version } from '../package.json'
import { describe, expect, it } from 'vitest'
import { arrangePages, SWITCHES } from '../src/shared/pages.js'
import { modules } from '../src/worker/registry.js'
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

describe('modules that are turned off', () => {
  const turnOff = (version: number, ...modulesOff: string[]) =>
    ok<{ activityId: string }>('settings_update', { version, modulesOff })
  const found = async () =>
    (await ok<{ results: { type: string }[] }>('search', { query: 'piano' })).results.map(
      ({ type }) => type,
    )

  it('leave search, the overview and the choice of widgets, and come back with an undo', async () => {
    await ok('habits_add', { name: 'Practise piano' })
    await ok('notes_add', { text: 'Piano lesson' })
    expect((await found()).sort()).toEqual(['habit', 'note'])

    const { activityId } = await turnOff(1, 'habits', 'habits')
    expect(await found()).toEqual(['note'])
    const overview = await ok<any>('deck_overview', {})
    expect(overview.settings.modulesOff).toEqual(['habits'])
    expect(overview.modules).not.toHaveProperty('habits')
    expect(overview.modules).toHaveProperty('tasks')
    const types = async () =>
      (await ok<{ types: { type: string }[] }>('widget_types', {})).types.map(({ type }) => type)
    expect((await types()).filter((type) => type.startsWith('habit'))).toEqual([])
    expect(await types()).toContain('text')

    await ok('undo', { activityId })
    expect((await found()).sort()).toEqual(['habit', 'note'])
    expect((await types()).some((type) => type.startsWith('habit'))).toBe(true)
  })

  it('refuse new widgets and reading an item, and keep the widgets already there', async () => {
    const widget = { type: 'habits_today', settings: {} }
    await ok('widgets_add', { widgets: [widget] })
    await ok('habits_add', { name: 'Practise piano' })
    const { results } = await ok<any>('search', { query: 'piano' })
    await turnOff(1, 'habits')
    await refused('widgets_add', { widgets: [widget] }, 409, /habits module is turned off/)
    await refused('record_read', { type: 'habit', id: results[0].id }, 409, /turned off/)
    const { dashboards } = await ok<any>('deck_overview', {})
    expect(dashboards[0].widgets).toMatchObject([{ type: 'habits_today' }])
  })

  it('can be any but the core one, and the list matches the folders', async () => {
    expect([...SWITCHES, 'deck'].sort()).toEqual(modules.map(({ name }) => name).sort())
    await refused('settings_update', { version: 1, modulesOff: ['deck'] }, 400, /invalid_input/)
  })
})

describe('the order of dashboards', () => {
  const names = async () =>
    (await ok<{ dashboards: { name: string }[] }>('deck_overview', {})).dashboards.map(
      ({ name }) => name,
    )
  const add = async (name: string) =>
    (await ok<any>('dashboard_edit', { action: 'add', name })).dashboard as {
      id: string
      version: number
    }

  it('is oldest first until some are placed, and the first is where widgets go', async () => {
    const [home] = await names()
    const work = await add('Work')
    const muse = await add('Muse')
    expect(await names()).toEqual([home, 'Work', 'Muse'])
    const { activityId } = await ok<any>('settings_update', {
      version: 1,
      dashboardOrder: [muse.id],
    })
    expect(await names()).toEqual(['Muse', home, 'Work'])
    const { widgets } = await ok<any>('widgets_add', {
      widgets: [{ type: 'text', settings: { text: 'Hello' } }],
    })
    expect(widgets[0].dashboard).toBe(muse.id)
    // One that is not mentioned keeps its place.
    await ok('settings_update', { version: 2, dashboardOrder: [work.id] })
    expect(await names()).toEqual(['Work', 'Muse', home])
    await add('New')
    expect(await names()).toEqual(['Work', 'Muse', home, 'New'])
    await refused('undo', { activityId }, 409, /changed again/)
  })

  it('is kept by one that comes back from the trash, and only takes those there are', async () => {
    const [home] = await names()
    const work = await add('Work')
    await ok('settings_update', { version: 1, dashboardOrder: [work.id] })
    const { activityId } = await ok<any>('dashboard_edit', {
      action: 'delete',
      id: work.id,
      version: work.version,
    })
    expect(await names()).toEqual([home])
    await refused('settings_update', { version: 2, dashboardOrder: [work.id] }, 409, /trash/)
    await refused('settings_update', { version: 2, dashboardOrder: ['nowhere'] }, 404, /nowhere/)
    await ok('undo', { activityId })
    expect(await names()).toEqual(['Work', home])
  })
})
