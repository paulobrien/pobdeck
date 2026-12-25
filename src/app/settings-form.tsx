import { locale, t, translate, translateSetting } from './language.js'
import { X } from 'lucide-react'
import { useId, type ClipboardEvent } from 'react'
import type { FieldSchema } from './api.js'
import { MarkdownInput } from './markdown-input.js'
import { useCommand } from './deck.js'
import { Segments } from './filter-group.js'
import { settingEditors } from './modules.js'
import { readCells, readNumber } from '../shared/pasted.js'

type Values = Record<string, unknown>

const LONG_TEXT = 200
/** Choices that fit beside each other: how many, and their letters together. */
const FEW = 3
const SHORT = 32
const INPUT_TYPES: Record<string, string> = { uri: 'url', date: 'date', time: 'time' }

export function initialValue(schema: FieldSchema): unknown {
  if (schema.default !== undefined) return schema.default
  if (schema.properties) {
    return Object.fromEntries(
      Object.entries(schema.properties).map(([name, field]) => [name, initialValue(field)]),
    )
  }
  if (schema.type === 'array') return []
  if (schema.type === 'boolean') return false
  // An empty number box holds an empty string until the owner types in it.
  return schema.enum?.[0] ?? ''
}

/** A few plain values for each item, which are quicker to fill in as a table. */
function isTable({ items }: FieldSchema): boolean {
  const columns = Object.values(items?.properties ?? {})
  return (
    columns.length > 1 &&
    columns.length <= 3 &&
    columns.every(({ type, enum: choices, editor, optionsFrom, when }) => {
      const plain = type === 'string' || type === 'number' || type === 'boolean'
      return plain && !choices && !editor && !optionsFrom && !when
    })
  )
}

const isBlank = (item: Values) =>
  Object.values(item).every((value) => value === '' || value === false)

/** The settings without the empty rows of a table. */
export function withoutBlanks(schema: FieldSchema, values: Values): Values {
  const kept = Object.entries(values).map(([name, value]) => {
    const field = schema.properties?.[name]
    if (!field || !isTable(field) || !Array.isArray(value)) return [name, value]
    return [name, (value as Values[]).filter((item) => !isBlank(item))]
  })
  return Object.fromEntries(kept) as Values
}

/** Whether everything that must be filled in has been. */
export function isComplete(schema: FieldSchema, values: Values): boolean {
  return Object.entries(schema.properties ?? {}).every(([name, field]) => {
    const value = values[name] ?? initialValue(field)
    if (field.type === 'array') {
      return (value as Values[]).every((item) => isComplete(field.items ?? {}, item))
    }
    if (field.type === 'number' || field.type === 'integer') return typeof value === 'number'
    return value !== '' || field.default !== undefined
  })
}

/** The fields for a settings schema. The Worker checks the values, so this only guides. */
export function SettingsFields({
  schema,
  values,
  around = {},
  onChange,
}: {
  schema: FieldSchema
  values: Values
  /** For an item in a list, the settings around the list. */
  around?: Values
  onChange: (values: Values) => void
}) {
  const fields = schema.properties ?? {}
  const shown = ({ when }: FieldSchema) =>
    !when || when.is.includes(String(values[when.field] ?? initialValue(fields[when.field] ?? {})))
  const visible = Object.entries(fields).filter(([, field]) => shown(field))
  return visible.map(([name, field]) => (
    <Field
      key={name}
      schema={field}
      label={translateSetting(field.title ?? name)}
      required={field.default === undefined}
      value={values[name] ?? initialValue(field)}
      values={{ ...around, ...values }}
      onChange={(value) => onChange({ ...values, [name]: value })}
    />
  ))
}

interface FieldProps {
  schema: FieldSchema
  label: string
  required: boolean
  value: unknown
  /** The settings beside it. */
  values: Values
  onChange: (value: unknown) => void
}

