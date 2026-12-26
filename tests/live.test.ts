import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { commands, executeCommand } from '../src/worker/commands/index.js'
import { runScheduled } from '../src/worker/scheduled.js'
import { fillPath } from '../src/modules/live/request.js'
import {
  compare,
  extendPath,
  itemPath,
  parsePath,
  passes,
  pick,
  shorten,
  toNumber,
  toTime,
  type Json,
} from '../src/shared/live.js'
import { command, configuredEnv, ok, refused, testEnv } from './helpers.js'

const KEY = 'secret-key-a1b2c3'
const ADDRESS = 'https://api.example.com/v1'

/** Answers the deck's own requests to other sites, and keeps them. */
function site(answer: (request: Request) => unknown) {
  const asked: Request[] = []
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    const request = new Request(input as string, init)
    asked.push(request)
    const reply = answer(request)
    return reply instanceof Response ? reply : Response.json(reply)
  })
  return asked
}

const bearer = { kind: 'bearer', secret: KEY }
const source = (more: object = {}) => ({
  name: 'House',
  shared: true,
  minutes: 5,
  address: ADDRESS,
  signIn: bearer,
  readings: [{ name: 'Sensors', path: '/sensors' }],
  ...more,
})
interface Listed {
  sources: { id: string; version: number; readings: { id: string }[] }[]
}
async function connect(more: object = {}) {
  const { id } = await ok<{ id: string }>('live_source_save', source(more))
  const { sources } = await ok<Listed>('live_sources', {})
  const { version, readings } = sources.find((other) => other.id === id)!
  return { id, version, reading: readings[0]!.id, readings }
}
const data = (reading: string, have: string | null = null) =>
  ok<{ body: string | null; readAt: string | null; error: string | null; wait: number }>(
    'live_data',
    { reading, have },
  )
const asAgent = (name: string, input: object) =>
  executeCommand(
    commands.find((command) => command.name === name)!,
    input,
    {
      db: testEnv.DB,
      actor: { subject: 'x', name: 'x', via: 'mcp', client: 'test' },
    },
  ) as Promise<Record<string, any>>
const later = (minutes: number) => vi.setSystemTime(Date.now() + minutes * 60_000)

beforeEach(() => {
  vi.useFakeTimers({ now: new Date('2026-07-01T09:00:00Z'), toFake: ['Date'] })
})
afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('paths', () => {
  const reply: Json = {
    main: { temp: 21.5, 'feels like': 20 },
    list: [
      { id: 'a', n: 1 },
      { id: 'b', n: 2, 'odd.key': [true] },
    ],
  }

  it('lead to any part of a reply', () => {
    for (const [path, value] of [
      ['main.temp', 21.5],
      ['main["feels like"]', 20],
      ['main.feels like', 20],
      ['list[0].n', 1],
      ['list[-1].id', 'b'],
      ['list[id="b"].n', 2],
      ['list[n=2]["odd.key"][0]', true],
      ['list.length', 2],
      ['', reply],
    ] as const) {
      expect(pick(reply, path), path).toEqual(value)
    }
  })

  it('lead nowhere if there is nothing there, even for names that every object has', () => {
    for (const path of ['main.temp.x', 'list[9]', 'constructor', 'main.__proto__', 'list.map']) {
      expect(pick(reply, path), path).toBeUndefined()
    }
  })

  it('are refused if they are not paths', () => {
    for (const path of ['a..b', '.a', 'a[', 'a[b]', 'a[b=c]', 'a]', 'a["b]', 'a.']) {
      expect(parsePath(path), path).toBeNull()
    }
  })

  it('that the picker makes lead back to what was picked', () => {
    const list: Json[] = [{ entity_id: 'x]"y', v: 1 }, { v: 2 }]
    const odd: Json = { 'a.b': { 'c"d': list }, ' e ': 3, 'f=g': 4 }
    const at = extendPath(extendPath('', 'a.b'), 'c"d')
    expect(pick(odd, extendPath(itemPath(at, list, 0), 'v'))).toBe(1)
    expect(itemPath(at, list, 0)).toContain('entity_id=')
    expect(pick(odd, extendPath(itemPath(at, list, 1), 'v'))).toBe(2)
    expect(pick(odd, extendPath('', ' e '))).toBe(3)
    expect(pick(odd, extendPath('', 'f=g'))).toBe(4)
  })
})

