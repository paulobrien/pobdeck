import type { GalleryEntry } from '../../app/deck.js'
import { t } from '../../app/language.js'
import type { Note, Page } from './notes.js'

function sampleNotes(today: string) {
  const at = `${today}T09:00:00.000Z`
  const page = (id: string, title: string, icon: string): Page => ({
    id,
    version: 1,
    title,
    icon,
    parent: null,
    tags: [],
    favourite: false,
    archived: false,
    template: 'none',
    day: null,
    createdAt: at,
    updatedAt: at,
  })
  const pages = [
    page('1', t('Packing list'), '🎒'),
    page('2', t('Books to read'), '📚'),
    page('3', t('Garden plan'), '🌱'),
  ]
  const text = [t('Boots'), t('Torch'), t('Chargers')].map((item) => `- [ ] ${item}`).join('\n')
  const notes: Note[] = pages.map((each) => ({
    ...each,
    text,
    cover: null,
    updatedBy: { name: t('You'), via: 'ui', client: null },
  }))
  return { pages, tags: [], notes: notes.slice(0, 1), noteCount: 1 }
}

const own: GalleryEntry['own'] = {
  command: 'notes_list',
  input: () => ({ outline: true }),
  isEmpty: (data: { pages: Page[] }) => newest(data) === undefined,
  sample: (today) => ({ notes_list: () => sampleNotes(today) }),
}
const newest = ({ pages }: { pages: Page[] }) =>
  pages
    .filter(({ archived, template }) => !archived && template === 'none')
    .toSorted((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0]

export const gallery: Record<string, GalleryEntry> = {
  notes: {
    group: 'Notes',
    about: 'Your latest notes, and a button to write one.',
    icon: 'note',
    settings: () => ({ count: 2 }),
    own,
  },
  note_pinned: {
    group: 'Notes',
    about: 'One note, always in view.',
    icon: 'note',
    settings: (data: { pages: Page[] }) => ({ note: newest(data)?.id ?? '' }),
    own,
  },
  notes_recent: {
    group: 'Notes',
    about: 'Links to the notes you changed last.',
    icon: 'note',
    own,
  },
  note_capture: {
    group: 'Notes',
    about: 'A box to catch a thought in.',
    icon: 'note',
    suggested: 6,
  },
}
