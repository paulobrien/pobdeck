import { ArrowLeft, Bot, Trash2, User } from 'lucide-react'
import { useRef, useState } from 'react'
import { ErrorMessage, useAction } from './action.js'
import {
  runCommand,
  type Activity,
  type Actor,
  type ChangeDetail,
  type RecordState,
  type TrashItem,
} from './api.js'
import { useCommand, useDeck } from './deck.js'
import { Dialog } from './dialog.js'
import { Empty } from './empty.js'
import { Segments } from './filter-group.js'
import { describe, describeDay, formatClock, formatTime } from './format.js'
import { locale, plural, t, translate, translateSummary } from './language.js'
import { withoutMarks } from '../shared/markdown.js'
import { PageHeader } from './page-header.js'
import { kinds, typeLabel } from './record-types.js'

const PAGE = 50
type Who = 'everyone' | 'owner' | 'agents'
interface Filters {
  by?: string
  type?: string
}

export function HistoryScreen({ path }: { path: string }) {
  const trash = useCommand<{ items: TrashItem[] }>('trash_list', { limit: 100 })
  const [who, setWho] = useState<Who>('everyone')
  const [kind, setKind] = useState('')
  const items = trash.data?.items ?? []

  if (path === 'trash') return <Trash items={trash.data && items} error={trash.error} />
  const filters: Filters = { ...(who !== 'everyone' && { by: who }), ...(kind && { type: kind }) }
  return (
    <>
      <PageHeader title={t('History')}>
        <Segments
          label={t('Changes by')}
          value={who}
          onValueChange={setWho}
          options={[
            { value: 'everyone', label: t('Everyone') },
            { value: 'owner', label: t('You'), icon: <User aria-hidden="true" /> },
            { value: 'agents', label: t('Agents'), icon: <Bot aria-hidden="true" /> },
          ]}
        />
        <select
          className="pds-input deck-filter"
          aria-label={t('Kind of thing')}
          value={kind}
          onChange={(event) => setKind(event.target.value)}
        >
          <option value="">{t('Everything|history')}</option>
          {kinds()
            .map(([type, label]) => [type, t(label)] as const)
            .toSorted(([, a], [, b]) => a.localeCompare(b, locale()))
            .map(([type, label]) => (
              <option key={type} value={type}>
                {label}
              </option>
            ))}
        </select>
        <a href="#/history/trash" className="pds-button pds-button-outline">
          <Trash2 aria-hidden="true" />
          {t('Trash')}
          {items.length > 0 && <span className="pds-filter-count">{items.length}</span>}
        </a>
      </PageHeader>
      <ErrorMessage error={trash.error} />
      <div className="pds-card pds-card-lg deck-history">
        <Entries key={JSON.stringify(filters)} filters={filters} />
      </div>
    </>
  )
}

const dayOf = (iso: string) => new Date(iso).toLocaleDateString('sv')

/** Some entries by day, then a button for older ones, which another of these shows. */
function Entries({
  filters,
  before,
  lastDay,
}: {
  filters: Filters
  /** The id of the entry these come after. */
  before?: string
  /** The day that is already named above. */
  lastDay?: string
}) {
  const { today } = useDeck()
  const [more, setMore] = useState(false)
  const { data, error } = useCommand<{ activity: Activity[] }>('activity_list', {
    limit: PAGE,
    ...filters,
    ...(before && { before }),
  })
  if (!data) return <ErrorMessage error={error} />
  const { activity } = data
  const last = activity.at(-1)
  return (
    <>
      <ErrorMessage error={error} />
      {activity.length === 0 && (
        <p className="pds-hint">
          {t(
            before
              ? 'There is nothing older.'
              : filters.by || filters.type
                ? 'Nothing matches'
                : 'Nothing has changed yet.',
          )}
        </p>
      )}
      {[...Map.groupBy(activity, ({ at }) => dayOf(at))].map(([day, entries]) => (
        <section key={day} aria-label={describeDay(day, today)}>
          {day !== lastDay && <h2 className="deck-history-day">{describeDay(day, today)}</h2>}
          <ol>
            {entries.map((entry) => (
              <ActivityEntry key={entry.id} entry={entry} />
            ))}
          </ol>
        </section>
      ))}
      {last &&
        activity.length === PAGE &&
        (more ? (
          <Entries filters={filters} before={last.id} lastDay={dayOf(last.at)} />
        ) : (
          <button
            type="button"
            className="pds-button pds-button-outline justify-self-start"
            onClick={() => setMore(true)}
          >
            {t('Show older')}
          </button>
        ))}
    </>
  )
}