describe('values', () => {
  it('are tested as numbers where they are numbers', () => {
    expect(passes('26.5', 'above', '25')).toBe(true)
    expect(passes('9', 'above', '10')).toBe(false)
    expect(passes('unavailable', 'above', '0')).toBe(false)
    expect(passes('21.0', 'is', '21')).toBe(true)
    expect(passes('On', 'is', 'on')).toBe(true)
    expect(passes(false, 'is_not', 'true')).toBe(true)
    expect(passes(null, 'empty', '')).toBe(true)
    expect(passes(0, 'empty', '')).toBe(false)
  })

  it('are read from the ways that services write them', () => {
    expect(toNumber('21.5')).toBe(21.5)
    expect(['', '12 kg', '0x1f', '2026-07-01', null].map((value) => toNumber(value))).toEqual(
      Array(5).fill(null),
    )
    const time = Date.parse('2026-07-01T09:00:00Z')
    expect(['2026-07-01T09:00:00Z', time, time / 1000].map((value) => toTime(value))).toEqual(
      Array(3).fill(time),
    )
  })

  it('are sorted with missing ones last', () => {
    const sort = (down: boolean) => ['10', null, '9'].sort((a, b) => compare(a, b, down))
    expect(sort(false)).toEqual(['9', '10', null])
    expect(sort(true)).toEqual(['10', '9', null])
  })

  it('are shortened to fit', () => {
    const long = Array.from({ length: 5000 }, (_, id) => ({ id, text: 'word '.repeat(50) }))
    const { value, shortened } = shorten(long, 20_000)
    expect(shortened).toBe(true)
    expect(JSON.stringify(value).length).toBeLessThanOrEqual(20_000)
    expect(shorten({ a: 1 }, 100)).toEqual({ value: { a: 1 }, shortened: false })
  })
})

