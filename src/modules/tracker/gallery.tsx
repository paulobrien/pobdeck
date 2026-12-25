import type { GalleryEntry } from '../../app/deck.js'
import { t } from '../../app/language.js'
import type { Item, TrackerData } from './items.js'

function sampleItems(today: string): TrackerData {
  const item = (id: string, title: string, headline: string, status: Item['status']): Item => ({
    id,
    version: 1,
    title,
    headline,
    status,
    group: t('Home'),
    details: '',
    source: '',
    url: '',
    date: null,
    request: '',
    updatedAt: `${today}T09:00:00.000Z`,
    updatedBy: { name: t('You'), via: 'ui', client: null },
  })
  return {
    today,
    counts: { needs_you: 1, watching: 1, waiting: 1 },
    groups: [{ id: '1', name: t('Home') }],
    items: [
      item('1', t('Boiler service'), t('Two times offered. Choose one'), 'needs_you'),
      item('2', t('Parcel'), t('Left the warehouse'), 'waiting'),
    ],
  }
}

const sample = (today: string) => ({
  tracker_list: ({ status }: { status?: string }) => {
    const data = sampleItems(today)
    return status === 'needs_you' ? { ...data, items: data.items.slice(0, 1) } : data
  },
})
const own: GalleryEntry['own'] = {
  command: 'tracker_list',
  input: () => ({ limit: 1 }),
  isEmpty: ({ items }: TrackerData) => items.length === 0,
  sample,
}

export const gallery: Record<string, GalleryEntry> = {
  tracker_attention: {
    group: 'Tracker',
    about: 'A banner that says what needs you.',
    icon: 'bell',
    own: { ...own, isEmpty: ({ counts }: TrackerData) => counts.needs_you === 0 },
  },
  tracker_filter: {
    group: 'Tracker',
    about: 'Buttons that narrow the tracked items below them.',
    icon: 'eye',
    own,
  },
  tracker_items: {
    group: 'Tracker',
    about: 'What your agents follow for you.',
    icon: 'eye',
    settings: ({ items }: TrackerData) => ({ group: items[0]?.group ?? '' }),
    own,
  },
}