const NAMED = 3

function ActivityEntry({ entry }: { entry: Activity }) {
  const { refresh } = useDeck()
  const [details, setDetails] = useState<ChangeDetail[] | null>(null)
  const { busy, error, run } = useAction()
  const more = useRef<HTMLButtonElement>(null)
  const titles = entry.changes.map((change) => withoutMarks(change.title))
  const title = [
    ...titles.slice(0, NAMED),
    ...(titles.length > NAMED
      ? [plural(titles.length - NAMED, '{count} more', '{count} more')]
      : []),
  ].join(', ')
  const summary = translateSummary(entry.summary)

  const undo = () =>
    run(async () => {
      await runCommand('undo', { activityId: entry.id })
      // The button that was pressed goes away.
      more.current?.focus()
      await refresh()
    })
  const toggleDetails = () =>
    details
      ? setDetails(null)
      : void run(async () => {
          const result = await runCommand<{ activity: { changes: ChangeDetail[] }[] }>(
            'activity_list',
            { id: entry.id },
          )
          setDetails(result.activity[0]!.changes)
        })

  return (
    <li className="deck-history-entry">
      <time dateTime={entry.at} className="pds-hint" title={formatTime(entry.at)}>
        {formatClock(entry.at)}
      </time>
      <Who actor={entry.by} />
      <span className="pds-label break-words">{summary}</span>
      <span className="pds-hint break-words deck-history-title">{title}</span>
      <span className="deck-history-actions">
        {entry.changes.length > 0 && (
          <button
            ref={more}
            type="button"
            className="pds-button pds-button-sm"
            aria-expanded={details !== null}
            aria-label={t('Details: {change}', { change: `${summary}, ${title}` })}
            onClick={toggleDetails}
          >
            {t(details ? 'Hide details' : 'Details')}
          </button>
        )}
        {entry.canUndo && (
          <button
            type="button"
            className="pds-button pds-button-sm pds-button-outline"
            aria-label={t('Undo: {change}', { change: `${summary}, ${title}` })}
            disabled={busy}
            onClick={undo}
          >
            {t('Undo')}
          </button>
        )}
      </span>
      {(error !== null || details) && (
        <div className="deck-history-details">
          <ErrorMessage error={error} />
          {details?.map((change) => (
            <div key={change.id} className="deck-panel grid gap-3">
              {details.length > 1 && (
                <p className="pds-label break-words">{withoutMarks(change.title)}</p>
              )}
              <dl className="grid gap-3">
                {differences(change).map(({ name, before, after }) => (
                  <div key={name}>
                    <dt className="pds-label">{name}</dt>
                    {before !== null && (
                      <dd className="break-words whitespace-pre-wrap">
                        <del>{before}</del>
                      </dd>
                    )}
                    {after !== null && <dd className="break-words whitespace-pre-wrap">{after}</dd>}
                  </div>
                ))}
              </dl>
            </div>
          ))}
        </div>
      )}
    </li>
  )
}

/** Who made a change. There is one owner, so they need no name. */
function Who({ actor }: { actor: Actor }) {
  const agent = actor.via === 'mcp'
  const Icon = agent ? Bot : User
  // The deck filled itself when it was new.
  const own = actor.name === 'BotDeck' ? actor.name : t('You')
  const who = agent ? (actor.client ?? t('An agent')) : own
  return (
    <span className="deck-who" title={describe(actor)}>
      <Icon aria-hidden="true" />
      <span className="deck-clip">{who}</span>
    </span>
  )
}

function Trash({ items, error }: { items: TrashItem[] | null; error: string | null }) {
  const back = useRef<HTMLAnchorElement>(null)
  // The button that was pressed goes away with its item, so move focus somewhere that stays.
  const moveFocus = () => back.current?.focus()
  return (
    <>
      <PageHeader title={t('Trash')}>
        <a ref={back} href="#/history" className="pds-button pds-button-outline">
          <ArrowLeft aria-hidden="true" />
          {t('History')}
        </a>
        {items && items.length > 1 && (
          <EraseButton items={items} label={t('Empty the trash')} onErased={moveFocus} />
        )}
      </PageHeader>
      <ErrorMessage error={error} />
      {items?.length === 0 && (
        <Empty title={t('The trash is empty.')}>
          {t('What you or an agent deletes waits here until you delete it for good.')}
        </Empty>
      )}
      {items && items.length > 0 && (
        <ul className="pds-card pds-card-lg deck-history">
          {items.map((item) => (
            <TrashEntry key={`${item.type} ${item.id}`} item={item} onGone={moveFocus} />
          ))}
        </ul>
      )}
    </>
  )
}