describe('a connection', () => {
  it('signs in each way, and only reads', async () => {
    const asked = site(() => ({ ok: true }))
    const test = (signIn: object, path = '/x?a=1') =>
      ok('live_source_test', { address: ADDRESS, signIn, path })
    await test(bearer)
    await test({ kind: 'basic', name: 'paul', secret: 'pässword' })
    await test({ kind: 'query', name: 'api_key', secret: 'k&1' })
    await test({ kind: 'none', headers: [{ name: 'X-API-Key', value: KEY }] })
    const seen = asked.map(({ url, method, headers }) => [
      method,
      url,
      headers.get('Authorization') ?? headers.get('X-API-Key'),
    ])
    expect(seen).toEqual([
      ['GET', `${ADDRESS}/x?a=1`, `Bearer ${KEY}`],
      ['GET', `${ADDRESS}/x?a=1`, 'Basic cGF1bDpww6Rzc3dvcmQ='],
      ['GET', `${ADDRESS}/x?a=1&api_key=k%261`, null],
      ['GET', `${ADDRESS}/x?a=1`, KEY],
    ])
  })

  it('never gives its key or address to agents, history, exports or errors', async () => {
    site(() => ({ echo: `Bearer ${KEY}` }))
    const { id, reading } = await connect()
    await data(reading)
    later(6)
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error(`${ADDRESS} ${KEY}`))
    await data(reading)
    const { activity } = await ok<{ activity: { id: string }[] }>('activity_list', {})
    const page = [await ok('live_sources', {}), await data(reading)]
    const agent = [
      await asAgent('live_read', {}),
      await asAgent('live_read', { reading }),
      await asAgent('deck_overview', {}),
      await asAgent('record_read', { type: 'connection', id }),
      await asAgent('activity_list', { id: activity[0]!.id }),
      await asAgent('search', { query: 'house' }),
      await ok('export_read', { type: 'connection' }),
    ]
    expect(JSON.stringify([page, agent])).not.toContain('a1b2c3')
    expect(JSON.stringify(agent)).not.toContain('api.example.com')
    expect(JSON.stringify(agent)).toContain('could not be reached')
  })

  it('sends a key only to the site it was given for', async () => {
    const asked = site(() => ({}))
    const { id, version, reading } = await connect()
    const elsewhere = { address: 'https://evil.example.com', path: '/' }
    await refused('live_source_test', { id, ...elsewhere }, 400, /different site/)
    const { signIn: _, ...kept } = source({ address: elsewhere.address })
    await refused('live_source_save', { ...kept, id, version }, 400, /different site/)
    expect(asked).toHaveLength(0)

    // Nor after a redirect, though one on the same site is fine.
    const moved = site(({ url }) =>
      url.endsWith('/sensors')
        ? Response.redirect('https://evil.example.com/', 302)
        : { moved: true },
    )
    expect((await data(reading)).error).toMatch(/to another one/)
    expect(moved).toHaveLength(1)
    const near = site(({ url }) =>
      url.endsWith('/near') ? { ok: 1 } : Response.redirect(`${ADDRESS}/near`, 302),
    )
    later(6)
    expect(await data(reading)).toMatchObject({ body: '{"ok":1}', error: null })
    expect(near[1]!.headers.get('Authorization')).toContain(KEY)
  })

  it('refuses addresses and paths that lead elsewhere, and unsafe headers', async () => {
    const asked = site(() => ({}))
    const test = (more: object) => ({ address: ADDRESS, signIn: bearer, path: '/', ...more })
    for (const address of [
      'http://api.example.com',
      'https://192.168.1.4',
      'https://homeassistant.local',
      'https://api.example.com:8123',
      'https://user:pass@api.example.com',
      'nonsense',
    ]) {
      await refused('live_source_test', test({ address }), 400, /https:/)
    }
    await refused('live_source_test', test({ address: `${ADDRESS}?key=1` }), 400, /after a \?/)
    for (const path of ['@evil.example.com', '.evil.example.com', 'x']) {
      await refused('live_source_test', test({ path }), 400, /start with/)
    }
    for (const header of ['Host', 'CF-Connecting-IP', 'content-length', 'a b']) {
      const signIn = { kind: 'none', headers: [{ name: header, value: 'x' }] }
      await refused('live_source_test', test({ signIn }), 400, /header/)
    }
    const injected = { kind: 'bearer', secret: 'a\r\nX-Other: 1' }
    await refused('live_source_test', test({ signIn: injected }), 400, /ordinary letters/)
    expect(asked).toHaveLength(0)
  })

  it('explains a reply it cannot use', async () => {
    const test = { address: ADDRESS, signIn: bearer, path: '/' }
    site(() => new Response('<html>'))
    await refused('live_source_test', test, 400, /not JSON/)
    site(() => new Response('No', { status: 401 }))
    await refused('live_source_test', test, 400, /status 401/)
    site(() => new Response('1'.repeat(600 * 1024)))
    await refused('live_source_test', test, 400, /too large/)
  })

  it('can only be changed by the owner, on the page', async () => {
    site(() => ({}))
    const { id, version } = await connect()
    for (const name of ['live_source_save', 'live_source_delete', 'live_sources', 'live_data']) {
      const input = { ...source(), id, version, reading: 'x' }
      await expect(asAgent(name, input), name).rejects.toThrow(/on the page/)
    }
    const { activity } = await asAgent('activity_list', {})
    const activityId = activity[0].id
    await expect(asAgent('undo', { activityId })).rejects.toThrow(/Only the owner/)
  })

  it('keeps its key when other things change, and works again once restored', async () => {
    const asked = site(() => ({ n: 1 }))
    const { id, version, reading } = await connect()
    const { signIn: _, ...kept } = source({
      name: 'Home',
      readings: [
        { id: reading, name: 'Sensors', path: '/other' },
        { name: 'Doors', path: '/doors' },
      ],
    })
    await data(reading)
    await ok('live_source_save', { ...kept, id, version })
    // A new path is read at once.
    await data(reading)
    expect(asked.map(({ url }) => url)).toEqual([`${ADDRESS}/sensors`, `${ADDRESS}/other`])
    expect(asked[1]!.headers.get('Authorization')).toContain(KEY)
    await refused('live_source_save', { ...kept, id, version }, 409, /version 2/)

    await ok('live_source_delete', { id, version: 2 })
    expect((await command('live_data', { reading })).status).toBe(404)
    await ok('trash_restore', { type: 'connection', id })
    expect((await data(reading)).body).toBe('{"n":1}')
  })

  it('is forgotten when it is deleted for good', async () => {
    site(() => ({ n: 1 }))
    const { id, version, reading } = await connect()
    await data(reading)
    await ok('live_source_delete', { id, version })
    await ok('trash_erase', { items: [{ type: 'connection', id }] })
    for (const table of ['live_sources', 'live_secrets', 'live_replies', 'live_samples']) {
      const count = await testEnv.DB.prepare(`SELECT COUNT(*) AS n FROM ${table}`).first('n')
      expect(count, table).toBe(0)
    }
  })
})

