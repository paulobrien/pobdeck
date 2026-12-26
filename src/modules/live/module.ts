import { z } from 'zod'
import { LABEL_COLOURS } from '../../shared/colours.js'
import { parsePath, TESTS } from '../../shared/live.js'
import { isPageIcon, MAX_PAGE_ICON, PAGE_ICON } from '../../shared/page-icons.js'
import { anyRecord, defineModule } from '../../worker/modules.js'
import {
  KEPT_DAYS,
  liveData,
  liveOverview,
  liveRead,
  liveRecorded,
  recordSamples,
} from './readings.js'
import { MAX_PLACE, readPlace } from './places.js'
import { SOURCE, sourceDelete, sourceSave, sourcesList, sourceTest } from './sources.js'
import { weatherPlaces } from './weather.js'

const text = (title: string, max: number) => z.string().trim().max(max).meta({ title })

/** Which part of a reply to use. Agents learn how to write one from `live_read`. */
const path = (title: string, editor: 'live_value' | 'live_list' | 'live_field' | 'live_label') =>
  z
    .string()
    .trim()
    .max(500)
    .refine((value) => parsePath(value) !== null, 'That is not a path. Try one such as main.temp.')
    .meta({ title, editor })

const reading = z
  .string()
  .min(1)
  .max(100)
  .describe('Add a connection under Settings > Live data.')
  .meta({ title: 'Read from', optionsFrom: { command: 'live_sources', list: 'readings' } })

const COLOURS = {
  grey: 'Grey',
  blue: 'Blue',
  green: 'Green',
  amber: 'Amber',
  red: 'Red',
  teal: 'Teal',
  violet: 'Violet',
  pink: 'Pink',
}

const rules = z
  .array(
    z.strictObject({
      test: z
        .enum(TESTS)
        .default('is')
        .meta({
          title: 'If it',
          labels: {
            is: 'is',
            is_not: 'is not',
            contains: 'contains',
            above: 'is above',
            below: 'is below',
            empty: 'is empty',
          },
        }),
      value: text('This', 100)
        .default('')
        .meta({
          title: 'This',
          when: { field: 'test', is: ['is', 'is_not', 'contains', 'above', 'below'] },
        }),
      show: text('Show these words', 100).default('').describe('Leave empty to show the value.'),
      colour: z
        .enum(['none', ...LABEL_COLOURS])
        .default('none')
        .meta({ title: 'Colour', labels: { none: 'No colour', ...COLOURS } }),
    }),
  )
  .max(10)
  .default([])
  .describe('The first that fits is used, so put the most important first.')
  .meta({ title: 'Colours and words' })

/** How to write a value. */
const format = {
  as: z
    .enum([
      'auto',
      'text',
      'number',
      'percent',
      'fraction',
      'currency',
      'date',
      'time',
      'ago',
      'yes_no',
    ])
    .default('auto')
    .meta({
      title: 'Show as',
      labels: {
        auto: 'As it is',
        text: 'Text',
        number: 'Number',
        percent: 'Percentage, where 42 is 42%',
        fraction: 'Percentage, where 0.42 is 42%',
        currency: 'Money',
        date: 'Date',
        time: 'Date and time',
        ago: 'How long ago',
        yes_no: 'Yes or no',
      },
    }),
  currency: z
    .string()
    .trim()
    .regex(/^[A-Za-z]{3}$/, 'Use a currency code such as GBP.')
    .default('GBP')
    .describe('Its three letters, such as GBP.')
    .meta({ title: 'Currency', when: { field: 'as', is: ['currency'] } }),
  decimals: z
    .enum(['auto', '0', '1', '2', '3'])
    .default('auto')
    .meta({
      title: 'Decimal places',
      labels: { auto: 'As many as it needs' },
      when: { field: 'as', is: ['auto', 'number', 'percent', 'fraction', 'currency'] },
    }),
  unit: text('Unit', 20)
    .default('')
    .describe('Shown after it, such as °C.')
    .meta({ title: 'Unit', when: { field: 'as', is: ['auto', 'text', 'number'] } }),
}

const bounds = {
  low: z.number().default(0),
  high: z.number().default(100),
}

