import { z } from 'zod'
import { definePageOnly } from '../../worker/commands/define.js'
import { CommandError } from '../../worker/commands/errors.js'
import { fetchPublic } from '../../worker/fetch.js'
import { LANGUAGE_CODES } from '../../shared/language.js'
import { MAX_PLACE, readPlace, WEATHER, writePlace, type Place } from './places.js'
import { conditionsOf, conditionsOfDay } from './conditions.js'
import type { Forecast } from './forecast.js'

/** The service works out what it is like now every 15 minutes. */
export const WEATHER_MINUTES = 15
/** Today and the week after it. */
const DAYS = 8
const MAX_PLACES = 8

const PROBLEMS = {
  refused: 'The weather service answered with status {count}. Try again later.',
  failed: 'The weather service could not be reached, or took too long.',
  tooLarge: 'The weather service sent too much.',
}
const unreadable = () =>
  new CommandError('invalid_input', 'The reply from the weather service could not be read.')

async function ask<Reply>(url: URL, reply: z.ZodType<Reply>): Promise<Reply> {
  const { bytes } = await fetchPublic(url.href, {
    says: PROBLEMS,
    accept: 'application/json',
    maxBytes: 64 * 1024,
  })
  try {
    return reply.parse(JSON.parse(new TextDecoder().decode(bytes ?? new Uint8Array())))
  } catch {
    throw unreadable()
  }
}

const figure = z.number().nullable()
const forecastReply = z.object({
  current: z.object({
    temperature_2m: z.number(),
    apparent_temperature: figure,
    weather_code: figure,
    is_day: figure,
    wind_speed_10m: figure,
  }),
  daily: z.object({
    time: z.array(z.iso.date()).min(1),
    weather_code: z.array(figure),
    temperature_2m_max: z.array(figure),
    temperature_2m_min: z.array(figure),
    precipitation_probability_max: z.array(figure),
    cloud_cover_mean: z.array(figure),
  }),
})

/** The weather at a place, as text that can be kept. */
export async function requestForecast({ latitude, longitude }: Place): Promise<string> {
  const url = new URL('https://api.open-meteo.com/v1/forecast')
  url.search = new URLSearchParams({
    latitude,
    longitude,
    current: Object.keys(forecastReply.shape.current.shape).join(),
    daily: Object.keys(forecastReply.shape.daily.shape)
      .filter((name) => name !== 'time')
      .join(),
    timezone: 'auto',
    forecast_days: String(DAYS),
  }).toString()
  const { current, daily } = await ask(url, forecastReply)
  return JSON.stringify({
    now: {
      temperature: current.temperature_2m,
      feelsLike: current.apparent_temperature,
      conditions: conditionsOf(current.weather_code),
      isDay: current.is_day !== 0,
      windSpeed: current.wind_speed_10m,
    },
    days: daily.time.map((date, index) => ({
      date,
      conditions: conditionsOfDay(
        daily.weather_code[index],
        daily.precipitation_probability_max[index],
        daily.cloud_cover_mean[index],
      ),
      high: daily.temperature_2m_max[index] ?? null,
      low: daily.temperature_2m_min[index] ?? null,
      chanceOfRain: daily.precipitation_probability_max[index] ?? null,
    })),
    units: { temperature: '°C', windSpeed: 'km/h' },
  } satisfies Forecast)
}

// Parts that a place does not have are left out, or are empty.
const placesReply = z.object({
  results: z
    .array(
      z.object({
        name: z.string(),
        latitude: z.number(),
        longitude: z.number(),
        admin1: z.string().optional(),
        country: z.string().optional(),
      }),
    )
    .default([]),
})

/** Places with a name, the best known first, written as a widget keeps them. */
export async function findPlaces(name: string, language = 'en'): Promise<string[]> {
  const url = new URL('https://geocoding-api.open-meteo.com/v1/search')
  url.search = new URLSearchParams({ name, language, count: String(MAX_PLACES) }).toString()
  const { results } = await ask(url, placesReply)
  return [
    ...new Set(
      results.map(({ name, admin1, country, latitude, longitude }) =>
        writePlace([name, admin1, country], latitude, longitude),
      ),
    ),
  ]
}

/** Finds a place from its name, or from how a widget keeps it. */
export async function choosePlace(text: string): Promise<{ place: string; others: string[] }> {
  if (readPlace(text)) return { place: text, others: [] }
  const [place, ...others] = await findPlaces(text)
  if (place === undefined) {
    throw new CommandError(
      'not_found',
      'No place with that name was found. Try the nearest town, and put a country after a comma if it needs one.',
    )
  }
  return { place, others }
}

/** What stands for the weather at a place where the id of a reading is expected. */
export const placeOfReading = (id: string) =>
  id.startsWith(WEATHER) ? readPlace(id.slice(WEATHER.length)) : null

export const weatherPlaces = definePageOnly({
  name: 'weather_places',
  title: 'Find a place',
  description: 'Find places by name, for the weather.',
  input: z.object({
    name: z.string().trim().min(2).max(MAX_PLACE),
    language: z.enum(LANGUAGE_CODES).default('en'),
  }),
  output: z.object({ places: z.array(z.string()) }),
  openWorld: true,
  async run({ name, language }) {
    return { places: await findPlaces(name, language) }
  },
})