describe('reading', () => {
  it('asks the service only as often as chosen, however many are looking', async () => {
    let n = 0
    const asked = site(() => ({ n: ++n }))
    const { reading } = await connect()
    const [first] = await Promise.all([data(reading), data(reading), data(reading)])
    expect(asked).toHaveLength(1)
    expect(first.wait).toBeLessThanOrEqual(300)
    const { readAt } = await data(reading)
    expect(await data(reading, readAt)).toMatchObject({ body: null, readAt })
    later(4)
    await data(reading)
    expect(asked).toHaveLength(1)
    later(2)
    expect((await data(reading, readAt)).body).toBe('{"n":2}')
  })

  it('keeps the last reply when the service fails', async () => {
    site(() => ({ n: 1 }))
    const { reading } = await connect()
    const { readAt } = await data(reading)
    later(6)
    site(() => new Response('', { status: 503 }))
    expect(await data(reading)).toMatchObject({
      body: '{"n":1}',
      readAt,
      error: expect.stringMatching(/503/),
    })
  })

  it('gives agents one part, unless the owner has not shared it', async () => {
    site(() => ({ list: [{ id: 'a', n: 1 }] }))
    const { id, version, reading } = await connect()
    expect((await asAgent('live_read', {})).readings).toMatchObject([
      { id: reading, name: 'House: Sensors' },
    ])
    const part = { reading, path: 'list[id="a"].n' }
    expect(await asAgent('live_read', part)).toMatchObject({ value: 1, error: null })
    await expect(asAgent('live_read', { reading, path: 'x' })).rejects.toThrow(/nothing at/)
    await expect(asAgent('live_read', { reading, path: 'a[' })).rejects.toThrow(/not a path/)

    const { signIn: _, ...kept } = source({ shared: false })
    const readings = [{ id: reading, name: 'Sensors', path: '/sensors' }]
    await ok('live_source_save', { ...kept, readings, id, version })
    expect((await asAgent('live_read', {})).readings).toEqual([])
    await expect(asAgent('live_read', { reading })).rejects.toThrow(/not let agents/)
    await expect(asAgent('live_read', { reading, days: 1 })).rejects.toThrow(/not let agents/)
    expect((await asAgent('deck_overview', {})).modules.live.readings).toEqual([])
    expect((await data(reading)).body).toContain('list')
    // Agents write custom HTML, and it can send away what it is given.
    await refused('live_data', { reading, forHtml: true }, 409, /agents can read/)
  })

  it('hides a key however the service repeats it', async () => {
    const key = 'pa+ss/wo="rd'
    const repeats = [key, encodeURIComponent(key), new URLSearchParams({ key }).toString()]
    for (const signIn of [
      { kind: 'bearer', secret: ` ${key}\n` },
      { kind: 'query', name: 'key', secret: key },
    ]) {
      site(() => new Response(JSON.stringify({ repeats }).replaceAll('/', '\\/')))
      const { reading } = await connect({ signIn })
      const { body } = await data(reading)
      expect(JSON.parse(body!)).toEqual({ repeats: ['•••', '•••', 'key=•••'] })
      vi.restoreAllMocks()
    }
  })

  it('works with replies like those from Home Assistant', async () => {
    const sensor = (id: string, state: string) => ({
      entity_id: id,
      state,
      attributes: { unit_of_measurement: '°C', friendly_name: id },
      last_changed: '2026-07-01T08:55:00.123456+00:00',
    })
    const asked = site(({ url }) =>
      url.includes('/history/')
        ? [[sensor('sensor.hall', '20.5'), sensor('sensor.hall', 'unavailable')]]
        : [sensor('sensor.hall', '21.5'), sensor('light.porch', 'on')],
    )
    const { readings } = await connect({
      address: 'https://home.example.com',
      readings: [
        { name: 'States', path: '/api/states' },
        { name: 'Day', path: '/api/history/period/{today}?filter_entity_id=sensor.hall' },
      ],
    })
    const read = async (at: number, path: string) =>
      (await asAgent('live_read', { reading: readings[at]!.id, path })).value
    expect(await read(0, '[entity_id="sensor.hall"].state')).toBe('21.5')
    expect(await read(0, '[entity_id="light.porch"].state')).toBe('on')
    expect(await read(1, '[0][-1].state')).toBe('unavailable')
    expect(asked[1]!.url).toContain('/period/2026-07-01?filter')
  })

  it('puts dates in a path', () => {
    expect(fillPath('/x?from={today-7}&to={today+1}&on={today}&{other}', '2026-07-01')).toBe(
      '/x?from=2026-06-24&to=2026-07-02&on=2026-07-01&{other}',
    )
  })
})