const LIVE =
  ' For agents: the owner adds connections in Settings, and live_read lists their readings and shows what each says. Take the paths from there.'

const labelOf = (name: string) => () => name

export default defineModule({
  name: 'live',
  title: 'Live data',
  recordTypes: [anyRecord(SOURCE)],
  commands: [
    liveRead,
    sourcesList,
    sourceSave,
    sourceDelete,
    sourceTest,
    liveData,
    liveRecorded,
    weatherPlaces,
  ],
  widgets: [
    {
      type: 'weather',
      title: 'Weather',
      description:
        'The weather at a place now and for the next days. It needs no connection.' +
        ' For agents: give a town, not an address. live_read with a place finds it and returns how to write it here.',
      size: { w: 4, h: 4 },
      settings: z.strictObject({
        place: text('Place', MAX_PLACE)
          .refine(
            (place) => readPlace(place) !== null,
            'Choose a place with its position, such as York (53.96, -1.08).',
          )
          .describe('The deck asks Open-Meteo about it, so choose a town and not your address.')
          .meta({ title: 'Place', editor: 'weather_place' }),
        unit: z
          .enum(['celsius', 'fahrenheit'])
          .default('celsius')
          .meta({
            title: 'Temperature in',
            labels: { celsius: 'Celsius (°C)', fahrenheit: 'Fahrenheit (°F)' },
          }),
        days: z.number().int().min(0).max(7).default(4).meta({ title: 'Days after today' }),
      }),
      label: ({ place }) => `Weather in ${String(place).split(/,| \(/)[0]}`,
    },
    {
      type: 'live_value',
      title: 'Live value',
      description:
        'One value from another service, such as a temperature, a price or a count, kept up to date.' +
        LIVE,
      size: { w: 3, h: 2 },
      settings: z.strictObject({
        reading,
        value: path('Value', 'live_value').default(''),
        caption: text('Caption', 200).default('').describe('Shown above the value.'),
        ...format,
        look: z
          .enum(['figure', 'large', 'text', 'pill', 'bar'])
          .default('figure')
          .meta({
            title: 'Appearance',
            labels: {
              figure: 'Figure',
              large: 'Large figure',
              text: 'Ordinary text',
              pill: 'Coloured label',
              bar: 'Figure with a bar',
            },
          }),
        low: bounds.low.meta({ title: 'Bar starts at', when: { field: 'look', is: ['bar'] } }),
        high: bounds.high.meta({ title: 'Bar ends at', when: { field: 'look', is: ['bar'] } }),
        rules,
      }),
      label: labelOf('Live value'),
    },
    {
      type: 'live_values',
      title: 'Live values',
      description:
        'Several values together, from one connection or many, such as every sensor in the house.' +
        LIVE,
      size: { w: 4, h: 4 },
      settings: z.strictObject({
        layout: z
          .enum(['rows', 'tiles'])
          .default('rows')
          .meta({ title: 'Layout', labels: { rows: 'Rows', tiles: 'Tiles' } }),
        items: z
          .array(
            z.strictObject({
              label: text('Name', 100).min(1),
              icon: z
                .string()
                .max(MAX_PAGE_ICON)
                .refine(isPageIcon, 'Use one emoji or the name of a built-in icon.')
                .default('')
                .describe(PAGE_ICON)
                .meta({ title: 'Icon', editor: 'icon' }),
              reading,
              value: path('Value', 'live_value').default(''),
              ...format,
              rules,
            }),
          )
          .min(1, 'Add at least one value.')
          .max(30)
          .meta({ title: 'Values' }),
      }),
      label: labelOf('Live values'),
    },
    {
      type: 'live_list',
      title: 'Live list',
      description:
        'Rows from a list in another service’s reply, such as orders, issues or departures. Choose the fields to show, how to sort them and which to leave out. The first field is the main one.' +
        LIVE +
        ' The paths of fields start from one item of the list.',
      size: { w: 6, h: 6 },
      settings: z.strictObject({
        reading,
        list: path('List', 'live_list').default('').describe('Empty if the whole reply is a list.'),
        layout: z
          .enum(['rows', 'table'])
          .default('rows')
          .meta({ title: 'Layout', labels: { rows: 'Rows', table: 'Table' } }),
        fields: z
          .array(
            z.strictObject({
              label: text('Name', 60).default('').describe('The heading in a table.'),
              value: path('Value', 'live_field').default(''),
              ...format,
              rules,
            }),
          )
          .min(1, 'Add at least one field.')
          .max(8)
          .meta({ title: 'Fields' }),
        link: path('Link', 'live_field')
          .default('')
          .describe('A field with a web address, to open from the first field.'),
        only: z
          .array(
            z.strictObject({
              value: path('Value', 'live_field'),
              test: z
                .enum(TESTS)
                .default('is')
                .meta({
                  title: 'If it',
                  labels: {
                    is: 'is',
                    is_not: 'is not',
                    contains: 'contains',
                    above: 'is above',
                    below: 'is below',
                    empty: 'is empty',
                  },
                }),
              against: text('This', 100)
                .default('')
                .meta({
                  title: 'This',
                  when: { field: 'test', is: ['is', 'is_not', 'contains', 'above', 'below'] },
                }),
            }),
          )
          .max(5)
          .default([])
          .describe('A row shows only if all of these are true.')
          .meta({ title: 'Only show rows where' }),
        sort: path('Sort by', 'live_field').default('').describe('Empty to keep their order.'),
        order: z
          .enum(['up', 'down'])
          .default('up')
          .meta({ title: 'Order', labels: { up: 'Lowest first', down: 'Highest first' } }),
        count: z.number().int().min(1).max(100).default(10).meta({ title: 'How many to show' }),
        empty: text('If there are none', 200).default('').describe('What to say then.'),
      }),
      label: labelOf('Live list'),
    },
    {
      type: 'live_chart',
      title: 'Live chart',
      description:
        'A chart from another service: either of a list in its reply, or of one value that the deck records every ten minutes while this widget is on a dashboard. Use recorded for services that only say what is true now. Recording starts when the widget is added, and is kept for 90 days.' +
        LIVE,
      size: { w: 6, h: 4 },
      fills: true,
      settings: z.strictObject({
        reading,
        from: z
          .enum(['list', 'recorded'])
          .default('list')
          .meta({
            title: 'Points',
            labels: { list: 'A list in the reply', recorded: 'One value, recorded over time' },
          }),
        list: path('List', 'live_list')
          .default('')
          .describe('Empty if the whole reply is a list.')
          .meta({ title: 'List', editor: 'live_list', when: { field: 'from', is: ['list'] } }),
        label: path('Label of each point', 'live_label')
          .default('')
          .describe(
            'Such as a name or a date. Dates are spaced by time. If the list has only numbers in it, choose the list that has their names or dates.',
          )
          .meta({
            title: 'Label of each point',
            editor: 'live_label',
            when: { field: 'from', is: ['list'] },
          }),
        value: path('Value', 'live_field').default(''),
        days: z
          .number()
          .int()
          .min(1)
          .max(KEPT_DAYS)
          .default(7)
          .meta({ title: 'Days to show', when: { field: 'from', is: ['recorded'] } }),
        kind: z
          .enum(['line', 'bar'])
          .default('line')
          .meta({ title: 'Kind', labels: { line: 'Line', bar: 'Bars' } }),
        colour: z
          .enum(['none', ...LABEL_COLOURS])
          .default('none')
          .meta({ title: 'Colour', labels: { none: 'The theme’s colour', ...COLOURS } }),
        unit: text('Unit', 20).default('').describe('Shown after each number.'),
        low: text('Lowest on the scale', 20)
          .regex(/^(-?\d+(\.\d+)?)?$/, 'Use a number, or leave it empty.')
          .default('')
          .describe('Empty to fit the values.')
          .meta({ title: 'Lowest on the scale', when: { field: 'kind', is: ['line'] } }),
        high: text('Highest on the scale', 20)
          .regex(/^(-?\d+(\.\d+)?)?$/, 'Use a number, or leave it empty.')
          .default('')
          .describe('Empty to fit the values.')
          .meta({ title: 'Highest on the scale', when: { field: 'kind', is: ['line'] } }),
      }),
      label: labelOf('Live chart'),
    },
  ],
  scheduled: ({ db, now }) => recordSamples(db, now),
  overview: ({ db }) => liveOverview(db),
})
