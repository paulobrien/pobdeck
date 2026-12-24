import { ErrorMessage } from '../../app/action.js'
import type { Widget } from '../../app/api.js'
import { Chart, type Point } from '../../app/chart.js'
import { useCommand } from '../../app/deck.js'
import { TONES } from '../../app/icons.js'
import { locale, t } from '../../app/language.js'
import { PageIcon } from '../../app/page-icon.js'
import { Stat } from '../../app/stat.js'
import { datePart } from '../../app/times.js'
import type { LabelColour } from '../../shared/colours.js'
import {
  asText,
  compare,
  isPlainDate,
  passes,
  pick,
  toNumber,
  toTime,
  type Json,
  type Test,
} from '../../shared/live.js'
import { useReplies, useReply } from './data.js'
import { ShownValue, useShown, WithReply, type Format } from './show.js'

type ValueSettings = Format & {
  reading: string
  value: string
  caption: string
  look: 'figure' | 'large' | 'text' | 'pill' | 'bar'
  low: number
  high: number
}

export function LiveValue({ widget }: { widget: Widget<ValueSettings> }) {
  const { settings } = widget
  const reply = useReply(settings.reading)
  return (
    <WithReply replies={[reply]}>
      {() => <Value settings={settings} value={pick(reply.data, settings.value)} />}
    </WithReply>
  )
}

function Value({ settings, value }: { settings: ValueSettings; value: Json | undefined }) {
  const { caption, look, low, high } = settings
  const { text, colour } = useShown(value, settings)
  if (look === 'text' || look === 'pill') {
    const tone = look === 'pill' ? `pds-badge pds-tone-${TONES[colour ?? 'grey']}` : undefined
    return (
      <div className="grid justify-items-start gap-1">
        {caption && <span className="pds-label">{caption}</span>}
        <span className={tone ?? 'break-words'} data-colour={colour ?? undefined}>
          <span className={!tone && colour ? 'deck-coloured' : undefined}>{text}</span>
        </span>
      </div>
    )
  }
  const amount = toNumber(value)
  const share = amount === null || high === low ? 0 : (amount - low) / (high - low)
  return (
    <div className="grid gap-2" data-colour={colour ?? undefined}>
      <Stat label={caption}>
        <span
          className={`${colour ? 'deck-coloured' : ''} ${look === 'large' ? 'deck-metric-large' : ''}`}
        >
          {text}
        </span>
      </Stat>
      {look === 'bar' && (
        <span className="deck-gauge" aria-hidden="true">
          <span style={{ width: `${Math.max(0, Math.min(1, share)) * 100}%` }} />
        </span>
      )}
    </div>
  )
}

type Item = Format & { label: string; icon: string; reading: string; value: string }

export function LiveValues({
  widget,
}: {
  widget: Widget<{ layout: 'rows' | 'tiles'; items: Item[] }>
}) {
  const { layout, items } = widget.settings
  const replies = useReplies(items.map(({ reading }) => reading))
  const valueOf = ({ reading, value }: Item) => pick(replies.get(reading)?.data, value)
  return (
    <WithReply replies={[...replies.values()]}>
      {() =>
        layout === 'tiles' ? (
          <dl className="deck-live-tiles">
            {items.map((item, index) => (
              <Tile key={index} item={item} value={valueOf(item)} />
            ))}
          </dl>
        ) : (
          <dl className="deck-rows deck-live-rows">
            {items.map((item, index) => (
              <div key={index}>
                <dt>
                  <PageIcon icon={item.icon} />
                  <span>{item.label}</span>
                </dt>
                <dd>
                  <ShownValue value={valueOf(item)} format={item} />
                </dd>
              </div>
            ))}
          </dl>
        )
      }
    </WithReply>
  )
}

