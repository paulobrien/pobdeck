import {
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudHail,
  CloudLightning,
  CloudMoon,
  CloudRain,
  CloudSnow,
  CloudSun,
  Droplet,
  Moon,
  Sun,
  type LucideIcon,
} from 'lucide-react'
import type { Widget } from '../../app/api.js'
import { locale, t } from '../../app/language.js'
import { datePart } from '../../app/times.js'
import type { LabelColour } from '../../shared/colours.js'
import type { Condition } from './conditions.js'
import { useReply } from './data.js'
import { readPlace, weatherReading } from './places.js'
import { WithReply } from './show.js'
import type { Forecast } from './forecast.js'

/** A name for what it is like, and its picture. */
const PICTURES: Record<Condition, [LucideIcon, LabelColour]> = {
  'Clear sky': [Sun, 'amber'],
  'Mostly clear': [CloudSun, 'amber'],
  'Partly cloudy': [CloudSun, 'amber'],
  Overcast: [Cloud, 'grey'],
  Fog: [CloudFog, 'grey'],
  'Freezing fog': [CloudFog, 'grey'],
  'Light drizzle': [CloudDrizzle, 'blue'],
  Drizzle: [CloudDrizzle, 'blue'],
  'Heavy drizzle': [CloudDrizzle, 'blue'],
  'Freezing drizzle': [CloudDrizzle, 'blue'],
  'Light rain': [CloudRain, 'blue'],
  Rain: [CloudRain, 'blue'],
  'Heavy rain': [CloudRain, 'blue'],
  'Freezing rain': [CloudRain, 'blue'],
  'Light snow': [CloudSnow, 'teal'],
  Snow: [CloudSnow, 'teal'],
  'Heavy snow': [CloudSnow, 'teal'],
  'Light showers': [CloudRain, 'blue'],
  Showers: [CloudRain, 'blue'],
  'Heavy showers': [CloudRain, 'blue'],
  'Snow showers': [CloudSnow, 'teal'],
  'Heavy snow showers': [CloudSnow, 'teal'],
  Thunderstorm: [CloudLightning, 'violet'],
  'Heavy thunderstorm': [CloudLightning, 'violet'],
  'Thunderstorm with hail': [CloudHail, 'violet'],
}
const NIGHT = new Map<LucideIcon, LucideIcon>([
  [Sun, Moon],
  [CloudSun, CloudMoon],
])

const isKnown = (conditions: string): conditions is Condition => Object.hasOwn(PICTURES, conditions)

function Sky({ conditions, night = false }: { conditions: string; night?: boolean }) {
  if (!isKnown(conditions)) return null
  const [day, colour] = PICTURES[conditions]
  const dark = night ? NIGHT.get(day) : undefined
  const Drawing = dark ?? day
  return (
    <span className="deck-sky" data-colour={dark ? 'violet' : colour}>
      <Drawing aria-hidden="true" />
    </span>
  )
}
const describe = (conditions: string) => (isKnown(conditions) ? t(conditions) : '')

type Unit = 'celsius' | 'fahrenheit'

function degrees(celsius: number | null, unit: Unit): string {
  if (celsius === null) return '–'
  // Without the zero, just below freezing would be -0.
  const whole = Math.round(unit === 'celsius' ? celsius : (celsius * 9) / 5 + 32) || 0
  return `${whole.toLocaleString(locale())}°`
}
const percent = (chance: number) =>
  (chance / 100).toLocaleString(locale(), { style: 'percent', maximumFractionDigits: 0 })

export function Weather({
  widget,
}: {
  widget: Widget<{ place: string; unit: Unit; days: number }>
}) {
  const { settings, title } = widget
  const reply = useReply(weatherReading(settings.place))
  const [place = ''] = (readPlace(settings.place)?.name ?? '').split(',')
  return (
    <WithReply replies={[reply]}>
      {() => (
        <Shown
          // The Worker checks what the service says before it keeps it.
          forecast={reply.data as unknown as Forecast}
          place={title.toLowerCase().includes(place.toLowerCase()) ? '' : place}
          unit={settings.unit}
          count={settings.days}
        />
      )}
    </WithReply>
  )
}

function Shown({
  forecast: { now, days },
  place,
  unit,
  count,
}: {
  forecast: Forecast
  place: string
  unit: Unit
  count: number
}) {
  const [today, ...later] = days
  const next = later.slice(0, count)
  const facts = [
    now.feelsLike !== null && t('Feels like {degrees}', { degrees: degrees(now.feelsLike, unit) }),
    today &&
      today.high !== null &&
      t('{high} high, {low} low', {
        high: degrees(today.high, unit),
        low: degrees(today.low, unit),
      }),
    today &&
      today.chanceOfRain !== null &&
      t('{chance} chance of rain', { chance: percent(today.chanceOfRain) }),
  ].filter((fact) => typeof fact === 'string')
  return (
    <div className="deck-weather">
      <div className="deck-weather-now">
        <Sky conditions={now.conditions} night={!now.isDay} />
        <div className="min-w-0">
          {place && <p className="pds-label">{place}</p>}
          <p className="deck-metric">
            {degrees(now.temperature, unit)}
            {unit === 'celsius' ? 'C' : 'F'}
          </p>
          <p>{describe(now.conditions)}</p>
        </div>
        <ul className="deck-weather-facts">
          {facts.map((fact) => (
            <li key={fact}>{fact}</li>
          ))}
        </ul>
      </div>
      {next.length > 0 && (
        <ul className="deck-weather-days">
          {next.map(({ date, conditions, high, low, chanceOfRain }) => (
            <li key={date}>
              <span>
                <span aria-hidden="true">{datePart(date, { weekday: 'short' })}</span>
                <span className="sr-only">{datePart(date, { weekday: 'long' })}</span>
              </span>
              <span title={describe(conditions)}>
                <Sky conditions={conditions} />
                <span className="sr-only">{describe(conditions)}</span>
              </span>
              <span>
                <span className="sr-only">
                  {t('{high} high, {low} low', {
                    high: degrees(high, unit),
                    low: degrees(low, unit),
                  })}
                </span>
                <span aria-hidden="true">
                  <b>{degrees(high, unit)}</b>{' '}
                  <span className="pds-hint">{degrees(low, unit)}</span>
                </span>
              </span>
              {chanceOfRain !== null && (
                <span className="deck-weather-rain pds-hint">
                  <Droplet aria-hidden="true" />
                  <span aria-hidden="true">{percent(chanceOfRain)}</span>
                  <span className="sr-only">
                    {t('{chance} chance of rain', { chance: percent(chanceOfRain) })}
                  </span>
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
      {/* The licence of the data asks for this. */}
      <a href="https://open-meteo.com/" target="_blank" rel="noreferrer" className="deck-credit">
        {t('Weather data by Open-Meteo.com')}
      </a>
    </div>
  )
}
