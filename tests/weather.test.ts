import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { conditionsOfDay } from '../src/modules/live/conditions.js'
import { readPlace, weatherReading, writePlace } from '../src/modules/live/places.js'
import { commands, executeCommand } from '../src/worker/commands/index.js'
import { ok, refused, testEnv } from './helpers.js'

const YORK = 'York, England, United Kingdom (53.96, -1.08)'
const reply = {
  current: {
    temperature_2m: 7.7,
    apparent_temperature: 3.4,
    is_day: 0,
    weather_code: 61,
    wind_speed_10m: 22,
  },
  daily: {
    time: ['2026-07-01', '2026-07-02'],
    weather_code: [61, 1234],
    temperature_2m_max: [13.4, null],
    temperature_2m_min: [5.6, 5.5],
    precipitation_probability_max: [100, 40],
    cloud_cover_mean: [90, 40],
  },
}
const places = {
  results: [
    {
      name: 'York',
      latitude: 53.95763,
      longitude: -1.08271,
      admin1: 'England',
      country: 'United Kingdom',
    },
    { name: 'York', latitude: 39.9626, longitude: -76.72774, admin1: '', country: 'United States' },
  ],
}

let asked: URL[] = []
let answer: (url: URL) => Response
beforeEach(() => {
  vi.useFakeTimers({ now: new Date('2026-07-01T09:00:00Z'), toFake: ['Date'] })
  asked = []
  answer = ({ hostname }) => Response.json(hostname.startsWith('geocoding') ? places : reply)
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
    const url = new URL(input as string | URL)
    asked.push(url)
    return answer(url)
  })
})
afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

const later = (minutes: number) => vi.setSystemTime(Date.now() + minutes * 60_000)
const read = (input: object) =>
  executeCommand(
    commands.find(({ name }) => name === 'live_read')!,
    input,
    {
      db: testEnv.DB,
      actor: { subject: 'x', name: 'x', via: 'mcp', client: 'test' },
    },
  ) as Promise<Record<string, any>>
const show = (place: string) =>
  ok<{ body: string | null; error: string | null; wait: number }>('live_data', {
    reading: weatherReading(place),
  })

it('keeps a place as its name and where it is, to about a kilometre', () => {
  expect(writePlace(['York', 'England', undefined], 53.95763, -1.08271)).toBe(
    'York, England (53.96, -1.08)',
  )
  expect(writePlace(['Berlin', 'Berlin', 'Germany'], 52.5, 13.4)).toBe(
    'Berlin, Germany (52.5, 13.4)',
  )
  expect(readPlace('Null (Island) (-0.001, 0)')).toEqual({
    name: 'Null (Island)',
    latitude: '0',
    longitude: '0',
  })
  for (const text of ['', 'York', 'York (53.96)', '(53.96, -1.08)', 'Up (91, 0)', 'Out (0, 181)']) {
    expect(readPlace(text), text).toBeNull()
  }
  expect(readPlace(writePlace(['x'.repeat(300)], 1, 2))).not.toBeNull()
})

it('does not show rain on a day that will almost certainly be dry', () => {
  expect(conditionsOfDay(51, 2, 90)).toBe('Overcast')
  expect(conditionsOfDay(61, 0, 10)).toBe('Mostly clear')
  expect(conditionsOfDay(61, 45, 10)).toBe('Light rain')
  expect(conditionsOfDay(61, null, 10)).toBe('Light rain')
  expect(conditionsOfDay(95, 5, null)).toBe('Thunderstorm')
  expect(conditionsOfDay(45, 0, 100)).toBe('Fog')
})

it('is found by name and read for agents, who are told of others with that name', async () => {
  const result = await read({ place: 'York' })
  expect(result).toMatchObject({
    place: YORK,
    otherPlaces: ['York, United States (39.96, -76.73)'],
    error: null,
    weather: {
      now: { temperature: 7.7, feelsLike: 3.4, conditions: 'Light rain', isDay: false },
      days: [
        { date: '2026-07-01', conditions: 'Light rain', high: 13.4, low: 5.6, chanceOfRain: 100 },
        { date: '2026-07-02', conditions: '', high: null, low: 5.5, chanceOfRain: 40 },
      ],
    },
  })
  await ok('widgets_add', { widgets: [{ type: 'weather', settings: { place: result.place } }] })
  await expect(read({ place: 'York', reading: 'x' })).rejects.toThrow(/not both/)
  answer = () => Response.json({ generationtime_ms: 1 })
  await expect(read({ place: 'Zzzz' })).rejects.toThrow(/No place/)
})

it('is asked for once in a while, however many show it, and only roughly where', async () => {
  const [first, second] = [await show(YORK), await show('Home (53.9601, -1.0799)')]
  expect(second.body).toBe(first.body)
  expect(first.wait).toBe(15 * 60)
  expect(asked).toHaveLength(1)
  expect(asked[0]!.searchParams.get('latitude')).toBe('53.96')
  later(15)
  await show(YORK)
  expect(asked).toHaveLength(2)
})

it('keeps the last forecast when the service fails, and says so', async () => {
  const { body } = await show(YORK)
  later(20)
  answer = () => new Response('', { status: 429 })
  expect(await show(YORK)).toMatchObject({ body, error: expect.stringContaining('429') })
  later(20)
  answer = () => Response.json({ current: 'odd' })
  expect(await show(YORK)).toMatchObject({ body, error: expect.stringContaining('read') })
})

it('forgets places that nothing shows any more', async () => {
  await show(YORK)
  later(25 * 60)
  await show('Paris (48.85, 2.35)')
  const { results } = await testEnv.DB.prepare('SELECT reading_id FROM live_replies').all()
  expect(results).toEqual([{ reading_id: 'weather:at (48.85, 2.35)' }])
})

it('needs a position in a widget, and offers places in the language of the page', async () => {
  await refused(
    'widgets_add',
    { widgets: [{ type: 'weather', settings: { place: 'York' } }] },
    400,
    /position/,
  )
  const found = await ok<{ places: string[] }>('weather_places', { name: 'York', language: 'de' })
  expect(found.places[0]).toBe(YORK)
  expect(asked[0]!.searchParams.get('language')).toBe('de')
})