function Tile({ item, value }: { item: Item; value: Json | undefined }) {
  const { text, colour } = useShown(value, item)
  return (
    <div className={`deck-live-tile ${colour ? `pds-tone-${TONES[colour]}` : ''}`}>
      <dt>
        <PageIcon icon={item.icon} />
        <span>{item.label}</span>
      </dt>
      <dd>{text}</dd>
    </div>
  )
}

type Field = Format & { label: string; value: string }
interface ListSettings {
  reading: string
  list: string
  layout: 'rows' | 'table'
  fields: Field[]
  link: string
  only: { value: string; test: Test; against: string }[]
  sort: string
  order: 'up' | 'down'
  count: number
  empty: string
}

/** The items of a list to show, in order. Null if there is no list there. */
function itemsOf(data: Json | undefined, settings: ListSettings): Json[] | null {
  const { list, only, sort, order, count } = settings
  const all = pick(data, list)
  if (!Array.isArray(all)) return null
  const kept = all.filter((item) =>
    only.every(({ value, test, against }) => passes(pick(item, value), test, against)),
  )
  const sorted = sort
    ? kept.toSorted((a, b) => compare(pick(a, sort), pick(b, sort), order === 'down'))
    : kept
  return sorted.slice(0, count)
}

/** Only addresses that open a web page, as the service could send any text. */
function safeLink(item: Json, path: string): string | null {
  const url = path ? URL.parse(asText(pick(item, path))) : null
  return url && /^https?:$/.test(url.protocol) ? url.href : null
}

const NO_LIST = 'There is no list there. Edit the widget and choose one.'

