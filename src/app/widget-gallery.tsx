import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { LabelColour } from '../shared/colours.js'
import type { Style } from '../shared/look.js'
import type { Widget, WidgetType } from './api.js'
import { SampleContext, useCommand, useDeck, type GalleryEntry, type GalleryGroup } from './deck.js'
import { Icon } from './icons.js'
import { plural, t, translate, translateSetting } from './language.js'
import { gallery, ownTitles } from './modules.js'
import { initialValue } from './settings-form.js'
import { WidgetPicture } from './widget-content.js'

export const titleOf = ({ title }: WidgetType) => translateSetting(title)
/** Agents are also told how to write Markdown and use tools, which the form makes needless here. */
export const describeType = ({ type, description }: WidgetType) => {
  const about = gallery[type]?.about
  return about ? t(about) : translate(description.split(/ (?:In Markdown|For agents):/)[0]!)
}

/** In the order they are listed, with a colour for the icons of each. */
const COLOURS: Record<GalleryGroup, LabelColour> = {
  Calendar: 'violet',
  'Tasks and habits': 'green',
  Notes: 'amber',
  Tracker: 'teal',
  'Live data': 'pink',
  'Words and numbers': 'blue',
  Pictures: 'violet',
  'Web pages and code': 'grey',
}
const GROUPS = Object.keys(COLOURS) as GalleryGroup[]
export type Shelf = 'all' | 'suggested' | GalleryGroup

const plain = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase()

/** Every type of widget that suits, as pictures of it with the owner's own things. */
export function WidgetGallery({
  types,
  shelf,
  onShelf,
  search,
  onChoose,
}: {
  types: WidgetType[]
  shelf: Shelf
  onShelf: (shelf: Shelf) => void
  /** Looks through all of them, whichever shelf is chosen. */
  search: string
  onChoose: (type: WidgetType) => void
}) {
  const suggested = types
    .filter(({ type }) => gallery[type]?.suggested !== undefined)
    .sort((a, b) => gallery[a.type]!.suggested! - gallery[b.type]!.suggested!)
  const place = ({ type }: WidgetType) => {
    const group = gallery[type]?.group
    return group ? GROUPS.indexOf(group) : GROUPS.length
  }
  const all = types.toSorted((a, b) => place(a) - place(b))
  const onShelfOf = (name: Shelf) =>
    name === 'all'
      ? all
      : name === 'suggested'
        ? suggested
        : all.filter(({ type }) => gallery[type]?.group === name)
  const words = plain(search).split(/\s+/).filter(Boolean)
  const shown = words.length
    ? all.filter((type) => {
        const text = plain(`${titleOf(type)} ${describeType(type)}`)
        return words.every((word) => text.includes(word))
      })
    : onShelfOf(shelf)
  const list = useRef<HTMLUListElement>(null)
  useEffect(() => {
    list.current?.scrollTo(0, 0)
  }, [shelf, search])

  const shelves: { name: Shelf; label: string }[] = [
    { name: 'suggested', label: t('Suggested') },
    { name: 'all', label: t('All') },
    // One whose module is off has nothing in it.
    ...GROUPS.filter((name) => onShelfOf(name).length > 0).map((name) => ({
      name,
      label: t(name),
    })),
  ]
  return (
    <div className="deck-picker">
      <div role="group" aria-label={t('Kinds of widget')} className="deck-picker-shelves">
        {shelves.map(({ name, label }) => (
          <button
            key={name}
            type="button"
            className="deck-nav-link"
            aria-current={(!words.length && name === shelf) || undefined}
            onClick={() => onShelf(name)}
          >
            <span className="flex-1">{label}</span>
            <span className="pds-hint">{onShelfOf(name).length}</span>
          </button>
        ))}
      </div>
      <ul ref={list} className="deck-picker-tiles">
        {shown.map((type) => (
          <li key={type.type} className="deck-picker-tile">
            <div className="deck-picker-shot">
              <OnceSeen>
                <GalleryPicture type={type} />
              </OnceSeen>
            </div>
            <div className="deck-picker-words">
              <button
                type="button"
                className="deck-picker-name"
                aria-describedby={`about-${type.type}`}
                onClick={() => onChoose(type)}
              >
                {titleOf(type)}
              </button>
              <p id={`about-${type.type}`} className="pds-hint">
                {describeType(type)}
              </p>
            </div>
          </li>
        ))}
        {words.length > 0 && shown.length === 0 && (
          <li className="pds-hint">{t('No widget matches.')}</li>
        )}
      </ul>
      {words.length > 0 && (
        <p className="sr-only" role="status">
          {plural(shown.length, '{count} widget', '{count} widgets')}
        </p>
      )}
    </div>
  )
}

