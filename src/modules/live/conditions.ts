/** What the weather codes of the World Meteorological Organization mean, as Open-Meteo uses them. */
const CONDITIONS = {
  0: 'Clear sky',
  1: 'Mostly clear',
  2: 'Partly cloudy',
  3: 'Overcast',
  45: 'Fog',
  48: 'Freezing fog',
  51: 'Light drizzle',
  53: 'Drizzle',
  55: 'Heavy drizzle',
  56: 'Freezing drizzle',
  57: 'Freezing drizzle',
  61: 'Light rain',
  63: 'Rain',
  65: 'Heavy rain',
  66: 'Freezing rain',
  67: 'Freezing rain',
  71: 'Light snow',
  73: 'Snow',
  75: 'Heavy snow',
  77: 'Light snow',
  80: 'Light showers',
  81: 'Showers',
  82: 'Heavy showers',
  85: 'Snow showers',
  86: 'Heavy snow showers',
  95: 'Thunderstorm',
  96: 'Thunderstorm with hail',
  97: 'Heavy thunderstorm',
  99: 'Thunderstorm with hail',
} as const
export type Condition = (typeof CONDITIONS)[keyof typeof CONDITIONS]

/** Drizzle and everything after it in the list. */
const WET_FROM = 51
const UNLIKELY = 20

/**
 * The service gives the worst that a day could bring, even if there is almost no chance of it. Then
 * this goes by the clouds, so that a dry day does not have a picture of rain.
 */
export function conditionsOfDay(
  code: number | null | undefined,
  chance: number | null | undefined,
  cloud: number | null | undefined,
): Condition | '' {
  const isDry = (code ?? 0) >= WET_FROM && (chance ?? 100) < UNLIKELY
  if (!isDry || cloud === null || cloud === undefined) return conditionsOf(code)
  return cloud < 30 ? 'Mostly clear' : cloud < 75 ? 'Partly cloudy' : 'Overcast'
}

export const conditionsOf = (code: number | null | undefined): Condition | '' =>
  (CONDITIONS as Record<number, Condition>)[code ?? -1] ?? ''