export function LiveList({ widget }: { widget: Widget<ListSettings> }) {
  const { settings } = widget
  const { layout, fields, link, empty } = settings
  const reply = useReply(settings.reading)
  const items = itemsOf(reply.data, settings)

  const cell = (item: Json, field: Field, index: number) => {
    const shown = <ShownValue value={pick(item, field.value)} format={field} />
    const href = index === 0 ? safeLink(item, link) : null
    return href ? (
      <a className="deck-live-link" href={href} target="_blank" rel="noopener noreferrer">
        {shown}
      </a>
    ) : (
      shown
    )
  }

  return (
    <WithReply replies={[reply]}>
      {() =>
        items === null ? (
          <p className="pds-hint">{t(NO_LIST)}</p>
        ) : items.length === 0 ? (
          <p className="pds-hint">{empty || t('There is nothing to show.')}</p>
        ) : layout === 'table' ? (
          <div className="deck-prose deck-prose-table" tabIndex={0} role="group">
            <table className="w-full">
              {fields.some(({ label }) => label) && (
                <thead>
                  <tr>
                    {fields.map(({ label }, index) => (
                      <th key={index} scope="col">
                        {label}
                      </th>
                    ))}
                  </tr>
                </thead>
              )}
              <tbody>
                {items.map((item, row) => (
                  <tr key={row}>
                    {fields.map((field, index) => (
                      <td key={index}>{cell(item, field, index)}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <ul className="deck-rows">
            {items.map((item, row) => (
              <li key={row} className="grid gap-1 break-words">
                <span>{cell(item, fields[0]!, 0)}</span>
                {fields.length > 1 && (
                  <span className="pds-hint flex flex-wrap items-center gap-x-3 gap-y-1">
                    {fields.slice(1).map((field, index) => (
                      <span key={index}>
                        {field.label && `${field.label} `}
                        {cell(item, field, index + 1)}
                      </span>
                    ))}
                  </span>
                )}
              </li>
            ))}
          </ul>
        )
      }
    </WithReply>
  )
}

interface ChartSettings {
  reading: string
  from: 'list' | 'recorded'
  list: string
  label: string
  value: string
  days: number
  kind: 'line' | 'bar'
  colour: 'none' | LabelColour
  unit: string
  low: string
  high: string
}

const MAX_POINTS = 500
const DAY = 86_400_000
/** Text with a date in it, or a number too large to be a year or a count. */
const looksLikeTime = (value: Json | undefined) =>
  typeof value === 'number' ? value > 1e9 : /^\d{4}-\d{2}-\d{2}/.test(asText(value))

function labelTimes(points: { value: number; at: number; plain: boolean }[]): Point[] {
  const sorted = points.toSorted((a, b) => a.at - b.at)
  const short = sorted.at(-1)!.at - sorted[0]!.at <= 2 * DAY
  return sorted.map(({ value, at, plain }) => ({
    value,
    at,
    label: plain
      ? datePart(new Date(at).toISOString().slice(0, 10), { day: 'numeric', month: 'short' })
      : new Date(at).toLocaleString(locale(), {
          ...(!short && { day: 'numeric', month: 'short' }),
          hour: '2-digit',
          minute: '2-digit',
        }),
  }))
}

function pointsOf(data: Json | undefined, { list, label, value }: ChartSettings): Point[] | null {
  const items = pick(data, list)
  if (!Array.isArray(items)) return null
  // Plain numbers have no name in them. It is in another list, in the same order.
  const names = label && items[0] !== null && typeof items[0] !== 'object' && pick(data, label)
  const nameOf = (item: Json, index: number) =>
    Array.isArray(names) ? names[index] : label ? pick(item, label) : undefined
  const skipped = Math.max(0, items.length - MAX_POINTS)
  const found = items.slice(skipped).flatMap((item, position) => {
    const index = skipped + position
    const amount = toNumber(pick(item, value))
    const name = nameOf(item, index)
    return amount === null ? [] : [{ value: amount, name, index }]
  })
  const times = found.map(({ name, value }) => ({
    value,
    at: looksLikeTime(name) ? toTime(name) : null,
    plain: isPlainDate(name),
  }))
  if (times.length > 0 && times.every((point) => point.at !== null)) {
    return labelTimes(times as { value: number; at: number; plain: boolean }[])
  }
  return found.map(({ value, name, index }) => ({
    value,
    label: name === undefined ? String(index + 1) : asText(name),
  }))
}

export function LiveChart({ widget }: { widget: Widget<ChartSettings> }) {
  const { settings } = widget
  return settings.from === 'recorded' ? (
    <RecordedChart settings={settings} />
  ) : (
    <ListChart settings={settings} />
  )
}

function Drawn({ settings, points }: { settings: ChartSettings; points: Point[] }) {
  const { kind, unit, colour, low, high } = settings
  const reach = [low, high].filter(Boolean).map(Number)
  return (
    <div className="h-full" data-colour={colour === 'none' ? undefined : colour}>
      <Chart kind={kind} unit={unit} points={points} reach={reach} />
    </div>
  )
}

function ListChart({ settings }: { settings: ChartSettings }) {
  const reply = useReply(settings.reading)
  const points = pointsOf(reply.data, settings)
  return (
    <WithReply replies={[reply]}>
      {() =>
        points ? (
          <Drawn settings={settings} points={points} />
        ) : (
          <p className="pds-hint">{t(NO_LIST)}</p>
        )
      }
    </WithReply>
  )
}

function RecordedChart({ settings }: { settings: ChartSettings }) {
  const { reading, value: path, days } = settings
  // A new reply often means a new value to draw, and keeps this up to date.
  const { readAt, error: failed } = useReply(reading)
  const { data, error } = useCommand<{ points: { at: string; value: number }[] }>('live_recorded', {
    reading,
    path,
    days,
    seen: readAt,
  })
  if (!data) {
    return error ? <ErrorMessage error={error} /> : <p className="pds-hint">{t('Loading…')}</p>
  }
  if (data.points.length === 0) {
    return (
      <p className="pds-hint">
        {failed ?? t('The first point is recorded within ten minutes, and then one every ten.')}
      </p>
    )
  }
  const points = data.points.map(({ at, value }) => ({ value, at: Date.parse(at), plain: false }))
  return <Drawn settings={settings} points={labelTimes(points)} />
}