/** Waits until it scrolls into view, so that only pictures being looked at load anything. */
function OnceSeen({ children }: { children: ReactNode }) {
  const place = useRef<HTMLDivElement>(null)
  const [seen, setSeen] = useState(false)
  useEffect(() => {
    if (seen || !place.current) return
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some(({ isIntersecting }) => isIntersecting)) setSeen(true)
      },
      { rootMargin: '200px' },
    )
    observer.observe(place.current)
    return () => observer.disconnect()
  }, [seen])
  return seen ? children : <div ref={place} className="h-full" />
}

function GalleryPicture({ type }: { type: WidgetType }) {
  const entry = gallery[type.type]
  if (!entry) return <NoPicture />
  if (entry.own) return <OwnPicture type={type} entry={entry} own={entry.own} />
  return entry.settings || type.type === 'note_capture' ? (
    <Picture type={type} entry={entry} settings={entry.settings?.(null) ?? {}} />
  ) : (
    <NoPicture entry={entry} />
  )
}

function OwnPicture({
  type,
  entry,
  own,
}: {
  type: WidgetType
  entry: GalleryEntry
  own: NonNullable<GalleryEntry['own']>
}) {
  const { today } = useDeck()
  const { data, error } = useCommand<unknown>(own.command, own.input(today))
  if (data === null && !error) return null
  const sample = data === null || own.isEmpty(data) ? own.sample?.(today) : null
  if (sample === undefined) return <NoPicture entry={entry} />
  const found = sample ? sample[own.command]?.({}) : data
  return (
    <SampleContext value={sample}>
      <Picture type={type} entry={entry} settings={entry.settings?.(found) ?? {}} />
    </SampleContext>
  )
}

function Picture({
  type,
  entry,
  settings,
}: {
  type: WidgetType
  entry: GalleryEntry
  settings: Record<string, unknown>
}) {
  return (
    <WidgetPicture
      fallback={<NoPicture entry={entry} />}
      widget={pictured({
        type: type.type,
        title: ownTitles.has(type.type) || !type.canFit ? '' : titleOf(type),
        settings: { ...(initialValue(type.settings) as Record<string, unknown>), ...settings },
        height: type.canFit ? 'fit' : 'fixed',
        icon: entry.icon,
        colour: COLOURS[entry.group],
        style: type.defaultStyle,
      })}
    />
  )
}

/** A widget that is not on any dashboard. */
export const pictured = (
  widget: Pick<Widget, 'type' | 'title' | 'settings' | 'height'> & {
    style: Style
    icon?: Widget['icon']
    colour?: Widget['colour']
  },
): Widget =>
  ({
    id: `picture-${widget.type}`,
    version: 0,
    // Not a real one, so a filter in a picture changes nothing on the page.
    dashboard: `picture-${widget.type}`,
    ...widget,
  }) as Widget

function NoPicture({ entry }: { entry?: GalleryEntry }) {
  return (
    <span className="deck-picker-blank pds-tone-info">
      <Icon name={entry?.icon ?? 'sparkles'} />
    </span>
  )
}
