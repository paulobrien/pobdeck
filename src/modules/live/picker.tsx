import { useState } from 'react'
import type { SettingEditor } from '../../app/deck.js'
import { plural, t } from '../../app/language.js'
import { asText, extendPath, itemPath, parsePath, pick, type Json } from '../../shared/live.js'
import { useReply } from './data.js'

const MOST = 100
const LONGEST = 120

type Mode = 'value' | 'list' | 'any'

const isBranch = (value: Json): value is Json[] | { [key: string]: Json } =>
  typeof value === 'object' && value !== null

/** What a service said, as a tree. With `choose`, its parts are buttons. */
export function JsonTree({
  value,
  path = '',
  mode = 'value',
  chosen,
  choose,
  depth = 0,
}: {
  value: Json
  path?: string
  mode?: Mode
  chosen?: string
  choose?: (path: string) => void
  depth?: number
}) {
  if (!isBranch(value)) return <Leaf {...{ value, path, mode, chosen, choose }} />
  const list = Array.isArray(value)
  const entries: [string, Json, string][] = list
    ? value.map((item, index) => [String(index + 1), item, itemPath(path, value, index)])
    : Object.entries(value).map(([key, item]) => [key, item, extendPath(path, key)])
  const whole = choose && (mode === 'any' || (mode === 'list' && list))
  return (
    <>
      {whole && (
        <button
          type="button"
          className="pds-button pds-button-sm pds-button-outline"
          aria-pressed={chosen === path}
          onClick={() => choose(path)}
        >
          {list
            ? plural(entries.length, 'Use this list of one', 'Use this list of {count}')
            : t('Use all of this')}
        </button>
      )}
      {choose && mode === 'value' && list && (
        <button
          type="button"
          className="pds-button pds-button-sm pds-button-outline"
          onClick={() => choose(extendPath(path, 'length'))}
        >
          {plural(
            entries.length,
            'Use how many there are (one)',
            'Use how many there are ({count})',
          )}
        </button>
      )}
      <ul className="deck-json">
        {entries.slice(0, MOST).map(([name, item, at]) => (
          <li key={name}>
            {isBranch(item) ? (
              <details open={depth < 1 && entries.length < 20}>
                <summary>
                  {name}{' '}
                  <span className="pds-hint">
                    {Array.isArray(item)
                      ? plural(item.length, 'list of one', 'list of {count}')
                      : summarise(item)}
                  </span>
                </summary>
                <JsonTree value={item} path={at} depth={depth + 1} {...{ mode, chosen, choose }} />
              </details>
            ) : (
              <>
                <span>{name}</span>{' '}
                <Leaf value={item} path={at} name={name} {...{ mode, chosen, choose }} />
              </>
            )}
          </li>
        ))}
      </ul>
      {entries.length > MOST && (
        <p className="pds-hint">
          {plural(entries.length - MOST, 'One more is not shown.', '{count} more are not shown.')}
        </p>
      )}
    </>
  )
}

/** The first few words in an item, to tell it from the others in a list. */
const summarise = (item: { [key: string]: Json }) =>
  Object.values(item)
    .filter((value) => typeof value === 'string' && value !== '')
    .slice(0, 2)
    .join(' · ')
    .slice(0, 60)

function Leaf({
  value,
  path,
  name,
  mode,
  chosen,
  choose,
}: {
  value: Json
  path: string
  name?: string
  mode: Mode
  chosen?: string | undefined
  choose?: ((path: string) => void) | undefined
}) {
  const text = value === null || value === '' ? t('empty') : asText(value).slice(0, LONGEST)
  if (!choose || mode === 'list') return <span className="pds-hint break-words">{text}</span>
  return (
    <button
      type="button"
      className="deck-json-value"
      aria-label={name ? `${name}: ${text}` : text}
      aria-pressed={chosen === path}
      onClick={() => choose(path)}
    >
      {text}
    </button>
  )
}

const textOf = (value: unknown) => (typeof value === 'string' ? value : '')

/** A box for a path, with the last reply to choose it from. */
function PathInput({
  id,
  value,
  onChange,
  data,
  error,
  mode,
  missing,
}: {
  id: string
  value: string
  onChange: (value: string) => void
  data: Json | undefined
  error: string | null
  mode: Mode
  missing: string
}) {
  const [open, setOpen] = useState(false)
  const found = parsePath(value) === null ? undefined : pick(data, value)
  return (
    <div className="grid gap-2">
      <input
        id={id}
        className="pds-input"
        maxLength={500}
        autoComplete="off"
        spellCheck={false}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
      {data === undefined ? (
        <p className="pds-hint">{error ?? missing}</p>
      ) : (
        <>
          <p className="pds-hint break-words" role="status">
            {found === undefined
              ? t('There is nothing at this path.')
              : Array.isArray(found)
                ? plural(found.length, 'Now: a list of one', 'Now: a list of {count}')
                : isBranch(found)
                  ? t('Now: several values. Choose one of them.')
                  : t('Now: {value}', { value: asText(found).slice(0, LONGEST) || t('empty') })}
          </p>
          <details open={open} onToggle={(event) => setOpen(event.currentTarget.open)}>
            <summary className="deck-summary">{t('Choose from the reply')}</summary>
            {open && (
              <div className="deck-json-box">
                <JsonTree
                  value={data}
                  mode={mode}
                  chosen={value}
                  choose={(path) => {
                    onChange(path)
                    setOpen(false)
                  }}
                />
              </div>
            )}
          </details>
        </>
      )}
    </div>
  )
}

const whole =
  (mode: Mode): SettingEditor =>
  ({ values = {}, ...input }) => {
    const { data, error } = useReply(textOf(values.reading))
    return (
      <PathInput
        {...input}
        data={data}
        error={error}
        mode={mode}
        missing={t(values.reading ? 'Loading…' : 'Choose what to read from first.')}
      />
    )
  }

const ListInput = whole('list')

/** A field of the items in a list, shown for the first of them. */
const FieldInput: SettingEditor = ({ values = {}, ...input }) => {
  const { data, error } = useReply(textOf(values.reading))
  const list = pick(data, textOf(values.list))
  // A chart of a recorded value has no list.
  const whole = values.from === 'recorded'
  return (
    <PathInput
      {...input}
      data={whole ? data : Array.isArray(list) ? list[0] : undefined}
      error={error}
      mode="value"
      missing={t(
        !values.reading
          ? 'Choose what to read from first.'
          : data === undefined
            ? 'Loading…'
            : 'Choose a list that has something in it first.',
      )}
    />
  )
}

/** Plain numbers have no name in them, so theirs is in another list in the reply. */
const LabelInput: SettingEditor = ({ values = {}, ...input }) => {
  const { data } = useReply(textOf(values.reading))
  const list = pick(data, textOf(values.list))
  const plain = Array.isArray(list) && list.length > 0 && !isBranch(list[0]!)
  const Input = plain ? ListInput : FieldInput
  return <Input {...input} values={values} />
}

export const editors = {
  live_value: whole('value'),
  live_list: ListInput,
  live_any: whole('any'),
  live_field: FieldInput,
  live_label: LabelInput,
}