function Field(props: FieldProps) {
  const { schema, label, required, value, values, onChange } = props
  const id = useId()
  if (schema.type === 'array') {
    return isTable(schema) ? <TableField {...props} /> : <ArrayField {...props} />
  }
  if (schema.type === 'boolean') {
    return (
      <label className="flex items-center gap-2">
        <input
          type="checkbox"
          className="deck-checkbox"
          checked={value === true}
          onChange={(event) => onChange(event.target.checked)}
        />
        {label}
      </label>
    )
  }

  if (schema.enum && schema.enum.length <= FEW) {
    const names = schema.enum.map((option) => translateSetting(schema.labels?.[option] ?? option))
    if (names.join('').length <= SHORT) {
      return (
        <div className="grid justify-items-start gap-2">
          <span className="pds-label">{label}</span>
          <Segments
            label={label}
            value={String(value)}
            onValueChange={onChange}
            options={schema.enum.map((option, index) => ({ value: option, label: names[index]! }))}
          />
          {schema.description && <p className="pds-hint">{translate(schema.description)}</p>}
        </div>
      )
    }
  }

  // The picker shows the icons, so a list of their names is only for agents.
  const hint = schema.editor === 'icon' ? undefined : schema.description
  const common = {
    id,
    required,
    className: 'pds-input',
    'aria-describedby': hint ? `${id}-hint` : undefined,
  }
  const Editor = schema.editor === undefined ? undefined : settingEditors[schema.editor]
  const text = { ...common, value: String(value), minLength: schema.minLength }
  return (
    <div className="grid gap-2">
      <label htmlFor={id} className="pds-label">
        {label}
      </label>
      {schema.editor === 'markdown' ? (
        <MarkdownInput
          id={id}
          value={String(value)}
          onChange={onChange}
          maxLength={schema.maxLength ?? Infinity}
          required={required}
          describedBy={common['aria-describedby']}
        />
      ) : Editor ? (
        <Editor
          id={id}
          value={String(value)}
          onChange={onChange}
          required={required}
          values={values}
        />
      ) : schema.optionsFrom ? (
        <OptionsField
          {...common}
          from={schema.optionsFrom}
          value={String(value)}
          onChange={onChange}
          allowNone={schema.default === ''}
        />
      ) : schema.enum ? (
        <select
          {...common}
          value={String(value)}
          onChange={(event) => onChange(event.target.value)}
        >
          {schema.enum.map((option) => (
            <option key={option} value={option}>
              {translateSetting(schema.labels?.[option] ?? option)}
            </option>
          ))}
        </select>
      ) : schema.type === 'number' || schema.type === 'integer' ? (
        <input
          {...common}
          type="number"
          step={schema.type === 'integer' ? 1 : 'any'}
          min={schema.minimum}
          max={schema.maximum}
          value={String(value)}
          onChange={(event) =>
            onChange(event.target.value === '' ? '' : Number(event.target.value))
          }
        />
      ) : (schema.maxLength ?? 0) > LONG_TEXT && schema.format !== 'uri' ? (
        <textarea
          {...text}
          className="pds-input pds-textarea"
          rows={5}
          maxLength={schema.maxLength}
          onChange={(event) => onChange(event.target.value)}
        />
      ) : (
        <input
          {...text}
          type={INPUT_TYPES[schema.format ?? ''] ?? 'text'}
          placeholder={schema.format === 'uri' ? 'https://' : undefined}
          maxLength={schema.maxLength}
          onChange={(event) => onChange(event.target.value)}
        />
      )}
      {hint && (
        <p id={`${id}-hint`} className="pds-hint">
          {translate(hint)}
        </p>
      )}
    </div>
  )
}

/** A choice of things in the deck, such as a task category. */
function OptionsField({
  from,
  value,
  onChange,
  allowNone,
  ...select
}: {
  from: { command: string; list: string }
  value: string
  onChange: (value: string) => void
  allowNone: boolean
  id: string
  required: boolean
  className: string
}) {
  const { data, error } = useCommand<Record<string, unknown>>(from.command)
  const options = (data?.[from.list] ?? []) as { id: string; name: string }[]
  return (
    <select {...select} value={value} onChange={(event) => onChange(event.target.value)}>
      {allowNone ? (
        <option value="">{t('All')}</option>
      ) : (
        value === '' && <option value="">{t('Choose…')}</option>
      )}
      {value !== '' && !options.some(({ id }) => id === value) && (
        // Some are known by their name, and that says more than an id.
        <option value={value}>
          {!data ? (error ?? t('Loading…')) : /^[\da-f-]{36}$/.test(value) ? t('Deleted') : value}
        </option>
      )}
      {options.map(({ id, name }) => (
        <option key={id} value={id}>
          {name}
        </option>
      ))}
    </select>
  )
}

function ArrayField({ schema, label, value, values, onChange }: FieldProps) {
  const items = value as Values[]
  const itemSchema = schema.items ?? {}
  return (
    <fieldset className="grid gap-3">
      <legend className="pds-label mb-2">{label}</legend>
      {schema.description && <p className="pds-hint">{translate(schema.description)}</p>}
      {items.map((item, index) => (
        <div key={index} className="deck-panel grid gap-3">
          <SettingsFields
            schema={itemSchema}
            values={item}
            around={values}
            onChange={(changed) => onChange(items.with(index, changed))}
          />
          <button
            type="button"
            className="pds-button pds-button-sm justify-self-start"
            aria-label={t('Remove item {number}', { number: index + 1 })}
            onClick={() => onChange(items.toSpliced(index, 1))}
          >
            {t('Remove')}
          </button>
        </div>
      ))}
      <button
        type="button"
        className="pds-button pds-button-sm pds-button-outline justify-self-start"
        disabled={items.length >= (schema.maxItems ?? Infinity)}
        onClick={() => onChange([...items, initialValue(itemSchema)])}
      >
        {t('Add item')}
      </button>
    </fieldset>
  )
}

