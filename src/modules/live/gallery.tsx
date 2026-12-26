import type { GalleryEntry } from '../../app/deck.js'
import { t } from '../../app/language.js'
import { addDays } from '../../shared/dates.js'
import type { Forecast } from './forecast.js'

const READING = 'sample'
const OUTSIDE = [6, 5, 5, 7, 10, 13, 14, 12, 9, 7]

/** Made up, because the deck does not know where its owner is. */
const forecast = (today: string): Forecast => ({
  now: { temperature: 14, feelsLike: 13, conditions: 'Partly cloudy', isDay: true, windSpeed: 11 },
  days: [
    { conditions: 'Partly cloudy', high: 16, low: 8, chanceOfRain: 10 },
    { conditions: 'Clear sky', high: 18, low: 9, chanceOfRain: 0 },
    { conditions: 'Light rain', high: 13, low: 8, chanceOfRain: 70 },
    { conditions: 'Overcast', high: 12, low: 7, chanceOfRain: 25 },
    { conditions: 'Clear sky', high: 15, low: 6, chanceOfRain: 5 },
  ].map((day, index) => ({ date: addDays(today, index), ...day })),
  units: { temperature: '°C', windSpeed: 'km/h' },
})

const own: GalleryEntry['own'] = {
  command: 'live_sources',
  input: () => ({}),
  // What a service says is rarely the right shape for a picture, so these are always made up.
  isEmpty: () => true,
  sample: () => ({
    live_data: () => ({
      temperature: 21.4,
      humidity: 48,
      rooms: [
        { name: t('Kitchen'), temperature: 21.4 },
        { name: t('Bedroom'), temperature: 18.2 },
        { name: t('Study'), temperature: 19.6 },
      ],
      outside: OUTSIDE.map((degrees, index) => ({ at: `${index + 8}:00`, degrees })),
    }),
  }),
}
const format = { as: 'auto', currency: 'GBP', decimals: 'auto', unit: '', rules: [] }

export const gallery: Record<string, GalleryEntry> = {
  weather: {
    group: 'Live data',
    about: 'The weather now and for the next days, anywhere.',
    icon: 'weather',
    suggested: 10,
    settings: () => ({ place: 'York (53.96, -1.08)', unit: 'celsius', days: 4 }),
    own: {
      command: 'live_sources',
      input: () => ({}),
      isEmpty: () => true,
      sample: (today) => ({ live_data: () => forecast(today) }),
    },
  },
  live_value: {
    group: 'Live data',
    about: 'One value from another service.',
    icon: 'device',
    settings: () => ({
      ...format,
      reading: READING,
      value: 'temperature',
      caption: t('Kitchen'),
      unit: '°C',
    }),
    own,
  },
  live_values: {
    group: 'Live data',
    about: 'Several values, as rows or tiles.',
    icon: 'device',
    settings: () => ({
      layout: 'tiles',
      items: [
        {
          ...format,
          label: t('Kitchen'),
          icon: 'food',
          reading: READING,
          value: 'temperature',
          unit: '°C',
          rules: [{ test: 'above', value: '20', show: '', colour: 'amber' }],
        },
        {
          ...format,
          label: t('Humidity'),
          icon: 'weather',
          reading: READING,
          value: 'humidity',
          unit: '%',
        },
      ],
    }),
    own,
  },
  live_list: {
    group: 'Live data',
    about: 'Rows from a list, such as orders or departures.',
    icon: 'device',
    settings: () => ({
      reading: READING,
      list: 'rooms',
      layout: 'table',
      fields: [
        { ...format, label: t('Room'), value: 'name' },
        { ...format, label: t('Now'), value: 'temperature', unit: '°C' },
      ],
    }),
    own,
  },
  live_chart: {
    group: 'Live data',
    about: 'A chart of a list, or of one value over time.',
    icon: 'chart',
    settings: () => ({
      reading: READING,
      from: 'list',
      list: 'outside',
      label: 'at',
      value: 'degrees',
      kind: 'line',
      unit: '°C',
    }),
    own,
  },
}