/** The commonest names of the parts of a record are translated. */
const translateField = (name: string) => translate(`${name}|field`).replace(/\|field$/, '')

const describeValue = (value: unknown) =>
  typeof value === 'boolean' ? t(value ? 'yes' : 'no') : value === null ? '–' : String(value)

/** Lists each value as text by its path, such as `position y`. */
function flatten(value: unknown, path: string[] = []): [string, string][] {
  if (typeof value !== 'object' || value === null) return [[path.join(' '), describeValue(value)]]
  return Object.entries(value).flatMap(([key, child]) =>
    // Count list items from one, as people do.
    flatten(child, [...path, Array.isArray(value) ? String(Number(key) + 1) : translateField(key)]),
  )
}

const values = (state: RecordState | null) =>
  new Map(state ? flatten({ ...state.data, 'in the trash': state.inTrash }) : [])

/** What a change replaced. For something new, everything it started with. */
function differences(change: ChangeDetail) {
  const before = values(change.before)
  const after = values(change.after)
  return [...new Set([...before.keys(), ...after.keys()])]
    .map((name) => ({ name, before: before.get(name) ?? null, after: after.get(name) ?? null }))
    .filter((row) => row.before !== row.after)
}

/** Asks before deleting for good, because this is the one thing that cannot be undone. */
function EraseButton({
  items: current,
  label,
  onErased,
}: {
  items: TrashItem[]
  label: string
  onErased: () => void
}) {
  const { refresh } = useDeck()
  const { busy, error, run } = useAction()
  // Only what was listed when the question was asked, in case more arrives before the answer.
  const [items, setItems] = useState<TrashItem[] | null>(null)

  const erase = (close: () => void) =>
    run(async () => {
      await runCommand('trash_erase', { items: items!.map(({ type, id }) => ({ type, id })) })
      close()
      onErased()
      await refresh()
    })

  return (
    <>
      <button
        type="button"
        className="pds-button pds-button-sm"
        aria-label={
          current.length === 1
            ? t('{action}: {title}', { action: label, title: current[0]!.title })
            : label
        }
        onClick={() => setItems(current)}
      >
        {label}
      </button>
      {items && (
        <Dialog title={t('Delete for good?')} onClose={() => setItems(null)}>
          {(close) => (
            <>
              <p>
                {plural(
                  items.length,
                  'Delete this for good, along with all saved history?',
                  'Delete these {count} items for good, along with all saved history?',
                )}{' '}
                {items.some(({ type }) => type === 'dashboard') &&
                  `${t('A dashboard’s widgets are deleted too.')} `}{' '}
                {t('This cannot be undone.')}
              </p>
              <ErrorMessage error={error} />
              <div className="flex flex-wrap gap-2">
                <button type="button" className="pds-button pds-button-outline" onClick={close}>
                  {t('Keep')}
                </button>
                <button
                  type="button"
                  className="pds-button pds-button-destructive"
                  disabled={busy}
                  onClick={() => void erase(close)}
                >
                  {t('Delete for good')}
                </button>
              </div>
            </>
          )}
        </Dialog>
      )}
    </>
  )
}

function TrashEntry({ item, onGone }: { item: TrashItem; onGone: () => void }) {
  const { refresh } = useDeck()
  const { busy, error, run } = useAction()
  const restore = () =>
    run(async () => {
      await runCommand('trash_restore', { type: item.type, id: item.id })
      onGone()
      await refresh()
    })
  const kind = typeLabel(item.type)

  return (
    <li className="deck-history-entry" data-trash>
      <span className="pds-hint">{kind ? t(kind) : ''}</span>
      <span className="pds-label break-words">{withoutMarks(item.title)}</span>
      <span className="pds-hint break-words deck-history-title">
        {t('Deleted by {name}', { name: describe(item.deletedBy) })} · {formatTime(item.deletedAt)}
      </span>
      <span className="deck-history-actions">
        <button
          type="button"
          className="pds-button pds-button-sm pds-button-outline"
          aria-label={t('Restore: {title}', { title: item.title })}
          disabled={busy}
          onClick={restore}
        >
          {t('Restore')}
        </button>
        <EraseButton items={[item]} label={t('Delete for good')} onErased={onGone} />
      </span>
      {error !== null && (
        <div className="deck-history-details">
          <ErrorMessage error={error} />
        </div>
      )}
    </li>
  )
}
