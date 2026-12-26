/**
 * A place for the weather is kept as its name and position, such as
 * `York, England, United Kingdom (53.96, -1.08)`, so that it is found once, by whoever chose it.
 */
export interface Place {
  name: string
  latitude: string
  longitude: string
}

export const MAX_PLACE = 200
export const WEATHER = 'weather:'

const WRITTEN = /^(.*\S)\s*\((-?\d{1,2}(?:\.\d+)?),\s*(-?\d{1,3}(?:\.\d+)?)\)$/

/** About a kilometre. Closer would say where someone lives, and the forecast would be the same. */
const round = (degrees: number) => String(Number(degrees.toFixed(2)) || 0)

/** Null if there is no position in it. */
export function readPlace(text: string): Place | null {
  const [, name, latitude, longitude] = WRITTEN.exec(text.trim()) ?? []
  if (!name || Math.abs(Number(latitude)) > 90 || Math.abs(Number(longitude)) > 180) return null
  return { name, latitude: round(Number(latitude)), longitude: round(Number(longitude)) }
}

export function writePlace(
  parts: (string | undefined)[],
  latitude: number,
  longitude: number,
): string {
  // A city can have the same name as its region.
  const position = ` (${round(latitude)}, ${round(longitude)})`
  const name = [...new Set(parts.filter(Boolean))].join(', ')
  return name.slice(0, MAX_PLACE - position.length) + position
}

/** The same for everything that shows this place, whatever they call it. */
export function weatherReading(text: string): string {
  const place = readPlace(text)
  return place ? `${WEATHER}at (${place.latitude}, ${place.longitude})` : ''
}