describe('recorded values', () => {
  const chart = (reading: string, value: string) =>
    ok<{ widgets: { id: string }[] }>('widgets_add', {
      widgets: [{ type: 'live_chart', settings: { reading, from: 'recorded', value } }],
    })

  it('are kept while a chart asks for them', async () => {
    let n = 20
    site(() => ({ temp: String(n++), open: true, text: 'x' }))
    const { reading } = await connect()
    const { widgets } = await chart(reading, 'temp')
    await chart(reading, 'open')
    await chart(reading, 'text')
    for (let run = 0; run < 3; run++) {
      await runScheduled(configuredEnv)
      later(10)
    }
    const recorded = async (path: string) =>
      (await ok<{ points: { value: number }[] }>('live_recorded', { reading, path, days: 7 }))
        .points
    // A week is averaged into points that are further apart than these.
    const day = await ok<{ points: { value: number }[] }>('live_recorded', {
      reading,
      path: 'temp',
      days: 1,
    })
    expect(day.points.map(({ value }) => value)).toEqual([20, 21, 22])
    expect((await recorded('open'))[0]!.value).toBe(1)
    expect(await recorded('text')).toEqual([])
    const agent = await asAgent('live_read', { reading, path: 'temp', days: 1 })
    expect(agent.recorded).toHaveLength(3)

    await ok('widget_delete', { id: widgets[0]!.id, version: 1 })
    await runScheduled(configuredEnv)
    later(10)
    const { n: count } = (await testEnv.DB.prepare(
      "SELECT COUNT(*) AS n FROM live_samples WHERE path = 'temp'",
    ).first<{ n: number }>())!
    expect(count).toBe(3)
  })

  it('all get a turn, and none after a failure or for too long', async () => {
    let fails = false
    site(() => (fails ? new Response('', { status: 500 }) : { v: 1 }))
    const { readings } = await connect({
      readings: Array.from({ length: 12 }, (_, at) => ({ name: `R${at}`, path: `/${at}` })),
    })
    for (const { id } of readings) await chart(id, 'v')
    const count = () =>
      testEnv.DB.prepare('SELECT COUNT(DISTINCT reading_id) AS n FROM live_samples').first('n')
    for (let run = 0; run < 12; run++) {
      await runScheduled(configuredEnv)
      later(10)
    }
    expect(await count()).toBe(12)
    fails = true
    later(100 * 24 * 60)
    await runScheduled(configuredEnv)
    expect(await count()).toBe(0)
  })
})

it('accepts each live widget with only what it needs, and refuses what makes no sense', async () => {
  const add = (type: string, settings: object) => ({ widgets: [{ type, settings }] })
  const item = { label: 'Kitchen', reading: 'r', value: 'temp' }
  await ok('widgets_add', add('live_value', { reading: 'r', value: 'main.temp' }))
  await ok('widgets_add', add('live_values', { items: [item] }))
  await ok('widgets_add', add('live_list', { reading: 'r', fields: [{ value: 'name' }] }))
  await ok('widgets_add', add('live_chart', { reading: 'r', value: 'n' }))
  const html = { html: '<b data-value="t"></b>', values: [{ name: 't', reading: 'r', value: 'x' }] }
  await ok('widgets_add', add('html', html))
  await refused('widgets_add', add('live_value', { reading: 'r', value: 'a..b' }), 400, /path/)
  await refused('widgets_add', add('live_list', { reading: 'r', fields: [] }), 400, /field/)
  const bad = { ...html, values: [{ name: 'a b', reading: 'r' }] }
  await refused('widgets_add', add('html', bad), 400, /in the name/)
})
