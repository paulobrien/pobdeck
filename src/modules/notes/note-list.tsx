import { inSentence, plural, t, type Message } from '../../app/language.js'
import { ArrowUpDown, LayoutGrid, ListChecks, Settings2 } from 'lucide-react'
import { useDeferredValue, useEffect, useState, type ReactNode } from 'react'
import { ErrorMessage, useAction } from '../../app/action.js'
import { runCommand } from '../../app/api.js'
import { WaitingComments } from '../../app/comments.js'
import { useCommand, useDeck } from '../../app/deck.js'
import { ColourLabel } from '../../app/fields.js'
import { describeWhen } from '../../app/format.js'
import { Menu } from '../../app/menu.js'
import { PageIcon } from '../../app/page-icon.js'
import { useRemembered } from '../../app/remembered.js'
import { withoutMarks } from '../../shared/markdown.js'
import { Files } from './import.js'
import { addressOf, type Note, type Tag } from './notes.js'
import { ParentPicker } from './parent-picker.js'
import { TagDialog } from './tag-dialog.js'
import { TagBox, useOrganise } from './tags-input.js'

const SORTS = { changed: 'Last changed', created: 'Newest', title: 'Title' } satisfies Record<
  string,
  Message
>
/** As many as one request can read. Past that, words or a tag find the rest. */
const MOST = 100
const FEW = 30
const TITLES: Record<string, Message> = {
  favourites: 'Favourites',
  daily: 'Daily notes',
  templates: 'Templates',
  archive: 'Archive|place',
}

/** How the notes are shown: one line each beside the open note, or as cards with the page. */
export type Mode = 'list' | 'cards'