/** Rows to type in, with an empty one always at the end. Cells from a spreadsheet can be pasted. */
function TableField({ schema, label, value, onChange }: FieldProps) {
  const items = value as Values[]
  const itemSchema = schema.items ?? {}
  const columns = Object.entries(itemSchema.properties ?? {})
  const most = schema.maxItems ?? Infinity
  const rows = items.length < most ? [...items, initialValue(itemSchema) as Values] : items
  const headings = columns.map(([name, column]) => translateSetting(column.title ?? name))

  function paste(event: ClipboardEvent, row: number, column: number) {
    const cells = readCells(event.clipboardData.getData('text/plain'))
    // One cell goes in as usual.
    if (cells.length < 2 && cells[0]!.length < 2) return
    event.preventDefault()
    const comma = (1.5).toLocaleString(locale()).includes(',')
    const read = cells.map((texts) => {
      const found = texts.flatMap((text, index): [string, unknown][] => {
        const [name, field] = columns[column + index] ?? []
        if (!name || !field) return []
        if (field.type === 'number') return [[name, readNumber(text, comma) ?? '']]
        if (field.type === 'boolean') return [[name, /^(true|yes|x|1|✓)$/i.test(text)]]
        return [[name, text.slice(0, field.maxLength)]]
      })
      return Object.fromEntries(found) as Values
    })
    const [first] = read
    // The headings of the columns come too if they were chosen.
    const hasNumber = columns.some(([name, { type }]) => type === 'number' && name in first!)
    const headed =
      read.length > 1 &&
      hasNumber &&
      columns.every(([name, { type }]) => type !== 'number' || first![name] === '')
    const next = [...items]
    for (const [index, values] of read.slice(headed ? 1 : 0).entries()) {
      if (row + index >= most) break
      next[row + index] = {
        ...((next[row + index] ?? initialValue(itemSchema)) as Values),
        ...values,
      }
    }
    onChange(next)
  }

  const set = (row: number, name: string, changed: unknown) =>
    onChange(
      row < items.length
        ? items.with(row, { ...items[row], [name]: changed })
        : [...items, { ...rows[row], [name]: changed }],
    )

  return (
    <fieldset className="grid grid-cols-[minmax(0,1fr)] gap-2">
      <legend className="pds-label mb-2">{label}</legend>
      <div className="deck-cells">
        <table>
          <thead>
            <tr>
              {headings.map((heading, index) => (
                <th key={index} scope="col" data-type={columns[index]![1].type}>
                  {heading}
                </th>
              ))}
              <th>
                <span className="sr-only">{t('Remove')}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((item, row) => (
              <tr key={row}>
                {columns.map(([name, column], index) => {
                  const cell = {
                    'aria-label': `${headings[index]} ${row + 1}`,
                    required: column.default === undefined && !isBlank(item),
                    onPaste: (event: ClipboardEvent) => paste(event, row, index),
                  }
                  return (
                    <td key={name} data-type={column.type}>
                      {column.type === 'boolean' ? (
                        <input
                          {...cell}
                          required={false}
                          type="checkbox"
                          className="deck-checkbox"
                          checked={item[name] === true}
                          onChange={(event) => set(row, name, event.target.checked)}
                        />
                      ) : column.type === 'number' ? (
                        <input
                          {...cell}
                          type="number"
                          step="any"
                          value={String(item[name] ?? '')}
                          onChange={({ target }) =>
                            set(row, name, target.value === '' ? '' : Number(target.value))
                          }
                        />
                      ) : (
                        <input
                          {...cell}
                          maxLength={column.maxLength}
                          value={String(item[name] ?? '')}
                          onChange={(event) => set(row, name, event.target.value)}
                        />
                      )}
                    </td>
                  )
                })}
                <td>
                  {row < items.length && (
                    <button
                      type="button"
                      className="deck-cell-remove"
                      aria-label={t('Remove item {number}', { number: row + 1 })}
                      title={t('Remove')}
                      onClick={() => onChange(items.toSpliced(row, 1))}
                    >
                      <X aria-hidden="true" />
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="pds-hint">{t('Type here, or paste rows from a spreadsheet.')}</p>
    </fieldset>
  )
}
