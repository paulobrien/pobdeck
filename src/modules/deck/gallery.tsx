import type { GalleryEntry } from '../../app/deck.js'
import { t } from '../../app/language.js'
import { addDays } from '../../shared/dates.js'

const ENERGY = [8.2, 7.6, 9.1, 7.9, 8.8, 11.4, 10.6]

export const gallery: Record<string, GalleryEntry> = {
  text: {
    group: 'Words and numbers',
    about: 'A reminder, a quote or a few paragraphs.',
    icon: 'note',
    settings: () => ({ text: t('**Small steps** count. Ring the dentist before lunch.') }),
  },
  number: {
    group: 'Words and numbers',
    about: 'One large number, with a unit and a caption.',
    icon: 'chart',
    suggested: 8,
    settings: () => ({ value: 412, unit: 'km', caption: t('Cycled this year') }),
  },
  list: {
    group: 'Words and numbers',
    about: 'A short list, with tick boxes if you like.',
    icon: 'list',
    settings: () => ({
      checklist: true,
      items: [
        { text: t('Boots'), done: true },
        { text: t('Torch'), done: false },
        { text: t('Chargers'), done: false },
      ],
    }),
  },
  link: {
    group: 'Words and numbers',
    about: 'One link to a web page.',
    icon: 'link',
    settings: () => ({ label: t('Train times'), url: 'https://example.com', description: '' }),
  },
  chart: {
    group: 'Words and numbers',
    about: 'Bars or a line, from numbers you type or paste.',
    icon: 'chart',
    suggested: 4,
    settings: () => ({
      kind: 'line',
      unit: 'kWh',
      points: ENERGY.map((value, index) => ({ label: String(index + 1), value })),
    }),
  },
  link_tiles: {
    group: 'Words and numbers',
    about: 'The sites you open most, as tiles.',
    icon: 'link',
    settings: () => ({
      links: [
        { label: t('Post'), url: '#/', icon: 'mail', colour: 'blue' },
        { label: t('Shopping'), url: '#/', icon: 'shopping', colour: 'pink' },
        { label: t('Music'), url: '#/', icon: 'music', colour: 'violet' },
        { label: t('Weather'), url: '#/', icon: 'weather', colour: 'teal' },
      ],
    }),
  },
  agenda: {
    group: 'Calendar',
    about: 'Dates that you or an agent type in.',
    icon: 'calendar',
    settings: () => {
      const today = new Date().toISOString().slice(0, 10)
      const event = (title: string, days: number, time: string, colour: string) => ({
        title,
        date: addDays(today, days),
        time,
        note: '',
        colour,
      })
      return {
        events: [
          event(t('Parcel'), 1, '', 'teal'),
          event(t('Dinner with friends'), 3, '19:30', 'pink'),
        ],
      }
    },
  },
  embed: {
    group: 'Web pages and code',
    about: 'A video, a map or a shared document.',
    icon: 'link',
  },
  html: {
    group: 'Web pages and code',
    about: 'Your own HTML, CSS and JavaScript.',
    icon: 'code',
    noPreview: 'It runs once it is on the dashboard.',
  },
}