/** Notes with their first lines: all of them, favourites, the archive, or those with a tag. */
export function NoteList({
  view,
  tags,
  current,
  mode,
  onMode,
  onNotes,
  before,
  after,
}: {
  view: string
  tags: Tag[]
  /** The id of the open note. */
  current: string | null
  mode: Mode
  onMode: (mode: Mode) => void
  /** Told the ids of the notes shown. */
  onNotes: (ids: string[]) => void
  /** Beside its title. */
  before: ReactNode
  after: ReactNode
}) {
  const tag = tags.find(({ id }) => view === `tag:${id}`)
  const { today } = useDeck()
  const [query, setQuery] = useState('')
  const searched = useDeferredValue(query.trim())
  const [sort, setSort] = useRemembered<keyof typeof SORTS>('notes-sort', 'changed')
  const [limit, setLimit] = useState(FEW)
  const [selecting, setSelecting] = useState(false)
  const [selected, setSelected] = useState<string[]>([])
  const [editing, setEditing] = useState(false)
  const { data, error } = useCommand<{ notes: Note[]; found: number; noteCount: number }>(
    'notes_list',
    {
      limit,
      sort,
      ...(searched && { query: searched }),
      ...(tag && { tag: tag.path }),
      ...(view === 'favourites' && { favourites: true }),
      ...(view === 'archive' && { archived: true }),
      ...(view === 'templates' && { templates: true }),
      ...(view === 'daily' && { daily: true }),
    },
  )
  const isGone = view.startsWith('tag:') && !tag
  useEffect(() => {
    if (data && !isGone) onNotes(data.notes.map(({ id }) => id))
  }, [data, onNotes, isGone])
  if (isGone) {
    return (
      <div className="deck-notes-list">
        <header className="deck-list-bar">
          <div>{before}</div>
        </header>
        <p>{t('This tag is no longer on the deck. It may be in the trash, under History.')}</p>
      </div>
    )
  }
  const title = tag ? tag.path : t(TITLES[view] ?? 'All notes')
  // A note that has gone, or does not fit any more, is not selected either.
  const chosen = selected.filter((id) => data?.notes.some((note) => note.id === id))
  const look = (note: Note) => ({
    note,
    tags,
    today,
    current: note.id === current,
    ...(selecting && {
      selected: chosen.includes(note.id),
      onSelect: (on: boolean) =>
        setSelected(on ? [...chosen, note.id] : chosen.filter((id) => id !== note.id)),
    }),
  })

  return (
    <div className="deck-notes-list" data-mode={mode}>
      <header className="deck-list-bar">
        <div>
          {before}
          <h2 className="pds-card-title">
            {tag ? <ColourLabel colour={tag.colour}>{title}</ColourLabel> : title}
          </h2>
          {tag && (
            <button
              type="button"
              className="pds-button pds-icon-button"
              aria-label={t('Change this tag')}
              title={t('Change this tag')}
              onClick={() => setEditing(true)}
            >
              <Settings2 aria-hidden="true" />
            </button>
          )}
          {after}
        </div>
        <div>
          <input
            type="search"
            className="pds-input"
            aria-label={t('Search {title}', { title: tag ? title : inSentence(title) })}
            placeholder={t('Search')}
            maxLength={200}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          {/* Daily notes are always in the order of their days. */}
          {view !== 'daily' && (
            <Menu
              label={t('Sort by')}
              className="pds-button pds-icon-button"
              items={Object.entries<Message>(SORTS).map(([value, label]) => ({
                label: t(label),
                checked: value === sort,
                run: () => setSort(value as keyof typeof SORTS),
              }))}
            >
              <ArrowUpDown aria-hidden="true" />
            </Menu>
          )}
          <button
            type="button"
            className="pds-button pds-icon-button deck-toggle"
            aria-label={t('Show as cards')}
            title={t(mode === 'cards' ? 'Show as a list' : 'Show as cards')}
            aria-pressed={mode === 'cards'}
            onClick={() => onMode(mode === 'cards' ? 'list' : 'cards')}
          >
            <LayoutGrid aria-hidden="true" />
          </button>
          <button
            type="button"
            className="pds-button pds-icon-button deck-toggle"
            aria-label={t('Select')}
            title={t('Select')}
            aria-pressed={selecting}
            onClick={() => {
              setSelecting(!selecting)
              setSelected([])
            }}
          >
            <ListChecks aria-hidden="true" />
          </button>
        </div>
      </header>
      <ErrorMessage error={error} />
      {selecting && data && (
        <SelectionBar
          chosen={chosen}
          tags={tags}
          isArchive={view === 'archive'}
          onAll={() => setSelected(data.notes.map(({ id }) => id))}
          onDone={() => setSelected([])}
        />
      )}
      {data?.found === 0 && (
        <p>
          {searched
            ? t('Nothing found.')
            : data.noteCount === 0
              ? t('Nothing here yet. Start a note, or bring some in from another app.')
              : t(
                  view === 'favourites'
                    ? 'No favourites yet. Open a note and choose “Add to favourites” from its menu.'
                    : 'No notes here.',
                )}
        </p>
      )}
      <ul className={mode === 'cards' ? 'deck-note-cards' : 'deck-note-rows'}>
        {data?.notes.map((note) => (
          <li key={note.id}>
            {mode === 'cards' ? <NoteCard {...look(note)} /> : <NoteRow {...look(note)} />}
          </li>
        ))}
      </ul>
      {data && data.found > data.notes.length && (
        <div className="flex flex-wrap items-center gap-3">
          {limit < MOST && (
            <button
              type="button"
              className="pds-button pds-button-outline"
              onClick={() => setLimit(MOST)}
            >
              {t('Show more')}
            </button>
          )}
          <p className="pds-hint">
            {t('{shown} of {total}.', { shown: data.notes.length, total: data.found })}{' '}
            {limit === MOST && t('Search to find the rest.')}
          </p>
        </div>
      )}
      {!view && <Files />}
      {editing && tag && <TagDialog tag={tag} onClose={() => setEditing(false)} />}
    </div>
  )
}

function SelectionBar({
  chosen,
  tags,
  isArchive,
  onAll,
  onDone,
}: {
  chosen: string[]
  tags: Tag[]
  isArchive: boolean
  onAll: () => void
  onDone: () => void
}) {
  const { refresh } = useDeck()
  const { busy, error, organise } = useOrganise()
  const deleting = useAction()
  const [moving, setMoving] = useState(false)
  const none = busy || deleting.busy || chosen.length === 0
  const act = async (changes: object) => {
    await organise(chosen, changes)
    setMoving(false)
  }
  const button = (label: string, changes: object) => (
    <button
      type="button"
      className="pds-button pds-button-sm pds-button-outline"
      disabled={none}
      onClick={() => void act(changes)}
    >
      {label}
    </button>
  )
  return (
    <div className="deck-panel deck-selection" role="group" aria-label={t('Selected notes')}>
      <span role="status">{plural(chosen.length, '{count} selected', '{count} selected')}</span>
      <button type="button" className="pds-button pds-button-sm" onClick={onAll}>
        {t('Select all')}
      </button>
      <span className="deck-tag">
        <TagBox all={tags} disabled={none} onAdd={(path) => void act({ addTags: [path] })} />
      </span>
      {button(t('Add to favourites'), { favourite: true })}
      {button(t(isArchive ? 'Take out of archive' : 'Archive'), { archived: !isArchive })}
      <button
        type="button"
        className="pds-button pds-button-sm pds-button-outline"
        disabled={none}
        aria-expanded={moving}
        onClick={() => setMoving(!moving)}
      >
        {t('Move')}
      </button>
      <button
        type="button"
        className="pds-button pds-button-sm"
        disabled={none}
        title={t('Notes inside these are deleted too')}
        onClick={() =>
          void deleting.run(async () => {
            await runCommand('notes_organise', { action: 'delete', notes: chosen })
            onDone()
            await refresh()
          })
        }
      >
        {t('Delete')}
      </button>
      {moving && (
        <label className="grid w-full gap-2">
          <span className="pds-label">{t('Move them inside')}</span>
          <ParentPicker
            children={chosen}
            value={null}
            choose
            onChange={(parent) => void act({ parent })}
          />
        </label>
      )}
      <ErrorMessage error={error ?? deleting.error} />
    </div>
  )
}

interface Shown {
  note: Note
  tags: Tag[]
  today: string
  current: boolean
  selected?: boolean
  onSelect?: (on: boolean) => void
}

/** What to call a note, and the words to show under that. */
function describeNote({ title, text, match }: Note) {
  const words = withoutMarks(text).trim()
  const [first = '', ...rest] = words.split('\n')
  const name = title || first || t('Untitled')
  // Words found in the title are already in view.
  const found = match && withoutMarks(match)
  const start = title ? words : rest.join('\n').trim()
  return { name, start: found && found !== name ? found : start.slice(0, 300) }
}

const colourOf = (tags: Tag[], path: string) =>
  tags.find((tag) => tag.path === path)?.colour ?? 'grey'

/** The design system's ListRow. */
function NoteRow({ note, tags, today, current, selected, onSelect }: Shown) {
  const { name, start } = describeNote(note)
  const content = (
    <>
      <span className="pds-list-row-head">
        {onSelect && (
          <input
            type="checkbox"
            className="deck-checkbox"
            aria-label={name}
            checked={selected}
            onChange={(event) => onSelect(event.target.checked)}
          />
        )}
        <PageIcon icon={note.icon || 'note'} />
        <span className="pds-list-row-title">{name}</span>
        <WaitingComments type="note" id={note.id} />
        <span className="pds-list-row-meta">{describeWhen(note.updatedAt, today)}</span>
      </span>
      <span className="pds-list-row-text">
        {note.tags.map((path) => (
          <span
            key={path}
            className="deck-dot"
            data-colour={colourOf(tags, path)}
            role="img"
            aria-label={path}
            title={path}
          />
        ))}
        {start.replace(/\s+/g, ' ')}
      </span>
    </>
  )
  return onSelect ? (
    <label className="pds-list-row" data-selected={selected || undefined}>
      {content}
    </label>
  ) : (
    <a
      href={addressOf(note.id)}
      className="pds-list-row"
      aria-current={current ? 'page' : undefined}
    >
      {content}
    </a>
  )
}

/** The name and first lines of a note, to open it by. */
function NoteCard({ note, tags, today, selected, onSelect }: Shown) {
  const { name, start } = describeNote(note)
  const content = (
    <>
      <span className="deck-note-card-title">
        <PageIcon icon={note.icon} />
        <span>{name}</span>
      </span>
      {start && <span className="deck-note-card-text">{start}</span>}
      <span className="deck-note-card-tags">
        {note.tags.map((path) => (
          <ColourLabel key={path} colour={colourOf(tags, path)}>
            {path}
          </ColourLabel>
        ))}
        <WaitingComments type="note" id={note.id} />
        <span className="pds-hint">{describeWhen(note.updatedAt, today)}</span>
      </span>
    </>
  )
  if (!onSelect) {
    return (
      <a href={addressOf(note.id)} className="pds-card deck-note-card">
        {content}
      </a>
    )
  }
  return (
    <label className="pds-card deck-note-card" data-selected={selected || undefined}>
      <input
        type="checkbox"
        className="deck-checkbox"
        aria-label={name}
        checked={selected}
        onChange={(event) => onSelect(event.target.checked)}
      />
      {content}
    </label>
  )
}
